import { GoogleGenAI } from "@google/genai";

export interface VisualAnalysisResult {
  description: string;
  detectedText?: string;
  uiElements?: string[];
  detectedErrors?: string[];
  suggestedAction?: string;
}

export class VisualIntelligence {
  private ai: GoogleGenAI;

  constructor(ai: GoogleGenAI) {
    this.ai = ai;
  }

  /**
   * Analyzes an image frame (screen capture, camera feed, or browser screenshot) with Gemini 3.8 Flash
   */
  public async analyzeFrame(
    base64Image: string,
    query: string = "Describe what you see and identify any errors, buttons, text, or notable elements.",
    source: "screen" | "camera" | "browser" = "screen"
  ): Promise<VisualAnalysisResult> {
    try {
      const cleanBase64 = base64Image.replace(/^data:image\/[a-z]+;base64,/, "");

      const systemPrompt = `
You are the Visual Intelligence System for Ada, a multimodal AI companion.
You are analyzing a high-resolution ${source.toUpperCase()} frame.

INSTRUCTIONS:
1. Provide a direct, natural explanation answering the user's question.
2. Read and transcribe any visible error messages, dialog headers, code snippets, or important text accurately.
3. If analyzing a SCREEN or BROWSER: identify clickable buttons, menus, inputs, form fields, and error highlights.
4. If analyzing a CAMERA frame: identify objects, documents, physical items, handwritten text, and environmental details.
5. Be concise, sharp, and helpful like Ada.
`;

      const response = await this.ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: cleanBase64
                }
              },
              {
                text: `USER QUESTION/REQUEST: "${query}"\nAnalyze this ${source} image and provide answers, extracted text, and actionable observations.`
              }
            ]
          }
        ],
        config: {
          systemInstruction: systemPrompt
        }
      });

      const text = response.text || "Unable to extract visual information from this frame.";

      return {
        description: text
      };
    } catch (err: any) {
      console.error("[VisualIntelligence] Frame analysis error:", err);
      return {
        description: `Visual analysis encountered an issue: ${err.message}`
      };
    }
  }
}
