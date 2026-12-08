import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'trustedTypes' in window) {
  const tt = (
    window as unknown as {
      trustedTypes?: {
        defaultPolicy?: unknown;
        createPolicy: (
          name: string,
          rules: {
            createHTML?: (input: string) => string;
            createScript?: (input: string) => string;
            createScriptURL?: (input: string) => string;
          }
        ) => unknown;
      };
    }
  ).trustedTypes;

  if (tt && !tt.defaultPolicy) {
    const ALLOWED_SCRIPT_ORIGINS = new Set([
      window.location.origin,
      'https://apis.google.com',
      'https://www.gstatic.com',
      'https://www.youtube.com',
      'https://s.ytimg.com',
    ]);
    try {
      tt.createPolicy('default', {
        createHTML: (input: string) =>
          input
            .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
            .replace(/\son[a-z]+\s*=/gi, ' data-blocked-handler='),
        createScriptURL: (input: string) => {
          const parsed = new URL(input, window.location.origin);
          if (ALLOWED_SCRIPT_ORIGINS.has(parsed.origin)) {
            return parsed.href;
          }
          throw new TypeError(`Blocked untrusted script URL: ${parsed.origin}`);
        },
        createScript: (input: string) => {
          throw new TypeError(`Blocked untrusted script evaluation (${input.length} chars)`);
        },
      });
    } catch {
      // Policy already defined
    }
  }
}

if (typeof document !== 'undefined') {
  const fontHref =
    'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Outfit:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap';
  if (!document.querySelector(`link[href="${fontHref}"]`)) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = fontHref;
    document.head.appendChild(link);
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ZYVCRAMusic render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0B0E] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full p-6 rounded-2xl bg-[#141418] border border-white/[0.1] space-y-4 text-center">
            <h1 className="font-display text-xl font-bold">Playback view encountered an issue</h1>
            <p className="text-sm text-zinc-400">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#D81B43] hover:bg-[#BE123C] text-white text-sm font-semibold"
            >
              Reload ZYVCRAMusic
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
