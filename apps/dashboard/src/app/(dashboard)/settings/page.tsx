import { SettingsClient } from './settings-client';

import type { Metadata } from 'next';

import { PageHeader } from '@/components/dashboard/page-header';

export const metadata: Metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Manage your profile, workspace, team, API keys, AI providers, branding, and security."
      />
      <SettingsClient />
    </div>
  );
}
