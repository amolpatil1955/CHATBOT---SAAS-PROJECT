'use client';

import { useCallback, useEffect, useState } from 'react';

export interface PlanLimits {
  messagesPerMonth: number | null;
  documents: number | null;
  seats: number | null;
}

export interface Plan {
  id: string;
  key: string;
  name: string;
  priceUsd: number;
  interval: string;
  trialDays: number;
  limits: PlanLimits;
  features: string[];
  popular?: boolean;
  contactSales?: boolean;
}

export interface Usage {
  messagesUsed: number;
  documentsUsed: number;
  seatsUsed: number;
  periodStart: string;
}

export interface HistoryEntry {
  id: string;
  type: string;
  plan: string | null;
  amountUsd: number | null;
  status: string | null;
  note: string | null;
  createdAt: string;
}

export interface BillingData {
  plan: Plan;
  status: string;
  provider: string;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
  usage: Usage;
  limits: PlanLimits;
  overLimit: { messages: boolean; documents: boolean; seats: boolean };
  plans: Plan[];
  history: HistoryEntry[];
}

export function useBilling() {
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/billing');
      const json = (await response.json()) as BillingData & { error?: string };
      if (!response.ok) setError(json.error ?? 'Failed to load billing.');
      else setData(json);
    } catch {
      setError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const subscribe = useCallback(
    async (planId: string) => {
      setBusy(true);
      setError(null);
      try {
        const response = await fetch('/api/billing/subscribe', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ plan: planId }),
        });
        const json = (await response.json()) as { confirmationUrl?: string | null; error?: string };
        if (!response.ok) {
          setError(json.error ?? 'Failed to change plan.');
          return;
        }
        if (json.confirmationUrl) {
          window.location.href = json.confirmationUrl;
          return;
        }
        await load();
      } catch {
        setError('Could not reach the server.');
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  const cancel = useCallback(async () => {
    setBusy(true);
    try {
      await fetch('/api/billing/cancel', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ immediate: false }),
      });
      await load();
    } finally {
      setBusy(false);
    }
  }, [load]);

  return { data, loading, busy, error, subscribe, cancel };
}
