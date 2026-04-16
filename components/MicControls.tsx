'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useSession } from './SessionProvider';

interface MicControlsProps {
  onTranscribed: () => void;
  onTranscriptionComplete: () => void;
  onRecordingStart: () => void;
  onRecordingStop: () => void;
}

export function MicControls({
  onTranscribed,
  onTranscriptionComplete,
  onRecordingStart,
  onRecordingStop,
}: MicControlsProps) {
  const { addTranscriptChunk, settings } = useSession();
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recSeconds, setRecSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const autoChunkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Recording timer
  useEffect(() => {
    if (!isRecording) { setRecSeconds(0); return; }
    const t = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isRecording]);

  const formatTime = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const getMicErrorMessage = (err: unknown): string => {
    if (err instanceof DOMException) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
        return 'Microphone permission denied. Allow access in your browser site settings.';
      if (err.name === 'NotFoundError')
        return 'No microphone found. Connect one and try again.';
      if (err.name === 'NotReadableError')
        return 'Microphone is in use by another app.';
      if (err.name === 'SecurityError')
        return 'Blocked by browser security. Use localhost or HTTPS.';
    }
    if (err instanceof Error) return err.message;
    return 'Could not access your microphone.';
  };

  const startRecording = async () => {
    try {
      setError(null);
      if (autoChunkTimeoutRef.current) {
        clearTimeout(autoChunkTimeoutRef.current);
        autoChunkTimeoutRef.current = null;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('This browser does not support microphone recording.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => chunksRef.current.push(e.data);
      mediaRecorder.onstop = async () => { await transcribeChunk(); };

      mediaRecorder.start();
      setIsRecording(true);
      onRecordingStart();

      // Auto-chunk every 30 s
      const autoChunk = () => {
        if (mediaRecorderRef.current?.state !== 'inactive') {
          mediaRecorderRef.current?.stop();
          mediaRecorderRef.current?.start();
          autoChunkTimeoutRef.current = setTimeout(autoChunk, 30000);
        }
      };
      autoChunkTimeoutRef.current = setTimeout(autoChunk, 30000);
    } catch (err) {
      setError(getMicErrorMessage(err));
    }
  };

  const stopRecording = () => {
    if (autoChunkTimeoutRef.current) {
      clearTimeout(autoChunkTimeoutRef.current);
      autoChunkTimeoutRef.current = null;
    }
    mediaRecorderRef.current?.state !== 'inactive' && mediaRecorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setIsRecording(false);
    onRecordingStop();
  };

  useEffect(() => {
    return () => {
      if (autoChunkTimeoutRef.current) {
        clearTimeout(autoChunkTimeoutRef.current);
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const transcribeChunk = async () => {
    if (chunksRef.current.length === 0) return;
    setIsTranscribing(true);
    onTranscribed();
    try {
      const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
      const formData = new FormData();
      formData.append('audio', audioBlob);
      formData.append('apiKey', settings.groqApiKey);

      const res = await fetch('/api/transcribe', { method: 'POST', body: formData });
      if (!res.ok) throw new Error((await res.json()).error || 'Transcription failed');

      const data = await res.json();
      if (data.text) addTranscriptChunk(data.text);
      chunksRef.current = [];
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transcription error');
    } finally {
      setIsTranscribing(false);
      onTranscriptionComplete();
    }
  };

  if (!settings.groqApiKey) {
    return (
      <div
        className="w-full rounded-xl px-4 py-3 flex items-start gap-3"
        style={{ background: 'var(--warning-bg)', border: '1px solid rgba(251,191,36,0.2)' }}
      >
        <svg width="15" height="15" style={{ color: 'var(--warning)', flexShrink: 0, marginTop: 1 }} fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
        </svg>
        <div>
          <p className="text-xs font-semibold" style={{ color: 'var(--warning)' }}>API key required</p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>Add your Groq API key in Settings to enable recording.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-3">
      <div className="flex items-center gap-3">
        {/* Mic button */}
        <div className="relative flex-shrink-0">
          {/* Pulse rings when recording */}
          {isRecording && (
            <>
              <span
                className="absolute inset-0 rounded-full"
                style={{
                  background: 'var(--rec)',
                  opacity: 0,
                  animation: 'pulse-ring 1.4s ease-out infinite',
                }}
              />
              <span
                className="absolute inset-0 rounded-full"
                style={{
                  background: 'var(--rec)',
                  opacity: 0,
                  animation: 'pulse-ring-slow 1.4s ease-out infinite 0.5s',
                }}
              />
            </>
          )}
          <button
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isTranscribing}
            className="relative flex items-center justify-center rounded-full transition-all duration-200 select-none"
            style={{
              width: 52,
              height: 52,
              background: isTranscribing
                ? 'rgba(255,255,255,0.06)'
                : isRecording
                ? 'var(--rec-dark)'
                : 'var(--accent-dark)',
              boxShadow: isRecording
                ? '0 0 0 1px rgba(239,68,68,0.3), 0 4px 16px var(--rec-glow)'
                : isTranscribing
                ? 'none'
                : '0 4px 16px var(--accent-glow)',
              cursor: isTranscribing ? 'not-allowed' : 'pointer',
            }}
            title={isRecording ? 'Stop recording' : 'Start recording'}
          >
            {isTranscribing ? (
              <span className="spinner" />
            ) : isRecording ? (
              /* Stop square */
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 3,
                  background: '#fff',
                }}
              />
            ) : (
              /* Mic icon */
              <svg width="20" height="20" fill="white" viewBox="0 0 24 24">
                <path d="M12 1a4 4 0 014 4v6a4 4 0 01-8 0V5a4 4 0 014-4zm0 2a2 2 0 00-2 2v6a2 2 0 004 0V5a2 2 0 00-2-2z" />
                <path d="M19 10a1 1 0 10-2 0 5 5 0 01-10 0 1 1 0 10-2 0 7 7 0 006 6.93V19H9a1 1 0 000 2h6a1 1 0 000-2h-2v-2.07A7 7 0 0019 10z" />
              </svg>
            )}
          </button>
        </div>

        {/* Status text */}
        <div className="flex-1 min-w-0">
          {isRecording ? (
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--rec)' }}>
                Recording {formatTime(recSeconds)}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Click to stop and transcribe
              </p>
            </div>
          ) : isTranscribing ? (
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--warning)' }}>
                Transcribing…
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Converting audio to text
              </p>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Tap to start
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Chunks every 30 s
              </p>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div
          className="rounded-xl px-4 py-3 text-xs animate-in fade-in"
          style={{ background: 'var(--error-bg)', border: '1px solid rgba(240,82,82,0.2)', color: '#fca5a5' }}
        >
          <p className="font-semibold mb-0.5" style={{ color: 'var(--rec)' }}>Error</p>
          <p>{error}</p>
          {error.includes('macOS') || error.includes('permission') ? (
            <p className="mt-1.5" style={{ color: 'var(--text-muted)' }}>
              macOS: System Settings → Privacy &amp; Security → Microphone → enable your browser.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
