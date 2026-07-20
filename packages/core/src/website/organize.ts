import type { FirecrawlPage } from '@chatbot-pro/firecrawl';

/**
 * Turns raw crawled pages into an organized knowledge repository.
 *
 * Everything here is pure + heuristic: we classify each page into a section,
 * pull out media (images / product details) so retrieval can answer with
 * product cards, and roll the whole crawl up into a {@link SiteKnowledge}
 * profile the Knowledge Base renders as structured sections instead of a dump
 * of extracted text.
 */

/** The section a crawled page belongs to. */
export type SectionKey =
  | 'company'
  | 'about'
  | 'services'
  | 'products'
  | 'technologies'
  | 'pricing'
  | 'faqs'
  | 'contact'
  | 'other';

export const SECTION_LABELS: Record<SectionKey, string> = {
  company: 'Company Information',
  about: 'About Company',
  services: 'Services',
  products: 'Products',
  technologies: 'Technologies',
  pricing: 'Pricing',
  faqs: 'FAQs',
  contact: 'Contact Information',
  other: 'Important Pages',
};

export interface ProductInfo {
  name: string;
  description: string | null;
  price: string | null;
  image: string | null;
  url: string;
}

export interface SocialLink {
  platform: string;
  url: string;
}

/** Media extracted from a single page — persisted on `Document.media`. */
export interface PageMedia {
  images: string[];
  product?: ProductInfo;
}

export interface SiteKnowledge {
  company: { name: string | null; description: string | null; logo: string | null };
  about: string[];
  services: { name: string; url: string }[];
  products: ProductInfo[];
  technologies: string[];
  pricing: { label: string; price: string; url: string }[];
  faqs: { question: string; answer: string }[];
  contact: { emails: string[]; phones: string[]; addresses: string[] };
  social: SocialLink[];
  importantPages: { title: string; url: string; section: SectionKey }[];
  imageCount: number;
}

const SOCIAL_HOSTS: { platform: string; match: RegExp }[] = [
  { platform: 'Facebook', match: /(^|\.)facebook\.com$/i },
  { platform: 'X', match: /(^|\.)(twitter|x)\.com$/i },
  { platform: 'LinkedIn', match: /(^|\.)linkedin\.com$/i },
  { platform: 'Instagram', match: /(^|\.)instagram\.com$/i },
  { platform: 'YouTube', match: /(^|\.)youtube\.com$/i },
  { platform: 'TikTok', match: /(^|\.)tiktok\.com$/i },
  { platform: 'GitHub', match: /(^|\.)github\.com$/i },
  { platform: 'Pinterest', match: /(^|\.)pinterest\.com$/i },
];

const TECH_KEYWORDS = [
  'React',
  'Next.js',
  'Vue',
  'Angular',
  'Svelte',
  'Node.js',
  'Python',
  'Django',
  'Rails',
  'Java',
  'Kotlin',
  'Swift',
  'Go',
  'Rust',
  'PHP',
  'Laravel',
  'WordPress',
  'Shopify',
  'Magento',
  'AWS',
  'Azure',
  'Google Cloud',
  'Kubernetes',
  'Docker',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'Redis',
  'GraphQL',
  'Stripe',
  'Salesforce',
  'HubSpot',
  'Tailwind',
  'TypeScript',
  'JavaScript',
  'Terraform',
  'Snowflake',
  'Kafka',
  'Elasticsearch',
];

const PRICE_RE =
  /(?:[$€£₹]\s?\d[\d,]*(?:\.\d{1,2})?)|(?:\d[\d,]*(?:\.\d{1,2})?\s?(?:USD|EUR|GBP|INR|dollars))/i;
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const PHONE_RE =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{3,4}[\s.-]\d{3,4}(?:[\s.-]\d{2,4})?/g;
const IMAGE_MD_RE = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

/** Resolve a possibly-relative URL against the page it was found on. */
function absolutize(raw: string, pageUrl: string): string | null {
  try {
    const url = new URL(raw, pageUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

function pageUrlOf(page: FirecrawlPage): string {
  return page.metadata.sourceURL ?? page.metadata.url ?? '';
}

/**
 * The brand/company name for a page. Titles conventionally read
 * "Page Title | Brand", so the brand is the LAST segment — the opposite of a
 * product title, where the product name comes first. `og:site_name` wins when
 * the site publishes it.
 */
export function siteNameOf(page: FirecrawlPage): string | null {
  const og = page.metadata.ogSiteName;
  if (typeof og === 'string' && og.trim()) return og.trim();
  const parts = (page.metadata.title ?? '')
    .split(/[|·—]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  return (parts.length > 1 ? parts[parts.length - 1] : parts[0]) ?? null;
}

/** Strip markdown syntax to readable prose. */
function plain(markdown: string): string {
  return markdown
    .replace(IMAGE_MD_RE, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#*_`>]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/** Classify a page into a knowledge section from its URL, title, and content. */
export function classifyPage(url: string, title: string | null, markdown: string): SectionKey {
  let path = '';
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    path = url.toLowerCase();
  }
  const hay = `${path} ${(title ?? '').toLowerCase()}`;

  if (/\/(product|products|shop|store|item|items|collections?)(\/|$)|\/p\//.test(path)) {
    return 'products';
  }
  if (/pricing|plans|packages|subscribe/.test(hay)) return 'pricing';
  if (/faq|frequently asked|help|support-center/.test(hay)) return 'faqs';
  if (/contact|reach-us|get-in-touch/.test(hay)) return 'contact';
  if (/about|our-story|who-we-are|team|company/.test(hay)) return 'about';
  if (/services|solutions|what-we-do|capabilities/.test(hay)) return 'services';
  if (/tech|stack|platform|integrations?|developers?/.test(hay)) return 'technologies';
  if (path === '/' || path === '') return 'company';
  // Fall back to content signals for pages with opaque URLs.
  const body = markdown.toLowerCase();
  if (PRICE_RE.test(body) && /add to cart|buy now|in stock/.test(body)) return 'products';
  if (/frequently asked questions/.test(body)) return 'faqs';
  return 'other';
}

/** Pull every image URL off a page (markdown images + og:image), absolutized. */
export function extractImages(page: FirecrawlPage): string[] {
  const url = pageUrlOf(page);
  const found = new Set<string>();
  const md = page.markdown ?? '';
  for (const match of md.matchAll(IMAGE_MD_RE)) {
    const raw = match[1];
    if (!raw || raw.startsWith('data:')) continue;
    const abs = absolutize(raw, url);
    if (abs) found.add(abs);
  }
  const og = page.metadata.ogImage;
  if (typeof og === 'string') {
    const abs = absolutize(og, url);
    if (abs) found.add(abs);
  }
  return [...found];
}

/** First price-looking string in the text, if any. */
export function extractPrice(text: string): string | null {
  const match = PRICE_RE.exec(text);
  return match ? match[0].replace(/\s+/g, ' ').trim() : null;
}

/**
 * Media for one page: its images plus, when the page looks like a product, the
 * product details retrieval will surface (name, description, price, image).
 */
export function extractPageMedia(page: FirecrawlPage): PageMedia {
  const url = pageUrlOf(page);
  const images = extractImages(page);
  const markdown = page.markdown ?? '';
  const section = classifyPage(url, page.metadata.title ?? null, markdown);

  const media: PageMedia = { images };
  if (section !== 'products') return media;

  const name = (page.metadata.title ?? '').split(/[|·—-]/)[0]?.trim() || null;
  if (!name) return media;

  const description = page.metadata.description ?? (plain(markdown).slice(0, 300) || null);
  const price = extractPrice(markdown);
  media.product = {
    name,
    description: description || null,
    price,
    image: images[0] ?? null,
    url,
  };
  return media;
}

/** Social profile links discovered across the crawl. */
export function extractSocial(pages: FirecrawlPage[]): SocialLink[] {
  const byPlatform = new Map<string, string>();
  for (const page of pages) {
    const candidates = [...(page.links ?? [])];
    for (const match of (page.markdown ?? '').matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) {
      if (match[1]) candidates.push(match[1]);
    }
    for (const raw of candidates) {
      try {
        const url = new URL(raw);
        const hit = SOCIAL_HOSTS.find((s) => s.match.test(url.hostname));
        if (hit && !byPlatform.has(hit.platform)) byPlatform.set(hit.platform, url.toString());
      } catch {
        /* ignore unparseable links */
      }
    }
  }
  return [...byPlatform].map(([platform, url]) => ({ platform, url }));
}

/** Emails / phones / postal-looking lines across the crawl. */
export function extractContact(pages: FirecrawlPage[]): SiteKnowledge['contact'] {
  const emails = new Set<string>();
  const phones = new Set<string>();
  const addresses = new Set<string>();
  for (const page of pages) {
    const text = plain(page.markdown ?? '');
    for (const m of text.matchAll(EMAIL_RE)) emails.add(m[0].toLowerCase());
    // Only trust phone-shaped strings on contact-ish pages (avoids matching
    // prices, dates, and SKUs elsewhere).
    if (
      classifyPage(pageUrlOf(page), page.metadata.title ?? null, page.markdown ?? '') === 'contact'
    ) {
      for (const m of text.matchAll(PHONE_RE)) {
        const digits = m[0].replace(/\D/g, '');
        if (digits.length >= 7 && digits.length <= 15) phones.add(m[0].trim());
      }
      for (const line of text.split('\n')) {
        if (
          /\d{1,5}\s+[A-Za-z].*(street|st\.|road|rd\.|avenue|ave|suite|floor|lane|blvd)/i.test(line)
        ) {
          addresses.add(line.trim());
        }
      }
    }
  }
  return { emails: [...emails], phones: [...phones], addresses: [...addresses] };
}

/** Q/A pairs from FAQ-ish pages (markdown headings or "Question?" lines). */
export function extractFaqs(pages: FirecrawlPage[]): { question: string; answer: string }[] {
  const faqs: { question: string; answer: string }[] = [];
  for (const page of pages) {
    const url = pageUrlOf(page);
    if (classifyPage(url, page.metadata.title ?? null, page.markdown ?? '') !== 'faqs') continue;
    const lines = (page.markdown ?? '').split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      const line = (lines[i] ?? '').replace(/^#{1,6}\s*/, '').trim();
      if (!line.endsWith('?') || line.length < 8 || line.length > 160) continue;
      const answer: string[] = [];
      for (let j = i + 1; j < lines.length && answer.length < 4; j += 1) {
        const next = (lines[j] ?? '').trim();
        if (!next) {
          if (answer.length > 0) break;
          continue;
        }
        if (next.replace(/^#{1,6}\s*/, '').endsWith('?')) break;
        answer.push(plain(next));
      }
      if (answer.length > 0) {
        faqs.push({ question: plain(line), answer: answer.join(' ').slice(0, 500) });
      }
    }
  }
  return faqs.slice(0, 50);
}

/** Technology names mentioned anywhere in the crawl. */
export function extractTechnologies(pages: FirecrawlPage[]): string[] {
  const text = pages.map((p) => p.markdown ?? '').join('\n');
  return TECH_KEYWORDS.filter((tech) => {
    const escaped = tech.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^\\w])${escaped}([^\\w]|$)`, 'i').test(text);
  });
}

/** Roll a whole crawl up into the organized knowledge profile. */
export function organizeSiteKnowledge(pages: FirecrawlPage[]): SiteKnowledge {
  const importantPages: SiteKnowledge['importantPages'] = [];
  const products: ProductInfo[] = [];
  const services: { name: string; url: string }[] = [];
  const pricing: { label: string; price: string; url: string }[] = [];
  const about: string[] = [];
  const allImages = new Set<string>();

  let company: SiteKnowledge['company'] = { name: null, description: null, logo: null };

  for (const page of pages) {
    const url = pageUrlOf(page);
    if (!url) continue;
    const title = page.metadata.title ?? null;
    const markdown = page.markdown ?? '';
    const section = classifyPage(url, title, markdown);
    const media = extractPageMedia(page);
    media.images.forEach((img) => allImages.add(img));

    importantPages.push({ title: title ?? url, url, section });

    if (media.product) products.push(media.product);
    if (section === 'services') services.push({ name: title ?? url, url });
    if (section === 'pricing') {
      const price = extractPrice(markdown);
      if (price) pricing.push({ label: title ?? 'Pricing', price, url });
    }
    if (section === 'about') {
      const body = plain(markdown)
        .split('\n')
        .filter((l) => l.length > 60);
      about.push(...body.slice(0, 3));
    }
    if (section === 'company') {
      company = {
        name: siteNameOf(page),
        description: page.metadata.description ?? null,
        logo: (page.metadata.favicon as string | undefined) ?? null,
      };
    }
  }

  // Fall back to the first page for company identity when there is no root page.
  if (!company.name && pages[0]) {
    company = {
      name: siteNameOf(pages[0]),
      description: pages[0].metadata.description ?? null,
      logo: (pages[0].metadata.favicon as string | undefined) ?? null,
    };
  }

  return {
    company,
    about: about.slice(0, 5),
    services,
    products,
    technologies: extractTechnologies(pages),
    pricing,
    faqs: extractFaqs(pages),
    contact: extractContact(pages),
    social: extractSocial(pages),
    importantPages,
    imageCount: allImages.size,
  };
}
