'use client';

import React, { useRef, useState } from 'react';
import { SessionProvider, useSession } from '@/components/SessionProvider';
import { Header } from '@/components/Header';
import { MicControls } from '@/components/MicControls';
import { TranscriptPanel } from '@/components/TranscriptPanel';
import { SuggestionPanel } from '@/components/SuggestionPanel';
import { ChatPanel } from '@/components/ChatPanel';
import { SettingsModal } from '@/components/SettingsModal';
import { ToastProvider, useToast } from '@/components/Toast';
import { useAutoSuggest } from '@/lib/hooks/useAutoSuggest';
import { generateId, getCurrentTimestamp } from '@/lib/utils';
import type { ChatMessage } from '@/types';

function PageContent({
  onSettingsOpen,
}: {
  onSettingsOpen: () => void;
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [activeSuggestionId, setActiveSuggestionId] = useState<string | null>(null);
  const pendingSuggestionIdRef = useRef<string | null>(null);
  const { transcriptChunks, suggestionBatches, settings, addSuggestionBatch, addChatMessage } =
    useSession();
  const { addToast } = useToast();

  const { isGenerating: isAutoGenerating } = useAutoSuggest(
    transcriptChunks,
    suggestionBatches,
    settings,
    transcribing,
    addSuggestionBatch,
    (error) => {
      if (error.includes('API key')) {
        addToast('Please add your Groq API key in Settings', 'error');
      } else {
        addToast(error, 'info');
      }
    }
  );

  const handleSuggestionClick = (suggestionId: string, suggestionText: string, sourceContext?: string) => {
    if (pendingSuggestionIdRef.current === suggestionId || activeSuggestionId === suggestionId) {
      return;
    }

    pendingSuggestionIdRef.current = suggestionId;

    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: suggestionText,
      timestamp: getCurrentTimestamp(),
      isSuggestionExpansion: true,
      transcriptContext: sourceContext,
    };
    addChatMessage(userMessage);
    setActiveSuggestionId(suggestionId);
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden" style={{ background: 'var(--bg-base)' }}>
      <Header
        isRecording={isRecording}
        isGenerating={isAutoGenerating}
        onSettingsOpen={onSettingsOpen}
      />

      {/* Responsive workspace: mobile 1 col, tablet 2 cols, desktop 3 cols */}
      <div className="flex-1 overflow-auto p-3">
        <div className="grid min-h-full grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {/* Left — Transcript */}
        <div className="panel min-h-[320px] md:min-h-[420px] xl:min-h-0">
          <div className="panel-header" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 12 }}>
            <div className="flex items-center justify-between w-full">
              <span className="panel-label">Live Transcript</span>
              {transcribing && (
                <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--warning)' }}>
                  <span className="spinner" style={{ width: 10, height: 10, borderTopColor: 'var(--warning)', borderColor: 'rgba(251,191,36,0.2)' }} />
                  Transcribing
                </span>
              )}
            </div>
            <MicControls
              onTranscribed={() => setTranscribing(true)}
              onTranscriptionComplete={() => setTranscribing(false)}
              onRecordingStart={() => setIsRecording(true)}
              onRecordingStop={() => setIsRecording(false)}
            />
          </div>
          <div className="flex-1 overflow-hidden min-h-0">
            <TranscriptPanel />
          </div>
        </div>

        {/* Middle — Suggestions */}
        <div className="panel min-h-[320px] md:min-h-[420px] xl:min-h-0">
          <div className="panel-header">
            <span className="panel-label">Smart Suggestions</span>
            {isAutoGenerating && (
              <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--accent)' }}>
                <span className="spinner" style={{ width: 10, height: 10, borderTopColor: 'var(--accent)', borderColor: 'var(--accent-glow)' }} />
                Generating
              </span>
            )}
          </div>
          <div className="flex-1 overflow-hidden min-h-0">
            <SuggestionPanel activeSuggestionId={activeSuggestionId} onSuggestionClick={handleSuggestionClick} />
          </div>
        </div>

        {/* Right — Chat */}
        <div className="panel min-h-[320px] md:col-span-2 md:min-h-[420px] xl:col-span-1 xl:min-h-0">
          <div className="panel-header">
            <span className="panel-label">AI Chat</span>
          </div>
          <div className="flex-1 overflow-hidden min-h-0">
            <ChatPanel onSuggestionProcessingChange={(suggestionId, isLoading) => {
              if (!isLoading) {
                pendingSuggestionIdRef.current = null;
              }
              setActiveSuggestionId(isLoading ? suggestionId : null);
            }} />
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  return (
    <ToastProvider>
      <SessionProvider>
        <PageContent
          onSettingsOpen={() => setIsSettingsOpen(true)}
        />
        <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
      </SessionProvider>
    </ToastProvider>
  );
}
