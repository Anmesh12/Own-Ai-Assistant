import { Type } from "@google/genai";

export const memoryFunctionDeclarations = [
  {
    name: "remember_fact",
    description: "Store an important long-term fact about the user (e.g. identity, favorite games/movies/food, projects, goals, relationships, emotional events, habits). Call this whenever the user shares something meaningful about themselves.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description: "Category: 'identity' | 'preference' | 'goal' | 'project' | 'relationship' | 'emotional' | 'behavioral'",
        },
        keyPhrase: {
          type: Type.STRING,
          description: "A short, memorable key phrase (e.g. 'Favorite game: GTA 6', 'Project: AI YouTube Channel', 'Sister: Sarah')",
        },
        detail: {
          type: Type.STRING,
          description: "Specific details, context, and nuances about this fact",
        },
        importance: {
          type: Type.INTEGER,
          description: "Scale 1 (minor detail) to 5 (core identity, life milestone, or lifelong dream)",
        }
      },
      required: ["category", "keyPhrase", "detail"]
    }
  },
  {
    name: "update_fact",
    description: "Update or replace an existing memory when a user's preference, project, goal, or situation changes (e.g. changed favorite game, changed job, broke up, finished project).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description: "Category of the memory to update",
        },
        oldKeyPhrase: {
          type: Type.STRING,
          description: "The old key phrase or fact that has changed",
        },
        newKeyPhrase: {
          type: Type.STRING,
          description: "The updated key phrase",
        },
        newDetail: {
          type: Type.STRING,
          description: "The updated context or reason for change",
        }
      },
      required: ["category", "newKeyPhrase", "newDetail"]
    }
  },
  {
    name: "forget_fact",
    description: "Remove or erase a memory when the user explicitly requests Ada to forget something private, outdated, or sensitive.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        queryOrKeyPhrase: {
          type: Type.STRING,
          description: "The fact, topic, or person the user wants Ada to forget",
        }
      },
      required: ["queryOrKeyPhrase"]
    }
  },
  {
    name: "recall_memory",
    description: "Search long-term memory about a specific topic, project, person, or past event when deeper context is needed before answering.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "The search query (e.g. 'what projects are we working on', 'Sarah', 'favorite games')",
        }
      },
      required: ["query"]
    }
  },
  {
    name: "openWebsite",
    description: "Opens a website for the user in a new tab.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: "The complete URL of the website to open (e.g. 'https://google.com')",
        },
        name: {
          type: Type.STRING,
          description: "A friendly name for the website (e.g. 'Google')",
        }
      },
      required: ["url", "name"]
    }
  }
];
