'use client';

import { useEffect, useRef, useState } from 'react';
import type { TranscriptChunk, SuggestionBatch } from '@/types';
import type { SessionSettings } from '@/types';
import { generateId, getCurrentTimestamp } from '@/lib/utils';
import { getTranscriptContext } from '@/lib/prompts';

/**
 * Hook that automatically generates suggestions as new transcript chunks arrive.
 * Debounced and guarded to avoid overlapping requests.
 */
export function useAutoSuggest(
  transcriptChunks: TranscriptChunk[],
  suggestionBatches: SuggestionBatch[],
  settings: SessionSettings,
  isTranscribing: boolean,
  onAddSuggestionBatch: (batch: SuggestionBatch) => void,
  onError: (error: string) => void
) {
  const [isGenerating, setIsGenerating] = useState(false);
  const lastSuggestedCountRef = useRef(0);
  const debouncePending = useRef<NodeJS.Timeout | null>(null);
  const requestInFlightRef = useRef(false);

  const getRecentSuggestionTitles = () => {
    const recentTitles = suggestionBatches.slice(0, 3).flatMap((batch) => batch.suggestions.map((suggestion) => suggestion.title));
    return Array.from(new Set(recentTitles.map((title) => title.trim()).filter(Boolean))).slice(0, 9);
  };

  useEffect(() => {
    // Keep suggestions flowing during live recording, but wait until a chunk finishes transcribing.
    if (isTranscribing) {
      return;
    }

    if (requestInFlightRef.current) {
      return;
    }

    if (transcriptChunks.length === 0 || transcriptChunks.length <= lastSuggestedCountRef.current) {
      return;
    }

    if (debouncePending.current) {
      clearTimeout(debouncePending.current);
    }

    debouncePending.current = setTimeout(async () => {
      if (requestInFlightRef.current) {
        return;
      }

      if (transcriptChunks.length === 0 || !settings.groqApiKey) {
        return;
      }

      setIsGenerating(true);
      requestInFlightRef.current = true;
      lastSuggestedCountRef.current = transcriptChunks.length;

      try {
        const context = getTranscriptContext(
          transcriptChunks,
          settings.suggestionContextWindow
        );
        const recentSuggestionTitles = getRecentSuggestionTitles();

        const response = await fetch('/api/suggestions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transcript: context,
            apiKey: settings.groqApiKey,
            prompt: settings.liveSuggestionPrompt,
            recentSuggestionTitles,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to generate suggestions');
        }

        const data = await response.json();
        if (data.suggestions && data.suggestions.length > 0) {
          const recentChunks = transcriptChunks.slice(-settings.suggestionContextWindow);
          const sourceChunkRange = {
            start: Math.max(0, transcriptChunks.length - recentChunks.length),
            end: transcriptChunks.length - 1,
          };
          const batchId = generateId();
          const batch: SuggestionBatch = {
            id: batchId,
            suggestions: data.suggestions.map((suggestion: { id: string }, idx: number) => ({
              ...suggestion,
              id: `${batchId}:${idx}:${suggestion.id}`,
            })),
            generatedAt: getCurrentTimestamp(),
            sourceContext: context,
            sourceChunkRange,
          };
          onAddSuggestionBatch(batch);
        } else {
          const reason = typeof data?.meta?.diversityReason === 'string' ? data.meta.diversityReason : '';
          if (reason) {
            onError(`Suggestions were skipped: ${reason}`);
          }
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        onError(`Couldn't generate suggestions automatically. ${message}`);
      } finally {
        requestInFlightRef.current = false;
        setIsGenerating(false);
      }
    }, 500);

    return () => {
      if (debouncePending.current) {
        clearTimeout(debouncePending.current);
      }
    };
  }, [transcriptChunks.length, suggestionBatches, settings, isTranscribing, onAddSuggestionBatch, onError]);

  return { isGenerating };
}
