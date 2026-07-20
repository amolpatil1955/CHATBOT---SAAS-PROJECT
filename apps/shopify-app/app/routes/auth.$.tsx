import { authenticate } from '../shopify.server';

import type { LoaderFunctionArgs } from '@remix-run/node';

/** OAuth splat route — delegates the full login handshake to the SDK. */
export async function loader({ request }: LoaderFunctionArgs) {
  await authenticate.admin(request);
  return null;
}
