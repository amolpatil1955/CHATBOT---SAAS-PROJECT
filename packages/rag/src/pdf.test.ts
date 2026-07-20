import { describe, expect, it } from 'vitest';

import { extractPdfText } from './pdf';

/** Build a minimal one-page PDF containing `text` (broken xref — pdf.js recovers). */
function makePdf(text: string): Uint8Array {
  const content = `BT /F1 24 Tf 72 700 Td (${text}) Tj ET`;
  const pdf = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length ${content.length} >>
stream
${content}
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
trailer
<< /Size 6 /Root 1 0 R >>
startxref
0
%%EOF`;
  return new Uint8Array(Buffer.from(pdf, 'latin1'));
}

describe('extractPdfText', () => {
  it('extracts the text layer and page count', async () => {
    const result = await extractPdfText(makePdf('Knowledge Base PDF Extraction Works'));
    expect(result.pageCount).toBe(1);
    expect(result.text).toContain('Knowledge Base');
    expect(result.imageOnly).toBe(false);
  });

  it('flags a text-less PDF as image-only', async () => {
    const result = await extractPdfText(makePdf(''));
    expect(result.imageOnly).toBe(true);
  });

  // Regression: pdf.js detaches the buffer it is given. Callers persist the
  // original bytes after extracting, so the input must survive the call.
  it('does not detach the caller’s buffer', async () => {
    const bytes = makePdf('Warranty covers manufacturing defects');
    await extractPdfText(bytes);
    expect(bytes.byteLength).toBeGreaterThan(0);
    expect(bytes.buffer.byteLength).toBeGreaterThan(0);
    // The bytes must still be readable (a detached buffer throws here).
    expect(() => new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)).not.toThrow();
  });
});
