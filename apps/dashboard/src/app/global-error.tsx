'use client';

import { useEffect } from 'react';

/** Report a client-side error to the server sink; best-effort, never throws. */
function reportClientError(error: Error & { digest?: string }): void {
  try {
    const body = JSON.stringify({
      message: error.message,
      digest: error.digest,
      stack: error.stack,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
    });
    const blob = new Blob([body], { type: 'application/json' });
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      navigator.sendBeacon('/api/client-error', blob);
    } else {
      void fetch('/api/client-error', {
        method: 'POST',
        body,
        keepalive: true,
        headers: { 'content-type': 'application/json' },
      });
    }
  } catch {
    /* best effort */
  }
}

/**
 * Root error boundary. Catches errors thrown by the root layout itself, so it
 * must render its own <html>/<body>. Kept dependency-free (no design-system
 * imports) since the failure may originate in shared providers.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
          fontFamily: 'system-ui, sans-serif',
          background: '#0a0a0a',
          color: '#fafafa',
          textAlign: 'center',
          padding: '1.5rem',
        }}
      >
        <h1 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Application error</h1>
        <p style={{ maxWidth: '28rem', fontSize: '0.875rem', color: '#a1a1aa' }}>
          A critical error prevented the app from loading. It has been logged. Please reload the
          page, and contact support if the problem persists.
        </p>
        {error.digest ? (
          <code style={{ fontSize: '0.75rem', color: '#a1a1aa' }}>Ref: {error.digest}</code>
        ) : null}
        <button
          onClick={reset}
          style={{
            padding: '0.5rem 1rem',
            borderRadius: '0.375rem',
            border: 'none',
            background: '#fafafa',
            color: '#0a0a0a',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Reload
        </button>
      </body>
    </html>
  );
}
