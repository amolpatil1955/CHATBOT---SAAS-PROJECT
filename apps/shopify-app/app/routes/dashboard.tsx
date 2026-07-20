import { type HeadersFunction, type LoaderFunctionArgs } from '@remix-run/node';
import { Link, Outlet, useLoaderData, useRouteError } from '@remix-run/react';
import { NavMenu } from '@shopify/app-bridge-react';
import polarisStyles from '@shopify/polaris/build/esm/styles.css?url';
import { AppProvider } from '@shopify/shopify-app-remix/react';
import { boundary } from '@shopify/shopify-app-remix/server';

import { DashboardFrame } from '../components/DashboardFrame';
import { requireDashboardContext } from '../lib/dashboard.server';
import { NAV_ITEMS } from '../lib/nav';

export const links = () => [{ rel: 'stylesheet', href: polarisStyles }];

/**
 * Authenticated dashboard shell. The loader is the auth guard for the whole
 * /dashboard tree (every child route also re-guards for defense in depth).
 */
export async function loader({ request }: LoaderFunctionArgs) {
  const { merchant } = await requireDashboardContext(request);

  return {
    apiKey: process.env.SHOPIFY_API_KEY ?? '',
    storeName: merchant.store.name ?? merchant.store.shopifyDomain,
    planName: merchant.store.planName,
  };
}

export default function DashboardLayout() {
  const { apiKey, storeName, planName } = useLoaderData<typeof loader>();

  return (
    <AppProvider isEmbeddedApp apiKey={apiKey}>
      {/* Shopify admin (host) navigation. */}
      <NavMenu>
        <Link to="/dashboard" rel="home">
          Overview
        </Link>
        {NAV_ITEMS.filter((item) => item.url !== '/dashboard').map((item) => (
          <Link key={item.url} to={item.url}>
            {item.label}
          </Link>
        ))}
      </NavMenu>

      {/* In-app dashboard chrome (sidebar + header). */}
      <DashboardFrame storeName={storeName} planName={planName}>
        <Outlet />
      </DashboardFrame>
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
