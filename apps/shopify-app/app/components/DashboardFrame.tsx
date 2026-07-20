import { useLocation, useNavigate } from '@remix-run/react';
import { Frame, Navigation, TopBar } from '@shopify/polaris';
import { useCallback, useState, type ReactNode } from 'react';

import { isNavItemActive, NAV_ITEMS } from '../lib/nav';

interface DashboardFrameProps {
  storeName: string;
  planName: string | null;
  children: ReactNode;
}

/**
 * The dashboard chrome: a responsive Polaris Frame with a sidebar (Navigation),
 * a header (TopBar) showing the connected store + plan, and mobile navigation.
 *
 * Navigation uses `onClick` + Remix `useNavigate` for client-side transitions
 * (no full-page reloads inside the embedded admin).
 */
export function DashboardFrame({ storeName, planName, children }: DashboardFrameProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileNavActive, setMobileNavActive] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const toggleMobileNav = useCallback(() => setMobileNavActive((active) => !active), []);
  const toggleUserMenu = useCallback(() => setUserMenuOpen((open) => !open), []);

  const go = useCallback(
    (url: string) => {
      navigate(url);
      setMobileNavActive(false);
      setUserMenuOpen(false);
    },
    [navigate],
  );

  const navigationMarkup = (
    <Navigation location={location.pathname}>
      <Navigation.Section
        items={NAV_ITEMS.map((item) => ({
          label: item.label,
          icon: item.icon,
          selected: isNavItemActive(item.url, location.pathname),
          onClick: () => go(item.url),
        }))}
      />
    </Navigation>
  );

  const initials = (storeName.trim().charAt(0) || 'S').toUpperCase();

  const userMenuMarkup = (
    <TopBar.UserMenu
      name={storeName}
      initials={initials}
      open={userMenuOpen}
      onToggle={toggleUserMenu}
      actions={[
        {
          items: [{ content: 'Settings', onAction: () => go('/dashboard/settings') }],
        },
      ]}
      {...(planName ? { detail: planName } : {})}
    />
  );

  const topBarMarkup = (
    <TopBar showNavigationToggle userMenu={userMenuMarkup} onNavigationToggle={toggleMobileNav} />
  );

  return (
    <Frame
      topBar={topBarMarkup}
      navigation={navigationMarkup}
      showMobileNavigation={mobileNavActive}
      onNavigationDismiss={toggleMobileNav}
    >
      {children}
    </Frame>
  );
}
