'use client';

import { Progress, ScrollArea } from '@chatbot-pro/ui';
import { Sparkles } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { isNavActive, NAV_SECTIONS } from '@/lib/nav';

interface PlanSummary {
  name: string;
  used: number;
  limit: number | null;
}

export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [plan, setPlan] = useState<PlanSummary | null>(null);

  useEffect(() => {
    void fetch('/api/billing')
      .then((response) => response.json())
      .then(
        (data: {
          plan?: { name: string };
          usage?: { messagesUsed: number };
          limits?: { messagesPerMonth: number | null };
        }) => {
          if (data.plan && data.usage && data.limits) {
            setPlan({
              name: data.plan.name,
              used: data.usage.messagesUsed,
              limit: data.limits.messagesPerMonth,
            });
          }
        },
      )
      .catch(() => undefined);
  }, []);

  const pct = plan && plan.limit ? Math.min(100, Math.round((plan.used / plan.limit) * 100)) : 0;

  return (
    <div className="bg-sidebar text-sidebar-foreground flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 items-center gap-2.5 px-5">
        <div className="from-primary bg-linear-to-br flex size-8 items-center justify-center rounded-lg to-violet-500 shadow-sm">
          <Sparkles className="size-4.5 text-white" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-semibold tracking-tight">ChatBot Pro</span>
          <span className="text-muted-foreground text-[11px]">AI Support Platform</span>
        </div>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-3">
        <nav className="flex flex-col gap-6 py-2">
          {NAV_SECTIONS.map((section, sectionIndex) => (
            <div key={section.label ?? `section-${sectionIndex}`} className="flex flex-col gap-1">
              {section.label && (
                <p className="text-muted-foreground px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider">
                  {section.label}
                </p>
              )}
              {section.items.map((item) => {
                const active = isNavActive(item.href, pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => onNavigate?.()}
                    aria-current={active ? 'page' : undefined}
                    className={
                      'group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ' +
                      (active
                        ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                        : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground')
                    }
                  >
                    {active && (
                      <span className="bg-primary absolute -left-3 bottom-1.5 top-1.5 w-0.5 rounded-full" />
                    )}
                    <item.icon
                      className={
                        'size-4.5 shrink-0 ' + (active ? 'text-primary' : 'text-muted-foreground')
                      }
                    />
                    <span className="flex-1 truncate">{item.title}</span>
                    {item.badge && (
                      <span className="bg-primary/12 text-primary rounded-full px-1.5 py-0.5 text-[11px] font-semibold">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* Plan / usage footer */}
      <div className="p-3">
        <div className="border-sidebar-border bg-background/40 rounded-lg border p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{plan ? `${plan.name} plan` : 'Plan'}</span>
            {plan?.limit != null && <span className="text-muted-foreground text-xs">{pct}%</span>}
          </div>
          <Progress value={pct} className="mt-2.5" />
          <p className="text-muted-foreground mt-2 text-xs">
            {plan
              ? `${plan.used.toLocaleString('en-US')} / ${plan.limit === null ? '∞' : plan.limit.toLocaleString('en-US')} messages`
              : 'Loading usage…'}
          </p>
          <Link
            href="/billing"
            className="text-primary mt-2.5 inline-block text-xs font-medium hover:underline"
          >
            Manage plan →
          </Link>
        </div>
      </div>
    </div>
  );
}
