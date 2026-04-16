'use client';

import React, { useState } from 'react';
import { useSession } from './SessionProvider';
import { SuggestionBatch } from './SuggestionBatch';
import { generateId, getCurrentTimestamp } from '@/lib/utils';
import { getTranscriptContext } from '@/lib/prompts';

interface SuggestionPanelProps {
  activeSuggestionId?: string | null;
  onSuggestionClick: (suggestionId: string, suggestionText: string, sourceContext?: string) => void;
}

export function SuggestionPanel({ activeSuggestionId, onSuggestionClick }: SuggestionPanelProps) {
  const { transcriptChunks, suggestionBatches, settings, addSuggestionBatch } = useSession();
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getRecentSuggestionTitles = () => {
    const recentTitles = suggestionBatches.slice(0, 3).flatMap((batch) => batch.suggestions.map((suggestion) => suggestion.title));
    return Array.from(new Set(recentTitles.map((title) => title.trim()).filter(Boolean))).slice(0, 9);
  };

  const generateSuggestions = async () => {
    if (transcriptChunks.length < 2) {
      setError('Record a little more audio before generating suggestions.');
      return;
    }
    if (!settings.groqApiKey) {
      setError('Add your Groq API key in Settings.');
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      const context = getTranscriptContext(transcriptChunks, settings.suggestionContextWindow);
      const recentSuggestionTitles = getRecentSuggestionTitles();
      const recentChunks = transcriptChunks.slice(-settings.suggestionContextWindow);
      const sourceChunkRange = {
        start: Math.max(0, transcriptChunks.length - recentChunks.length),
        end: transcriptChunks.length - 1,
      };
      const res = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: context,
          apiKey: settings.groqApiKey,
          prompt: settings.liveSuggestionPrompt,
          recentSuggestionTitles,
        }),
      });

      if (!res.ok) throw new Error((await res.json()).error || 'Failed to generate');

      const data = await res.json();
      if (data.suggestions?.length > 0) {
        const batchId = generateId();
        addSuggestionBatch({
          id: batchId,
          suggestions: data.suggestions.map((suggestion: { id: string }, idx: number) => ({
            ...suggestion,
            id: `${batchId}:${idx}:${suggestion.id}`,
          })),
          generatedAt: getCurrentTimestamp(),
          sourceContext: context,
          sourceChunkRange,
        });
      } else {
        const reason = typeof data?.meta?.diversityReason === 'string' ? data.meta.diversityReason : '';
        setError(
          reason
            ? `Suggestions were skipped: ${reason}`
            : 'No suggestions generated this round. Try recording a bit more context.'
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(`Could not generate suggestions right now. ${message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Toolbar */}
      <div className="flex-shrink-0 px-3 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
        <button
          onClick={generateSuggestions}
          disabled={isGenerating || transcriptChunks.length < 2}
          className="btn-secondary w-full"
        >
          {isGenerating ? (
            <>
              <span className="spinner" style={{ borderTopColor: 'var(--accent)', borderColor: 'var(--accent-glow)' }} />
              Generating…
            </>
          ) : transcriptChunks.length < 2 ? (
            <>
              <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                <path d="M12 2a10 10 0 100 20 10 10 0 000-20z" />
                <path d="M12 8v4M12 16h.01" />
              </svg>
              Need more transcript
            </>
          ) : (
            <>
              <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
              </svg>
              Refresh Suggestions
            </>
          )}
        </button>

        {error && (
          <div
            className="mt-2 rounded-xl px-3 py-2.5 text-xs animate-in fade-in"
            style={{ background: 'var(--error-bg)', border: '1px solid rgba(240,82,82,0.2)', color: '#fca5a5' }}
          >
            {error}
          </div>
        )}
      </div>

      {/* Batches list */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-3 space-y-4">
        {suggestionBatches.length === 0 ? (
          <div className="flex items-center justify-center h-full text-center px-6">
            <div className="animate-in fade-in">
              <div
                className="mx-auto mb-4 flex items-center justify-center rounded-2xl"
                style={{ width: 48, height: 48, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)' }}
              >
                <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" style={{ color: 'var(--text-muted)' }}>
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
              </div>
              <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>No suggestions yet</p>
              <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
                Record some audio and suggestions will appear automatically
              </p>
            </div>
          </div>
        ) : (
          [...suggestionBatches].reverse().map((batch) => (
            <SuggestionBatch
              key={batch.id}
              batch={batch}
              activeSuggestionId={activeSuggestionId}
              onSuggestionClick={(suggestionId, title, sourceContext) => onSuggestionClick(suggestionId, title, sourceContext)}
            />
          ))
        )}
      </div>
    </div>
  );
}
