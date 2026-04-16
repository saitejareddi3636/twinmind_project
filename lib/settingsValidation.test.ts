import { MIN_PROMPT_LENGTH, validateSettingsForSave } from './settingsValidation';
import type { SessionSettings } from '@/types';

const longPrompt = 'This prompt is intentionally long enough to satisfy validation constraints.';

function makeSettings(overrides: Partial<SessionSettings> = {}): SessionSettings {
  return {
    groqApiKey: 'gsk_valid_key_123456',
    liveSuggestionPrompt: longPrompt,
    detailedAnswerPrompt: longPrompt,
    chatPrompt: longPrompt,
    suggestionContextWindow: 5,
    detailedAnswerContextWindow: 10,
    ...overrides,
  };
}

describe('validateSettingsForSave', () => {
  it('rejects empty prompts', () => {
    const result = validateSettingsForSave(
      makeSettings({ liveSuggestionPrompt: '' })
    );

    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.errorType).toBe('prompt');
      expect(result.errorMessage).toContain('cannot be blank');
    }
  });

  it('rejects whitespace-only prompts', () => {
    const result = validateSettingsForSave(
      makeSettings({ detailedAnswerPrompt: '     ' })
    );

    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.errorType).toBe('prompt');
      expect(result.errorMessage).toContain('cannot be blank');
    }
  });

  it('rejects prompts below minimum length', () => {
    const result = validateSettingsForSave(
      makeSettings({ chatPrompt: 'short prompt' })
    );

    expect(result.isValid).toBe(false);
    if (!result.isValid) {
      expect(result.errorType).toBe('prompt');
      expect(result.errorMessage).toContain(String(MIN_PROMPT_LENGTH));
    }
  });

  it('accepts valid prompts and sanitizes values', () => {
    const result = validateSettingsForSave(
      makeSettings({
        groqApiKey: '  gsk_valid_key_123456  ',
        suggestionContextWindow: 999,
        detailedAnswerContextWindow: 0,
      })
    );

    expect(result.isValid).toBe(true);
    if (result.isValid) {
      expect(result.sanitized.groqApiKey).toBe('gsk_valid_key_123456');
      expect(result.sanitized.suggestionContextWindow).toBe(20);
      expect(result.sanitized.detailedAnswerContextWindow).toBe(1);
    }
  });
});