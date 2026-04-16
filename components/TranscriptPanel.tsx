'use client';

import React, { useEffect, useRef } from 'react';
import { useSession } from './SessionProvider';

export function TranscriptPanel() {
  const { transcriptChunks } = useSession();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcriptChunks]);

  if (transcriptChunks.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-center px-8">
        <div className="animate-in fade-in">
          <div
            className="mx-auto mb-4 flex items-center justify-center rounded-2xl"
            style={{ width: 48, height: 48, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)' }}
          >
            <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" style={{ color: 'var(--text-muted)' }}>
              <path d="M12 1a4 4 0 014 4v6a4 4 0 01-8 0V5a4 4 0 014-4z" />
              <path d="M19 10a7 7 0 01-14 0M12 19v4M8 23h8" />
            </svg>
          </div>
          <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>No transcript yet</p>
          <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
            Start recording to capture your conversation
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto scrollbar-thin p-3 space-y-2">
      {transcriptChunks.map((chunk, i) => (
        <div
          key={chunk.id}
          className="animate-in slide-in-from-bottom-1"
          style={{ animationDelay: `${Math.min(i * 30, 150)}ms` }}
        >
          <div
            className="rounded-xl p-4 transition-all duration-150 group"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderLeft: '3px solid var(--accent-dark)',
            }}
          >
            <div className="flex items-center gap-2 mb-2">
              <span
                className="text-xs font-mono font-semibold tabular-nums"
                style={{ color: 'var(--text-muted)' }}
              >
                {String(i + 1).padStart(2, '0')}
              </span>
              <span
                className="badge text-xs"
                style={{
                  background: 'rgba(99,102,241,0.08)',
                  color: 'var(--accent)',
                  padding: '2px 8px',
                  borderRadius: 99,
                }}
              >
                {chunk.timestamp}
              </span>
            </div>
            <p
              className="text-sm leading-relaxed"
              style={{ color: 'var(--text-primary)' }}
            >
              {chunk.text}
            </p>
          </div>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}
