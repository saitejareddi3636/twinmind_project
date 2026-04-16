'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useSession } from './SessionProvider';
import { generateId, getCurrentTimestamp } from '@/lib/utils';
import { getDetailedContext } from '@/lib/prompts';
import type { ChatMessage } from '@/types';

interface ChatPanelProps {
  onSuggestionProcessingChange?: (suggestionId: string | null, isLoading: boolean) => void;
}

/** Render simple markdown: **bold**, newlines, bullet lists */
function FormattedContent({ text }: { text: string }) {
  const paragraphs = text.split(/\n\n+/);
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {paragraphs.map((para, pi) => {
        const lines = para.split('\n');
        const isList = lines.every((l) => /^[-•*]\s/.test(l.trim()) || l.trim() === '');
        if (isList) {
          return (
            <ul key={pi} className="space-y-1 pl-3">
              {lines.filter((l) => l.trim()).map((l, li) => (
                <li key={li} className="flex gap-2">
                  <span style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 1 }}>·</span>
                  <span dangerouslySetInnerHTML={{ __html: renderInline(l.replace(/^[-•*]\s*/, '')) }} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={pi} dangerouslySetInnerHTML={{ __html: lines.map(renderInline).join('<br/>') }} />
        );
      })}
    </div>
  );
}

function renderInline(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

export function ChatPanel({ onSuggestionProcessingChange }: ChatPanelProps) {
  const { transcriptChunks, chatMessages, settings, addChatMessage } = useSession();
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const lastProcessedRef = useRef<string>('');

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isLoading]);

  // Auto-respond to suggestion clicks
  useEffect(() => {
    const last = chatMessages[chatMessages.length - 1];
    if (
      last &&
      last.role === 'user' &&
      last.isSuggestionExpansion === true &&
      lastProcessedRef.current !== last.id
    ) {
      lastProcessedRef.current = last.id;
      generateExpandedAnswer(last);
    }
  }, [chatMessages, settings]);

  const generateExpandedAnswer = async (msg: ChatMessage) => {
    if (!settings.groqApiKey) {
      setError('Add your Groq API key in Settings.');
      onSuggestionProcessingChange?.(null, false);
      return;
    }
    setIsLoading(true);
    setError(null);
    onSuggestionProcessingChange?.(msg.id, true);
    try {
      const transcriptContext = msg.transcriptContext || getDetailedContext(transcriptChunks, settings.detailedAnswerContextWindow);
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: msg.content,
          transcriptContext,
          chatHistory: chatMessages.filter((m) => m.id !== msg.id),
          apiKey: settings.groqApiKey,
          prompt: settings.detailedAnswerPrompt,
          isSuggestionExpansion: true,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed');
      const data = await res.json();
      addChatMessage({
        id: generateId(),
        role: 'assistant',
        content: data.response,
        timestamp: getCurrentTimestamp(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
      onSuggestionProcessingChange?.(null, false);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || isLoading) return;
    if (!settings.groqApiKey) { setError('Add your Groq API key in Settings.'); return; }
    if (transcriptChunks.length === 0) {
      setError('There is no transcript context yet. Record audio first, then ask a question.');
      return;
    }

    const userMsg: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: message.trim(),
      timestamp: getCurrentTimestamp(),
    };
    addChatMessage(userMsg);
    setMessage('');
    setIsLoading(true);
    setError(null);

    try {
      const transcriptContext = getDetailedContext(transcriptChunks, settings.detailedAnswerContextWindow);
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg.content,
          transcriptContext,
          chatHistory: chatMessages,
          apiKey: settings.groqApiKey,
          prompt: settings.chatPrompt,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Failed');
      const data = await res.json();
      addChatMessage({
        id: generateId(),
        role: 'assistant',
        content: data.response,
        timestamp: getCurrentTimestamp(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(`Could not get a chat answer right now. ${message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col" style={{ background: 'var(--bg-panel)' }}>
      {/* Messages */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
        {chatMessages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-center px-6">
            <div className="animate-in fade-in">
              <div
                className="mx-auto mb-4 flex items-center justify-center rounded-2xl"
                style={{ width: 48, height: 48, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)' }}
              >
                <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" style={{ color: 'var(--text-muted)' }}>
                  <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                </svg>
              </div>
              <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>No messages yet</p>
              <p className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>
                Click a suggestion or type a question below
              </p>
            </div>
          </div>
        ) : (
          chatMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} gap-2.5 animate-in slide-in-from-bottom-1`}
            >
              {/* Assistant avatar */}
              {msg.role === 'assistant' && (
                <div
                  className="flex-shrink-0 flex items-center justify-center rounded-full mt-0.5"
                  style={{
                    width: 28,
                    height: 28,
                    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                    boxShadow: '0 2px 8px rgba(99,102,241,0.3)',
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                    <path d="M8 2L10.5 6H13L10.5 9L11.5 13L8 10.5L4.5 13L5.5 9L3 6H5.5L8 2Z" fill="white" />
                  </svg>
                </div>
              )}

              <div style={{ maxWidth: '78%' }}>
                <div
                  className="rounded-2xl px-4 py-3"
                  style={
                    msg.role === 'user'
                      ? {
                          background: 'var(--accent-dark)',
                          color: '#fff',
                          borderBottomRightRadius: 4,
                          boxShadow: '0 2px 12px var(--accent-glow)',
                        }
                      : {
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border)',
                          borderBottomLeftRadius: 4,
                          color: 'var(--text-primary)',
                        }
                  }
                >
                  {msg.role === 'assistant' ? (
                    <FormattedContent text={msg.content} />
                  ) : (
                    <p className="text-sm leading-relaxed">{msg.content}</p>
                  )}
                </div>
                <p
                  className="text-xs mt-1 px-1"
                  style={{
                    color: 'var(--text-muted)',
                    textAlign: msg.role === 'user' ? 'right' : 'left',
                  }}
                >
                  {msg.timestamp}
                </p>
              </div>
            </div>
          ))
        )}

        {/* Typing indicator */}
        {isLoading && (
          <div className="flex justify-start gap-2.5 animate-in fade-in">
            <div
              className="flex-shrink-0 flex items-center justify-center rounded-full"
              style={{ width: 28, height: 28, background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                <path d="M8 2L10.5 6H13L10.5 9L11.5 13L8 10.5L4.5 13L5.5 9L3 6H5.5L8 2Z" fill="white" />
              </svg>
            </div>
            <div
              className="rounded-2xl px-4 py-3 flex items-center gap-1.5"
              style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderBottomLeftRadius: 4 }}
            >
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
            <p className="text-xs ml-1" style={{ color: 'var(--text-muted)' }}>Generating answer...</p>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input area */}
      <div
        className="flex-shrink-0 p-3 space-y-2"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        {error && (
          <div
            className="rounded-xl px-3 py-2.5 text-xs animate-in fade-in"
            style={{ background: 'var(--error-bg)', border: '1px solid rgba(240,82,82,0.2)', color: '#fca5a5' }}
          >
            {error}
          </div>
        )}
        <form onSubmit={sendMessage} className="flex items-center gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ask about the conversation…"
            disabled={isLoading}
            className="flex-1 text-sm rounded-xl px-4 py-2.5 outline-none transition-all duration-150"
            style={{
              background: 'var(--bg-input)',
              border: '1px solid var(--border)',
              color: 'var(--text-primary)',
            }}
            onFocus={(e) => {
              e.target.style.borderColor = 'var(--border-focus)';
              e.target.style.boxShadow = '0 0 0 3px var(--accent-glow-sm)';
            }}
            onBlur={(e) => {
              e.target.style.borderColor = 'var(--border)';
              e.target.style.boxShadow = 'none';
            }}
          />
          <button
            type="submit"
            disabled={isLoading || !message.trim()}
            className="flex-shrink-0 flex items-center justify-center rounded-xl transition-all duration-150"
            style={{
              width: 40,
              height: 40,
              background: isLoading || !message.trim() ? 'rgba(255,255,255,0.04)' : 'var(--accent-dark)',
              color: isLoading || !message.trim() ? 'var(--text-muted)' : '#fff',
              cursor: isLoading || !message.trim() ? 'not-allowed' : 'pointer',
              border: '1px solid var(--border)',
            }}
          >
            {isLoading ? (
              <span className="spinner" style={{ width: 14, height: 14 }} />
            ) : (
              <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
