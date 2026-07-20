import {
  ChartVerticalIcon,
  ChatIcon,
  CreditCardIcon,
  DatabaseIcon,
  HomeIcon,
  SettingsIcon,
} from '@shopify/polaris-icons';

import type { IconSource } from '@shopify/polaris';

export interface NavItem {
  label: string;
  url: string;
  icon: IconSource;
}

/** Primary dashboard navigation — single source of truth for sidebar + admin NavMenu. */
export const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Overview', url: '/dashboard', icon: HomeIcon },
  { label: 'Knowledge Base', url: '/dashboard/knowledge-base', icon: DatabaseIcon },
  { label: 'Chatbots', url: '/dashboard/chatbots', icon: ChatIcon },
  { label: 'Analytics', url: '/dashboard/analytics', icon: ChartVerticalIcon },
  { label: 'Billing', url: '/dashboard/billing', icon: CreditCardIcon },
  { label: 'Settings', url: '/dashboard/settings', icon: SettingsIcon },
];

/** True when `pathname` is within the section owned by `url`. */
export function isNavItemActive(url: string, pathname: string): boolean {
  return url === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(url);
}
