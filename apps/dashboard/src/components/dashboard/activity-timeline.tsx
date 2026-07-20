import { MessagesSquare } from 'lucide-react';

export interface ActivityItem {
  id: string;
  title: string;
  meta: string;
  time: string;
}

export function ActivityTimeline({ items }: { items: ActivityItem[] }) {
  if (items.length === 0) {
    return <p className="text-muted-foreground py-4 text-sm">No activity yet.</p>;
  }
  return (
    <ol className="flex flex-col">
      {items.map((entry, index) => {
        const Icon = MessagesSquare;
        const isLast = index === items.length - 1;
        return (
          <li key={entry.id} className="relative flex gap-3.5 pb-5 last:pb-0">
            {!isLast && (
              <span className="bg-border absolute left-4 top-9 h-[calc(100%-1.5rem)] w-px -translate-x-1/2" />
            )}
            <div className="bg-muted text-muted-foreground ring-background relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-4">
              <Icon className="size-4" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col pt-1">
              <span className="text-pretty text-sm font-medium">{entry.title}</span>
              <span className="text-muted-foreground text-xs">{entry.meta}</span>
            </div>
            <span className="text-muted-foreground shrink-0 whitespace-nowrap pt-1 text-xs">
              {entry.time}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
