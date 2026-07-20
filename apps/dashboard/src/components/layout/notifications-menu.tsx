'use client';

import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@chatbot-pro/ui';
import { Bell } from 'lucide-react';

export function NotificationsMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="size-[1.15rem]" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-3 py-2.5">
          <span className="text-sm font-semibold">Notifications</span>
        </div>
        <div className="border-border/60 text-muted-foreground border-t px-3 py-8 text-center text-sm">
          You&rsquo;re all caught up.
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
