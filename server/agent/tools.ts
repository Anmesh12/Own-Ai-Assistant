import { Type } from "@google/genai";

export const multimodalAgentFunctionDeclarations = [
  // 1. Full Browser Control & Web Automation Agent
  {
    name: "browser_control",
    description: "Control a real automated browser to perform web tasks: open websites, search and play YouTube videos, click buttons/links, fill forms, type text, scroll pages, extract page content, take screenshots, and verify results.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "Action to perform: 'open' | 'search_play' | 'click' | 'type' | 'scroll' | 'extract_content' | 'screenshot' | 'verify'",
        },
        url: {
          type: Type.STRING,
          description: "URL to open (e.g. 'https://youtube.com', 'https://github.com')",
        },
        query: {
          type: Type.STRING,
          description: "Search query or video title to search and play (e.g. 'Believer by Imagine Dragons', 'React tutorials')",
        },
        target: {
          type: Type.STRING,
          description: "The text, button name, link, or selector to click or type into (e.g. 'Sign in', 'Search', '#submit', 'Search input')",
        },
        text: {
          type: Type.STRING,
          description: "The text string to type into the target field",
        },
        direction: {
          type: Type.STRING,
          description: "Direction to scroll: 'down' | 'up'",
        },
        expectation: {
          type: Type.STRING,
          description: "For 'verify' action: what condition or text to verify on the page (e.g. 'Dashboard', 'Login successful', 'video playing')",
        }
      },
      required: ["action"]
    }
  },

  // 2. High-Precision Visual Intelligence & Frame Analysis
  {
    name: "analyze_visual",
    description: "Inspect and analyze the user's active screen share, camera feed, or current browser page in high detail. Performs OCR, reads error messages, identifies buttons/dialogs, recognizes physical objects, and reads text.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        source: {
          type: Type.STRING,
          description: "Visual source to inspect: 'screen' (user's shared desktop/tab) | 'camera' (webcam) | 'browser' (Ada's automated browser)",
        },
        query: {
          type: Type.STRING,
          description: "Specific question or inspection goal (e.g. 'What error is shown in the terminal?', 'Read the handwritten note', 'Where is the settings button?')",
        }
      },
      required: ["source", "query"]
    }
  },

  // 3. Vision Stream Activation Request
  {
    name: "request_vision",
    description: "Request the user to start screen sharing or turn on their camera when visual context is needed but not currently active.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        source: {
          type: Type.STRING,
          description: "'screen' to request desktop/window screen share, or 'camera' to request webcam video",
        },
        reason: {
          type: Type.STRING,
          description: "Short, friendly explanation of why visual access is requested (e.g. 'To see the error on your screen')",
        }
      },
      required: ["source"]
    }
  },

  // 4. Vision Stream Deactivation Request
  {
    name: "stop_vision",
    description: "Stop screen sharing or turn off the camera when visual inspection is finished.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        source: {
          type: Type.STRING,
          description: "'screen' | 'camera' | 'all'",
        }
      },
      required: ["source"]
    }
  },

  // 5. Lifelong Memory Management
  {
    name: "remember_fact",
    description: "MANDATORY: Call this tool immediately whenever the user shares any personal detail about themselves (name, age, profession, favorite game/movie/music/food, project, goal, relationship, or habit). Permanently stores the memory so you remember it when restarted.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description: "Category: 'identity' | 'preference' | 'goal' | 'project' | 'relationship' | 'emotional' | 'behavioral'",
        },
        keyPhrase: {
          type: Type.STRING,
          description: "Short memorable key phrase (e.g. 'Name: Alex', 'Favorite game: GTA 6', 'Project: Ada Agent')",
        },
        detail: {
          type: Type.STRING,
          description: "Full context and details",
        },
        importance: {
          type: Type.INTEGER,
          description: "Scale 1 to 5",
        }
      },
      required: ["category", "keyPhrase", "detail"]
    }
  },
  {
    name: "update_fact",
    description: "Update an existing stored fact when the user's situation or preference changes.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: { type: Type.STRING },
        oldKeyPhrase: { type: Type.STRING },
        newKeyPhrase: { type: Type.STRING },
        newDetail: { type: Type.STRING }
      },
      required: ["category", "newKeyPhrase", "newDetail"]
    }
  },
  {
    name: "forget_fact",
    description: "Remove or erase a memory when the user explicitly asks to forget something.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        queryOrKeyPhrase: { type: Type.STRING }
      },
      required: ["queryOrKeyPhrase"]
    }
  },
  {
    name: "recall_memory",
    description: "Search long-term memory about a specific topic, project, or person.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING }
      },
      required: ["query"]
    }
  },

  // 6. Direct Client Tab Opener (for user convenience)
  {
    name: "openWebsite",
    description: "Opens a website directly in a new tab on the user's browser device.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: "Full website URL" },
        name: { type: Type.STRING, description: "Display name" }
      },
      required: ["url", "name"]
    }
  }
];
