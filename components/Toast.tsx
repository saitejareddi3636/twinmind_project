'use client';

import React, { useState } from 'react';

export interface Toast {
  id: string;
  message: string;
  type: 'error' | 'success' | 'info';
  duration?: number;
}

const ToastContext = React.createContext<{
  toasts: Toast[];
  addToast: (message: string, type: Toast['type'], duration?: number) => void;
  removeToast: (id: string) => void;
} | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = (message: string, type: Toast['type'], duration = 4000) => {
    const id = Math.random().toString(36).substring(7);
    setToasts((prev) => [...prev, { id, message, type, duration }]);
    if (duration !== 0) setTimeout(() => removeToast(id), duration);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
      <div className="fixed bottom-5 right-5 z-50 space-y-2" style={{ maxWidth: 340 }}>
        {toasts.map((toast) => (
          <ToastMessage key={toast.id} toast={toast} onRemove={removeToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

const TOAST_CONFIG = {
  error:   { border: 'var(--rec)',     icon: '✕', iconBg: 'rgba(240,82,82,0.15)',    iconColor: 'var(--rec)'     },
  success: { border: 'var(--success)', icon: '✓', iconBg: 'rgba(52,211,153,0.15)',   iconColor: 'var(--success)' },
  info:    { border: 'var(--accent)',  icon: 'i', iconBg: 'rgba(129,140,248,0.15)',  iconColor: 'var(--accent)'  },
};

function ToastMessage({ toast, onRemove }: { toast: Toast; onRemove: (id: string) => void }) {
  const cfg = TOAST_CONFIG[toast.type];

  return (
    <div
      className="flex items-start gap-3 rounded-xl px-4 py-3 animate-in slide-in-from-right-4"
      style={{
        background: 'var(--bg-card)',
        border: `1px solid var(--border-strong)`,
        borderLeft: `3px solid ${cfg.border}`,
        boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
      }}
    >
      {/* Icon */}
      <div
        className="flex-shrink-0 flex items-center justify-center rounded-full text-xs font-bold mt-0.5"
        style={{ width: 20, height: 20, background: cfg.iconBg, color: cfg.iconColor }}
      >
        {cfg.icon}
      </div>

      {/* Message */}
      <p className="flex-1 text-sm leading-snug" style={{ color: 'var(--text-primary)' }}>
        {toast.message}
      </p>

      {/* Close */}
      <button
        onClick={() => onRemove(toast.id)}
        className="flex-shrink-0 mt-0.5"
        style={{ color: 'var(--text-muted)', lineHeight: 1 }}
      >
        <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" viewBox="0 0 24 24">
          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
}
