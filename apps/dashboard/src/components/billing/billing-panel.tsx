'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  cn,
  Progress,
} from '@chatbot-pro/ui';
import { Check, CreditCard, Loader2, Sparkles, Zap } from 'lucide-react';

import { useBilling, type Plan } from './use-billing';

function fmt(value: number): string {
  return value.toLocaleString('en-US');
}

function limitLabel(value: number | null): string {
  return value === null ? 'Unlimited' : fmt(value);
}

function statusTone(status: string): 'success' | 'secondary' | 'destructive' | 'outline' {
  if (status === 'ACTIVE' || status === 'TRIALING') return 'success';
  if (status === 'PENDING') return 'outline';
  if (status === 'CANCELLED' || status === 'PAST_DUE') return 'destructive';
  return 'secondary';
}

export function BillingPanel() {
  const { data, loading, busy, error, subscribe, cancel } = useBilling();

  if (loading) {
    return <p className="text-muted-foreground py-16 text-center text-sm">Loading billing…</p>;
  }
  if (!data) {
    return (
      <p className="text-destructive py-16 text-center text-sm">
        {error ?? 'Failed to load billing.'}
      </p>
    );
  }

  const currentIndex = data.plans.findIndex((plan) => plan.id === data.plan.id);

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-3 py-2.5 text-sm">
          {error}
        </div>
      )}

      {/* Current plan + usage */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span className="flex items-center gap-2">
                <CreditCard className="size-4" /> {data.plan.name}
              </span>
              <Badge variant={statusTone(data.status)}>{data.status.toLowerCase()}</Badge>
            </CardTitle>
            <CardDescription>
              {data.plan.priceUsd > 0 ? `$${data.plan.priceUsd}/mo` : 'No charge'}
              {data.trialEndsAt
                ? ` · trial ends ${new Date(data.trialEndsAt).toLocaleDateString()}`
                : ''}
              {data.currentPeriodEnd
                ? ` · renews ${new Date(data.currentPeriodEnd).toLocaleDateString()}`
                : ''}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {data.cancelAtPeriodEnd && (
              <p className="rounded-md border border-amber-500/30 bg-amber-500/5 px-2.5 py-2 text-xs text-amber-700 dark:text-amber-400">
                Cancels at the end of the current period.
              </p>
            )}
            {data.plan.priceUsd > 0 && !data.cancelAtPeriodEnd && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void cancel()}
                disabled={busy}
                className="w-fit"
              >
                Cancel subscription
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Usage this period</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <UsageMeter
              label="Messages"
              used={data.usage.messagesUsed}
              limit={data.limits.messagesPerMonth}
              over={data.overLimit.messages}
            />
            <UsageMeter
              label="Documents"
              used={data.usage.documentsUsed}
              limit={data.limits.documents}
              over={data.overLimit.documents}
            />
            <UsageMeter
              label="Seats"
              used={data.usage.seatsUsed}
              limit={data.limits.seats}
              over={data.overLimit.seats}
            />
          </CardContent>
        </Card>
      </div>

      {/* Plans */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {data.plans.map((plan, index) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            current={plan.id === data.plan.id}
            relation={
              index === currentIndex ? 'current' : index > currentIndex ? 'upgrade' : 'downgrade'
            }
            busy={busy}
            onSelect={() => void subscribe(plan.id)}
          />
        ))}
      </div>

      {/* History */}
      <Card className="gap-0 py-0">
        <CardHeader className="p-4">
          <CardTitle className="text-sm">Billing history</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {data.history.length === 0 ? (
            <p className="text-muted-foreground p-4 text-sm">No billing events yet.</p>
          ) : (
            <ul className="divide-y">
              {data.history.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium capitalize">{entry.type.replace(/_/g, ' ')}</span>
                    {entry.note && (
                      <span className="text-muted-foreground truncate text-xs">{entry.note}</span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-xs">
                    {entry.plan && <Badge variant="outline">{entry.plan.toLowerCase()}</Badge>}
                    {entry.amountUsd !== null && entry.amountUsd > 0 && (
                      <span className="font-mono">${entry.amountUsd.toFixed(2)}</span>
                    )}
                    <span className="text-muted-foreground">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function UsageMeter({
  label,
  used,
  limit,
  over,
}: {
  label: string;
  used: number;
  limit: number | null;
  over: boolean;
}) {
  const pct = limit === null ? 0 : Math.min(100, Math.round((used / limit) * 100));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span
          className={cn(
            'font-mono tabular-nums',
            over ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {fmt(used)} / {limitLabel(limit)}
        </span>
      </div>
      <Progress value={pct} className={cn(over && '[&>div]:bg-destructive')} />
    </div>
  );
}

function PlanCard({
  plan,
  current,
  relation,
  busy,
  onSelect,
}: {
  plan: Plan;
  current: boolean;
  relation: 'current' | 'upgrade' | 'downgrade';
  busy: boolean;
  onSelect: () => void;
}) {
  return (
    <Card
      className={cn(
        'flex flex-col',
        current && 'border-primary',
        plan.popular && 'ring-primary/30 ring-1',
      )}
    >
      <CardHeader className="gap-1">
        <CardTitle className="flex items-center justify-between text-base">
          {plan.name}
          {plan.popular && (
            <Badge className="gap-1">
              <Sparkles className="size-3" /> Popular
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          {plan.contactSales ? (
            <span className="text-foreground text-lg font-semibold">Custom</span>
          ) : (
            <span>
              <span className="text-foreground text-2xl font-semibold">${plan.priceUsd}</span>
              <span className="text-xs">/mo</span>
            </span>
          )}
          {plan.trialDays > 0 && <span className="ml-1 text-xs">· {plan.trialDays}-day trial</span>}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <ul className="flex flex-1 flex-col gap-1.5">
          {plan.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-xs">
              <Check className="text-primary mt-0.5 size-3.5 shrink-0" /> {feature}
            </li>
          ))}
        </ul>
        {current ? (
          <Button variant="outline" disabled className="w-full">
            Current plan
          </Button>
        ) : plan.contactSales ? (
          <Button variant="outline" asChild className="w-full">
            <a href="mailto:sales@chatbotpro.ai?subject=Enterprise%20plan">Contact sales</a>
          </Button>
        ) : (
          <Button
            variant={relation === 'upgrade' ? 'default' : 'outline'}
            onClick={onSelect}
            disabled={busy}
            className="w-full gap-1.5"
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : relation === 'upgrade' ? (
              <Zap className="size-4" />
            ) : null}
            {relation === 'upgrade' ? 'Upgrade' : 'Downgrade'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
