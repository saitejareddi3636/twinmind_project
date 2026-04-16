'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from './SessionProvider';
import { downloadJSON, getFormattedDateTime } from '@/lib/utils';
import { buildExportData } from '@/lib/export';

interface HeaderProps {
  isRecording: boolean;
  isGenerating: boolean;
  onSettingsOpen: () => void;
}

export function Header({ isRecording, isGenerating, onSettingsOpen }: HeaderProps) {
  const { transcriptChunks, suggestionBatches, chatMessages, settings, clearTranscript } =
    useSession();
  const [isExporting, setIsExporting] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Live recording timer
  useEffect(() => {
    if (!isRecording) { setRecSeconds(0); return; }
    const t = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isRecording]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  };

  let statusLabel = 'Ready';
  let statusClass = 'status-ready';
  if (isRecording) { statusLabel = formatTime(recSeconds); statusClass = 'status-recording'; }
  else if (isGenerating) { statusLabel = 'Processing'; statusClass = 'status-processing'; }

  const hasData =
    transcriptChunks.length > 0 ||
    chatMessages.length > 0 ||
    suggestionBatches.length > 0;

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const exportData = buildExportData({
        exportedAt: getFormattedDateTime(),
        transcriptChunks,
        suggestionBatches,
        chatMessages,
        settings,
      });
      downloadJSON(exportData, `twinmind-${Date.now()}.json`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleClear = () => {
    if (showClearConfirm) {
      clearTranscript();
      setShowClearConfirm(false);
    } else {
      setShowClearConfirm(true);
      setTimeout(() => setShowClearConfirm(false), 3000);
    }
  };

  return (
    <header
      className="flex-shrink-0 flex items-center justify-between px-5"
      style={{
        height: 56,
        background: 'var(--bg-panel)',
        borderBottom: '1px solid var(--border)',
      }}
    >
      {/* Brand */}
      <div className="flex items-center gap-3">
        <div
          className="flex items-center justify-center rounded-xl"
          style={{
            width: 32,
            height: 32,
            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            boxShadow: '0 2px 12px rgba(99,102,241,0.4)',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M8 2L10.5 6H13L10.5 9L11.5 13L8 10.5L4.5 13L5.5 9L3 6H5.5L8 2Z" fill="white" />
          </svg>
        </div>
        <div>
          <div className="text-sm font-bold" style={{ color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
            TwinMind
          </div>
          <div className="text-xs" style={{ color: 'var(--text-muted)', marginTop: -1 }}>
            Meeting Copilot
          </div>
        </div>
      </div>

      {/* Center status */}
      <div className="flex items-center gap-2">
        <div
          className="flex items-center gap-2 px-3 py-1.5 rounded-full"
          style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
        >
          <span className={`w-2 h-2 rounded-full ${statusClass}`} />
          <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {statusLabel}
          </span>
        </div>
        {hasData && (
          <div
            className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-full text-xs"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
          >
            <span>{transcriptChunks.length} chunks</span>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <span>{chatMessages.length} msgs</span>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1">
        <button
          onClick={handleExport}
          disabled={isExporting || !hasData}
          className="btn-ghost"
          title={isExporting ? 'Exporting…' : 'Export session'}
        >
          <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
          </svg>
        </button>

        <button
          onClick={handleClear}
          className="btn-ghost"
          title={showClearConfirm ? 'Click again to confirm clear' : 'Clear session'}
          style={showClearConfirm ? { color: 'var(--rec)', background: 'var(--error-bg)' } : {}}
        >
          {showClearConfirm ? (
            <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
              <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
          ) : (
            <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
              <path d="M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
            </svg>
          )}
        </button>

        <div style={{ width: 1, height: 18, background: 'var(--border)', margin: '0 4px' }} />

        <button
          onClick={onSettingsOpen}
          className="btn-ghost"
          title="Settings"
        >
          <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
        </button>
      </div>
    </header>
  );
}
