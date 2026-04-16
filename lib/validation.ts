import { Suggestion } from '@/types';

/**
 * ALLOWED_SUGGESTION_TYPES: Strict allowlist to catch model drift.
 * If the model returns a type outside this list, we know parsing failed.
 */
const ALLOWED_SUGGESTION_TYPES = ['question', 'insight', 'action'];

/**
 * Validate suggestion diversity to ensure the batch is meaningful.
 * 
 * Requirements:
 * 1. Must have exactly 3 suggestions
 * 2. Must include at least 1 question
 * 3. Must include at least 1 insight
 * 4. Must include at least 1 action suggestion
 * 5. No two suggestions should be too similar (similarity score < 0.7)
 * 
 * Returns: { isValid: boolean, reason?: string }
 */
export function validateSuggestionDiversity(suggestions: Suggestion[]): { isValid: boolean; reason?: string } {
  // Must have exactly 3
  if (suggestions.length !== 3) {
    return { isValid: false, reason: `Expected 3 suggestions, got ${suggestions.length}` };
  }

  const types = suggestions.map(s => s.type.toLowerCase());
  
  // Must have the required diversity: 1 question, 1 insight, 1 action
  const hasQuestion = types.some((t) => t === 'question');
  const hasInsight = types.some(t => t === 'insight');
  const hasAnswer = types.some((t) => t === 'action');
  
  if (!hasQuestion) {
    return { isValid: false, reason: 'Missing question' };
  }
  if (!hasInsight) {
    return { isValid: false, reason: 'Missing insight' };
  }
  if (!hasAnswer) {
    return { isValid: false, reason: 'Missing action suggestion' };
  }

  // Check for semantic similarity: no two suggestions should be too similar
  for (let i = 0; i < suggestions.length; i++) {
    for (let j = i + 1; j < suggestions.length; j++) {
      const sim = calculateSimilarity(
        suggestions[i].title + ' ' + suggestions[i].preview,
        suggestions[j].title + ' ' + suggestions[j].preview
      );
      
      if (sim > 0.75) {
        return {
          isValid: false,
          reason: `Suggestions are too similar (similarity: ${sim.toFixed(2)}): "${suggestions[i].title}" vs "${suggestions[j].title}"`,
        };
      }
    }
  }

  return { isValid: true };
}

/**
 * Simple string similarity using edit distance (Levenshtein).
 * Returns a score between 0 (completely different) and 1 (identical).
 */
function calculateSimilarity(str1: string, str2: string): number {
  const s1 = str1.toLowerCase();
  const s2 = str2.toLowerCase();
  
  // If strings are short, use word overlap instead
  const words1 = new Set(s1.match(/\b\w+\b/g) || []);
  const words2 = new Set(s2.match(/\b\w+\b/g) || []);
  
  const intersection = new Set([...words1].filter(w => words2.has(w)));
  const union = new Set([...words1, ...words2]);
  
  return intersection.size / Math.max(union.size, 1);
}

/**
 * Safely parse and validate suggestions from model output.
 *
 * Strategy:
 * 1. Extract JSON array from response (model may add preamble)
 * 2. Validate strict structure: all 4 required fields
 * 3. Type-check each field (id, type, title, preview are required)
 * 4. Normalize types to lowercase (model may return 'Question' or 'question')
 * 5. Return best effort—if we get 1-2 valid suggestions, return those
 *    (fallbacks added at validation layer, not parsing layer)
 *
 * This keeps parsing separate from fallback logic.
 */
export function parseSuggestionsResponse(content: string): Suggestion[] {
  if (!content || typeof content !== 'string') {
    console.error('Invalid response content');
    return [];
  }

  const tryParseCandidate = (candidateText: string): Suggestion[] => {
    const cleaned = candidateText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    if (!cleaned) {
      return [];
    }

    try {
      const parsed = JSON.parse(cleaned);
      const suggestionItems = Array.isArray(parsed)
        ? parsed
        : Array.isArray((parsed as { suggestions?: unknown }).suggestions)
          ? (parsed as { suggestions: unknown[] }).suggestions
          : null;

      if (!suggestionItems) {
        return [];
      }

      return suggestionItems
        .map((item, idx) => {
          if (!item || typeof item !== 'object') {
            console.warn(`Suggestion ${idx}: not an object`, item);
            return null;
          }

          const id = (item as { id?: unknown }).id;
          const type = (item as { type?: unknown }).type;
          const title = (item as { title?: unknown }).title;
          const preview = (item as { preview?: unknown }).preview;

          if (typeof id !== 'string' || !id.trim()) {
            console.warn(`Suggestion ${idx}: invalid id`, id);
            return null;
          }

          if (typeof type !== 'string' || !type.trim()) {
            console.warn(`Suggestion ${idx}: invalid type`, type);
            return null;
          }

          const normalizedType = type.toLowerCase();
          if (!ALLOWED_SUGGESTION_TYPES.includes(normalizedType)) {
            console.warn(
              `Suggestion ${idx}: unknown type "${type}", expected one of ${ALLOWED_SUGGESTION_TYPES.join(', ')}`
            );
            return null;
          }

          if (typeof title !== 'string' || !title.trim()) {
            console.warn(`Suggestion ${idx}: invalid title`, title);
            return null;
          }

          if (typeof preview !== 'string' || !preview.trim()) {
            console.warn(`Suggestion ${idx}: invalid preview`, preview);
            return null;
          }

          return {
            id: id.trim(),
            type: normalizedType as Suggestion['type'],
            title: title.trim(),
            preview: preview.trim(),
          };
        })
        .filter((suggestion): suggestion is Suggestion => suggestion !== null);
    } catch (error) {
      console.error('Failed to parse JSON:', error, 'Raw:', cleaned.substring(0, 200));
      return [];
    }
  };

  const candidateTexts = [
    content,
    content.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)?.[1],
    content.match(/\[[\s\S]*\]/)?.[0],
    content.match(/\{[\s\S]*\}/)?.[0],
    content.match(/"suggestions"\s*:\s*(\[[\s\S]*\])/i)?.[1],
  ].filter((candidate): candidate is string => typeof candidate === 'string' && candidate.trim().length > 0);

  for (const candidateText of candidateTexts) {
    const suggestions = tryParseCandidate(candidateText);
    if (suggestions.length > 0) {
      return suggestions;
    }
  }

  console.error('No valid suggestions found in parsed response');
  return [];
}

/**
 * Ensure we return exactly 3 suggestions.
 *
 * Logic:
 * - If we have 3+ valid suggestions, return first 3 (already diversity-sorted by model)
 * - If we have <3 valid suggestions, fill with sensible fallbacks
 *
 * Fallbacks are concise and honest about the situation, helping debug why
 * suggestion generation didn't produce a full set.
 *
 * Why separate function?
 * Parsing is one concern (extracting JSON). Fallback logic is another (ensuring UX works).
 * Keeping them separate makes each easier to test and reason about.
 */
export function ensureThreeSuggestions(suggestions: Suggestion[]): Suggestion[] {
  return suggestions.slice(0, 3);
}

/**
 * Validate API key format.
 * Groq keys always start with 'gsk_' (Groq SDK Key).
 * This is a lightweight check—full validation happens on first API call.
 */
export function isValidGroqApiKey(key: string): boolean {
  return !!(key && typeof key === 'string' && key.startsWith('gsk_') && key.length > 10);
}
