'use client';

import React from 'react';
import type { Suggestion } from '@/types';

const TYPE_CONFIG: Record<string, {
  className: string;
  icon: React.ReactNode;
  accentColor: string;
}> = {
  question: {
    className: 'type-question',
    accentColor: 'rgba(99,102,241,0.3)',
    icon: (
      <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3M12 17h.01" />
      </svg>
    ),
  },
  insight: {
    className: 'type-insight',
    accentColor: 'rgba(168,85,247,0.3)',
    icon: (
      <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
        <path d="M9 18h6M10 22h4M12 2a7 7 0 017 7 7 7 0 01-3.5 6.06V17a1 1 0 01-1 1h-5a1 1 0 01-1-1v-1.94A7 7 0 015 9a7 7 0 017-7z" />
      </svg>
    ),
  },
  action: {
    className: 'type-action',
    accentColor: 'rgba(52,211,153,0.3)',
    icon: (
      <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
  },
};

interface SuggestionCardProps {
  suggestion: Suggestion;
  isActive?: boolean;
  isLoading?: boolean;
  onClick: () => void;
}

function formatSuggestionType(type: string): string {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export function SuggestionCard({ suggestion, isActive, isLoading, onClick }: SuggestionCardProps) {
  const config = TYPE_CONFIG[suggestion.type] ?? TYPE_CONFIG.question;

  return (
    <button
      onClick={onClick}
      disabled={isLoading}
      aria-busy={isLoading}
      className="w-full text-left rounded-xl transition-all duration-200 p-4 group animate-in slide-in-from-bottom-1 select-none"
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        display: 'block',
        opacity: isLoading ? 0.9 : 1,
        boxShadow: isActive ? `0 0 0 1px ${config.accentColor}, 0 10px 24px rgba(0,0,0,0.18)` : undefined,
        transform: isActive ? 'translateY(-1px)' : 'none',
      }}
      onMouseEnter={(e) => {
        if (isLoading) return;
        const el = e.currentTarget;
        el.style.background = 'var(--bg-card-hover)';
        el.style.borderColor = config.accentColor;
        el.style.boxShadow = `0 0 0 1px ${config.accentColor}, 0 8px 24px rgba(0,0,0,0.25)`;
        el.style.transform = 'translateY(-1px)';
      }}
      onMouseLeave={(e) => {
        if (isLoading) return;
        const el = e.currentTarget;
        el.style.background = 'var(--bg-card)';
        el.style.borderColor = 'var(--border)';
        el.style.boxShadow = 'none';
        el.style.transform = 'none';
      }}
    >
      <div className="flex items-center justify-between mb-2.5">
        <span className={`badge ${config.className}`}>
          {config.icon}
          {formatSuggestionType(suggestion.type)}
        </span>
        <svg
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          viewBox="0 0 24 24"
          className="opacity-0 group-hover:opacity-100 transition-opacity duration-200"
          style={{ color: 'var(--text-muted)' }}
        >
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </svg>
      </div>
      <h4
        className="text-sm font-semibold leading-snug mb-1.5"
        style={{ color: 'var(--text-primary)' }}
      >
        {suggestion.title}
      </h4>
      <p
        className="text-xs leading-relaxed line-clamp-2"
        style={{ color: 'var(--text-secondary)' }}
      >
        {suggestion.preview}
      </p>
      {isLoading && (
        <div className="mt-3 flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--accent)' }}>
          <span className="spinner" style={{ width: 10, height: 10, borderTopColor: 'var(--accent)', borderColor: 'var(--accent-glow)' }} />
          Generating answer...
        </div>
      )}
    </button>
  );
}
