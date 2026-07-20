'use client';

import { useCallback, useEffect, useState } from 'react';

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  createdAt: string;
  revoked: boolean;
}

export function useMcpKeys() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [created, setCreated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/mcp/keys');
      const data = (await response.json()) as { keys?: ApiKey[] };
      setKeys(data.keys ?? []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = useCallback(
    async (name: string) => {
      setBusy(true);
      try {
        const response = await fetch('/api/mcp/keys', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name }),
        });
        const data = (await response.json()) as { key?: string };
        if (data.key) setCreated(data.key);
        await load();
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  const revoke = useCallback(
    async (id: string) => {
      await fetch(`/api/mcp/keys/${id}`, { method: 'DELETE' });
      await load();
    },
    [load],
  );

  return { keys, loading, created, busy, create, revoke, clearCreated: () => setCreated(null) };
}
