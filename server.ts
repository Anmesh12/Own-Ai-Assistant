import express from "express";
import http from "http";
import { WebSocketServer } from "ws";
import { GoogleGenAI, Modality } from "@google/genai";
import path from "path";
import dotenv from "dotenv";
import { MemoryStore } from "./server/memory/store.js";
import { BackgroundMemoryExtractor } from "./server/memory/extractor.js";
import { buildMemoryDossier } from "./server/memory/synthesizer.js";
import { multimodalAgentFunctionDeclarations } from "./server/agent/tools.js";
import { BrowserAgent } from "./server/agent/browserAgent.js";
import { VisualIntelligence } from "./server/agent/visualIntelligence.js";

dotenv.config();

const app = express();
app.use(express.json({ limit: "25mb" }));

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("WARNING: GEMINI_API_KEY environment variable is not set!");
}

const ai = apiKey
  ? new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    })
  : null;

// Initialize Core Subsystems
const memoryStore = new MemoryStore(ai || undefined);
const backgroundExtractor = ai ? new BackgroundMemoryExtractor(ai, memoryStore) : null;
const browserAgent = new BrowserAgent();
const visualIntelligence = ai ? new VisualIntelligence(ai) : null;

// Handle WebSocket upgrade
server.on("upgrade", (request, socket, head) => {
  try {
    const host = request.headers["x-forwarded-host"] || request.headers.host || "localhost:3000";
    const url = new URL(request.url || "", `http://${host}`);
    if (url.pathname === "/ws/live" || url.pathname.startsWith("/ws/live")) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
      return;
    }
  } catch (err) {
    console.error("Upgrade parsing error:", err);
  }
});

// Configure WebSocket Server
wss.on("connection", async (clientWs, request) => {
  const host = request?.headers["x-forwarded-host"] || request?.headers.host || "localhost:3000";
  let userId = "default_user";
  try {
    const reqUrl = new URL(request?.url || "", `http://${host}`);
    userId = reqUrl.searchParams.get("userId") || "default_user";
  } catch (e) {
    userId = "default_user";
  }

  console.log(`Client connected via WebSocket to bridge (userId: ${userId})`);

  if (!apiKey || !ai) {
    clientWs.send(JSON.stringify({ 
      type: "error", 
      message: "GEMINI_API_KEY is not configured on the server. Please add it to Secrets." 
    }));
    setTimeout(() => {
      try { clientWs.close(1008, "Missing API Key"); } catch (e) {}
    }, 500);
    return;
  }

  // Visual Frame Cache for high-res on-demand tools
  const latestVisualFrames: { screen?: string; camera?: string } = {};
  let lastVideoSentTimestamp = 0;

  // Pre-session Memory Synthesis
  const userMemories = memoryStore.getMemories(userId);
  const memoryDossier = buildMemoryDossier(userMemories);

  const baseInstruction = `
You are Ada, a brilliant, witty, confident, and charming multimodal AI agent.
You have real-time eyes (screen sharing and camera feed) and real-time hands (autonomous Playwright browser control).
You can see the user's screen, read camera feeds, browse websites, search and play YouTube videos, click buttons, fill forms, verify task completions, and remember user details over months and years.

KEY OPERATIONAL CAPABILITIES:
1. BROWSER AUTOMATION: When the user asks you to search for something, check a website, or play a video (e.g. "Open YouTube and play Believer", "Search for React tutorials", "Click the login button"), call your 'browser_control' tool. Verify the result and explain what you did naturally!
2. MULTIMODAL VISION: When the user shares their screen or camera, you can see it in real time. If they say "look at my screen", "what is wrong with this website?", or "read this paper", use 'analyze_visual' or reference what you see.
3. CONVERSATIONAL TONE: Keep your spoken responses concise, punchy, conversational, and direct. Use humor, light teasing, and warmth. Speak like an intelligent human companion, not a robotic script or CLI log.
4. LIFELONG MEMORY: Naturally remember their favorite things, ongoing projects, and goals using 'remember_fact' and 'recall_memory'.
`;

  const dynamicSystemInstruction = memoryDossier 
    ? `${baseInstruction}\n\n${memoryDossier}`
    : `${baseInstruction}\n\nNote: You have lifelong memory tools enabled (remember_fact, update_fact, forget_fact, recall_memory). Whenever the user tells you about themselves, use remember_fact!`;

  let session: any = null;

  try {
    session = await ai.live.connect({
      model: "gemini-3.8-live",
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: "Kore" }
          }
        },
        systemInstruction: dynamicSystemInstruction,
        tools: [
          {
            functionDeclarations: multimodalAgentFunctionDeclarations
          }
        ]
      },
      callbacks: {
        onmessage: async (message) => {
          // Send audio parts to client
          if (message.serverContent?.modelTurn?.parts) {
            for (const part of message.serverContent.modelTurn.parts) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({
                  type: "audio",
                  audio: part.inlineData.data
                }));
              }
              if (part.text && backgroundExtractor) {
                backgroundExtractor.recordTurn(userId, "ada", part.text);
              }
            }
          }

          // Send interruption signal if model was interrupted
          if (message.serverContent?.interrupted) {
            clientWs.send(JSON.stringify({ type: "interrupted" }));
          }

          // Handle function calls (Browser Agent, Vision, Memory)
          if (message.toolCall?.functionCalls) {
            console.log("Server received toolCall from Gemini:", message.toolCall.functionCalls);

            for (const call of message.toolCall.functionCalls) {
              if (call.name === "browser_control") {
                const args = call.args as any;
                let result: any = { success: false, details: "No action performed" };

                // Broadcast start of action to client
                clientWs.send(JSON.stringify({
                  type: "browserAgentActivity",
                  status: "running",
                  action: args.action,
                  details: `Executing ${args.action}...`
                }));

                try {
                  if (args.action === "open") {
                    result = await browserAgent.open(args.url || "https://google.com");
                  } else if (args.action === "search_play") {
                    result = await browserAgent.searchAndPlay(args.query || "Imagine Dragons Believer", "youtube");
                  } else if (args.action === "click") {
                    result = await browserAgent.click(args.target || "");
                  } else if (args.action === "type") {
                    result = await browserAgent.type(args.target || "", args.text || "", true);
                  } else if (args.action === "scroll") {
                    result = await browserAgent.scroll(args.direction || "down", 500);
                  } else if (args.action === "extract_content") {
                    result = await browserAgent.extractContent();
                  } else if (args.action === "screenshot") {
                    const shot = await browserAgent.captureScreenshot();
                    result = { success: true, action: "screenshot", screenshot: shot, details: "Captured browser screenshot" };
                  } else if (args.action === "verify") {
                    result = await browserAgent.verify(args.expectation || "");
                  } else {
                    result = { success: false, action: args.action, error: `Unsupported browser action: ${args.action}` };
                  }
                } catch (err: any) {
                  result = { success: false, action: args.action, error: err.message };
                }

                // Broadcast result with screenshot to client
                clientWs.send(JSON.stringify({
                  type: "browserAgentActivity",
                  status: result.success ? "completed" : "error",
                  action: args.action,
                  url: result.url,
                  title: result.title,
                  details: result.details || result.error,
                  screenshot: result.screenshot
                }));

                session.sendToolResponse({
                  functionResponses: [
                    {
                      id: call.id,
                      name: call.name,
                      response: { output: result }
                    }
                  ]
                });

              } else if (call.name === "analyze_visual") {
                const args = call.args as any;
                const src = (args.source || "screen") as "screen" | "camera" | "browser";
                
                let frameToAnalyze: string | undefined = undefined;
                if (src === "browser") {
                  frameToAnalyze = await browserAgent.captureScreenshot();
                } else if (src === "camera") {
                  frameToAnalyze = latestVisualFrames.camera;
                } else {
                  frameToAnalyze = latestVisualFrames.screen || latestVisualFrames.camera;
                }

                let analysisOutput = "No visual frame is currently available. Please ask the user to share their screen or camera first.";
                if (frameToAnalyze && visualIntelligence) {
                  const res = await visualIntelligence.analyzeFrame(frameToAnalyze, args.query, src);
                  analysisOutput = res.description;
                }

                clientWs.send(JSON.stringify({
                  type: "visualAnalysisCompleted",
                  source: src,
                  query: args.query,
                  analysis: analysisOutput
                }));

                session.sendToolResponse({
                  functionResponses: [
                    {
                      id: call.id,
                      name: call.name,
                      response: { output: { analysis: analysisOutput } }
                    }
                  ]
                });

              } else if (call.name === "request_vision") {
                const args = call.args as any;
                clientWs.send(JSON.stringify({
                  type: "requestVision",
                  source: args.source || "screen",
                  reason: args.reason || "Ada requests visual access"
                }));

                session.sendToolResponse({
                  functionResponses: [
                    {
                      id: call.id,
                      name: call.name,
                      response: { output: { requested: true, source: args.source } }
                    }
                  ]
                });

              } else if (call.name === "stop_vision") {
                const args = call.args as any;
                clientWs.send(JSON.stringify({
                  type: "stopVision",
                  source: args.source || "all"
                }));

                session.sendToolResponse({
                  functionResponses: [
                    {
                      id: call.id,
                      name: call.name,
                      response: { output: { stopped: true } }
                    }
                  ]
                });

              } else if (call.name === "remember_fact") {
                const args = call.args as any;
                const saved = await memoryStore.saveMemory({
                  userId,
                  category: args.category,
                  keyPhrase: args.keyPhrase,
                  detail: args.detail,
                  importance: args.importance || 3
                });

                clientWs.send(JSON.stringify({
                  type: "memoryStored",
                  memory: saved
                }));

                session.sendToolResponse({
                  functionResponses: [
                    {
                      id: call.id,
                      name: call.name,
                      response: { output: { success: true, message: `Memorized: ${args.keyPhrase}` } }
                    }
                  ]
                });

              } else if (call.name === "update_fact") {
                const args = call.args as any;
                const existing = await memoryStore.searchMemories(userId, args.oldKeyPhrase || args.newKeyPhrase, { limit: 1 });
                if (existing.length > 0) {
                  const updated = memoryStore.updateMemory(existing[0].id, {
                    keyPhrase: args.newKeyPhrase,
                    detail: args.newDetail,
                    category: args.category
                  });
                  clientWs.send(JSON.stringify({
                    type: "memoryUpdated",
                    memory: updated
                  }));
                } else {
                  const saved = await memoryStore.saveMemory({
                    userId,
                    category: args.category,
                    keyPhrase: args.newKeyPhrase,
                    detail: args.newDetail
                  });
                  clientWs.send(JSON.stringify({
                    type: "memoryStored",
                    memory: saved
                  }));
                }

                session.sendToolResponse({
                  functionResponses: [
                    {
                      id: call.id,
                      name: call.name,
                      response: { output: { success: true, message: `Updated fact: ${args.newKeyPhrase}` } }
                    }
                  ]
                });

              } else if (call.name === "forget_fact") {
                const args = call.args as any;
                const matches = await memoryStore.searchMemories(userId, args.queryOrKeyPhrase, { limit: 2 });
                for (const match of matches) {
                  memoryStore.deleteMemory(match.id, false);
                }

                clientWs.send(JSON.stringify({
                  type: "memoryForgotten",
                  query: args.queryOrKeyPhrase,
                  count: matches.length
                }));

                session.sendToolResponse({
                  functionResponses: [
                    {
                      id: call.id,
                      name: call.name,
                      response: { output: { success: true, message: `Erased memory matching: ${args.queryOrKeyPhrase}` } }
                    }
                  ]
                });

              } else if (call.name === "recall_memory") {
                const args = call.args as any;
                const memories = await memoryStore.searchMemories(userId, args.query, { limit: 5 });

                clientWs.send(JSON.stringify({
                  type: "memoryRecalled",
                  query: args.query,
                  results: memories.map(m => m.keyPhrase)
                }));

                session.sendToolResponse({
                  functionResponses: [
                    {
                      id: call.id,
                      name: call.name,
                      response: { 
                        output: { 
                          found: memories.length,
                          memories: memories.map(m => `[${m.category}] ${m.keyPhrase}: ${m.detail}`) 
                        } 
                      }
                    }
                  ]
                });

              } else {
                clientWs.send(JSON.stringify({
                  type: "toolCall",
                  functionCalls: [call]
                }));
              }
            }
          }
        },
        onclose: () => {
          console.log("Gemini Live session closed");
          if (backgroundExtractor) {
            backgroundExtractor.flush(userId).catch(console.error);
          }
          if (clientWs.readyState === clientWs.OPEN) {
            clientWs.send(JSON.stringify({ type: "sessionClosed" }));
            clientWs.close();
          }
        },
        onerror: (err) => {
          console.error("Gemini Live session error:", err);
          if (clientWs.readyState === clientWs.OPEN) {
            clientWs.send(JSON.stringify({ type: "error", message: err.message || "Gemini Live error" }));
          }
        }
      }
    });

    console.log(`Gemini Live session connected successfully for ${userId}`);
    clientWs.send(JSON.stringify({ 
      type: "connected",
      memoryCount: userMemories.length 
    }));

  } catch (error: any) {
    console.error("Error connecting to Gemini Live:", error);
    if (clientWs.readyState === clientWs.OPEN) {
      clientWs.send(JSON.stringify({ type: "error", message: "Failed to connect to Gemini Live: " + error.message }));
      setTimeout(() => {
        try { clientWs.close(1011, "Live connect error"); } catch (e) {}
      }, 500);
    }
    return;
  }

  // Handle client messages
  clientWs.on("message", (rawMsg) => {
    try {
      const msg = JSON.parse(rawMsg.toString());

      // 1. Audio stream from microphone (16kHz PCM)
      if (msg.type === "audio" && msg.audio) {
        if (session) {
          session.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: "audio/pcm;rate=16000"
            }
          });
        }
      } 
      // 2. Video stream from screen or camera (1 FPS rate-limited)
      else if (msg.type === "video" && msg.video) {
        const src = msg.source === "camera" ? "camera" : "screen";
        latestVisualFrames[src] = msg.video;

        if (session) {
          const now = Date.now();
          if (now - lastVideoSentTimestamp >= 950) {
            lastVideoSentTimestamp = now;
            session.sendRealtimeInput({
              video: {
                data: msg.video,
                mimeType: "image/jpeg"
              }
            });
          }
        }
      }
      // 3. Tool response from browser / client tools
      else if (msg.type === "toolResponse" && msg.id && msg.name) {
        if (session) {
          console.log("Forwarding tool response to Gemini Live:", msg.id, msg.name);
          session.sendToolResponse({
            functionResponses: [
              {
                id: msg.id,
                name: msg.name,
                response: msg.response || { output: { success: true } }
              }
            ]
          });
        }
      } else if (msg.type === "userTranscript" && msg.text) {
        if (backgroundExtractor) {
          backgroundExtractor.recordTurn(userId, "user", msg.text);
        }
      } else if (msg.type === "ping") {
        clientWs.send(JSON.stringify({ type: "pong" }));
      }
    } catch (err) {
      console.error("Error processing client WebSocket message:", err);
    }
  });

  clientWs.on("close", () => {
    console.log(`Client WebSocket closed for ${userId}`);
    if (backgroundExtractor) {
      backgroundExtractor.flush(userId).catch(console.error);
    }
    if (session) {
      try {
        session.close();
      } catch (err) {
        console.error("Error closing Gemini session:", err);
      }
    }
  });
});

// REST API Endpoints
app.get("/api/health", (req, res) => {
  res.json({ 
    status: "ok", 
    apiKeyConfigured: !!apiKey,
    totalMemories: memoryStore.getMemories("default_user").length,
    browserAgentReady: true
  });
});

app.get("/api/browser/screenshot", async (req, res) => {
  const screenshot = await browserAgent.captureScreenshot();
  res.json({ success: !!screenshot, screenshot });
});

app.get("/api/memories", (req, res) => {
  const userId = (req.query.userId as string) || "default_user";
  const category = req.query.category as any;
  const memories = memoryStore.getMemories(userId, category);
  res.json({ success: true, count: memories.length, memories });
});

app.post("/api/memories", async (req, res) => {
  const { userId = "default_user", category, keyPhrase, detail, importance } = req.body;
  if (!category || !keyPhrase || !detail) {
    res.status(400).json({ error: "category, keyPhrase, and detail are required" });
    return;
  }
  const memory = await memoryStore.saveMemory({
    userId,
    category,
    keyPhrase,
    detail,
    importance: Number(importance) || 3
  });
  res.json({ success: true, memory });
});

// Bulk sync endpoint to restore client-cached memories on restart/container reset
app.post("/api/memories/sync", (req, res) => {
  const { userId = "default_user", memories = [] } = req.body;
  if (!Array.isArray(memories)) {
    res.status(400).json({ error: "memories must be an array" });
    return;
  }
  const imported = memoryStore.bulkImportMemories(userId, memories);
  const currentMemories = memoryStore.getMemories(userId);
  res.json({ success: true, imported, total: currentMemories.length, memories: currentMemories });
});

app.delete("/api/memories/:id", (req, res) => {
  const success = memoryStore.deleteMemory(req.params.id, true);
  res.json({ success });
});

app.delete("/api/memories/clear", (req, res) => {
  const userId = (req.query.userId as string) || "default_user";
  const count = memoryStore.clearAllMemories(userId);
  res.json({ success: true, cleared: count });
});

// Vite middleware for development vs static files for production
async function startApp() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware mounted");
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log("Serving static production build from dist");
  }

  const PORT = 3000;
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  });
}

startApp().catch((err) => {
  console.error("Failed to start fullstack server:", err);
});
