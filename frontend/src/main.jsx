import React from 'react';
import ReactDOM from 'react-dom/client';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'sonner';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import { SWRProvider } from '@/app/providers/swr-provider';
import { CapabilityProvider } from '@/contexts/CapabilityContext';
import { GlobalSettingsObserver } from '@/components/settings/GlobalSettingsObserver';
import { OfflineSyncProvider } from '@/components/providers/OfflineSyncProvider';
import App from './App';
import './globals.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <ThemeProvider attribute="class" defaultTheme="light" disableTransitionOnChange>
    <SWRProvider>
      <CapabilityProvider>
        <OfflineSyncProvider />
        <GlobalSettingsObserver />
        <ErrorBoundary>
          <App />
          <Toaster position="top-right" richColors />
        </ErrorBoundary>
      </CapabilityProvider>
    </SWRProvider>
  </ThemeProvider>
);
