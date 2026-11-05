export type MemoryCategory =
  | "identity"      // Who the user is: name, age, birthday, country, language, profession
  | "preference"    // What user likes/dislikes: games, movies, music, food, creators, colors
  | "goal"          // What user wants to achieve: startup, fitness, YouTube, learning
  | "project"       // Ongoing projects: Ada, apps, websites, channels, businesses
  | "relationship"  // People in their life: friends, family, partner, colleagues, pets
  | "emotional"     // Emotional events: milestones, achievements, failures, anxieties
  | "behavioral";   // How they interact: concise vs verbose, technical depth, humor style

export interface MemoryRecord {
  id: string;
  userId: string;
  category: MemoryCategory;
  subcategory?: string;
  keyPhrase: string;       // Concise fact: e.g. "Favorite game: GTA 6"
  detail: string;          // Rich context: "Loves open-world games, particularly GTA 6"
  confidence: number;      // 0.0 - 1.0 (e.g. 1.0 for explicit user statements)
  importance: number;      // 1 (trivial detail) to 5 (life milestone / core identity)
  accessCount: number;
  lastAccessedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
  replacedBy?: string;     // ID of the newer memory that updated this one
  embedding?: number[];    // 768-dim float array from text-embedding-004
}

export interface UserProfile {
  id: string;
  createdAt: string;
  lastActive: string;
  name?: string;
  summary?: string;
}

export interface ScoredMemory {
  memory: MemoryRecord;
  score: number;
  semanticSimilarity?: number;
  recencyScore?: number;
  importanceScore?: number;
}
