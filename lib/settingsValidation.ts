import type { SessionSettings } from '@/types';
import { isValidGroqApiKey } from '@/lib/validation';

export const MIN_PROMPT_LENGTH = 30;

export type SettingsValidationResult =
  | {
      isValid: true;
      sanitized: SessionSettings;
    }
  | {
      isValid: false;
      errorMessage: string;
      errorType: 'apiKey' | 'prompt';
    };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function validateSettingsForSave(localSettings: SessionSettings): SettingsValidationResult {
  const trimmedApiKey = localSettings.groqApiKey.trim();
  const trimmedLiveSuggestionPrompt = localSettings.liveSuggestionPrompt.trim();
  const trimmedDetailedAnswerPrompt = localSettings.detailedAnswerPrompt.trim();
  const trimmedChatPrompt = localSettings.chatPrompt.trim();

  if (trimmedApiKey && !isValidGroqApiKey(trimmedApiKey)) {
    return {
      isValid: false,
      errorType: 'apiKey',
      errorMessage: 'API key must start with "gsk_" and be at least 10 characters.',
    };
  }

  if (!trimmedLiveSuggestionPrompt || !trimmedDetailedAnswerPrompt || !trimmedChatPrompt) {
    return {
      isValid: false,
      errorType: 'prompt',
      errorMessage: 'Prompts cannot be blank. Please fill out all prompt fields before saving.',
    };
  }

  if (
    trimmedLiveSuggestionPrompt.length < MIN_PROMPT_LENGTH ||
    trimmedDetailedAnswerPrompt.length < MIN_PROMPT_LENGTH ||
    trimmedChatPrompt.length < MIN_PROMPT_LENGTH
  ) {
    return {
      isValid: false,
      errorType: 'prompt',
      errorMessage: `Each prompt must be at least ${MIN_PROMPT_LENGTH} characters long.`,
    };
  }

  return {
    isValid: true,
    sanitized: {
      ...localSettings,
      groqApiKey: trimmedApiKey,
      liveSuggestionPrompt: trimmedLiveSuggestionPrompt,
      detailedAnswerPrompt: trimmedDetailedAnswerPrompt,
      chatPrompt: trimmedChatPrompt,
      suggestionContextWindow: clamp(Math.round(localSettings.suggestionContextWindow), 1, 20),
      detailedAnswerContextWindow: clamp(Math.round(localSettings.detailedAnswerContextWindow), 1, 30),
    },
  };
}