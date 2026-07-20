import type { PublicWidgetConfig, StreamUpdate, WidgetMessage } from './types';

/** Talks to the public widget API (config, history, streaming chat). */
export class WidgetClient {
  constructor(
    private readonly apiBase: string,
    private readonly publicKey: string,
  ) {}

  private url(path: string): string {
    return `${this.apiBase}${path}`;
  }

  async getConfig(): Promise<PublicWidgetConfig> {
    const response = await fetch(
      this.url(`/api/widget/config?key=${encodeURIComponent(this.publicKey)}`),
    );
    if (!response.ok) throw new Error(`Failed to load widget config (${response.status}).`);
    const data = (await response.json()) as { config: PublicWidgetConfig };
    return data.config;
  }

  async getHistory(conversationId: string): Promise<WidgetMessage[]> {
    try {
      const response = await fetch(
        this.url(
          `/api/widget/conversations/${encodeURIComponent(conversationId)}?key=${encodeURIComponent(this.publicKey)}`,
        ),
      );
      if (!response.ok) return [];
      const data = (await response.json()) as { messages: WidgetMessage[] };
      return data.messages ?? [];
    } catch {
      return [];
    }
  }

  async streamChat(
    params: { message: string; conversationId?: string; visitorId?: string; signal?: AbortSignal },
    onUpdate: (update: StreamUpdate) => void,
  ): Promise<void> {
    const response = await fetch(this.url('/api/widget/chat'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        key: this.publicKey,
        message: params.message,
        conversationId: params.conversationId,
        visitorId: params.visitorId,
      }),
      ...(params.signal ? { signal: params.signal } : {}),
    });

    if (!response.ok || !response.body) {
      let message = `Request failed (${response.status}).`;
      try {
        const data = (await response.json()) as { error?: string };
        if (data.error) message = data.error;
      } catch {
        /* non-JSON error body */
      }
      throw new Error(message);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf('\n\n');
        const line = block.split('\n').find((entry) => entry.startsWith('data:'));
        if (!line) continue;
        try {
          onUpdate(JSON.parse(line.slice(5).trim()) as StreamUpdate);
        } catch {
          /* ignore malformed frame */
        }
      }
    }
  }
}
