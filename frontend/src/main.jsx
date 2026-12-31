import React from 'react';
import ReactDOM from 'react-dom/client';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'sonner';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import { SWRProvider } from '@/app/providers/swr-provider';
import { CapabilityProvider } from '@/contexts/CapabilityContext';
import { GlobalSettingsObserver } from '@/components/settings/GlobalSettingsObserver';
import { OfflineSyncProvider } from '@/components/providers/OfflineSyncProvider';
import ZoomEffect from '@/components/common/ZoomEffect';
import SubscriptionGate from '@/app/subscription-gate';
import { buildSmartFileName, normalizeFilterLabel } from '@/lib/exportUtils';
import App from './App';
import './globals.css';

if (typeof window !== 'undefined' && window.api?.openPrintPreview) {
  const extractTemplateFilter = (doc) => {
    try {
      const text = doc?.body?.innerText || '';
      const m = text.match(/(?:Period|Date Range|Date)\s*:\s*([^\n]+)/i);
      if (m?.[1]) {
        const norm = normalizeFilterLabel(m[1]);
        if (norm) return norm;
      }
    } catch {
      /* ignore */
    }
    return '';
  };

  const openTemplatePreview = (doc, fallbackTitle) => {
    try {
      const html = doc?.documentElement?.outerHTML;
      const baseTitle = doc?.title || fallbackTitle || document.title;
      const tplFilter = extractTemplateFilter(doc);
      const smartTitle = buildSmartFileName(baseTitle, '', tplFilter);
      window.api.openPrintPreview({
        html,
        title: smartTitle,
        baseHref: document.baseURI || window.location.href,
      });
    } catch {
      window.api.openPrintPreview();
    }
  };

  window.print = () => {
    window.api.openPrintPreview({
      title: buildSmartFileName(document.title),
      baseHref: document.baseURI || window.location.href,
    });
  };

  // Intercept hidden print iframes created by react-to-print so every report/invoice
  // template renders inside our Print Preview instead of the legacy Win32 print dialog.
  const hookIframePrint = (iframe) => {
    const attach = () => {
      try {
        const win = iframe.contentWindow;
        if (!win || win.__codeskPrintHooked) return;
        win.__codeskPrintHooked = true;
        win.print = () => {
          openTemplatePreview(iframe.contentDocument, document.title);
          try {
            win.dispatchEvent(new Event('afterprint'));
          } catch {
            /* ignore */
          }
        };
      } catch {
        /* cross-origin iframe */
      }
    };
    attach();
    iframe.addEventListener('load', attach);
  };

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node?.tagName === 'IFRAME') {
          hookIframePrint(node);
        }
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      window.print();
    }
  });
}

if (typeof window !== 'undefined' && window.api?.setThemeBackground) {
  const syncWindowBg = () => {
    try {
      window.api.setThemeBackground(document.documentElement.classList.contains('dark'));
    } catch {
      /* ignore */
    }
  };
  syncWindowBg();
  new MutationObserver(syncWindowBg).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <ThemeProvider attribute="class" defaultTheme="light" disableTransitionOnChange>
    <SWRProvider>
      <CapabilityProvider>
        <OfflineSyncProvider />
        <GlobalSettingsObserver />
        <ZoomEffect />
        <ErrorBoundary>
          <SubscriptionGate>
            <App />
          </SubscriptionGate>
          <Toaster position="top-right" richColors />
        </ErrorBoundary>
      </CapabilityProvider>
    </SWRProvider>
  </ThemeProvider>
);
