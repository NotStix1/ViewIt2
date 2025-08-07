import * as React from 'react';
import { useToastContext } from './ToastProvider';

/**
 * useToast exposes helpers to show accessible, auto-dismissing toasts.
 * Defaults: top-right stack, max 3 visible, 4s duration, pause on hover.
 * Error toasts use role="alert", others use role="status".
 */
export function useToast() {
  const ctx = useToastContext();

  const success = React.useCallback(
    (message: string, opts?: { title?: string; duration?: number }) =>
      ctx.success(message, { title: opts?.title, duration: opts?.duration }),
    [ctx]
  );
  const error = React.useCallback(
    (message: string, opts?: { title?: string; duration?: number }) =>
      ctx.error(message, { title: opts?.title, duration: opts?.duration }),
    [ctx]
  );
  const info = React.useCallback(
    (message: string, opts?: { title?: string; duration?: number }) =>
      ctx.info(message, { title: opts?.title, duration: opts?.duration }),
    [ctx]
  );

  return {
    toasts: ctx.toasts,
    show: ctx.show,
    dismiss: ctx.dismiss,
    clearAll: ctx.clearAll,
    success,
    error,
    info
  };
}