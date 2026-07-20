'use client';

import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@chatbot-pro/ui';
import { Check, ChevronsUpDown } from 'lucide-react';

export interface StoreInfo {
  id: string;
  name: string;
  domain: string;
  plan: string;
  initials: string;
}

export function StoreSwitcher({ store }: { store: StoreInfo }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-9 gap-2 px-2 font-medium" aria-label="Current store">
          <Avatar className="size-6 rounded-md">
            <AvatarFallback className="bg-primary/10 text-primary rounded-md text-[10px] font-semibold">
              {store.initials}
            </AvatarFallback>
          </Avatar>
          <span className="max-w-[9rem] truncate">{store.name}</span>
          <ChevronsUpDown className="text-muted-foreground size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel className="text-muted-foreground text-xs">
          Current store
        </DropdownMenuLabel>
        <DropdownMenuItem className="gap-2 py-2">
          <Avatar className="size-7 rounded-md">
            <AvatarFallback className="bg-muted rounded-md text-[10px] font-semibold">
              {store.initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">{store.name}</span>
            <span className="text-muted-foreground truncate text-xs">{store.domain}</span>
          </div>
          <Badge variant="outline" className="ml-auto">
            {store.plan}
          </Badge>
          <Check className="text-primary size-4 shrink-0" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
