/**
 * Minimal, dependency-free, XSS-safe Markdown → HTML renderer for the widget.
 * All text is HTML-escaped up front; only a fixed set of safe tags is emitted.
 * Supports headings, bold/italic, inline + fenced code (with light syntax
 * highlighting), links, images, blockquotes, ordered/unordered lists, GFM
 * tables, and horizontal rules.
 */

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeUrl(url: string, allowData = false): boolean {
  if (/^(https?:\/\/|mailto:|\/|#)/i.test(url)) return true;
  return allowData && /^data:image\//i.test(url);
}

/** Single-pass, collision-free token highlighter. */
function highlight(code: string): string {
  const escaped = escapeHtml(code);
  const pattern =
    /(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;)|(\/\/[^\n]*|#[^\n]*)|\b(\d+(?:\.\d+)?)\b|\b(const|let|var|function|func|def|return|if|else|elif|for|while|import|export|from|class|new|await|async|type|interface|public|private|true|false|null|None)\b/g;
  return escaped.replace(pattern, (match, str, comment, num, keyword) => {
    if (str) return `<span class="cbp-tok-str">${str}</span>`;
    if (comment) return `<span class="cbp-tok-comment">${comment}</span>`;
    if (num) return `<span class="cbp-tok-num">${num}</span>`;
    if (keyword) return `<span class="cbp-tok-kw">${keyword}</span>`;
    return match;
  });
}

const CODE_OPEN = '';
const CODE_CLOSE = '';

/** Inline formatting on already-escaped text. */
function inline(text: string): string {
  const codes: string[] = [];
  let out = text.replace(/`([^`]+)`/g, (_m, code: string) => {
    codes.push(`<code>${code}</code>`);
    return `${CODE_OPEN}${codes.length - 1}${CODE_CLOSE}`;
  });

  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt: string, url: string) =>
    isSafeUrl(url, true) ? `<img src="${url}" alt="${alt}" loading="lazy" />` : alt,
  );
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, url: string) =>
    isSafeUrl(url)
      ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
      : label,
  );
  out = out
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>');
  out = out
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/(^|[^_\w])_([^_\n]+)_/g, '$1<em>$2</em>');

  out = out.replace(
    new RegExp(`${CODE_OPEN}(\\d+)${CODE_CLOSE}`, 'g'),
    (_m, index: string) => codes[Number(index)] ?? '',
  );
  return out;
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)+\|?\s*$/.test(line);
}

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.trim());
}

/** Render the non-fenced-code portions of a Markdown document block-by-block. */
function renderBlocks(text: string): string {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';

    if (line.trim() === '') {
      i += 1;
      continue;
    }

    // Heading
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1]!.length;
      html += `<h${level}>${inline(escapeHtml(heading[2]!.trim()))}</h${level}>`;
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      html += '<hr />';
      i += 1;
      continue;
    }

    // Table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1] ?? '')) {
      const header = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? '').includes('|') && (lines[i] ?? '').trim() !== '') {
        rows.push(splitRow(lines[i] ?? ''));
        i += 1;
      }
      const thead = `<thead><tr>${header.map((cell) => `<th>${inline(escapeHtml(cell))}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map(
          (row) => `<tr>${row.map((cell) => `<td>${inline(escapeHtml(cell))}</td>`).join('')}</tr>`,
        )
        .join('')}</tbody>`;
      html += `<div class="cbp-table-wrap"><table>${thead}${tbody}</table></div>`;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i] ?? '')) {
        quote.push((lines[i] ?? '').replace(/^\s*>\s?/, ''));
        i += 1;
      }
      html += `<blockquote>${inline(escapeHtml(quote.join('\n'))).replace(/\n/g, '<br />')}</blockquote>`;
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i] ?? '')) {
        items.push((lines[i] ?? '').replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      html += `<ol>${items.map((item) => `<li>${inline(escapeHtml(item))}</li>`).join('')}</ol>`;
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i] ?? '')) {
        items.push((lines[i] ?? '').replace(/^\s*[-*+]\s+/, ''));
        i += 1;
      }
      html += `<ul>${items.map((item) => `<li>${inline(escapeHtml(item))}</li>`).join('')}</ul>`;
      continue;
    }

    // Paragraph
    const paragraph: string[] = [];
    while (
      i < lines.length &&
      (lines[i] ?? '').trim() !== '' &&
      !/^(#{1,6}\s|\s*>|\s*[-*+]\s|\s*\d+\.\s)/.test(lines[i] ?? '')
    ) {
      paragraph.push(lines[i] ?? '');
      i += 1;
    }
    html += `<p>${inline(escapeHtml(paragraph.join('\n'))).replace(/\n/g, '<br />')}</p>`;
  }

  return html;
}

/** Render Markdown to safe HTML. */
export function renderMarkdown(markdown: string): string {
  const segments = markdown.split('```');
  let html = '';
  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index] ?? '';
    if (index % 2 === 1) {
      const newline = segment.indexOf('\n');
      const lang = newline >= 0 ? segment.slice(0, newline).trim() : '';
      const code = newline >= 0 ? segment.slice(newline + 1) : segment;
      html += `<pre><code class="cbp-lang-${escapeHtml(lang)}">${highlight(code.replace(/\n$/, ''))}</code></pre>`;
    } else {
      html += renderBlocks(segment);
    }
  }
  return html;
}
