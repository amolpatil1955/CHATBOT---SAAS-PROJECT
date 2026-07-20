import { getDocumentProxy } from 'unpdf';

export interface PdfExtraction {
  /** Concatenated plain text across all pages. */
  text: string;
  pageCount: number;
  /** True when the PDF yielded no extractable text (likely scanned/image-only). */
  imageOnly: boolean;
  /** Document title from PDF metadata, when present. */
  title: string | null;
  /** Document author from PDF metadata, when present. */
  author: string | null;
  /** Word count of the extracted text. */
  wordCount: number;
  /** A short preview of the extracted text (for the ingestion UI). */
  preview: string;
  /** Heading-like lines detected in the text (approximate sections). */
  sections: string[];
}

/** Minimum non-whitespace characters before a PDF is considered text-bearing. */
const MIN_TEXT_CHARS = 16;
const PREVIEW_CHARS = 700;

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** Heuristically detect heading-like lines (short, title/upper-cased, no trailing period). */
function detectSections(text: string): string[] {
  const seen = new Set<string>();
  const sections: string[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.length < 3 || line.length > 80) continue;
    const words = line.split(/\s+/);
    if (words.length > 10) continue;
    const looksHeading =
      /^[A-Z0-9]/.test(line) &&
      !/[.,;:]$/.test(line) &&
      (line === line.toUpperCase() || words.every((w) => /^[A-Z0-9(]/.test(w) || w.length <= 3));
    if (looksHeading && !seen.has(line)) {
      seen.add(line);
      sections.push(line);
      if (sections.length >= 12) break;
    }
  }
  return sections;
}

/**
 * Extract text + metadata from a PDF byte buffer using unpdf (a serverless
 * pdf.js build). Returns per-document text, page count, title/author, a preview,
 * and approximate sections. `imageOnly` flags scanned PDFs that carry no text
 * layer — the hook where an OCR step would plug in.
 */
export async function extractPdfText(bytes: Uint8Array): Promise<PdfExtraction> {
  // pdf.js takes ownership of the buffer it is handed and DETACHES it, which
  // would leave the caller's `bytes` unusable (callers persist the original
  // after extracting). Give it a private copy so `bytes` stays valid.
  const doc = await getDocumentProxy(new Uint8Array(bytes));
  const totalPages: number = doc.numPages;

  // Reconstruct real lines from pdf.js text items. unpdf's `extractText` joins
  // every item into one flat line, which destroys headings/paragraphs — that
  // hurts chunking and makes section detection impossible.
  const pages: string[] = [];
  for (let pageNo = 1; pageNo <= totalPages; pageNo += 1) {
    const page = await doc.getPage(pageNo);
    const content = (await page.getTextContent()) as {
      items: { str?: string; hasEOL?: boolean }[];
    };
    const lines: string[] = [];
    let line = '';
    for (const item of content.items) {
      if (typeof item.str !== 'string') continue;
      line += item.str;
      if (item.hasEOL) {
        lines.push(line);
        line = '';
      }
    }
    if (line.trim()) lines.push(line);
    pages.push(lines.map((l) => l.trim()).join('\n'));
  }

  const cleaned = pages
    .join('\n\n')
    .replace(/[\t\f\v ]+/g, ' ')
    .replace(/[ ]*\n[ ]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const density = cleaned.replace(/\s/g, '').length;

  let title: string | null = null;
  let author: string | null = null;
  try {
    const meta = (await doc.getMetadata()) as {
      info?: { Title?: string; Author?: string };
    } | null;
    const info = meta?.info;
    title = info?.Title?.trim() || null;
    author = info?.Author?.trim() || null;
  } catch {
    /* metadata is optional */
  }

  return {
    text: cleaned,
    pageCount: totalPages,
    imageOnly: density < MIN_TEXT_CHARS,
    title,
    author,
    wordCount: countWords(cleaned),
    preview: cleaned.slice(0, PREVIEW_CHARS),
    sections: detectSections(cleaned),
  };
}
