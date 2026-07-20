import { FirecrawlError } from './types';

import type {
  FirecrawlClient,
  FirecrawlCrawlRequest,
  FirecrawlCrawlStatus,
  FirecrawlPage,
  FirecrawlStartResult,
} from './types';

/** Poll cycles the fixture takes to reach `completed`, so progress animates. */
const POLLS_TO_COMPLETE = 4;

interface FixtureJob {
  url: string;
  host: string;
  pages: FirecrawlPage[];
  polls: number;
}

/** A representative site map used to synthesize a believable crawl offline. */
const SECTIONS: { path: string; title: string; body: (host: string) => string }[] = [
  {
    path: '/',
    title: 'Home',
    body: (host) =>
      `Welcome to ${host}. We help customers find the right products and get answers fast. ` +
      `Explore our catalog, learn about shipping and returns, and reach our support team any time. ` +
      `Our mission is to make every interaction simple, helpful, and delightful.`,
  },
  {
    path: '/about',
    title: 'About Us',
    body: (host) =>
      `${host} was founded to deliver premium quality with honest service. Our team cares deeply ` +
      `about craftsmanship and customer happiness. We source responsibly and stand behind everything we sell ` +
      `with a satisfaction guarantee.`,
  },
  {
    path: '/services',
    title: 'Services',
    body: (host) =>
      `${host} offers a range of services including personalized recommendations, white-glove onboarding, ` +
      `and dedicated support. Whether you are a first-time buyer or a returning customer, our specialists ` +
      `are here to help you every step of the way.`,
  },
  {
    path: '/pricing',
    title: 'Pricing',
    body: (host) =>
      `Our pricing is transparent and flexible. ${host} offers a free starter tier, a professional plan ` +
      `for growing teams, and enterprise options with custom limits. All paid plans include priority support ` +
      `and a 30-day money-back guarantee.`,
  },
  {
    path: '/shipping',
    title: 'Shipping & Returns',
    body: (host) =>
      `${host} ships worldwide. Standard delivery takes 3 to 5 business days, and orders over $75 ship free. ` +
      `Returns are accepted within 30 days for a full refund on unused items in original packaging. ` +
      `Tracking is provided by email as soon as your order ships.`,
  },
  {
    path: '/contact',
    title: 'Contact',
    body: (host) =>
      `Get in touch with ${host}. Our support team is available Monday to Friday, 9am to 6pm. ` +
      `Email us or start a chat and we will respond quickly. We love hearing from customers and are ` +
      `always happy to help with any question.`,
  },
  {
    path: '/faq',
    title: 'FAQ',
    body: (host) =>
      `Frequently asked questions about ${host}. Do you offer international shipping? Yes. ` +
      `Can I change my order? Within 2 hours of placing it. What is your warranty? A limited 1-year warranty ` +
      `on all products. How do I reach support? By email or live chat during business hours.`,
  },
];

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url.replace(/^https?:\/\//, '').split('/')[0] ?? url;
  }
}

function baseOrigin(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return url.replace(/\/$/, '');
  }
}

/**
 * Offline, deterministic stand-in for the Firecrawl API.
 *
 * Used automatically whenever `FIRECRAWL_API_KEY` is not configured so the full
 * ingestion → chunk → embed → search flow works in development and tests without
 * network access or credits. It reveals pages incrementally across polls so the
 * live progress UI animates just like a real crawl.
 */
export class FirecrawlFixtureClient implements FirecrawlClient {
  readonly mode = 'fixture' as const;

  private readonly jobs = new Map<string, FixtureJob>();
  private counter = 0;

  startCrawl(request: FirecrawlCrawlRequest): Promise<FirecrawlStartResult> {
    if (!request.url) {
      return Promise.reject(new FirecrawlError('A url is required', 400, false));
    }
    const host = hostOf(request.url);
    const origin = baseOrigin(request.url);
    const limit = Math.max(1, Math.min(request.limit ?? SECTIONS.length, SECTIONS.length));
    const pages: FirecrawlPage[] = SECTIONS.slice(0, limit).map((section, index) => {
      const pageUrl = `${origin}${section.path}`;
      const markdown = `# ${section.title}\n\n${section.body(host)}`;
      return {
        markdown,
        links: [],
        metadata: {
          title: `${section.title} · ${host}`,
          description: section.body(host).slice(0, 150),
          language: 'en',
          sourceURL: pageUrl,
          url: pageUrl,
          statusCode: 200,
          ...(index === 0
            ? {
                favicon: `${origin}/favicon.ico`,
                ogImage: `${origin}/og-image.png`,
              }
            : {}),
        },
      };
    });

    this.counter += 1;
    const id = `fixture-${this.counter}-${host.replace(/[^a-z0-9]/gi, '')}`;
    this.jobs.set(id, { url: request.url, host, pages, polls: 0 });
    return Promise.resolve({ id });
  }

  getCrawlStatus(id: string): Promise<FirecrawlCrawlStatus> {
    const job = this.jobs.get(id);
    if (!job) {
      return Promise.reject(new FirecrawlError(`Unknown fixture crawl: ${id}`, 404, false));
    }
    job.polls += 1;
    const total = job.pages.length;
    const revealed = Math.min(total, Math.ceil((total * job.polls) / POLLS_TO_COMPLETE));
    const done = job.polls >= POLLS_TO_COMPLETE || revealed >= total;
    return Promise.resolve({
      status: done ? 'completed' : 'scraping',
      total,
      completed: done ? total : revealed,
      creditsUsed: revealed,
      next: null,
      data: job.pages.slice(0, done ? total : revealed),
    });
  }

  getCrawlPage(nextUrl: string): Promise<FirecrawlCrawlStatus> {
    // The fixture never paginates; resolve by embedded job id if present.
    const match = /fixture-\d+-[a-z0-9]+/i.exec(nextUrl);
    if (match) return this.getCrawlStatus(match[0]);
    return Promise.reject(new FirecrawlError('Fixture pagination is not supported', 400, false));
  }
}
