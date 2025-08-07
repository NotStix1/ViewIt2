import { useEffect, useReducer, type ReactElement } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { authStore } from './authStore';
import { getEnv } from '../config/env';

export function PrivateRoute({ children }: { children: ReactElement }) {
  const location = useLocation();
  const [, force] = useReducer((x: number) => x + 1, 0);

  useEffect(() => {
    // ensure bootstrap runs once
    authStore.bootstrap();
    const unsub = authStore.subscribe(force);
    return unsub;
  }, []);

  const authed = authStore.isAuthenticated();
  const loading = !authStore.isBootstrapped() || authStore.isLoadingUser();

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted">
        <div className="animate-pulse">Loading...</div>
      </div>
    );
  }

  if (!authed) {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }

  // Dev banner indicating mock mode
  const { VITE_FEATURE_MOCK } = getEnv();
  return (
    <>
      {import.meta.env.DEV && Number(VITE_FEATURE_MOCK) === 1 ? (
        <div className="fixed bottom-3 left-3 z-40 rounded bg-amber-500/20 px-2 py-1 text-xs text-amber-300 backdrop-blur">
          Mock mode active
        </div>
      ) : null}
      {children}
    </>
  );
}