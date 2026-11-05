import { GoogleGenAI } from "@google/genai";

/**
 * Calculates cosine similarity between two vector embeddings.
 * Returns value between -1.0 and 1.0 (typically 0.0 to 1.0 for normalized text vectors).
 */
export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA || !vecB || vecA.length !== vecB.length || vecA.length === 0) {
    return 0;
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Fallback token overlap / keyword match score (0.0 to 1.0)
 */
export function keywordOverlapScore(query: string, targetText: string): number {
  if (!query || !targetText) return 0;
  
  const tokenize = (str: string) => 
    str.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(w => w.length > 2);

  const queryTokens = tokenize(query);
  const targetTokens = new Set(tokenize(targetText));

  if (queryTokens.length === 0 || targetTokens.size === 0) return 0;

  let matches = 0;
  for (const token of queryTokens) {
    if (targetTokens.has(token)) {
      matches++;
    }
  }

  return matches / queryTokens.length;
}

/**
 * Generates a vector embedding for a piece of text using text-embedding-004.
 */
export async function generateEmbedding(text: string, ai?: GoogleGenAI): Promise<number[] | undefined> {
  if (!text || !ai) return undefined;

  try {
    const response = await ai.models.embedContent({
      model: "gemini-embedding-2-preview",
      contents: text,
    });

    const anyResp = response as any;
    if (anyResp.embedding?.values) {
      return anyResp.embedding.values;
    }
    if (anyResp.embeddings?.[0]?.values) {
      return anyResp.embeddings[0].values;
    }
  } catch (err) {
    console.warn("Embedding generation warning (will use keyword fallback):", (err as any)?.message || err);
  }
  return undefined;
}
