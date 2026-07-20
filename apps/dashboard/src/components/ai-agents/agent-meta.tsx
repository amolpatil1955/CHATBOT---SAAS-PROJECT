import { Avatar, AvatarFallback, Badge, cn, type BadgeProps } from '@chatbot-pro/ui';

import { getAccent, type AgentAccent, type AgentStatus } from '@/lib/agents';

export const AGENT_STATUS_META: Record<
  AgentStatus,
  { label: string; variant: BadgeProps['variant']; dot: string }
> = {
  active: { label: 'Active', variant: 'success', dot: 'bg-emerald-500' },
  draft: { label: 'Draft', variant: 'secondary', dot: 'bg-muted-foreground/60' },
  paused: { label: 'Paused', variant: 'warning', dot: 'bg-amber-500' },
};

export function AgentStatusBadge({
  status,
  className,
}: {
  status: AgentStatus;
  className?: string;
}) {
  const meta = AGENT_STATUS_META[status];
  return (
    <Badge variant={meta.variant} className={cn('gap-1.5', className)}>
      <span className={cn('size-1.5 rounded-full', meta.dot)} />
      {meta.label}
    </Badge>
  );
}

export function AgentAvatar({
  accent,
  initials,
  className,
}: {
  accent: AgentAccent;
  initials: string;
  className?: string;
}) {
  const tone = getAccent(accent);
  return (
    <Avatar className={cn('size-10 rounded-lg', className)}>
      <AvatarFallback className={cn('rounded-lg text-sm font-semibold', tone.avatar)}>
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}
