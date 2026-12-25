import { useEffect, useRef, useState } from 'react';

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'light' | 'dark' | 'auto';
      size?: 'normal' | 'compact' | 'flexible';
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    }
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileScriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (turnstileScriptPromise) return turnstileScriptPromise;

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-ofu-turnstile="1"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('TURNSTILE_LOAD')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src =
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.setAttribute('data-ofu-turnstile', '1');
    script.onload = () => resolve();
    script.onerror = () => {
      turnstileScriptPromise = null;
      reject(new Error('TURNSTILE_LOAD'));
    };
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

interface TurnstileWidgetProps {
  resetKey?: number;
  onTokenChange: (token: string) => void;
  onEnabledChange?: (enabled: boolean) => void;
}

export function TurnstileWidget({
  resetKey = 0,
  onTokenChange,
  onEnabledChange,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onTokenChange);
  const onEnabledRef = useRef(onEnabledChange);

  onTokenRef.current = onTokenChange;
  onEnabledRef.current = onEnabledChange;

  const [siteKey, setSiteKey] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/spam-check/config')
      .then(async (res) => {
        if (!res.ok) return { enabled: false, siteKey: null };
        return (await res.json()) as { enabled?: boolean; siteKey?: string | null };
      })
      .then((cfg) => {
        if (cancelled) return;
        const activeKey =
          cfg.enabled && typeof cfg.siteKey === 'string' && cfg.siteKey.trim()
            ? cfg.siteKey.trim()
            : null;
        setSiteKey(activeKey);
        onEnabledRef.current?.(Boolean(activeKey));
      })
      .catch(() => {
        if (cancelled) return;
        setSiteKey(null);
        onEnabledRef.current?.(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore cleanup errors
          }
          widgetIdRef.current = null;
        }

        setLoadError(null);
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          size: 'flexible',
          callback: (token: string) => {
            setLoadError(null);
            onTokenRef.current(token);
          },
          'expired-callback': () => {
            onTokenRef.current('');
          },
          'error-callback': () => {
            onTokenRef.current('');
            setLoadError(
              'The human check could not verify automatically. Please reload or try again.'
            );
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(
            'Could not load the human check right now. Please check your connection and reload.'
          );
        }
      });

    return () => {
      cancelled = true;
      onTokenRef.current('');
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore cleanup errors
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetKey === 0) return;
    onTokenRef.current('');
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Ignore reset errors
      }
    }
  }, [resetKey]);

  if (!siteKey) {
    return null;
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-primary">Human check</p>
      <div
        ref={containerRef}
        className="min-h-[66px] rounded-[var(--radius-control)] border border-hairline bg-surface-white p-2"
      />
      {loadError && (
        <p role="alert" className="text-xs font-medium text-red-800">
          {loadError}
        </p>
      )}
    </div>
  );
}
