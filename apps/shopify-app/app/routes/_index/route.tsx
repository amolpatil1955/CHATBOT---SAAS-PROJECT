import { redirect, type LoaderFunctionArgs } from '@remix-run/node';

import { login } from '../../shopify.server';

/**
 * Public entry. Embedded loads always arrive with a `?shop=` param — forward
 * those straight into the dashboard (Requirement: land merchants on /dashboard).
 */
export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);

  if (url.searchParams.get('shop')) {
    throw redirect(`/dashboard?${url.searchParams.toString()}`);
  }

  return { showForm: Boolean(login) };
}

export default function Index() {
  return (
    <main style={{ fontFamily: 'Inter, system-ui', padding: '3rem', maxWidth: 640 }}>
      <h1>ChatBot Pro AI</h1>
      <p>Install this app from your Shopify admin to get started.</p>
    </main>
  );
}
