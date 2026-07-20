'use client';

import { Button } from '@chatbot-pro/ui';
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
    /* best effort — reporting must never break the boundary */
  }
}

/**
 * Route-segment error boundary. Catches render/runtime errors below the root
 * layout, reports them, and offers a recovery action without a full reload.
 */
export default function Error({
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
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <h2 className="text-foreground text-xl font-semibold">Something went wrong</h2>
      <p className="text-muted-foreground max-w-md text-sm">
        An unexpected error occurred while rendering this page. The issue has been logged. You can
        retry, and if it keeps happening please contact support.
      </p>
      {error.digest ? (
        <code className="bg-muted text-muted-foreground rounded px-2 py-1 text-xs">
          Ref: {error.digest}
        </code>
      ) : null}
      <div className="flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" onClick={() => window.location.assign('/')}>
          Go home
        </Button>
      </div>
    </div>
  );
}
