import { buildExportData } from './export';
import type { SessionSettings } from '@/types';

const settings: SessionSettings = {
  groqApiKey: 'gsk_test_key_12345',
  liveSuggestionPrompt: 'Live prompt long enough to pass validation.',
  detailedAnswerPrompt: 'Detailed prompt long enough to pass validation.',
  chatPrompt: 'Chat prompt long enough to pass validation.',
  suggestionContextWindow: 7,
  detailedAnswerContextWindow: 12,
};

describe('buildExportData', () => {
  it('handles empty session safely', () => {
    const data = buildExportData({
      exportedAt: '04/16/2026, 11:00:00 AM',
      transcriptChunks: [],
      suggestionBatches: [],
      chatMessages: [],
      settings,
    });

    expect(data.transcriptChunks).toEqual([]);
    expect(data.suggestionBatches).toEqual([]);
    expect(data.chatHistory).toEqual([]);
    expect(data.settings.suggestionContextWindow).toBe(7);
    expect(data.settings.detailedAnswerContextWindow).toBe(12);
  });

  it('includes actual settings values (not hardcoded defaults)', () => {
    const custom = { ...settings, suggestionContextWindow: 3, detailedAnswerContextWindow: 18 };
    const data = buildExportData({
      exportedAt: '04/16/2026, 11:00:00 AM',
      transcriptChunks: [],
      suggestionBatches: [],
      chatMessages: [],
      settings: custom,
    });

    expect(data.settings).toEqual({
      suggestionContextWindow: 3,
      detailedAnswerContextWindow: 18,
    });
  });
});