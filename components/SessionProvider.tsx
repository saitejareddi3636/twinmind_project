'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type {
  TranscriptChunk,
  SuggestionBatch,
  ChatMessage,
  SessionSettings,
} from '@/types';
import {
  DEFAULT_LIVE_SUGGESTION_PROMPT,
  DEFAULT_DETAILED_ANSWER_PROMPT,
  DEFAULT_CHAT_PROMPT,
} from '@/lib/prompts';
import { generateId } from '@/lib/utils';

interface SessionContextType {
  // Data
  transcriptChunks: TranscriptChunk[];
  suggestionBatches: SuggestionBatch[];
  chatMessages: ChatMessage[];
  settings: SessionSettings;
  
  // Transcript actions
  addTranscriptChunk: (text: string) => void;
  clearTranscript: () => void;
  
  // Suggestions actions
  addSuggestionBatch: (batch: SuggestionBatch) => void;
  
  // Chat actions
  addChatMessage: (message: ChatMessage) => void;
  
  // Settings actions
  updateSettings: (newSettings: Partial<SessionSettings>) => void;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

const MAX_TRANSCRIPT_CHUNKS = 100;
const MAX_SUGGESTION_BATCHES = 20;
const MAX_CHAT_MESSAGES = 50;

export const DEFAULT_SETTINGS: SessionSettings = {
  groqApiKey: '',
  liveSuggestionPrompt: DEFAULT_LIVE_SUGGESTION_PROMPT,
  detailedAnswerPrompt: DEFAULT_DETAILED_ANSWER_PROMPT,
  chatPrompt: DEFAULT_CHAT_PROMPT,
  suggestionContextWindow: 5,
  detailedAnswerContextWindow: 10,
};

interface SessionProviderProps {
  children: ReactNode;
}

export function SessionProvider({ children }: SessionProviderProps) {
  const [transcriptChunks, setTranscriptChunks] = useState<TranscriptChunk[]>([]);
  const [suggestionBatches, setSuggestionBatches] = useState<SuggestionBatch[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [settings, setSettings] = useState<SessionSettings>(DEFAULT_SETTINGS);
  const [isSettingsHydrated, setIsSettingsHydrated] = useState(false);

  // Load settings from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('twinmind-settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setSettings((prev) => ({ ...prev, ...parsed }));
      } catch (e) {
        console.error('Failed to load settings:', e);
      }
    }
    setIsSettingsHydrated(true);
  }, []);

  // Save settings to localStorage whenever they change
  useEffect(() => {
    if (!isSettingsHydrated) {
      return;
    }
    localStorage.setItem('twinmind-settings', JSON.stringify(settings));
  }, [settings, isSettingsHydrated]);

  const addTranscriptChunk = (text: string) => {
    const chunk: TranscriptChunk = {
      id: generateId(),
      text,
      timestamp: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }),
    };
    setTranscriptChunks((prev) => [...prev, chunk].slice(-MAX_TRANSCRIPT_CHUNKS));
  };

  const clearTranscript = () => {
    setTranscriptChunks([]);
    setSuggestionBatches([]);
    setChatMessages([]);
  };

  const addSuggestionBatch = (batch: SuggestionBatch) => {
    setSuggestionBatches((prev) => [batch, ...prev].slice(0, MAX_SUGGESTION_BATCHES));
  };

  const addChatMessage = (message: ChatMessage) => {
    setChatMessages((prev) => [...prev, message].slice(-MAX_CHAT_MESSAGES));
  };

  const updateSettings = (newSettings: Partial<SessionSettings>) => {
    setSettings((prev) => ({ ...prev, ...newSettings }));
  };

  const value: SessionContextType = {
    transcriptChunks,
    suggestionBatches,
    chatMessages,
    settings,
    addTranscriptChunk,
    clearTranscript,
    addSuggestionBatch,
    addChatMessage,
    updateSettings,
  };

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextType {
  const context = useContext(SessionContext);
  if (context === undefined) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
}
