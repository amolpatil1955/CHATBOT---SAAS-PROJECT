import { getDashboardIdentity } from '@chatbot-pro/core/dashboard';

import type { ReactNode } from 'react';

import { AppSidebar } from '@/components/layout/app-sidebar';
import { Topbar } from '@/components/layout/topbar';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const identity = await getDashboardIdentity();
  return (
    <div className="flex min-h-svh">
      <aside className="border-sidebar-border bg-sidebar hidden w-64 shrink-0 border-r lg:block">
        <div className="sticky top-0 h-svh">
          <AppSidebar />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar user={identity.user} store={identity.store} />
        <main className="flex-1">
          <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
