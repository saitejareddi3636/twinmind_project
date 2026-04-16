import type {
  ChatMessage,
  ExportData,
  SessionSettings,
  SuggestionBatch,
  TranscriptChunk,
} from '@/types';

export function buildExportData(params: {
  exportedAt: string;
  transcriptChunks: TranscriptChunk[];
  suggestionBatches: SuggestionBatch[];
  chatMessages: ChatMessage[];
  settings: SessionSettings;
}): ExportData {
  const {
    exportedAt,
    transcriptChunks,
    suggestionBatches,
    chatMessages,
    settings,
  } = params;

  return {
    exportedAt,
    transcriptChunks,
    suggestionBatches,
    chatHistory: chatMessages,
    settings: {
      suggestionContextWindow: settings.suggestionContextWindow,
      detailedAnswerContextWindow: settings.detailedAnswerContextWindow,
    },
  };
}