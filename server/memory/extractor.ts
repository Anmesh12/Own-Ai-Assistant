import { GoogleGenAI, Type } from "@google/genai";
import { MemoryStore } from "./store.js";
import { MemoryCategory } from "./types.js";

interface TurnMessage {
  role: "user" | "ada";
  text: string;
  timestamp: number;
}

export class BackgroundMemoryExtractor {
  private ai: GoogleGenAI;
  private store: MemoryStore;
  private userBuffers: Map<string, TurnMessage[]> = new Map();
  private processing: Map<string, boolean> = new Map();

  constructor(ai: GoogleGenAI, store: MemoryStore) {
    this.ai = ai;
    this.store = store;
  }

  public recordTurn(userId: string, role: "user" | "ada", text: string) {
    if (!text || text.trim().length === 0) return;

    if (!this.userBuffers.has(userId)) {
      this.userBuffers.set(userId, []);
    }
    const buffer = this.userBuffers.get(userId)!;
    buffer.push({ role, text: text.trim(), timestamp: Date.now() });

    // When buffer reaches 6 turns, trigger background extraction
    if (buffer.length >= 6) {
      this.processBuffer(userId);
    }
  }

  public async flush(userId: string) {
    const buffer = this.userBuffers.get(userId);
    if (buffer && buffer.length > 0) {
      await this.processBuffer(userId);
    }
  }

  private async processBuffer(userId: string) {
    if (this.processing.get(userId)) return;

    const buffer = this.userBuffers.get(userId);
    if (!buffer || buffer.length === 0) return;

    // Drain buffer for this batch
    const turnsToProcess = [...buffer];
    this.userBuffers.set(userId, []);
    this.processing.set(userId, true);

    try {
      const transcript = turnsToProcess
        .map(t => `${t.role === "user" ? "User" : "Ada"}: ${t.text}`)
        .join("\n");

      const existingMemories = this.store.getMemories(userId).map(m => `[${m.category}] ${m.keyPhrase}: ${m.detail}`);

      const prompt = `
You are the Memory Extraction Engine for Ada.
Analyze this voice dialog between User and Ada.

DECISION PROTOCOL:
- IGNORE small talk, greetings, filler ("how are you", "lol", "ok", "cool").
- EXTRACT persistent, personal facts:
  * Identity: Name, age, birthday, job, location.
  * Preferences: Favorite games, movies, creators, foods, music, aesthetic tastes.
  * Goals: Startups, fitness targets, learning ambitions.
  * Projects: Apps, YouTube channels, websites, businesses, coding projects.
  * Relationships: Friends, partner, siblings, parents, coworkers, pets.
  * Emotional: Milestones, proud achievements, fears, big life decisions.
  * Behavioral: Communication habits, likes concise answers, etc.
- If a fact already exists in the known memories list, DO NOT duplicate it unless it is an update.

KNOWN MEMORIES:
${existingMemories.length > 0 ? existingMemories.join("\n") : "(None yet)"}

DIALOG TRANSCRIPT:
${transcript}
`;

      const result = await this.ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              extractedFacts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: {
                      type: Type.STRING,
                      enum: ["identity", "preference", "goal", "project", "relationship", "emotional", "behavioral"]
                    },
                    keyPhrase: { type: Type.STRING },
                    detail: { type: Type.STRING },
                    importance: { type: Type.INTEGER }
                  },
                  required: ["category", "keyPhrase", "detail"]
                }
              }
            },
            required: ["extractedFacts"]
          }
        }
      });

      if (result.text) {
        const parsed = JSON.parse(result.text);
        if (Array.isArray(parsed.extractedFacts)) {
          for (const fact of parsed.extractedFacts) {
            await this.store.saveMemory({
              userId,
              category: fact.category as MemoryCategory,
              keyPhrase: fact.keyPhrase,
              detail: fact.detail,
              importance: fact.importance || 3
            });
          }
        }
      }
    } catch (err) {
      console.warn(`[BackgroundMemoryExtractor] Extraction error for ${userId}:`, (err as any)?.message || err);
    } finally {
      this.processing.set(userId, false);
    }
  }
}
