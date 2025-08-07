import * as React from 'react';
import { createPortal } from 'react-dom';

type ToastVariant = 'success' | 'error' | 'info';

export type Toast = {
  id: string;
  title?: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number; // ms
};

type ToastContextValue = {
  toasts: Toast[];
  show: (t: Omit<Toast, 'id'> & { id?: string }) => string;
  dismiss: (id: string) => void;
  clearAll: () => void;
  success: (message: string, opts?: Partial<Toast>) => string;
  error: (message: string, opts?: Partial<Toast>) => string;
  info: (message: string, opts?: Partial<Toast>) => string;
};

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function useToastContext() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error('useToastContext must be used within ToastProvider');
  return ctx;
}

function useStablePortalRoot() {
  const [node, setNode] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => {
    const existing = document.getElementById('toast-root');
    if (existing) {
      setNode(existing as HTMLElement);
      return;
    }
    const el = document.createElement('div');
    el.id = 'toast-root';
    document.body.appendChild(el);
    setNode(el);
    return () => {
      try {
        document.body.removeChild(el);
      } catch {
        /* ignore */
      }
    };
  }, []);
  return node;
}

function ToastItem({
  t,
  onDismiss
}: {
  t: Toast;
  onDismiss: (id: string) => void;
}) {
  const [hovered, setHovered] = React.useState(false);
  const [remaining, setRemaining] = React.useState<number | null>(null);
  const startedAtRef = React.useRef<number | null>(null);
  const rafRef = React.useRef<number | null>(null);

  const duration = t.duration ?? 4000;

  React.useEffect(() => {
    if (duration === 0) return; // persistent
    const start = performance.now();
    startedAtRef.current = start;

    const tick = (now: number) => {
      if (hovered) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      const elapsed = now - (startedAtRef.current ?? now);
      if (elapsed >= duration) {
        onDismiss(t.id);
        return;
      }
      setRemaining(duration - elapsed);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.id, duration, hovered]);

  const role = t.variant === 'error' ? 'alert' : 'status';
  const ariaLive = t.variant === 'error' ? 'assertive' : 'polite';

  const accent =
    t.variant === 'success'
      ? 'bg-emerald-600'
      : t.variant === 'error'
      ? 'bg-red-600'
      : 'bg-sky-600';

  return (
    <div
      role={role}
      aria-live={ariaLive}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="pointer-events-auto relative w-80 overflow-hidden rounded-md border border-gray-700 bg-[rgb(var(--color-card))] text-sm shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
    >
      <div className={`absolute left-0 top-0 h-full w-1 ${accent}`} />
      <div className="flex items-start gap-3 p-3">
        <div className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          {t.title ? <div className="font-medium">{t.title}</div> : null}
          {t.description ? (
            <div className="mt-0.5 text-[13px] text-muted">{t.description}</div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => onDismiss(t.id)}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-gray-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          aria-label="Dismiss notification"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      </div>

      {duration > 0 ? (
        <div className="absolute inset-x-0 bottom-0 h-1 bg-gray-800" aria-hidden="true">
          <div
            className={`h-full ${accent}`}
            style={{
              width: remaining != null ? `${Math.max(0, (remaining / duration) * 100)}%` : '100%',
              transition: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'width 100ms linear'
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

export function ToastProvider({ children, max = 3 }: { children: React.ReactNode; max?: number }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);

  const dismiss = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearAll = React.useCallback(() => setToasts([]), []);

  const show = React.useCallback(
    (t: Omit<Toast, 'id'> & { id?: string }) => {
      const id = t.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => {
        const next = [{ ...t, id }, ...prev];
        return next.slice(0, max);
      });
      return id;
    },
    [max]
  );

  const success = React.useCallback((message: string, opts?: Partial<Toast>) => show({ description: message, variant: 'success', duration: 4000, ...opts }), [show]);
  const error = React.useCallback((message: string, opts?: Partial<Toast>) => show({ description: message, variant: 'error', duration: 4000, ...opts }), [show]);
  const info = React.useCallback((message: string, opts?: Partial<Toast>) => show({ description: message, variant: 'info', duration: 4000, ...opts }), [show]);

  const value = React.useMemo<ToastContextValue>(
    () => ({ toasts, show, dismiss, clearAll, success, error, info }),
    [toasts, show, dismiss, clearAll, success, error, info]
  );

  const portalRoot = useStablePortalRoot();

  return (
    <ToastContext.Provider value={value}>
      {children}
      {portalRoot
        ? createPortal(
            <div
              className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-end px-4 sm:px-6"
              aria-label="Notifications"
            >
              <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-sm flex-col items-stretch gap-3 overflow-y-auto">
                {toasts.map((t) => (
                  <ToastItem key={t.id} t={t} onDismiss={dismiss} />
                ))}
              </div>
            </div>,
            portalRoot
          )
        : null}
    </ToastContext.Provider>
  );
}