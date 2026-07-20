import {
  BarChart3,
  Blocks,
  BookOpen,
  Bot,
  CreditCard,
  LayoutDashboard,
  MessageCircle,
  MessagesSquare,
  Plug,
  Settings,
  Sparkles,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Optional count/label rendered as a pill on the right. */
  badge?: string;
}

export interface NavSection {
  label?: string;
  items: NavItem[];
}

/** Primary navigation — single source of truth for the sidebar, mobile nav, and command search. */
export const NAV_SECTIONS: NavSection[] = [
  {
    items: [
      { title: 'Overview', href: '/', icon: LayoutDashboard },
      { title: 'AI Agents', href: '/ai-agents', icon: Bot },
      { title: 'Playground', href: '/playground', icon: Sparkles },
      { title: 'Knowledge Base', href: '/knowledge-base', icon: BookOpen },
      { title: 'Conversations', href: '/conversations', icon: MessagesSquare, badge: '12' },
      { title: 'Analytics', href: '/analytics', icon: BarChart3 },
      { title: 'Automation', href: '/automation', icon: Workflow },
    ],
  },
  {
    label: 'Channels',
    items: [
      { title: 'Widget', href: '/widget', icon: MessageCircle },
      { title: 'MCP Platform', href: '/mcp', icon: Plug },
      { title: 'Integrations', href: '/integrations', icon: Blocks },
    ],
  },
  {
    label: 'Account',
    items: [
      { title: 'Billing', href: '/billing', icon: CreditCard },
      { title: 'Settings', href: '/settings', icon: Settings },
    ],
  },
];

/** Flattened list, handy for the command palette. */
export const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((section) => section.items);

/** True when `pathname` belongs to the section owned by `href`. */
export function isNavActive(href: string, pathname: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}
