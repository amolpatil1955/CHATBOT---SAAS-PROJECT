import { uploadPdf } from '@chatbot-pro/core/uploads';

import { getClientIp, guard, handleApiError } from '@/server/api';
import { reportRouteError } from '@/server/observability';
import { enforceRateLimit } from '@/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

/** Upload a PDF into the knowledge base. Multipart form field: `file`. Requires `knowledge:manage`. */
export async function POST(request: Request): Promise<Response> {
  const denied = await guard('knowledge:manage', { route: 'knowledge-base/upload' });
  if (denied) return denied;
  try {
    enforceRateLimit(`upload:${getClientIp(request)}`, { limit: 20, windowMs: 60_000 });
  } catch (error) {
    return handleApiError(error, { route: 'knowledge-base/upload' });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: 'Expected multipart form data.' }, { status: 400 });
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return Response.json({ error: 'No file provided.' }, { status: 400 });
  }
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    return Response.json({ error: 'Only PDF files are supported.' }, { status: 415 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json({ error: 'File exceeds the 25 MB limit.' }, { status: 413 });
  }
  if (file.size === 0) {
    return Response.json({ error: 'File is empty.' }, { status: 400 });
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await uploadPdf({
      filename: file.name,
      contentType: file.type || 'application/pdf',
      bytes,
    });
    return Response.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    reportRouteError('knowledge-base/upload', error, request);
    return Response.json(
      { error: 'Failed to process the PDF. It may be corrupt or password-protected.' },
      { status: 500 },
    );
  }
}
