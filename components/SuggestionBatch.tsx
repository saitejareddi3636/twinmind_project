'use client';

import React from 'react';
import type { SuggestionBatch as SuggestionBatchType } from '@/types';
import { SuggestionCard } from './SuggestionCard';

interface SuggestionBatchProps {
  batch: SuggestionBatchType;
  activeSuggestionId?: string | null;
  onSuggestionClick: (suggestionId: string, title: string, sourceContext?: string) => void;
}

export function SuggestionBatch({ batch, activeSuggestionId, onSuggestionClick }: SuggestionBatchProps) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 space-y-2">
      {/* Timestamp divider */}
      <div className="flex items-center gap-2 px-1">
        <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
        <span
          className="flex items-center gap-1.5 text-xs"
          style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}
        >
          <svg width="11" height="11" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm.5 5H11v6l5.25 3.15.75-1.23-4.5-2.67z" />
          </svg>
          {batch.generatedAt}
        </span>
        <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
      </div>

      {/* Cards */}
      <div className="space-y-2">
        {batch.suggestions.map((s) => (
          <SuggestionCard
            key={s.id}
            suggestion={s}
            isActive={activeSuggestionId === s.id}
            isLoading={activeSuggestionId === s.id}
            onClick={() => onSuggestionClick(s.id, s.title, batch.sourceContext)}
          />
        ))}
      </div>
    </div>
  );
}
