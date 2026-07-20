import { Card, CardContent } from '@chatbot-pro/ui';
import { Minus, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';

import type { DeltaTone } from '@/lib/mock-data';

import { formatDelta } from '@/lib/format';

const toneClass: Record<DeltaTone, string> = {
  positive: 'text-emerald-600 dark:text-emerald-400',
  negative: 'text-rose-600 dark:text-rose-400',
  neutral: 'text-muted-foreground',
};

interface StatCardProps {
  label: string;
  value: string;
  delta: number;
  tone: DeltaTone;
  hint: string;
  icon: LucideIcon;
}

export function StatCard({ label, value, delta, tone, hint, icon: Icon }: StatCardProps) {
  const TrendIcon = delta === 0 ? Minus : delta > 0 ? TrendingUp : TrendingDown;

  return (
    <Card className="gap-0 py-0 transition-shadow hover:shadow-md">
      <CardContent className="flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground text-sm font-medium">{label}</span>
          <div className="bg-muted/70 text-muted-foreground flex size-8 items-center justify-center rounded-lg">
            <Icon className="size-4" />
          </div>
        </div>
        <span className="text-[1.75rem] font-semibold tabular-nums leading-none tracking-tight">
          {value}
        </span>
        <div className="flex items-center gap-1.5 text-xs">
          <span className={`inline-flex items-center gap-0.5 font-medium ${toneClass[tone]}`}>
            <TrendIcon className="size-3.5" />
            {formatDelta(delta)}
          </span>
          <span className="text-muted-foreground">{hint}</span>
        </div>
      </CardContent>
    </Card>
  );
}
