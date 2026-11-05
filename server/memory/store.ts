import fs from "fs";
import path from "path";
import crypto from "crypto";
import { MemoryRecord, MemoryCategory, ScoredMemory, UserProfile } from "./types.js";
import { cosineSimilarity, keywordOverlapScore, generateEmbedding } from "./vector.js";
import { GoogleGenAI } from "@google/genai";

const DATA_DIR = path.join(process.cwd(), "data");
const STORAGE_FILE = path.join(DATA_DIR, "ada_memories.json");
const STORAGE_BACKUP_FILE = path.join(DATA_DIR, "ada_memories.backup.json");

interface StorageSchema {
  users: Record<string, UserProfile>;
  memories: Record<string, MemoryRecord>;
}

export class MemoryStore {
  private data: StorageSchema = {
    users: {},
    memories: {}
  };
  private ai?: GoogleGenAI;

  constructor(ai?: GoogleGenAI) {
    this.ai = ai;
    this.initStorage();

    // Ensure state is written to disk on process exit
    const handleShutdown = () => {
      try {
        this.persistImmediate();
      } catch (e) {}
    };
    process.on("beforeExit", handleShutdown);
    process.on("SIGINT", handleShutdown);
    process.on("SIGTERM", handleShutdown);
  }

  public setAI(ai: GoogleGenAI) {
    this.ai = ai;
  }

  private initStorage() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }

      let loaded = false;

      // 1. Try primary storage file
      if (fs.existsSync(STORAGE_FILE)) {
        try {
          const raw = fs.readFileSync(STORAGE_FILE, "utf-8");
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object" && parsed.memories) {
            this.data = parsed;
            loaded = true;
            console.log(`[MemoryStore] Loaded ${Object.keys(this.data.memories).length} memories from primary storage.`);
          }
        } catch (readErr) {
          console.warn("[MemoryStore] Primary storage file corrupted or unreadable:", readErr);
        }
      }

      // 2. If primary missing or unreadable, try backup
      if (!loaded && fs.existsSync(STORAGE_BACKUP_FILE)) {
        try {
          const backupRaw = fs.readFileSync(STORAGE_BACKUP_FILE, "utf-8");
          const parsedBackup = JSON.parse(backupRaw);
          if (parsedBackup && typeof parsedBackup === "object" && parsedBackup.memories) {
            this.data = parsedBackup;
            loaded = true;
            console.log(`[MemoryStore] Restored ${Object.keys(this.data.memories).length} memories from backup storage.`);
            this.persistImmediate();
          }
        } catch (bErr) {
          console.error("[MemoryStore] Backup file read error:", bErr);
        }
      }

      // 3. If fresh instance, initialize default user
      if (!loaded) {
        this.data = {
          users: {
            default_user: {
              id: "default_user",
              createdAt: new Date().toISOString(),
              lastActive: new Date().toISOString(),
              summary: "A human friend interacting with Ada through voice."
            }
          },
          memories: {}
        };
        this.persistImmediate();
      }
    } catch (err) {
      console.error("[MemoryStore] Error initializing storage:", err);
      this.data = { users: {}, memories: {} };
    }
  }

  public persistImmediate() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const serialized = JSON.stringify(this.data, null, 2);
      
      // Write to primary atomically
      const tmpFile = `${STORAGE_FILE}.tmp.${Date.now()}`;
      fs.writeFileSync(tmpFile, serialized, "utf-8");
      fs.renameSync(tmpFile, STORAGE_FILE);

      // Write duplicate backup copy
      fs.writeFileSync(STORAGE_BACKUP_FILE, serialized, "utf-8");
    } catch (err) {
      console.error("[MemoryStore] Failed to persist data:", err);
    }
  }

  public bulkImportMemories(userId: string, records: any[]): number {
    let imported = 0;
    this.getUser(userId);

    for (const record of records) {
      if (!record || !record.keyPhrase || !record.detail) continue;
      
      const existing = Object.values(this.data.memories).find(
        m => m.userId === userId && 
             m.isActive && 
             m.keyPhrase.toLowerCase().trim() === record.keyPhrase.toLowerCase().trim()
      );

      if (!existing) {
        const id = record.id || crypto.randomUUID();
        const now = new Date().toISOString();
        this.data.memories[id] = {
          id,
          userId,
          category: record.category || "preference",
          subcategory: record.subcategory,
          keyPhrase: record.keyPhrase,
          detail: record.detail,
          confidence: record.confidence ?? 1.0,
          importance: record.importance ?? 3,
          accessCount: record.accessCount ?? 1,
          lastAccessedAt: record.lastAccessedAt || now,
          createdAt: record.createdAt || now,
          updatedAt: record.updatedAt || now,
          isActive: true,
          embedding: record.embedding
        };
        imported++;
      }
    }

    if (imported > 0) {
      this.persistImmediate();
      console.log(`[MemoryStore] Successfully imported and persisted ${imported} memories for user ${userId}`);
    }
    return imported;
  }

  public getUser(userId: string): UserProfile {
    if (!this.data.users[userId]) {
      this.data.users[userId] = {
        id: userId,
        createdAt: new Date().toISOString(),
        lastActive: new Date().toISOString()
      };
      this.persistImmediate();
    } else {
      this.data.users[userId].lastActive = new Date().toISOString();
    }
    return this.data.users[userId];
  }

  public async saveMemory(params: {
    userId: string;
    category: MemoryCategory;
    subcategory?: string;
    keyPhrase: string;
    detail: string;
    confidence?: number;
    importance?: number;
  }): Promise<MemoryRecord> {
    const userId = params.userId || "default_user";
    this.getUser(userId);

    // Check for identical or closely matching active memory to update instead of duplicate
    const existing = Object.values(this.data.memories).find(
      m => m.userId === userId && 
           m.isActive && 
           m.category === params.category &&
           m.keyPhrase.toLowerCase().trim() === params.keyPhrase.toLowerCase().trim()
    );

    if (existing) {
      existing.detail = params.detail;
      existing.updatedAt = new Date().toISOString();
      existing.importance = Math.max(existing.importance, params.importance || 3);
      existing.accessCount += 1;
      this.persistImmediate();
      return existing;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    // Compute embedding asynchronously
    let embedding: number[] | undefined;
    if (this.ai) {
      embedding = await generateEmbedding(`${params.keyPhrase}. ${params.detail}`, this.ai);
    }

    const memory: MemoryRecord = {
      id,
      userId,
      category: params.category,
      subcategory: params.subcategory,
      keyPhrase: params.keyPhrase,
      detail: params.detail,
      confidence: params.confidence ?? 1.0,
      importance: params.importance ?? 3,
      accessCount: 1,
      lastAccessedAt: now,
      createdAt: now,
      updatedAt: now,
      isActive: true,
      embedding
    };

    this.data.memories[id] = memory;
    this.persistImmediate();
    console.log(`[MemoryStore] Stored new memory [${params.category}]: "${params.keyPhrase}"`);
    return memory;
  }

  public updateMemory(
    id: string,
    changes: { keyPhrase?: string; detail?: string; importance?: number; category?: MemoryCategory }
  ): MemoryRecord | null {
    const memory = this.data.memories[id];
    if (!memory) return null;

    if (changes.keyPhrase !== undefined) memory.keyPhrase = changes.keyPhrase;
    if (changes.detail !== undefined) memory.detail = changes.detail;
    if (changes.importance !== undefined) memory.importance = changes.importance;
    if (changes.category !== undefined) memory.category = changes.category;
    memory.updatedAt = new Date().toISOString();

    // Re-embed if key content changed
    if (changes.keyPhrase || changes.detail) {
      if (this.ai) {
        generateEmbedding(`${memory.keyPhrase}. ${memory.detail}`, this.ai).then(emb => {
          if (emb) {
            memory.embedding = emb;
            this.persistImmediate();
          }
        });
      }
    }

    this.persistImmediate();
    return memory;
  }

  public deleteMemory(id: string, hard: boolean = false): boolean {
    if (!this.data.memories[id]) return false;

    if (hard) {
      delete this.data.memories[id];
    } else {
      this.data.memories[id].isActive = false;
      this.data.memories[id].updatedAt = new Date().toISOString();
    }
    this.persistImmediate();
    console.log(`[MemoryStore] Deleted memory ${id} (hard=${hard})`);
    return true;
  }

  public clearAllMemories(userId: string): number {
    let count = 0;
    for (const [id, mem] of Object.entries(this.data.memories)) {
      if (mem.userId === userId) {
        delete this.data.memories[id];
        count++;
      }
    }
    this.persistImmediate();
    console.log(`[MemoryStore] Cleared ${count} memories for user ${userId}`);
    return count;
  }

  public getMemories(userId: string, category?: MemoryCategory): MemoryRecord[] {
    return Object.values(this.data.memories)
      .filter(m => m.userId === userId && m.isActive && (!category || m.category === category))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  public async searchMemories(
    userId: string,
    query: string,
    options: {
      category?: MemoryCategory;
      limit?: number;
      minSalience?: number;
    } = {}
  ): Promise<MemoryRecord[]> {
    const limit = options.limit || 5;
    const minSalience = options.minSalience || 0.35;
    const activeMemories = this.getMemories(userId, options.category);

    if (activeMemories.length === 0) return [];

    let queryEmbedding: number[] | undefined;
    if (this.ai) {
      queryEmbedding = await generateEmbedding(query, this.ai);
    }

    const scored: ScoredMemory[] = [];
    const nowMs = Date.now();

    for (const mem of activeMemories) {
      // 1. Semantic score
      let semanticScore = 0;
      if (queryEmbedding && mem.embedding) {
        semanticScore = Math.max(0, cosineSimilarity(queryEmbedding, mem.embedding));
      }

      // 2. Lexical / Keyword score
      const fullText = `${mem.keyPhrase} ${mem.detail} ${mem.category}`;
      const lexicalScore = keywordOverlapScore(query, fullText);

      // 3. Combined relevance
      const relevance = queryEmbedding && mem.embedding 
        ? (semanticScore * 0.75 + lexicalScore * 0.25)
        : Math.max(lexicalScore, 0.4);

      // 4. Recency & decay factor (Ebbinghaus decay curve)
      const lastTimeMs = new Date(mem.lastAccessedAt || mem.createdAt).getTime();
      const daysSinceAccess = Math.max(0, (nowMs - lastTimeMs) / (1000 * 3600 * 24));
      const recencyScore = Math.exp(-0.02 * daysSinceAccess);

      // 5. Importance multiplier (1 to 5 mapped to 0.7 to 1.3)
      const importanceMultiplier = 0.7 + (mem.importance * 0.12);

      // Final Salience
      const finalScore = (relevance * 0.7 + recencyScore * 0.3) * importanceMultiplier;

      if (finalScore >= minSalience) {
        scored.push({
          memory: mem,
          score: finalScore,
          semanticSimilarity: semanticScore,
          recencyScore,
          importanceScore: mem.importance
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const topResults = scored.slice(0, limit);

    // Mark access count for retrieved items
    const nowIso = new Date().toISOString();
    for (const item of topResults) {
      item.memory.accessCount += 1;
      item.memory.lastAccessedAt = nowIso;
    }
    this.persistImmediate();

    return topResults.map(r => r.memory);
  }
}
