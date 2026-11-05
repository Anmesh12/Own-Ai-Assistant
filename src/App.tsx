import React, { useState, useEffect, useRef } from "react";
import { 
  Mic, 
  MicOff, 
  Power, 
  Sparkles, 
  Activity, 
  AlertCircle, 
  Brain, 
  Monitor, 
  MonitorOff, 
  Camera, 
  CameraOff, 
  Globe, 
  Eye,
  Moon,
  Sun,
  Contrast,
  Settings,
  Check,
  RefreshCw,
  Sliders
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import AdaVisualizer from "./components/AdaVisualizer";
import GlassPanel from "./components/GlassPanel";
import ToolExecution from "./components/ToolExecution";
import { MemoryVaultModal } from "./components/MemoryVaultModal";
import { VisionPreview } from "./components/VisionPreview";
import { BrowserAgentModal, BrowserAgentState } from "./components/BrowserAgentModal";
import { VoiceState, ToolCall, WebLog, AppTheme } from "./types";
import { floatTo16BitPCM, arrayBufferToBase64, base64ToArrayBuffer, pcm16ToFloat32 } from "./utils/audio";
import { ScreenCaptureManager } from "./utils/screenCapture";
import { CameraCaptureManager } from "./utils/cameraCapture";

export default function App() {
  const [state, setState] = useState<VoiceState>("disconnected");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [logs, setLogs] = useState<WebLog[]>([]);
  const [activeTool, setActiveTool] = useState<ToolCall | null>(null);
  const [sessionSecs, setSessionSecs] = useState<number>(0);
  
  // Theme state: "deep-space" (dark cosmic), "light-glass" (crystalline light glassmorphism), "high-contrast"
  const [theme, setTheme] = useState<AppTheme>(() => {
    try {
      const saved = localStorage.getItem("ada_theme") as AppTheme | null;
      if (saved === "deep-space" || saved === "light-glass" || saved === "high-contrast") {
        return saved;
      }
    } catch (e) {}
    return "deep-space";
  });

  useEffect(() => {
    try {
      localStorage.setItem("ada_theme", theme);
    } catch (e) {}
  }, [theme]);
  
  // Lifelong Memory State
  const [memoryVaultOpen, setMemoryVaultOpen] = useState(false);
  const [memoryCount, setMemoryCount] = useState<number>(0);
  const [memoryToast, setMemoryToast] = useState<{ title: string; action: string } | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Multimodal Vision State (Screen & Camera)
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const screenCaptureRef = useRef<ScreenCaptureManager>(new ScreenCaptureManager());
  const cameraCaptureRef = useRef<CameraCaptureManager>(new CameraCaptureManager());

  // Autonomous Browser Agent State
  const [browserAgentState, setBrowserAgentState] = useState<BrowserAgentState>({
    isOpen: false,
    status: "idle",
    actionLog: []
  });

  // Microphone Device Settings State
  const [audioInputDevices, setAudioInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedAudioDeviceId, setSelectedAudioDeviceId] = useState<string>(() => {
    try {
      return localStorage.getItem("ada_mic_device_id") || "";
    } catch (e) {
      return "";
    }
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isRefreshingDevices, setIsRefreshingDevices] = useState(false);
  const settingsMenuRef = useRef<HTMLDivElement | null>(null);

  const loadAudioInputDevices = async () => {
    setIsRefreshingDevices(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
        return;
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = devices.filter((d) => d.kind === "audioinput");
      setAudioInputDevices(audioInputs);
    } catch (err) {
      console.warn("Could not enumerate audio devices:", err);
    } finally {
      setTimeout(() => setIsRefreshingDevices(false), 300);
    }
  };

  useEffect(() => {
    loadAudioInputDevices();
    if (navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener("devicechange", loadAudioInputDevices);
      return () => {
        navigator.mediaDevices.removeEventListener("devicechange", loadAudioInputDevices);
      };
    }
  }, []);

  // Close settings popup when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(event.target as Node)) {
        setIsSettingsOpen(false);
      }
    };
    if (isSettingsOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      return () => document.removeEventListener("mousedown", handleOutsideClick);
    }
  }, [isSettingsOpen]);

  const handleSelectAudioDevice = async (deviceId: string) => {
    setSelectedAudioDeviceId(deviceId);
    try {
      localStorage.setItem("ada_mic_device_id", deviceId);
    } catch (e) {}

    const dev = audioInputDevices.find(d => d.deviceId === deviceId);
    const label = dev?.label || (deviceId === "" ? "System Default" : "Selected Microphone");
    addLog(`Microphone input set to: ${label}`, "info");

    // Hot-swap microphone if session is active
    if (state !== "disconnected" && state !== "error") {
      addLog("Hot-swapping active microphone input...", "info");
      await disconnect();
      setTimeout(() => {
        connect();
      }, 300);
    }
  };

  // Fetch and sync memories with resilient localStorage fallback
  const refreshMemoryCount = async () => {
    try {
      const res = await fetch("/api/memories?userId=default_user");
      const data = await res.json();
      if (data.count !== undefined) {
        setMemoryCount(data.count);
      }
      if (Array.isArray(data.memories) && data.memories.length > 0) {
        localStorage.setItem("ada_persisted_memories", JSON.stringify(data.memories));
      }
    } catch (err) {
      console.warn("Could not fetch memory count:", err);
    }
  };

  useEffect(() => {
    const initMemoryPersistence = async () => {
      try {
        let localBackup: any[] = [];
        try {
          const cached = localStorage.getItem("ada_persisted_memories");
          if (cached) localBackup = JSON.parse(cached);
        } catch (e) {}

        const res = await fetch("/api/memories?userId=default_user");
        const data = await res.json();
        
        if (data.success) {
          if (data.count === 0 && localBackup.length > 0) {
            // Restore from client-side persistent storage if server started fresh!
            console.log(`[App] Restoring ${localBackup.length} memories from local cache...`);
            const syncRes = await fetch("/api/memories/sync", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ userId: "default_user", memories: localBackup })
            });
            const syncData = await syncRes.json();
            if (syncData.success) {
              setMemoryCount(syncData.total);
              return;
            }
          }

          setMemoryCount(data.count ?? 0);
          if (Array.isArray(data.memories) && data.memories.length > 0) {
            localStorage.setItem("ada_persisted_memories", JSON.stringify(data.memories));
          }
        }
      } catch (err) {
        console.warn("Failed to init memory persistence:", err);
      }
    };

    initMemoryPersistence();
  }, []);

  // Poll /api/memories only when in 'listening' state to save bandwidth while Ada is idle
  useEffect(() => {
    if (state !== "listening") return;

    // Poll immediately upon entering listening state
    refreshMemoryCount();

    const interval = setInterval(() => {
      refreshMemoryCount();
    }, 5000);

    return () => clearInterval(interval);
  }, [state]);

  const showMemoryToast = (action: string, title: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setMemoryToast({ action, title });
    toastTimeoutRef.current = setTimeout(() => {
      setMemoryToast(null);
    }, 4500);
  };

  // Stopwatch for voice mode session tracking
  useEffect(() => {
    if (state === "disconnected" || state === "error") {
      setSessionSecs(0);
      return;
    }
    const interval = setInterval(() => {
      setSessionSecs((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [state]);

  const formatSessionTime = (secs: number) => {
    const h = Math.floor(secs / 3600).toString().padStart(2, "0");
    const m = Math.floor((secs % 3600) / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${h}:${m}:${s}`;
  };

  // Audio nodes and context refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputGainRef = useRef<GainNode | null>(null);
  const inputMuteNodeRef = useRef<GainNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  
  // WebSocket and Audio Sync refs
  const wsRef = useRef<WebSocket | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextStartTimeRef = useRef<number>(0);

  // Add system diagnostics log
  const addLog = (message: string, type: "info" | "success" | "warning" | "error" | "tool" = "info") => {
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setLogs((prev) => [
      {
        id: Math.random().toString(),
        timestamp: time,
        message,
        type,
      },
      ...prev.slice(0, 49),
    ]);
  };

  // Screen Sharing Controller
  const startScreenSharing = async () => {
    addLog("Requesting screen sharing authorization...", "info");
    const success = await screenCaptureRef.current.start(
      (frame) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({
            type: "video",
            source: "screen",
            video: frame
          }));
        }
      },
      () => {
        setIsScreenSharing(false);
        addLog("Screen sharing ended by user.", "info");
      }
    );

    if (success) {
      setIsScreenSharing(true);
      addLog("Live screen sharing active. Streaming frames to Ada.", "success");
    } else {
      addLog("Screen sharing was canceled or denied.", "warning");
    }
  };

  const stopScreenSharing = () => {
    screenCaptureRef.current.stop();
    setIsScreenSharing(false);
    addLog("Screen sharing stopped.", "info");
  };

  const toggleScreenSharing = () => {
    if (isScreenSharing) {
      stopScreenSharing();
    } else {
      startScreenSharing();
    }
  };

  // Camera Controller
  const startCamera = async () => {
    addLog("Requesting camera access...", "info");
    const stream = await cameraCaptureRef.current.start(
      (frame) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({
            type: "video",
            source: "camera",
            video: frame
          }));
        }
      },
      () => {
        setCameraStream(null);
        addLog("Camera feed stopped.", "info");
      }
    );

    if (stream) {
      setCameraStream(stream);
      addLog("Camera feed active. Streaming 1 FPS frames to Ada.", "success");
    } else {
      addLog("Camera access was canceled or denied.", "warning");
    }
  };

  const stopCamera = () => {
    cameraCaptureRef.current.stop();
    setCameraStream(null);
    addLog("Camera feed turned off.", "info");
  };

  const toggleCamera = () => {
    if (cameraStream) {
      stopCamera();
    } else {
      startCamera();
    }
  };

  // Gracefully disconnect and clean up all resources
  const disconnect = async () => {
    setState("disconnected");
    addLog("Disconnecting voice engine...", "warning");

    if (wsRef.current) {
      const socket = wsRef.current;
      wsRef.current = null;
      try {
        if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
          socket.close();
        }
      } catch (e) {}
    }

    // Stop vision streams
    stopScreenSharing();
    stopCamera();

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (inputMuteNodeRef.current) {
      try { inputMuteNodeRef.current.disconnect(); } catch (e) {}
      inputMuteNodeRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }

    if (outputGainRef.current && outputCtxRef.current) {
      try {
        const now = outputCtxRef.current.currentTime;
        outputGainRef.current.gain.cancelScheduledValues(now);
        outputGainRef.current.gain.setValueAtTime(0, now);
      } catch (e) {}
    }
    outputGainRef.current = null;

    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch (err) {}
    });
    activeSourcesRef.current = [];
    nextStartTimeRef.current = 0;

    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      await audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    if (outputCtxRef.current && outputCtxRef.current.state !== "closed") {
      await outputCtxRef.current.close();
      outputCtxRef.current = null;
    }

    inputAnalyserRef.current = null;
    outputAnalyserRef.current = null;
    addLog("Voice engine successfully offline.", "info");
  };

  // Establish connection to fullstack bridge and initialize audio pipelines
  const connect = async () => {
    try {
      setState("connecting");
      setErrorMsg("");
      addLog("Initializing microphone and audio pipeline...", "info");

      // 1. Initialize microphone and audio contexts immediately within user gesture
      try {
        await initAudioPipelines();
      } catch (micErr: any) {
        console.error("Microphone access error:", micErr);
        setErrorMsg("Microphone permission is required to talk with Ada. Please grant access and try again.");
        setState("error");
        addLog("Microphone access denied or unavailable.", "error");
        return;
      }

      addLog("Connecting to server bridge with multimodal engine...", "info");

      // 2. Preserve search params so auth tokens in iframes are retained
      const searchParams = new URLSearchParams(window.location.search);
      searchParams.set("userId", "default_user");
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws/live?${searchParams.toString()}`;
      
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        addLog("Bridge online. Handshaking with Gemini Live multimodal brain...", "success");
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === "connected") {
            const count = msg.memoryCount ?? 0;
            setMemoryCount(count);
            addLog(`Ada session ready! Armed with eyes, hands & ${count} personal memories.`, "success");
            setState("listening");
          } else if (msg.type === "memoryStored") {
            setMemoryCount(prev => prev + 1);
            refreshMemoryCount();
            addLog(`🧠 Memorized [${msg.memory?.category || 'fact'}]: ${msg.memory?.keyPhrase}`, "tool");
            showMemoryToast("Memory Formed", msg.memory?.keyPhrase || "New fact remembered");
          } else if (msg.type === "memoryUpdated") {
            refreshMemoryCount();
            addLog(`🔄 Updated memory: ${msg.memory?.keyPhrase}`, "tool");
            showMemoryToast("Memory Updated", msg.memory?.keyPhrase || "Fact evolved");
          } else if (msg.type === "memoryForgotten") {
            setMemoryCount(prev => Math.max(0, prev - (msg.count || 1)));
            refreshMemoryCount();
            addLog(`🗑️ Erased memory matching: ${msg.query}`, "tool");
            showMemoryToast("Memory Erased", msg.query || "Fact forgotten");
          } else if (msg.type === "memoryRecalled") {
            addLog(`🔍 Deep Recall: Searched memories for "${msg.query}"`, "tool");
          } else if (msg.type === "requestVision") {
            addLog(`👁️ Ada requested visual context: ${msg.source} ("${msg.reason || 'inspection'}")`, "tool");
            if (msg.source === "screen") {
              startScreenSharing();
            } else if (msg.source === "camera") {
              startCamera();
            }
          } else if (msg.type === "stopVision") {
            if (msg.source === "screen" || msg.source === "all") stopScreenSharing();
            if (msg.source === "camera" || msg.source === "all") stopCamera();
          } else if (msg.type === "browserAgentActivity") {
            const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
            setBrowserAgentState(prev => ({
              ...prev,
              status: msg.status || prev.status,
              activeUrl: msg.url || prev.activeUrl,
              title: msg.title || prev.title,
              screenshot: msg.screenshot || prev.screenshot,
              actionLog: [
                {
                  time: timeStr,
                  action: msg.action || "Browser Action",
                  details: msg.details,
                  success: msg.status === "completed"
                },
                ...prev.actionLog.slice(0, 19)
              ]
            }));

            addLog(`🤖 Browser Agent [${msg.action || 'task'}]: ${msg.details || msg.status}`, "tool");
          } else if (msg.type === "visualAnalysisCompleted") {
            addLog(`👁️ Visual Analysis completed on ${msg.source}`, "tool");
          } else if (msg.type === "audio" && msg.audio) {
            setState((prev) => {
              if (prev !== "speaking" && prev !== "error" && prev !== "disconnected") {
                return "speaking";
              }
              return prev;
            });
            handleAudioResponse(msg.audio);
          } else if (msg.type === "interrupted") {
            addLog("Interruption detected! Smoothly clearing playback buffers.", "warning");
            
            if (outputGainRef.current && outputCtxRef.current && outputCtxRef.current.state !== "closed") {
              const now = outputCtxRef.current.currentTime;
              outputGainRef.current.gain.cancelScheduledValues(now);
              outputGainRef.current.gain.setValueAtTime(outputGainRef.current.gain.value, now);
              outputGainRef.current.gain.linearRampToValueAtTime(0, now + 0.015);
            }

            setTimeout(() => {
              activeSourcesRef.current.forEach((src) => {
                try {
                  src.stop();
                } catch (err) {}
              });
              activeSourcesRef.current = [];
              nextStartTimeRef.current = 0;

              if (outputGainRef.current && outputCtxRef.current && outputCtxRef.current.state !== "closed") {
                const now = outputCtxRef.current.currentTime;
                outputGainRef.current.gain.cancelScheduledValues(now);
                outputGainRef.current.gain.setValueAtTime(1, now);
              }
            }, 20);
            
            setState("listening");
          } else if (msg.type === "toolCall" && msg.functionCalls) {
            const fc = msg.functionCalls[0];
            if (fc) {
              addLog(`Ada triggered client tool: ${fc.name}`, "tool");
              setActiveTool({
                id: fc.id,
                name: fc.name,
                args: fc.args || {},
              });
            }
          } else if (msg.type === "sessionClosed") {
            addLog("Session completed by server.", "warning");
            disconnect();
          } else if (msg.type === "error") {
            addLog(`Error: ${msg.message}`, "error");
            setErrorMsg(msg.message);
            setState("error");
            disconnect();
          }
        } catch (err) {
          console.error("Error parsing message from bridge:", err);
        }
      };

      ws.onerror = (err) => {
        console.error("WebSocket Error:", err);
        addLog("Bridge connection issue detected.", "warning");
      };

      ws.onclose = (event) => {
        addLog(`Server bridge closed (code: ${event.code}).`, event.wasClean ? "info" : "warning");
        if (!event.wasClean && state !== "disconnected") {
          setErrorMsg((prev) => prev || "Connection to Ada was closed. Click power to reconnect.");
          setState("error");
        }
        disconnect();
      };

    } catch (err: any) {
      console.error("Connection Error:", err);
      setErrorMsg(err.message || "An unexpected error occurred.");
      setState("error");
      disconnect();
    }
  };

  // Initialize both input mic and response speaker audio context nodes
  const initAudioPipelines = async () => {
    addLog("Requesting microphone permissions...", "info");
    
    // 1. Microphone Input Context (16kHz for Gemini Live)
    const inputCtx = new AudioContext({ sampleRate: 16000 });
    audioCtxRef.current = inputCtx;

    // 2. Output Speaker Context (24kHz for Gemini Live responses)
    const outputCtx = new AudioContext({ sampleRate: 24000 });
    outputCtxRef.current = outputCtx;

    // Build the master output graph ONCE: outputGain -> outputAnalyser -> destination
    const outputGain = outputCtx.createGain();
    outputGain.gain.value = 1.0;
    outputGainRef.current = outputGain;

    const outputAnalyser = outputCtx.createAnalyser();
    outputAnalyser.fftSize = 512;
    outputAnalyserRef.current = outputAnalyser;

    outputGain.connect(outputAnalyser);
    outputAnalyser.connect(outputCtx.destination);

    // 3. User Microphone capture with hardware AEC/noise cancellation & selected device
    const audioConstraints: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1
    };
    if (selectedAudioDeviceId) {
      audioConstraints.deviceId = { exact: selectedAudioDeviceId };
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
    } catch (deviceErr) {
      console.warn("Selected microphone unavailable, falling back to system default:", deviceErr);
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1
        }
      });
    }
    micStreamRef.current = stream;

    // Refresh device list now that mic permission is granted (to reveal device labels)
    loadAudioInputDevices();

    const inputAnalyser = inputCtx.createAnalyser();
    inputAnalyser.fftSize = 512;
    inputAnalyserRef.current = inputAnalyser;

    const source = inputCtx.createMediaStreamSource(stream);
    source.connect(inputAnalyser);

    const processor = inputCtx.createScriptProcessor(2048, 1, 1);
    processorRef.current = processor;

    processor.onaudioprocess = (e) => {
      // Zero out the output buffer to completely prevent raw mic audio from playing through speakers
      const outputBuffer = e.outputBuffer.getChannelData(0);
      outputBuffer.fill(0);

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        const float32Data = e.inputBuffer.getChannelData(0);
        const pcm16Data = floatTo16BitPCM(float32Data);
        const base64Audio = arrayBufferToBase64(pcm16Data.buffer);

        wsRef.current.send(JSON.stringify({
          type: "audio",
          audio: base64Audio
        }));
      }
    };

    // Keep processor running without echoing microphone audio into speakers (eliminates user speech clicking/feedback)
    const muteNode = inputCtx.createGain();
    muteNode.gain.value = 0;
    inputMuteNodeRef.current = muteNode;

    source.connect(processor);
    processor.connect(muteNode);
    muteNode.connect(inputCtx.destination);
  };

  // Process incoming 24kHz raw PCM from Gemini Live with jitter cushion and boundary smoothing
  const handleAudioResponse = (base64Data: string) => {
    if (!outputCtxRef.current || outputCtxRef.current.state === "closed" || !outputGainRef.current) return;

    try {
      const arrayBuffer = base64ToArrayBuffer(base64Data);
      const float32Data = pcm16ToFloat32(new Int16Array(arrayBuffer));

      // Micro-fade chunk boundaries (first and last ~1.5ms samples) to eliminate DC discontinuity clicks between chunks
      const fadeSamples = Math.min(36, Math.floor(float32Data.length / 4));
      for (let i = 0; i < fadeSamples; i++) {
        const factor = 0.5 * (1 - Math.cos((Math.PI * i) / fadeSamples)); // Smooth Hann half-window
        float32Data[i] *= factor;
        float32Data[float32Data.length - 1 - i] *= factor;
      }

      const audioBuffer = outputCtxRef.current.createBuffer(1, float32Data.length, 24000);
      audioBuffer.getChannelData(0).set(float32Data);

      const source = outputCtxRef.current.createBufferSource();
      source.buffer = audioBuffer;

      // Connect solely to master output gain (already routed to analyser and destination)
      source.connect(outputGainRef.current);

      const currentTime = outputCtxRef.current.currentTime;
      
      // Jitter buffer cushion: when playback starts from idle or buffer underflow,
      // give a 50ms buffer lead time so network packet variations never cause dead-silence stutter clicks ("tut tut")
      let startTime: number;
      if (nextStartTimeRef.current < currentTime + 0.005) {
        startTime = currentTime + 0.05; // 50ms smooth lookahead cushion
      } else {
        startTime = nextStartTimeRef.current;
      }

      source.start(startTime);
      nextStartTimeRef.current = startTime + audioBuffer.duration;

      activeSourcesRef.current.push(source);

      source.onended = () => {
        activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
        if (activeSourcesRef.current.length === 0) {
          setState((current) => {
            if (current === "speaking") {
              return "listening";
            }
            return current;
          });
        }
      };

    } catch (err) {
      console.error("Error decoding response audio:", err);
    }
  };

  const handleToolComplete = (id: string, name: string, output: any) => {
    addLog(`Tool call [${name}] completed. Return sent to Ada.`, "success");
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: "toolResponse",
        id,
        name,
        response: { output }
      }));
    }
    
    setTimeout(() => {
      setActiveTool(null);
    }, 1500);
  };

  const activeAnalyser = state === "speaking" ? outputAnalyserRef.current : inputAnalyserRef.current;

  const toggleConnection = () => {
    if (state === "disconnected" || state === "error") {
      connect();
    } else {
      disconnect();
    }
  };

  return (
    <div 
      className={`min-h-screen flex flex-col items-center justify-between p-4 md:p-6 overflow-hidden relative font-sans select-none transition-colors duration-500 ${
        theme === "light-glass"
          ? "bg-gradient-to-br from-[#f8fafc] via-[#edf2f7] to-[#e2e8f0] text-slate-800"
          : theme === "high-contrast"
          ? "bg-black text-white"
          : "bg-[#020408] text-slate-300"
      }`}
      id="ada-app-viewport"
    >
      {/* Background radial gradient mesh */}
      {theme === "light-glass" ? (
        <>
          <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] bg-blue-300/25 rounded-full blur-[140px] pointer-events-none" />
          <div className="absolute bottom-[-10%] right-[-5%] w-[700px] h-[700px] bg-purple-300/20 rounded-full blur-[160px] pointer-events-none" />
          <div className="absolute top-[35%] right-[15%] w-[450px] h-[450px] bg-sky-200/30 rounded-full blur-[140px] pointer-events-none" />
        </>
      ) : theme === "high-contrast" ? (
        <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] bg-blue-950/20 rounded-full blur-[140px] pointer-events-none" />
      ) : (
        <>
          <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] bg-indigo-900/20 rounded-full blur-[140px] pointer-events-none" />
          <div className="absolute bottom-[-10%] right-[-5%] w-[700px] h-[700px] bg-fuchsia-900/10 rounded-full blur-[160px] pointer-events-none" />
        </>
      )}

      {/* Floating Memory Formation Notification Toast */}
      {memoryToast && (
        <div className={`fixed top-5 z-50 animate-bounce flex items-center gap-3 px-5 py-2.5 rounded-2xl shadow-2xl backdrop-blur-2xl border ${
          theme === "light-glass"
            ? "bg-white/95 border-indigo-200 text-slate-800 shadow-[0_10px_40px_rgba(99,102,241,0.2)]"
            : theme === "high-contrast"
            ? "bg-black border-2 border-white text-white shadow-[0_0_40px_rgba(255,255,255,0.4)]"
            : "bg-[#0e1424]/95 border-indigo-400/50 text-white shadow-[0_0_50px_rgba(99,102,241,0.4)]"
        }`}>
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
            theme === "light-glass" ? "bg-indigo-50 border border-indigo-200 text-indigo-600" : "bg-indigo-500/20 border border-indigo-500/40 text-indigo-300"
          }`}>
            <Brain className="w-4 h-4 animate-pulse" />
          </div>
          <div className="flex flex-col">
            <span className={`text-[10px] uppercase font-mono tracking-wider font-bold flex items-center gap-1 ${
              theme === "light-glass" ? "text-indigo-600" : theme === "high-contrast" ? "text-yellow-300" : "text-indigo-300"
            }`}>
              <Sparkles className="w-3 h-3 text-fuchsia-400" /> {memoryToast.action}
            </span>
            <span className={`text-xs font-semibold max-w-[260px] truncate ${theme === "light-glass" ? "text-slate-900" : "text-white"}`}>
              {memoryToast.title}
            </span>
          </div>
        </div>
      )}

      {/* Futuristic Header with Multimodal Vision, Browser Controls & Theme Toggle */}
      <header className="w-full max-w-4xl flex items-center justify-between z-10 gap-3" id="ada-app-header">
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative">
            <div className={`w-10 h-10 rounded-xl font-display font-bold tracking-wider flex items-center justify-center transition-all ${
              theme === "light-glass"
                ? "bg-white/85 border border-slate-300/80 text-indigo-700 shadow-[0_4px_16px_rgba(99,102,241,0.12)]"
                : theme === "high-contrast"
                ? "bg-black border-2 border-white text-white font-extrabold"
                : "bg-indigo-500/10 border border-indigo-500/20 text-white shadow-[0_0_20px_rgba(99,102,241,0.15)]"
            }`}>
              A
            </div>
            {state !== "disconnected" && (
              <span className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 ${
                theme === "light-glass" ? "border-white" : "border-[#020408]"
              } ${
                state === "speaking" ? "bg-fuchsia-500 animate-pulse" : "bg-emerald-500 animate-ping"
              }`} />
            )}
          </div>
          <div className="flex flex-col">
            <span className={`text-xl font-bold tracking-[0.2em] font-display ${
              theme === "light-glass" ? "text-slate-900" : "text-white"
            }`}>ADA</span>
            <span className={`text-[9px] uppercase tracking-widest font-semibold ${
              theme === "light-glass" ? "text-indigo-600 font-bold" : theme === "high-contrast" ? "text-yellow-300 font-bold" : "text-indigo-400"
            }`}>Autonomous Multimodal Agent</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap justify-end" id="header-status-indicator">
          {/* Theme Selector Toggle (Deep Space / Light Glass / High Contrast) */}
          <div 
            className={`flex items-center p-1 rounded-xl border transition-all ${
              theme === "light-glass"
                ? "bg-white/80 border-slate-200/90 shadow-sm"
                : theme === "high-contrast"
                ? "bg-black border-2 border-white text-white"
                : "bg-white/5 border-white/10"
            }`}
            id="ada-theme-toggle"
            role="group"
            aria-label="Theme selector"
          >
            <button
              onClick={() => setTheme("deep-space")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                theme === "deep-space"
                  ? "bg-indigo-600 text-white shadow-[0_0_12px_rgba(99,102,241,0.4)] font-semibold"
                  : "text-slate-400 hover:text-white"
              }`}
              title="Deep Space (Cosmic Dark Theme)"
            >
              <Moon className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Deep Space</span>
            </button>
            <button
              onClick={() => setTheme("light-glass")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                theme === "light-glass"
                  ? "bg-white text-slate-900 shadow-sm font-semibold border border-slate-200/80"
                  : theme === "high-contrast"
                  ? "text-zinc-400 hover:text-white"
                  : "text-slate-400 hover:text-white"
              }`}
              title="Light Glass (Crystal Light Mode)"
            >
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden md:inline">Light Glass</span>
            </button>
            <button
              onClick={() => setTheme("high-contrast")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                theme === "high-contrast"
                  ? "bg-yellow-400 text-black shadow-sm font-black"
                  : "text-slate-400 hover:text-white"
              }`}
              title="High Contrast (Accessibility Theme)"
            >
              <Contrast className="w-3.5 h-3.5" />
              <span className="hidden md:inline">High Contrast</span>
            </button>
          </div>

          {/* Screen Share Button */}
          <button
            onClick={toggleScreenSharing}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
              isScreenSharing
                ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.3)] animate-pulse"
                : theme === "light-glass"
                ? "bg-white/80 hover:bg-white border-slate-200/90 text-slate-700 hover:text-slate-950 shadow-sm"
                : theme === "high-contrast"
                ? "bg-black hover:bg-zinc-900 border-2 border-white text-white font-bold"
                : "bg-white/5 hover:bg-white/10 border-white/10 text-slate-300 hover:text-white"
            }`}
            title={isScreenSharing ? "Stop sharing screen" : "Share your screen with Ada"}
          >
            {isScreenSharing ? <MonitorOff className="w-3.5 h-3.5" /> : <Monitor className={`w-3.5 h-3.5 ${theme === "light-glass" ? "text-emerald-600" : "text-emerald-400"}`} />}
            <span className="hidden sm:inline">{isScreenSharing ? "Screen Active" : "Screen"}</span>
          </button>

          {/* Camera Button */}
          <button
            onClick={toggleCamera}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
              cameraStream
                ? "bg-fuchsia-500/20 border-fuchsia-500/40 text-fuchsia-400 shadow-[0_0_20px_rgba(217,70,239,0.3)] animate-pulse"
                : theme === "light-glass"
                ? "bg-white/80 hover:bg-white border-slate-200/90 text-slate-700 hover:text-slate-950 shadow-sm"
                : theme === "high-contrast"
                ? "bg-black hover:bg-zinc-900 border-2 border-white text-white font-bold"
                : "bg-white/5 hover:bg-white/10 border-white/10 text-slate-300 hover:text-white"
            }`}
            title={cameraStream ? "Turn off camera" : "Activate camera for Ada"}
          >
            {cameraStream ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className={`w-3.5 h-3.5 ${theme === "light-glass" ? "text-fuchsia-600" : "text-fuchsia-400"}`} />}
            <span className="hidden sm:inline">{cameraStream ? "Camera Active" : "Camera"}</span>
          </button>

          {/* Browser Agent Inspector Button */}
          <button
            onClick={() => setBrowserAgentState(prev => ({ ...prev, isOpen: true }))}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
              browserAgentState.status === "running"
                ? "bg-amber-500/20 border-amber-500/40 text-amber-400 animate-pulse shadow-[0_0_20px_rgba(245,158,11,0.3)]"
                : theme === "light-glass"
                ? "bg-white/80 hover:bg-white border-slate-200/90 text-slate-700 hover:text-slate-950 shadow-sm"
                : theme === "high-contrast"
                ? "bg-black hover:bg-zinc-900 border-2 border-white text-white font-bold"
                : "bg-white/5 hover:bg-white/10 border-white/10 text-slate-300 hover:text-white"
            }`}
            title="Inspect Ada's autonomous browser agent"
          >
            <Globe className={`w-3.5 h-3.5 ${theme === "light-glass" ? "text-indigo-600" : "text-indigo-400"}`} />
            <span className="hidden lg:inline">Browser</span>
            {browserAgentState.status === "running" && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            )}
          </button>

          {/* Memory Vault Button */}
          <button
            onClick={() => setMemoryVaultOpen(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all group cursor-pointer ${
              theme === "light-glass"
                ? "bg-white/80 hover:bg-white text-indigo-700 border-slate-200/90 shadow-sm"
                : theme === "high-contrast"
                ? "bg-black hover:bg-zinc-900 border-2 border-white text-white font-bold"
                : "bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border-indigo-500/20 shadow-sm hover:shadow-indigo-500/20"
            }`}
            title="Open Ada's Memory Vault"
          >
            <Brain className="w-3.5 h-3.5 text-indigo-400 group-hover:scale-110 transition-transform" />
            <span className="hidden sm:inline">Memory</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold border ${
              theme === "light-glass"
                ? "bg-indigo-100 text-indigo-800 border-indigo-200"
                : theme === "high-contrast"
                ? "bg-white text-black border-white"
                : "bg-indigo-500/20 text-indigo-200 border-indigo-500/30"
            }`}>
              {memoryCount}
            </span>
          </button>

          {/* Settings / Microphone Input Device Menu */}
          <div className="relative" ref={settingsMenuRef} id="ada-header-settings">
            <button
              onClick={() => {
                setIsSettingsOpen(prev => !prev);
                loadAudioInputDevices();
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                isSettingsOpen
                  ? theme === "light-glass"
                    ? "bg-indigo-50 border-indigo-300 text-indigo-700 shadow-sm"
                    : theme === "high-contrast"
                    ? "bg-white text-black border-2 border-white font-bold"
                    : "bg-indigo-500/20 border-indigo-500/40 text-indigo-300 shadow-[0_0_15px_rgba(99,102,241,0.25)]"
                  : theme === "light-glass"
                  ? "bg-white/80 hover:bg-white border-slate-200/90 text-slate-700 hover:text-slate-950 shadow-sm"
                  : theme === "high-contrast"
                  ? "bg-black hover:bg-zinc-900 border-2 border-white text-white font-bold"
                  : "bg-white/5 hover:bg-white/10 border-white/10 text-slate-300 hover:text-white"
              }`}
              title="Select microphone input device"
              aria-label="Audio Input Settings"
              aria-expanded={isSettingsOpen}
            >
              <Settings className={`w-3.5 h-3.5 transition-transform duration-300 ${isSettingsOpen ? "rotate-90 text-indigo-400" : theme === "light-glass" ? "text-indigo-600" : "text-indigo-400"}`} />
              <span className="hidden sm:inline">Settings</span>
            </button>

            {/* Dropdown Menu */}
            <AnimatePresence>
              {isSettingsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className={`absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl p-4 shadow-2xl backdrop-blur-2xl border z-50 select-none ${
                    theme === "light-glass"
                      ? "bg-white/95 border-slate-200/90 text-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.12)]"
                      : theme === "high-contrast"
                      ? "bg-black border-2 border-white text-white shadow-[0_0_30px_rgba(255,255,255,0.25)]"
                      : "bg-[#0b0f19]/95 border-white/10 text-slate-200 shadow-[0_25px_60px_rgba(0,0,0,0.7)]"
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
                    <div className="flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-indigo-400" />
                      <span className="text-xs font-bold uppercase tracking-wider">Audio Settings</span>
                    </div>
                    <button
                      onClick={loadAudioInputDevices}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        theme === "light-glass"
                          ? "hover:bg-slate-100 text-slate-500"
                          : "hover:bg-white/10 text-slate-400 hover:text-white"
                      }`}
                      title="Refresh microphone devices"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingDevices ? "animate-spin text-indigo-400" : ""}`} />
                    </button>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 mb-1">
                      <span className="flex items-center gap-1.5">
                        <Mic className="w-3 h-3 text-emerald-400" /> Input Microphone
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {audioInputDevices.length > 0 ? `${audioInputDevices.length} available` : "System"}
                      </span>
                    </div>

                    {/* Device list */}
                    <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
                      {/* System Default option */}
                      <button
                        onClick={() => handleSelectAudioDevice("")}
                        className={`w-full text-left p-2.5 rounded-xl border text-xs flex items-center justify-between transition-all cursor-pointer ${
                          selectedAudioDeviceId === ""
                            ? theme === "light-glass"
                              ? "bg-indigo-50 border-indigo-300 text-indigo-900 font-medium"
                              : theme === "high-contrast"
                              ? "bg-white text-black font-bold border-white"
                              : "bg-indigo-500/20 border-indigo-500/40 text-white font-medium"
                            : theme === "light-glass"
                            ? "bg-slate-50 hover:bg-slate-100 border-slate-200/80 text-slate-700"
                            : theme === "high-contrast"
                            ? "bg-black border border-white/30 text-zinc-300 hover:border-white"
                            : "bg-white/[0.03] hover:bg-white/[0.07] border-white/5 text-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate pr-2">
                          <Mic className="w-3.5 h-3.5 flex-shrink-0 text-slate-400" />
                          <div className="flex flex-col truncate">
                            <span className="truncate font-medium">System Default</span>
                            <span className="text-[10px] text-slate-400">Default audio input</span>
                          </div>
                        </div>
                        {selectedAudioDeviceId === "" && (
                          <Check className={`w-4 h-4 flex-shrink-0 ${theme === "high-contrast" ? "text-black" : "text-emerald-400"}`} />
                        )}
                      </button>

                      {/* Enumerated Devices */}
                      {audioInputDevices.map((device, index) => {
                        const isSelected = selectedAudioDeviceId === device.deviceId;
                        const deviceName = device.label || `Microphone ${index + 1} (${device.deviceId.slice(0, 8)}...)`;
                        
                        return (
                          <button
                            key={device.deviceId || index}
                            onClick={() => handleSelectAudioDevice(device.deviceId)}
                            className={`w-full text-left p-2.5 rounded-xl border text-xs flex items-center justify-between transition-all cursor-pointer ${
                              isSelected
                                ? theme === "light-glass"
                                  ? "bg-indigo-50 border-indigo-300 text-indigo-900 font-medium"
                                  : theme === "high-contrast"
                                  ? "bg-white text-black font-bold border-white"
                                  : "bg-indigo-500/20 border-indigo-500/40 text-white font-medium"
                                : theme === "light-glass"
                                ? "bg-slate-50 hover:bg-slate-100 border-slate-200/80 text-slate-700"
                                : theme === "high-contrast"
                                ? "bg-black border border-white/30 text-zinc-300 hover:border-white"
                                : "bg-white/[0.03] hover:bg-white/[0.07] border-white/5 text-slate-300"
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate pr-2">
                              <Mic className={`w-3.5 h-3.5 flex-shrink-0 ${isSelected ? "text-emerald-400" : "text-slate-400"}`} />
                              <div className="flex flex-col truncate">
                                <span className="truncate font-medium" title={deviceName}>{deviceName}</span>
                                <span className="text-[9px] font-mono text-slate-500 truncate">ID: {device.deviceId ? device.deviceId.slice(0, 12) + "..." : "default"}</span>
                              </div>
                            </div>
                            {isSelected && (
                              <Check className={`w-4 h-4 flex-shrink-0 ${theme === "high-contrast" ? "text-black" : "text-emerald-400"}`} />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2 pt-2 border-t border-white/10 flex flex-col gap-1">
                      <span className={`text-[10px] leading-tight ${theme === "light-glass" ? "text-slate-500" : "text-slate-400"}`}>
                        {state !== "disconnected" 
                          ? "⚡ Changing microphones hot-swaps your live audio pipeline."
                          : "Selected microphone will be used when initializing the audio pipeline."}
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Connection status badge */}
          <div className="flex items-center gap-2">
            {state === "disconnected" && (
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-medium border ${
                theme === "light-glass"
                  ? "bg-slate-200/70 text-slate-700 border-slate-300"
                  : theme === "high-contrast"
                  ? "bg-black text-white border border-white/60 font-bold"
                  : "bg-slate-900 text-gray-400 border border-white/5"
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-slate-500" /> Offline
              </span>
            )}
            {state === "connecting" && (
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-medium border ${
                theme === "light-glass"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-yellow-500/10 text-yellow-300 border border-yellow-500/20"
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" /> Connecting
              </span>
            )}
            {state === "listening" && (
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-medium border ${
                theme === "light-glass"
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" /> Listening
              </span>
            )}
            {state === "speaking" && (
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-medium border ${
                theme === "light-glass"
                  ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                  : "bg-indigo-500/10 text-indigo-300 border border-indigo-500/20"
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" /> Speaking
              </span>
            )}
            {state === "error" && (
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-medium border ${
                theme === "light-glass"
                  ? "bg-red-50 text-red-800 border-red-200"
                  : "bg-red-500/10 text-red-300 border border-red-500/20"
              }`}>
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" /> Error
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Central Visualizer and Action Stage */}
      <main className="w-full max-w-md flex-1 flex flex-col items-center justify-center my-6 z-10" id="ada-main-stage">
        {/* Multimodal Active Status Banner with Framer Motion transitions */}
        <motion.div
          layout
          id="system-status-banner"
          initial={{ opacity: 0, y: -10, scale: 0.96 }}
          animate={{
            opacity: 1,
            y: 0,
            scale: state === "speaking" ? 1.03 : state === "listening" ? 1.02 : 1,
            boxShadow:
              state === "speaking"
                ? "0 0 30px rgba(217, 70, 239, 0.25)"
                : state === "listening"
                ? "0 0 30px rgba(16, 185, 129, 0.25)"
                : state === "connecting"
                ? "0 0 25px rgba(234, 179, 8, 0.2)"
                : theme === "light-glass"
                ? "0 4px 24px rgba(0, 0, 0, 0.06)"
                : "0 0 20px rgba(99, 102, 241, 0.08)",
          }}
          transition={{
            layout: { type: "spring", stiffness: 300, damping: 28 },
            opacity: { duration: 0.25 },
            scale: { type: "spring", stiffness: 350, damping: 22 },
            boxShadow: { duration: 0.35 }
          }}
          className={`mb-6 px-5 py-2.5 backdrop-blur-xl rounded-2xl flex items-center gap-3 border transition-colors duration-300 ${
            state === "speaking"
              ? theme === "light-glass"
                ? "bg-fuchsia-50/80 border-fuchsia-300/80 text-fuchsia-900"
                : "bg-fuchsia-500/15 border-fuchsia-500/35 text-fuchsia-200"
              : state === "listening"
              ? theme === "light-glass"
                ? "bg-emerald-50/80 border-emerald-300/80 text-emerald-900"
                : "bg-emerald-500/15 border-emerald-500/35 text-emerald-200"
              : state === "connecting"
              ? theme === "light-glass"
                ? "bg-amber-50/80 border-amber-300/80 text-amber-900"
                : "bg-yellow-500/15 border-yellow-500/35 text-yellow-200"
              : theme === "light-glass"
              ? "bg-white/70 border-white/90 text-slate-800"
              : theme === "high-contrast"
              ? "bg-black border-2 border-white text-yellow-300"
              : "bg-indigo-500/10 border-indigo-500/20 text-indigo-200"
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${state}-${isScreenSharing}-${Boolean(cameraStream)}`}
              initial={{ opacity: 0, y: 5, filter: "blur(3px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -5, filter: "blur(3px)" }}
              transition={{ duration: 0.22, ease: "easeInOut" }}
              className="flex items-center gap-2.5"
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  state === "speaking" ? "bg-fuchsia-400" : state === "listening" ? "bg-emerald-400" : state === "connecting" ? "bg-yellow-400" : "bg-slate-400"
                }`} />
                <span className={`relative inline-flex rounded-full h-2 w-2 ${
                  state === "speaking" ? "bg-fuchsia-500" : state === "listening" ? "bg-emerald-500" : state === "connecting" ? "bg-yellow-500" : "bg-slate-500"
                }`} />
              </span>

              <span className={`text-xs font-semibold uppercase tracking-wider ${
                state === "speaking"
                  ? theme === "light-glass" ? "text-fuchsia-900 font-bold" : "text-fuchsia-200"
                  : state === "listening"
                  ? theme === "light-glass" ? "text-emerald-900 font-bold" : "text-emerald-200"
                  : theme === "light-glass" 
                  ? "text-slate-800 font-bold" 
                  : theme === "high-contrast" 
                  ? "text-yellow-300 font-bold" 
                  : "text-indigo-200"
              }`}>
                {state === "disconnected" && "System Idle: Offline"}
                {state === "connecting" && "Multimodal Sync: Waking Ada..."}
                {state === "listening" && (
                  isScreenSharing || cameraStream 
                    ? "Ada is listening & watching live" 
                    : "System Active: Awaiting input"
                )}
                {state === "speaking" && "System Active: Ada is speaking"}
                {state === "error" && "System Alert: Engine Issue"}
              </span>
            </motion.div>
          </AnimatePresence>

          <AnimatePresence>
            {(isScreenSharing || cameraStream) && (
              <motion.span
                initial={{ opacity: 0, scale: 0.8, x: -4 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.8, x: -4 }}
                transition={{ duration: 0.2 }}
                className={`text-[10px] font-mono flex items-center gap-1 font-bold ${
                  theme === "light-glass" ? "text-emerald-700" : "text-emerald-400"
                }`}
              >
                <Eye className="w-3 h-3" /> Live Vision
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>

        <div className="text-center mb-6" id="ada-status-prompt">
          <p className={`text-xs font-mono font-semibold tracking-widest uppercase mb-1 flex items-center justify-center gap-1.5 ${
            theme === "light-glass" ? "text-indigo-600 font-bold" : theme === "high-contrast" ? "text-yellow-300 font-bold" : "text-indigo-400"
          }`}>
            <Sparkles className="w-3.5 h-3.5" /> Multimodal AI Agent
          </p>
          <h2 className={`text-2xl font-bold font-display tracking-tight ${
            theme === "light-glass" ? "text-slate-900" : "text-white"
          }`}>
            {state === "disconnected" && "Wake Ada to Begin"}
            {state === "connecting" && "Ada is waking up..."}
            {state === "listening" && (
              isScreenSharing 
                ? "I'm viewing your screen" 
                : cameraStream 
                ? "I can see your camera" 
                : "I'm listening..."
            )}
            {state === "speaking" && "Ada is speaking"}
            {state === "error" && "Engine Alert"}
          </h2>
          <p className={`text-sm mt-1 max-w-[300px] mx-auto leading-relaxed ${
            theme === "light-glass" ? "text-slate-600 font-normal" : theme === "high-contrast" ? "text-white font-medium" : "text-gray-400"
          }`}>
            {state === "disconnected" && "Talk naturally with Ada. She can browse the web, play videos, see your screen, and control tasks."}
            {state === "connecting" && "Bridging real-time microphone & vision streams to Gemini Live."}
            {state === "listening" && "Ask Ada to browse, play a YouTube song, check an error, or inspect an object."}
            {state === "speaking" && "Listen to Ada's real-time multimodal response."}
            {state === "error" && "An issue occurred. Click power to retry."}
          </p>
        </div>

        {/* Visualizer Frame with Multimodal Ring Accents */}
        <div className="relative w-72 h-72 md:w-80 md:h-80 flex items-center justify-center my-2" id="visualizer-frame">
          <div className={`absolute w-[500px] h-[500px] rounded-full pointer-events-none scale-75 md:scale-100 transition-all duration-700 ${
            isScreenSharing 
              ? "border border-emerald-500/20" 
              : cameraStream 
              ? "border border-fuchsia-500/20" 
              : theme === "light-glass" 
              ? "border border-slate-300/40" 
              : theme === "high-contrast" 
              ? "border-2 border-white/20" 
              : "border border-white/5"
          }`} />
          <div className={`absolute w-[400px] h-[400px] rounded-full pointer-events-none scale-75 md:scale-100 transition-all duration-700 ${
            isScreenSharing 
              ? "border border-emerald-500/30 shadow-[0_0_40px_rgba(16,185,129,0.1)]" 
              : cameraStream 
              ? "border border-fuchsia-500/30 shadow-[0_0_40px_rgba(217,70,239,0.1)]" 
              : theme === "light-glass" 
              ? "border border-slate-300/60 shadow-[0_0_30px_rgba(99,102,241,0.06)]" 
              : theme === "high-contrast" 
              ? "border-2 border-white/30" 
              : "border border-white/10"
          }`} />
          
          <div className={`w-72 h-72 rounded-full backdrop-blur-3xl flex items-center justify-center overflow-hidden relative transition-all duration-500 ${
            theme === "light-glass"
              ? "bg-gradient-to-br from-white/95 via-indigo-50/70 to-purple-50/50 border-2 border-white shadow-[0_20px_50px_rgba(99,102,241,0.12),inset_0_2px_4px_rgba(255,255,255,1)]"
              : theme === "high-contrast"
              ? "bg-black border-2 border-white shadow-[0_0_50px_rgba(255,255,255,0.2)]"
              : "bg-gradient-to-br from-indigo-500/20 via-purple-500/10 to-transparent border border-white/20 shadow-[0_0_120px_rgba(99,102,241,0.25)]"
          }`}>
            <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/10 via-transparent to-fuchsia-500/10 pointer-events-none" />
            <div className={`w-40 h-40 rounded-full blur-3xl absolute pointer-events-none ${theme === "light-glass" ? "bg-indigo-300/10" : "bg-white/5"}`} />
            <div className="z-10 w-full h-full">
              <AdaVisualizer state={state} analyser={activeAnalyser} theme={theme} />
            </div>
          </div>

          {/* Multimodal Quick State cards on large screens */}
          <div className={`absolute -right-32 xl:-right-40 hidden lg:flex flex-col gap-2 p-4 rounded-2xl select-none shadow-xl transition-all duration-300 animate-float backdrop-blur-md w-36 border ${
            theme === "light-glass"
              ? "bg-white/70 border-white/90 text-slate-800 shadow-[0_8px_30px_rgba(0,0,0,0.05)]"
              : theme === "high-contrast"
              ? "bg-black border-2 border-white text-white"
              : "bg-white/5 border-white/10 text-slate-300"
          }`} style={{ animationDelay: "1s" }}>
            <span className={`text-[9px] uppercase tracking-widest font-semibold ${theme === "light-glass" ? "text-slate-500" : "text-slate-400"}`}>Vision Stream</span>
            <div className={`h-1 w-full rounded-full overflow-hidden ${theme === "light-glass" ? "bg-slate-200" : "bg-white/10"}`}>
              <div 
                className={`h-full transition-all duration-700 ${isScreenSharing ? "bg-emerald-400 w-full" : cameraStream ? "bg-fuchsia-400 w-full" : "bg-slate-500 w-0"}`} 
              />
            </div>
            <span className={`text-[10px] font-mono ${theme === "light-glass" ? "text-indigo-600 font-semibold" : theme === "high-contrast" ? "text-yellow-300" : "text-indigo-300"}`}>
              {isScreenSharing ? "SCREEN ACTIVE" : cameraStream ? "CAMERA ACTIVE" : "VISION IDLE"}
            </span>
          </div>

          <div className={`absolute -left-32 xl:-left-40 hidden lg:flex flex-col items-end gap-2 p-4 rounded-2xl select-none shadow-xl transition-all duration-300 animate-float backdrop-blur-md w-36 border ${
            theme === "light-glass"
              ? "bg-white/70 border-white/90 text-slate-800 shadow-[0_8px_30px_rgba(0,0,0,0.05)]"
              : theme === "high-contrast"
              ? "bg-black border-2 border-white text-white"
              : "bg-white/5 border-white/10 text-slate-300"
          }`}>
            <span className={`text-[9px] uppercase tracking-widest font-semibold ${theme === "light-glass" ? "text-slate-500" : "text-slate-400"}`}>Browser Agent</span>
            <span className={`text-xs font-semibold ${browserAgentState.status === "running" ? "text-amber-500 animate-pulse" : theme === "light-glass" ? "text-indigo-600 font-bold" : "text-indigo-300"}`}>
              {browserAgentState.status === "running" ? "Browsing..." : "Playwright Ready"}
            </span>
            <div className="flex gap-1 h-4 items-end">
              <div className="w-1 bg-indigo-500/50 rounded-full transition-all duration-300" style={{ height: state === "speaking" ? "12px" : "4px" }}></div>
              <div className="w-1 bg-indigo-500 rounded-full transition-all duration-300" style={{ height: state === "speaking" ? "18px" : "6px" }}></div>
              <div className="w-1 bg-indigo-500/30 rounded-full transition-all duration-300" style={{ height: state === "speaking" ? "10px" : "3px" }}></div>
            </div>
          </div>
        </div>

        {/* Central Controller Button */}
        <div className="mt-8 flex flex-col items-center" id="ada-central-controller">
          <button
            onClick={toggleConnection}
            className={`w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 shadow-2xl relative group ${
              state === "disconnected"
                ? theme === "light-glass"
                  ? "bg-white border-2 border-slate-300 hover:border-slate-400 text-slate-700 hover:text-slate-950 shadow-md"
                  : theme === "high-contrast"
                  ? "bg-black border-2 border-white text-white hover:bg-white hover:text-black font-bold"
                  : "bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white"
                : state === "connecting"
                ? theme === "high-contrast"
                  ? "bg-black border-2 border-yellow-300 text-yellow-300 animate-pulse font-bold"
                  : "bg-yellow-500/20 border border-yellow-500/30 text-yellow-500 animate-pulse"
                : state === "listening"
                ? theme === "light-glass"
                  ? "bg-emerald-50 border-2 border-emerald-500 text-emerald-700 shadow-[0_0_30px_rgba(16,185,129,0.3)]"
                  : theme === "high-contrast"
                  ? "bg-yellow-400 border-2 border-white text-black font-black shadow-[0_0_30px_rgba(255,255,255,0.5)]"
                  : "bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 shadow-[0_0_30px_rgba(16,185,129,0.25)]"
                : state === "speaking"
                ? theme === "light-glass"
                  ? "bg-indigo-50 border-2 border-indigo-500 text-indigo-700 shadow-[0_0_30px_rgba(99,102,241,0.3)]"
                  : theme === "high-contrast"
                  ? "bg-cyan-400 border-2 border-white text-black font-black shadow-[0_0_30px_rgba(255,255,255,0.5)]"
                  : "bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 shadow-[0_0_30px_rgba(99,102,241,0.25)]"
                : "bg-red-950 border border-red-500/30 text-red-400"
            }`}
            id="ada-trigger-button"
            aria-label="Toggle connection to Ada"
          >
            {/* Subtle multi-layer ripple animation effect when Ada is listening */}
            {state === "listening" ? (
              <>
                <span className="absolute -inset-1.5 rounded-full bg-emerald-500/20 blur-md pointer-events-none animate-pulse" />
                <span className="absolute inset-0 rounded-full border border-emerald-400/50 bg-emerald-500/10 pointer-events-none animate-ripple-1" />
                <span className="absolute inset-0 rounded-full border border-emerald-400/35 bg-emerald-500/5 pointer-events-none animate-ripple-2" />
                <span className="absolute inset-0 rounded-full border border-emerald-500/25 pointer-events-none animate-ripple-3" />
              </>
            ) : state !== "disconnected" && state !== "error" ? (
              <span className={`absolute inset-0 rounded-full border opacity-75 group-hover:scale-125 transition-transform duration-300 ${
                theme === "high-contrast" ? "border-white animate-ping" : "border-indigo-500 animate-ping"
              }`} />
            ) : null}

            {state === "disconnected" || state === "error" ? (
              <Power className="w-7 h-7" />
            ) : state === "connecting" ? (
              <Activity className="w-7 h-7 animate-pulse" />
            ) : (
              <Mic className="w-7 h-7" />
            )}
          </button>
          
          <span className={`text-[10px] font-mono tracking-wider mt-2.5 uppercase font-semibold ${
            theme === "light-glass" ? "text-slate-600 font-bold" : theme === "high-contrast" ? "text-white font-bold" : "text-slate-500"
          }`}>
            {state === "disconnected" && "Tap to wake"}
            {state === "connecting" && "Waking..."}
            {state === "listening" && "Ada is listening"}
            {state === "speaking" && "Ada is speaking"}
            {state === "error" && "Error - Click to retry"}
          </span>
        </div>

        {/* Dynamic Tool Overlay Callout */}
        {activeTool && (
          <ToolExecution toolCall={activeTool} onComplete={handleToolComplete} />
        )}
      </main>

      {/* Info Bento Grid */}
      <section className="w-full max-w-4xl z-10" id="ada-info-section">
        <GlassPanel 
          state={state} 
          logs={logs} 
          errorMessage={errorMsg} 
          memoryCount={memoryCount}
          onOpenMemoryVault={() => setMemoryVaultOpen(true)}
          theme={theme}
        />
      </section>

      {/* Dynamic Equalizer / Session Stats Footer */}
      <footer className={`w-full max-w-4xl flex flex-col gap-4 mt-6 pt-6 border-t z-10 transition-colors ${
        theme === "light-glass" ? "border-slate-300/70" : theme === "high-contrast" ? "border-white/40" : "border-white/[0.05]"
      }`} id="ada-app-footer">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <span className={`w-2 h-2 rounded-full ${theme === "light-glass" ? "bg-indigo-600" : "bg-indigo-400"} ${state !== "disconnected" ? "animate-pulse" : ""}`}></span>
            <span className={`text-xs font-bold uppercase tracking-[0.4em] ${theme === "light-glass" ? "text-slate-900" : "text-white"}`}>
              {state === "disconnected" && "Ada is Sleeping..."}
              {state === "connecting" && "Ada is waking..."}
              {state === "listening" && "Ada is Listening & Observing..."}
              {state === "speaking" && "Ada is Speaking..."}
              {state === "error" && "System Issue..."}
            </span>
          </div>
          <span className={`text-xs font-mono tracking-[0.2em] ${theme === "light-glass" ? "text-slate-600 font-semibold" : "text-slate-500"}`}>
            SESSION: {formatSessionTime(sessionSecs)}
          </span>
        </div>

        <div className="flex items-end justify-between gap-1 h-12 w-full px-2" id="live-equalizer-bars">
          <div className={`flex-1 rounded-full h-1 ${theme === "light-glass" ? "bg-slate-300" : "bg-white/5"}`}></div>
          
          {[16, 32, 48, 40, 24, 48, 40, 24, 12, 16, 32, 48, 56, 40, 48, 24, 8].map((height, idx) => {
            const isActive = state === "speaking" || state === "listening";
            const delay = `${idx * 80}ms`;
            const randomHeight = isActive ? `calc(${height}px + ${Math.sin(idx) * 8}px)` : "6px";
            
            let barColor = "bg-white/40";
            if (theme === "light-glass") {
              barColor = idx % 3 === 0 ? "bg-indigo-300" : idx % 3 === 1 ? "bg-indigo-600 shadow-[0_0_10px_rgba(99,102,241,0.4)]" : "bg-slate-400";
            } else if (theme === "high-contrast") {
              barColor = idx % 2 === 0 ? "bg-yellow-300" : "bg-cyan-300";
            } else {
              barColor = idx % 3 === 0 ? "bg-indigo-500/30" : idx % 3 === 1 ? "bg-indigo-400 shadow-[0_0_20px_#818cf8]" : "bg-white/40";
            }

            return (
              <div
                key={idx}
                className={`w-1.5 rounded-full transition-all duration-300 ${barColor}`}
                style={{ 
                  height: isActive ? randomHeight : "6px",
                  animationName: isActive ? "pulse-slow" : "none",
                  animationDuration: "1.5s",
                  animationTimingFunction: "ease-in-out",
                  animationIterationCount: "infinite",
                  animationDelay: delay
                }}
              />
            );
          })}

          <div className={`flex-1 rounded-full h-1 ${theme === "light-glass" ? "bg-slate-300" : "bg-white/5"}`}></div>
        </div>

        <div className={`text-center text-[10px] font-mono mt-2 ${theme === "light-glass" ? "text-slate-500 font-semibold" : "text-gray-600"}`}>
          Ada Multimodal AI Agent • Voice, Vision & Browser Control • Powered by Gemini Live
        </div>
      </footer>

      {/* Memory Vault Modal */}
      <MemoryVaultModal
        isOpen={memoryVaultOpen}
        onClose={() => setMemoryVaultOpen(false)}
        onMemoryMutated={refreshMemoryCount}
      />

      {/* Autonomous Browser Agent Modal */}
      <BrowserAgentModal
        state={browserAgentState}
        onClose={() => setBrowserAgentState(prev => ({ ...prev, isOpen: false }))}
      />

      {/* Live Vision Preview & PiP Window */}
      <VisionPreview
        cameraStream={cameraStream}
        isScreenSharing={isScreenSharing}
        onStopCamera={stopCamera}
        onStopScreen={stopScreenSharing}
      />
    </div>
  );
}
