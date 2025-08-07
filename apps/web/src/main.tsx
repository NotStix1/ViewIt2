import { StrictMode, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import './index.css';
import { router } from './router/routes';
import { queryClient } from './config/queryClient';
import { setupMocks } from './mocks/browser';
import { getEnv } from './config/env';
import { authStore } from './lib/authStore';
import { ToastProvider } from './components/ui/ToastProvider';

// App bootstrap wrapper to initialize auth/user state before rendering routes that need it
function Bootstrapper({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Load token from storage to memory (constructor already does), then validate user if token present
    authStore.bootstrap();
  }, []);
  return <>{children}</>;
}

// Initialize MSW in mock mode before app mounts
setupMocks().finally(() => {
  // Show a small dev banner when mock mode is active
  const { VITE_FEATURE_MOCK } = getEnv();
  if (import.meta.env.DEV && Number(VITE_FEATURE_MOCK) === 1) {
    // eslint-disable-next-line no-console
    console.info('[Mock Mode] MSW is active. Backend requests are intercepted.');
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <Bootstrapper>
            <a href="#main" className="skip-link">Skip to content</a>
            <RouterProvider router={router} />
          </Bootstrapper>
        </ToastProvider>
      </QueryClientProvider>
    </StrictMode>
  );
});