/**
 * Type definitions for the TwinMind Live Suggestions app
 */

export interface TranscriptChunk {
  id: string;
  text: string;
  timestamp: string;
  duration?: number;
}

export interface Suggestion {
  id: string;
  // Suggestion types are standardized across prompts, parsing, and UI.
  type: 'question' | 'insight' | 'action';
  title: string;
  preview: string;
}

export interface SuggestionBatch {
  id: string;
  suggestions: Suggestion[];
  generatedAt: string;
  sourceContext?: string;
  sourceChunkRange?: {
    start: number;
    end: number;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  transcriptContext?: string;
  isSuggestionExpansion?: boolean; // When true, use detailed answer prompt instead of regular chat
}

export interface SessionSettings {
  groqApiKey: string;
  liveSuggestionPrompt: string;
  detailedAnswerPrompt: string;
  chatPrompt: string;
  suggestionContextWindow: number;
  detailedAnswerContextWindow: number;
}

export interface TranscriptionRequest {
  audio: Blob;
  apiKey: string;
}

export interface TranscriptionResponse {
  text: string;
  error?: string;
}

export interface SuggestionsRequest {
  transcript: string;
  apiKey: string;
  prompt?: string;
  recentSuggestionTitles?: string[];
}

export interface SuggestionsResponse {
  suggestions: Suggestion[];
  error?: string;
}

export interface ChatRequest {
  message: string;
  transcriptContext: string;
  chatHistory: ChatMessage[];
  apiKey: string;
  prompt?: string;
  isSuggestionExpansion?: boolean;
}

export interface ChatResponse {
  response: string;
  error?: string;
}

export interface ExportData {
  exportedAt: string;
  transcriptChunks: TranscriptChunk[];
  suggestionBatches: SuggestionBatch[];
  chatHistory: ChatMessage[];
  settings: {
    suggestionContextWindow: number;
    detailedAnswerContextWindow: number;
  };
}
