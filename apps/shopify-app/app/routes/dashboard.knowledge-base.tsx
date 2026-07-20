import { PlaceholderPage } from '../components/PlaceholderPage';
import { requireDashboardContext } from '../lib/dashboard.server';

import type { LoaderFunctionArgs } from '@remix-run/node';

export async function loader({ request }: LoaderFunctionArgs) {
  await requireDashboardContext(request);
  return null;
}

export default function KnowledgeBasePage() {
  return (
    <PlaceholderPage
      title="Knowledge Base"
      description="Connect your website, upload PDFs, and sync Shopify products to power the assistant."
    />
  );
}
