'use client';

import { Badge, Button } from '@chatbot-pro/ui';
import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface ChatBotProGlobal {
  init(options: { publicKey: string; apiBase?: string; openOnLoad?: boolean }): {
    destroy(): void;
  };
}

/**
 * Mounts the real embed bundle on an otherwise-empty page. Nothing here mirrors
 * or re-implements the widget: whatever the customer would see is what renders,
 * driven entirely by the saved config fetched from `/api/widget/config`.
 */
export function PreviewStage({ publicKey, enabled }: { publicKey: string; enabled: boolean }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const scope = window as unknown as { ChatBotPro?: ChatBotProGlobal };
    let handle: { destroy(): void } | undefined;

    const boot = (): void => {
      handle = scope.ChatBotPro?.init({
        publicKey,
        apiBase: window.location.origin,
        openOnLoad: true,
      });
      setReady(true);
    };

    if (scope.ChatBotPro) {
      boot();
      return () => handle?.destroy();
    }

    const script = document.createElement('script');
    script.src = '/widget/chatbot-pro-widget.js';
    // The bundle self-boots from its own data-* attributes; we init explicitly.
    script.dataset.auto = 'false';
    script.addEventListener('load', boot);
    script.addEventListener('error', () => setFailed(true));
    document.body.appendChild(script);

    return () => {
      handle?.destroy();
      script.remove();
    };
  }, [publicKey]);

  return (
    <div className="relative min-h-svh">
      {/* Deliberately minimal chrome: a way back, and nothing else. */}
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-4 py-3">
        <Button asChild variant="ghost" size="sm" className="gap-1.5">
          <Link href="/widget">
            <ArrowLeft className="size-3.5" /> Back to builder
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant={enabled ? 'success' : 'secondary'}>{enabled ? 'Live' : 'Disabled'}</Badge>
          <Badge variant="outline">Saved settings</Badge>
        </div>
      </header>

      <div className="text-muted-foreground flex min-h-svh flex-col items-center justify-center gap-2 px-6 text-center">
        {failed ? (
          <p className="text-destructive text-sm">
            Could not load the widget bundle. Rebuild it with{' '}
            <code className="font-mono text-xs">pnpm --filter @chatbot-pro/widget-embed build</code>
            .
          </p>
        ) : !ready ? (
          <p className="flex items-center gap-2 text-sm">
            <Loader2 className="size-4 animate-spin" /> Loading the widget…
          </p>
        ) : (
          <>
            <p className="text-sm font-medium">This is your live widget.</p>
            <p className="max-w-md text-xs">
              It behaves exactly as it will on your storefront — send it a real question. Only saved
              settings are applied here, so save the builder first to see your latest changes.
            </p>
            {!enabled ? (
              <p className="text-xs">
                The widget is currently disabled, so it will not appear on your storefront.
              </p>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
