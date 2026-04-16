'use client';

import React, { useState, useEffect } from 'react';
import { useSession, DEFAULT_SETTINGS } from './SessionProvider';
import type { SessionSettings } from '@/types';
import { validateSettingsForSave } from '@/lib/settingsValidation';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Tab = 'general' | 'prompts';

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { settings, updateSettings } = useSession();
  const [localSettings, setLocalSettings] = useState(settings);
  const [apiKeyError, setApiKeyError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('general');

  const promptFields: Array<{ key: keyof Pick<SessionSettings, 'liveSuggestionPrompt' | 'detailedAnswerPrompt' | 'chatPrompt'>; label: string }> = [
    { key: 'liveSuggestionPrompt', label: 'Live Suggestion Prompt' },
    { key: 'detailedAnswerPrompt', label: 'Detailed Answer Prompt' },
    { key: 'chatPrompt', label: 'Chat Prompt' },
  ];

  // Sync when modal opens
  useEffect(() => {
    if (isOpen) {
      setLocalSettings(settings);
      setApiKeyError(null);
      setValidationError(null);
      setActiveTab('general');
    }
  }, [isOpen, settings]);

  const handleSave = () => {
    const validation = validateSettingsForSave(localSettings);

    if (!validation.isValid) {
      if (validation.errorType === 'apiKey') {
        setApiKeyError(validation.errorMessage);
        setValidationError(null);
        setActiveTab('general');
      } else {
        setValidationError(validation.errorMessage);
        setApiKeyError(null);
        setActiveTab('prompts');
      }
      return;
    }

    setApiKeyError(null);
    setValidationError(null);
    updateSettings(validation.sanitized);
    onClose();
  };

  const handleReset = () => {
    if (window.confirm('Reset all prompts to defaults? This cannot be undone.')) {
      const reset = {
        ...localSettings,
        liveSuggestionPrompt: DEFAULT_SETTINGS.liveSuggestionPrompt,
        detailedAnswerPrompt: DEFAULT_SETTINGS.detailedAnswerPrompt,
        chatPrompt: DEFAULT_SETTINGS.chatPrompt,
      };
      setLocalSettings(reset);
      updateSettings(reset);
      setActiveTab('general');
      setApiKeyError(null);
      setValidationError(null);
    }
  };

  if (!isOpen) return null;

  const tabStyle = (tab: Tab) => ({
    padding: '8px 16px',
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    border: 'none',
    transition: 'all 0.15s',
    background: activeTab === tab ? 'rgba(99,102,241,0.12)' : 'transparent',
    color: activeTab === tab ? 'var(--accent)' : 'var(--text-muted)',
  });

  const inputStyle = {
    background: 'var(--bg-input)',
    border: '1px solid var(--border)',
    color: 'var(--text-primary)',
    borderRadius: 10,
    padding: '10px 14px',
    fontSize: 13,
    outline: 'none',
    width: '100%',
    transition: 'border-color 0.15s, box-shadow 0.15s',
  };

  const labelStyle = {
    display: 'block',
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--text-secondary)',
    marginBottom: 6,
    letterSpacing: '0.01em',
  };

  const hintStyle = {
    fontSize: 11,
    color: 'var(--text-muted)',
    marginTop: 5,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-xl flex flex-col animate-in fade-in"
        style={{
          background: 'var(--bg-panel)',
          border: '1px solid var(--border-strong)',
          borderRadius: 16,
          maxHeight: '88vh',
          boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 flex-shrink-0"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Settings</h2>
          <button
            onClick={onClose}
            className="btn-ghost"
            style={{ padding: '6px' }}
          >
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" viewBox="0 0 24 24">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-4 pt-3 flex-shrink-0">
          <button style={tabStyle('general')} onClick={() => setActiveTab('general')}>General</button>
          <button style={tabStyle('prompts')} onClick={() => setActiveTab('prompts')}>Prompts</button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto scrollbar-thin px-6 py-5 space-y-5">
          {activeTab === 'general' && (
            <>
              {/* API Key */}
              <div>
                <label style={labelStyle}>Groq API Key</label>
                <div className="relative">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={localSettings.groqApiKey}
                    onChange={(e) => {
                      setLocalSettings({ ...localSettings, groqApiKey: e.target.value });
                      setApiKeyError(null);
                      setValidationError(null);
                    }}
                    placeholder="gsk_..."
                    style={{ ...inputStyle, paddingRight: 44 }}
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
                    type="button"
                    onClick={() => setShowApiKey((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--text-muted)', padding: 4 }}
                  >
                    {showApiKey ? (
                      <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                        <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22" />
                      </svg>
                    ) : (
                      <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                {apiKeyError && (
                  <p style={{ ...hintStyle, color: 'var(--rec)' }}>{apiKeyError}</p>
                )}
                {validationError && (
                  <p style={{ ...hintStyle, color: 'var(--rec)' }}>{validationError}</p>
                )}
                <p style={hintStyle}>
                  Get your key at{' '}
                  <a href="https://console.groq.com" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>
                    console.groq.com
                  </a>
                </p>
              </div>

              {/* Context windows */}
              <div
                className="rounded-xl p-4 space-y-4"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
              >
                <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Context Windows</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label style={labelStyle}>Live Suggestions</label>
                    <input
                      type="number" min={1} max={20}
                      value={localSettings.suggestionContextWindow}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        setLocalSettings({
                          ...localSettings,
                          suggestionContextWindow: Number.isFinite(parsed) ? parsed : 5,
                        });
                        setValidationError(null);
                      }}
                      style={inputStyle}
                      onFocus={(e) => { e.target.style.borderColor = 'var(--border-focus)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-glow-sm)'; }}
                      onBlur={(e) => { e.target.style.borderColor = 'var(--border)'; e.target.style.boxShadow = 'none'; }}
                    />
                    <p style={hintStyle}>chunks (default 5)</p>
                  </div>
                  <div>
                    <label style={labelStyle}>Detailed Answers</label>
                    <input
                      type="number" min={1} max={30}
                      value={localSettings.detailedAnswerContextWindow}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        setLocalSettings({
                          ...localSettings,
                          detailedAnswerContextWindow: Number.isFinite(parsed) ? parsed : 10,
                        });
                        setValidationError(null);
                      }}
                      style={inputStyle}
                      onFocus={(e) => { e.target.style.borderColor = 'var(--border-focus)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-glow-sm)'; }}
                      onBlur={(e) => { e.target.style.borderColor = 'var(--border)'; e.target.style.boxShadow = 'none'; }}
                    />
                    <p style={hintStyle}>chunks (default 10)</p>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'prompts' && (
            <>
              {promptFields.map(({ key, label }) => (
                <div key={key}>
                  <label style={labelStyle}>{label}</label>
                  <textarea
                    value={localSettings[key]}
                    onChange={(e) => {
                      setLocalSettings({ ...localSettings, [key]: e.target.value });
                      setValidationError(null);
                    }}
                    rows={6}
                    style={{
                      ...inputStyle,
                      fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                      fontSize: 11,
                      resize: 'vertical',
                      lineHeight: 1.6,
                    }}
                    onFocus={(e) => { e.target.style.borderColor = 'var(--border-focus)'; e.target.style.boxShadow = '0 0 0 3px var(--accent-glow-sm)'; }}
                    onBlur={(e) => { e.target.style.borderColor = 'var(--border)'; e.target.style.boxShadow = 'none'; }}
                  />
                </div>
              ))}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between px-6 py-4 flex-shrink-0 gap-3"
          style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-card)' }}
        >
          <button onClick={handleReset} className="btn-ghost text-xs" style={{ color: 'var(--text-muted)' }}>
            Reset Prompts
          </button>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn-secondary text-sm px-4 py-2">
              Cancel
            </button>
            <button onClick={handleSave} className="btn-primary text-sm px-4 py-2">
              Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
