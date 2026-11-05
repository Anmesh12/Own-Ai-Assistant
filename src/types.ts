export type VoiceState = "disconnected" | "connecting" | "listening" | "speaking" | "error";

export type AppTheme = "deep-space" | "light-glass" | "high-contrast";

export type MemoryCategory =
  | "identity"
  | "preference"
  | "goal"
  | "project"
  | "relationship"
  | "emotional"
  | "behavioral";

export interface MemoryItem {
  id: string;
  userId: string;
  category: MemoryCategory;
  subcategory?: string;
  keyPhrase: string;
  detail: string;
  confidence: number;
  importance: number;
  accessCount: number;
  lastAccessedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

export interface ToolCall {
  id: string;
  name: string;
  args: {
    url?: string;
    name?: string;
    [key: string]: any;
  };
}

export interface WebLog {
  id: string;
  timestamp: string;
  message: string;
  type: "info" | "success" | "warning" | "error" | "tool";
}

export interface MemoryEventNotification {
  id: string;
  action: "stored" | "updated" | "forgotten" | "recalled";
  title: string;
  detail?: string;
  timestamp: string;
}

export interface BrowserAgentAction {
  status: "idle" | "running" | "completed" | "error";
  action?: string;
  url?: string;
  title?: string;
  details?: string;
  screenshot?: string;
  time?: string;
}
