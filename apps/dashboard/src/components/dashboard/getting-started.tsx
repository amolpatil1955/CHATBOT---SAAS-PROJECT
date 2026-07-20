import { Progress } from '@chatbot-pro/ui';
import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import Link from 'next/link';

export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  href: string;
  done: boolean;
}

export function GettingStarted({ steps }: { steps: OnboardingStep[] }) {
  const gettingStarted = steps;
  const completed = gettingStarted.filter((step) => step.done).length;
  const total = gettingStarted.length || 1;
  const percent = Math.round((completed / total) * 100);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">
            {completed} of {total} steps complete
          </span>
          <span className="text-muted-foreground tabular-nums">{percent}%</span>
        </div>
        <Progress value={percent} className="mt-2.5" />
      </div>

      <ul className="flex flex-col gap-0.5">
        {gettingStarted.map((step) => (
          <li key={step.id}>
            <Link
              href={step.href}
              className="hover:bg-accent/60 group flex items-start gap-3 rounded-lg px-2.5 py-2.5 transition-colors"
            >
              {step.done ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-500" />
              ) : (
                <Circle className="text-muted-foreground/70 mt-0.5 size-5 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <span
                  className={
                    'text-sm font-medium ' +
                    (step.done ? 'text-muted-foreground line-through' : 'text-foreground')
                  }
                >
                  {step.title}
                </span>
                <p className="text-muted-foreground text-xs">{step.description}</p>
              </div>
              {!step.done && (
                <ArrowRight className="text-muted-foreground mt-0.5 size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
