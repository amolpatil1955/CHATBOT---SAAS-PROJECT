import { getDashboardHomeData } from '@chatbot-pro/core/dashboard';
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@chatbot-pro/ui';
import {
  BookOpen,
  Bot,
  CircleCheck,
  FileText,
  MessagesSquare,
  Plus,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';

import { ActivityTimeline } from '@/components/dashboard/activity-timeline';
import { GettingStarted } from '@/components/dashboard/getting-started';
import { PageHeader } from '@/components/dashboard/page-header';
import { ResolutionGauge } from '@/components/dashboard/resolution-gauge';
import { StatCard } from '@/components/dashboard/stat-card';
import { SystemHealth } from '@/components/dashboard/system-health';
import { UsageChart } from '@/components/dashboard/usage-chart';
import { formatCompact } from '@/lib/format';

export const dynamic = 'force-dynamic';

const statIcons: Record<string, LucideIcon> = {
  'ai-agents': Bot,
  'knowledge-sources': BookOpen,
  documents: FileText,
  conversations: MessagesSquare,
  'token-usage': Zap,
  'resolution-rate': CircleCheck,
};

export default async function OverviewPage() {
  const data = await getDashboardHomeData();
  const firstName = data.user.name.split(' ')[0];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description={`Here's what's happening across ${data.storeName} today.`}
      >
        <Button asChild>
          <Link href="/ai-agents">
            <Plus /> Create AI Agent
          </Link>
        </Button>
      </PageHeader>

      {/* Statistics cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.stats.map((stat) => (
          <StatCard
            key={stat.id}
            label={stat.label}
            value={stat.value}
            delta={stat.delta}
            tone={stat.tone}
            hint={stat.hint}
            icon={statIcons[stat.id] ?? Bot}
          />
        ))}
      </div>

      {/* Usage + resolution */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Conversation volume</CardTitle>
            <CardDescription>Daily conversations over the last 30 days</CardDescription>
            <CardAction>
              <Badge variant="secondary" className="tabular-nums">
                {formatCompact(data.usageTotal)} total
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <UsageChart data={data.usageSeries} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Resolution rate</CardTitle>
            <CardDescription>AI-handled conversations</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-center py-4">
            <ResolutionGauge
              value={data.resolution.value}
              resolved={data.resolution.resolved}
              total={data.resolution.total}
            />
          </CardContent>
        </Card>
      </div>

      {/* Getting started + activity + health */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Get started</CardTitle>
            <CardDescription>Finish setup to go live</CardDescription>
          </CardHeader>
          <CardContent>
            <GettingStarted steps={data.onboarding} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Latest events across your workspace</CardDescription>
          </CardHeader>
          <CardContent>
            <ActivityTimeline items={data.activity} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>System health</CardTitle>
            <CardDescription>Live platform status</CardDescription>
          </CardHeader>
          <CardContent>
            <SystemHealth />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
