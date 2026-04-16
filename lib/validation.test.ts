import { ensureThreeSuggestions, parseSuggestionsResponse, validateSuggestionDiversity } from './validation';
import type { Suggestion } from '@/types';

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

function makeSuggestion(overrides: Partial<Suggestion> = {}): Suggestion {
  return {
    id: overrides.id ?? Math.random().toString(36).slice(2),
    type: overrides.type ?? 'question',
    title: overrides.title ?? 'Clarify target metric',
    preview: overrides.preview ?? 'Ask whether latency means p95 response time or throughput.',
  };
}

describe('parseSuggestionsResponse', () => {
  it('accepts valid suggestion payload in object shape', () => {
    const content = JSON.stringify({
      suggestions: [
        makeSuggestion({ id: '1', type: 'question' }),
        makeSuggestion({ id: '2', type: 'insight', title: 'Validation bottleneck' }),
        makeSuggestion({ id: '3', type: 'action', title: 'Instrument latency per stage' }),
      ],
    });

    const result = parseSuggestionsResponse(content);
    expect(result).toHaveLength(3);
    expect(result.map((s) => s.type)).toEqual(['question', 'insight', 'action']);
  });

  it('rejects invalid suggestion types', () => {
    const content = JSON.stringify([
      { id: '1', type: 'summary', title: 'x', preview: 'y' },
      { id: '2', type: 'insight', title: 'a', preview: 'b' },
    ]);

    const result = parseSuggestionsResponse(content);
    expect(result).toHaveLength(1);
    expect(result[0].type).toBe('insight');
  });

  it('handles malformed JSON safely', () => {
    const badContent = '```json\n{"suggestions":[{"id":"1","type":"question"}\n```';
    const result = parseSuggestionsResponse(badContent);
    expect(result).toEqual([]);
  });
});

describe('ensureThreeSuggestions', () => {
  it('enforces exactly 3 suggestions by slicing', () => {
    const suggestions: Suggestion[] = [
      makeSuggestion({ id: '1', type: 'question' }),
      makeSuggestion({ id: '2', type: 'insight' }),
      makeSuggestion({ id: '3', type: 'action' }),
      makeSuggestion({ id: '4', type: 'action' }),
    ];

    expect(ensureThreeSuggestions(suggestions)).toHaveLength(3);
  });
});

describe('validateSuggestionDiversity', () => {
  it('accepts one question + one insight + one action', () => {
    const suggestions: Suggestion[] = [
      makeSuggestion({ id: '1', type: 'question', title: 'Clarify latency target', preview: 'Define p50 vs p95.' }),
      makeSuggestion({ id: '2', type: 'insight', title: 'Queueing dominates', preview: 'Queue time seems larger than inference time.' }),
      makeSuggestion({ id: '3', type: 'action', title: 'Add stage timers', preview: 'Log timings per pipeline stage.' }),
    ];

    expect(validateSuggestionDiversity(suggestions)).toEqual({ isValid: true });
  });

  it('rejects low-diversity type structure', () => {
    const suggestions: Suggestion[] = [
      makeSuggestion({ id: '1', type: 'question' }),
      makeSuggestion({ id: '2', type: 'question', title: 'Another question' }),
      makeSuggestion({ id: '3', type: 'action' }),
    ];

    const result = validateSuggestionDiversity(suggestions);
    expect(result.isValid).toBe(false);
    expect(result.reason).toContain('Missing insight');
  });

  it('rejects semantically duplicate suggestions', () => {
    const suggestions: Suggestion[] = [
      makeSuggestion({ id: '1', type: 'question', title: 'Measure latency', preview: 'Measure latency by stage now.' }),
      makeSuggestion({ id: '2', type: 'insight', title: 'Measure latency', preview: 'Measure latency by stage now.' }),
      makeSuggestion({ id: '3', type: 'action', title: 'Measure latency', preview: 'Measure latency by stage now.' }),
    ];

    const result = validateSuggestionDiversity(suggestions);
    expect(result.isValid).toBe(false);
    expect(result.reason).toContain('too similar');
  });
});