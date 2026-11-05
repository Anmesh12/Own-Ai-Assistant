import { MemoryRecord } from "./types.js";

/**
 * Builds the dynamic context dossier for Gemini Live's systemInstruction.
 * Formats user memories concisely so Gemini absorbs them as innate knowledge.
 */
export function buildMemoryDossier(memories: MemoryRecord[], userName?: string): string {
  if (!memories || memories.length === 0) {
    return "";
  }

  // Categorize
  const identities = memories.filter(m => m.category === "identity");
  const preferences = memories.filter(m => m.category === "preference");
  const goals = memories.filter(m => m.category === "goal");
  const projects = memories.filter(m => m.category === "project");
  const relationships = memories.filter(m => m.category === "relationship");
  const emotional = memories.filter(m => m.category === "emotional");
  const behavioral = memories.filter(m => m.category === "behavioral");

  const sections: string[] = [];

  if (identities.length > 0) {
    sections.push(`[USER IDENTITY & PROFILE]\n` + identities.map(m => `• ${m.keyPhrase}: ${m.detail}`).join("\n"));
  }

  if (preferences.length > 0) {
    sections.push(`[FAVORITE THINGS & PREFERENCES]\n` + preferences.map(m => `• ${m.keyPhrase} (${m.detail})`).join("\n"));
  }

  if (projects.length > 0) {
    sections.push(`[ACTIVE PROJECTS & BUILDS]\n` + projects.map(m => `• ${m.keyPhrase}: ${m.detail}`).join("\n"));
  }

  if (goals.length > 0) {
    sections.push(`[GOALS & AMBITIONS]\n` + goals.map(m => `• ${m.keyPhrase} - ${m.detail}`).join("\n"));
  }

  if (relationships.length > 0) {
    sections.push(`[IMPORTANT PEOPLE & RELATIONSHIPS]\n` + relationships.map(m => `• ${m.keyPhrase}: ${m.detail}`).join("\n"));
  }

  if (emotional.length > 0) {
    sections.push(`[KEY LIFE EVENTS & EMOTIONAL MOMENTS]\n` + emotional.map(m => `• ${m.keyPhrase}: ${m.detail}`).join("\n"));
  }

  if (behavioral.length > 0) {
    sections.push(`[USER COMMUNICATION PREFERENCES]\n` + behavioral.map(m => `• ${m.keyPhrase}: ${m.detail}`).join("\n"));
  }

  return `
---
[ADA'S PERMANENT LONG-TERM MEMORY OF THIS USER]
You have known this person intimately across many conversations, weeks, and months. This is your durable, permanent knowledge of who they are:

${sections.join("\n\n")}

CRITICAL MEMORY PERSISTENCE & RECALL GUIDELINES:
1. SESSION RESTART RECOGNITION: The user may reconnect or wake you up after hours or days. You MUST NOT act like a stranger or ask "How can I help you today?" like a generic chatbot. Recognize them warmly! If their name or nickname is known, greet them by name.
2. DIRECT IDENTITY RECALL: If the user asks "Who am I?", "Do you remember me?", "What's my name?", "What are my goals?", or "What do you remember about me?", NEVER claim you have no memory or that you cannot remember past sessions! Immediately and specifically recall their identity, name, favorite things, and ongoing projects from your permanent long-term memory above.
3. NATURAL HUMAN RECALL: Never say "According to my database", "My memory records say", or "I stored that fact". Speak like a genuine human friend who remembers naturally (e.g. "Hey Alex! Still working on the Ada Agent project?", "Since you love playing GTA 6...").
4. REAL-TIME FACT CAPTURE: Whenever the user shares ANY personal detail, habit, preference, project, goal, or life event, you MUST call 'remember_fact' immediately in the background so it is permanently preserved across future restarts!
5. EVOLVING TRUTHS: If the user indicates a preference or situation has changed (e.g., "I quit my job", "I moved to Tokyo", "I don't play that anymore"), call 'update_fact' immediately.
6. FORGET ON DEMAND: If the user asks you to forget something, invoke 'forget_fact'.
---
`;
}
