import { PlaceholderPage } from '../components/PlaceholderPage';
import { requireDashboardContext } from '../lib/dashboard.server';

import type { LoaderFunctionArgs } from '@remix-run/node';

export async function loader({ request }: LoaderFunctionArgs) {
  await requireDashboardContext(request);
  return null;
}

export default function ChatbotsPage() {
  return (
    <PlaceholderPage
      title="Chatbots"
      description="Create and configure AI assistants for your storefront."
    />
  );
}
