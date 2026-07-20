import { describe, expect, it } from 'vitest';

import {
  classifyPage,
  extractContact,
  extractFaqs,
  extractImages,
  extractPageMedia,
  extractPrice,
  extractSocial,
  extractTechnologies,
  organizeSiteKnowledge,
  siteNameOf,
} from './organize';

import type { FirecrawlPage } from '@chatbot-pro/firecrawl';

function page(url: string, markdown: string, meta: Record<string, unknown> = {}): FirecrawlPage {
  return {
    markdown,
    links: [],
    metadata: { sourceURL: url, url, statusCode: 200, ...meta },
  } as FirecrawlPage;
}

describe('classifyPage', () => {
  it('classifies by URL path', () => {
    expect(classifyPage('https://a.com/', null, '')).toBe('company');
    expect(classifyPage('https://a.com/about', null, '')).toBe('about');
    expect(classifyPage('https://a.com/services', null, '')).toBe('services');
    expect(classifyPage('https://a.com/products/laptop', null, '')).toBe('products');
    expect(classifyPage('https://a.com/pricing', null, '')).toBe('pricing');
    expect(classifyPage('https://a.com/faq', null, '')).toBe('faqs');
    expect(classifyPage('https://a.com/contact', null, '')).toBe('contact');
  });

  it('falls back to content signals for opaque URLs', () => {
    expect(classifyPage('https://a.com/x1', null, 'Only $999.00 — Add to cart, in stock')).toBe(
      'products',
    );
    expect(classifyPage('https://a.com/x2', null, 'nothing special here')).toBe('other');
  });
});

describe('extractImages', () => {
  it('collects markdown images + og:image and absolutizes them', () => {
    const p = page('https://shop.com/products/laptop', '![Laptop](/img/laptop.png)', {
      ogImage: 'https://cdn.shop.com/og.jpg',
    });
    expect(extractImages(p)).toEqual([
      'https://shop.com/img/laptop.png',
      'https://cdn.shop.com/og.jpg',
    ]);
  });

  it('ignores data URIs', () => {
    expect(extractImages(page('https://a.com/', '![x](data:image/png;base64,AAA)'))).toEqual([]);
  });
});

describe('extractPrice', () => {
  it('finds common currency formats', () => {
    expect(extractPrice('Now $1,499.00 today')).toBe('$1,499.00');
    expect(extractPrice('costs 250 USD')).toBe('250 USD');
    expect(extractPrice('no price here')).toBeNull();
  });
});

describe('extractPageMedia', () => {
  it('builds a product from a product page', () => {
    const p = page(
      'https://shop.com/products/aurora-laptop',
      '# Aurora Laptop\n![Aurora](/img/a.png)\nPowerful ultrabook. Price: $1,299.99. Add to cart',
      { title: 'Aurora Laptop | Shop', description: 'A powerful ultrabook.' },
    );
    const media = extractPageMedia(p);
    expect(media.product).toBeDefined();
    expect(media.product?.name).toBe('Aurora Laptop');
    expect(media.product?.price).toBe('$1,299.99');
    expect(media.product?.image).toBe('https://shop.com/img/a.png');
    expect(media.product?.url).toBe('https://shop.com/products/aurora-laptop');
  });

  it('does not build a product for non-product pages', () => {
    const media = extractPageMedia(page('https://a.com/about', '# About us', { title: 'About' }));
    expect(media.product).toBeUndefined();
  });
});

describe('extractSocial', () => {
  it('picks one link per platform', () => {
    const p = page(
      'https://a.com/',
      '[fb](https://facebook.com/acme) [li](https://www.linkedin.com/company/acme) [fb2](https://facebook.com/acme2)',
    );
    const social = extractSocial([p]);
    expect(social).toEqual([
      { platform: 'Facebook', url: 'https://facebook.com/acme' },
      { platform: 'LinkedIn', url: 'https://www.linkedin.com/company/acme' },
    ]);
  });
});

describe('extractContact', () => {
  it('extracts emails anywhere and phones only on contact pages', () => {
    const contact = page(
      'https://a.com/contact',
      'Call 555-123-4567\nsupport@acme.com\n12 Main Street, Suite 4',
    );
    const other = page('https://a.com/products/x', 'sales@acme.com 999-999-9999');
    const result = extractContact([contact, other]);
    expect(result.emails).toContain('support@acme.com');
    expect(result.emails).toContain('sales@acme.com');
    expect(result.phones).toContain('555-123-4567');
    expect(result.phones).not.toContain('999-999-9999');
    expect(result.addresses[0]).toContain('Main Street');
  });
});

describe('extractFaqs', () => {
  it('pairs questions with following answer lines', () => {
    const p = page(
      'https://a.com/faq',
      '## Do you ship internationally?\nYes, to over 40 countries.\n\n## What is your return policy?\n30 days, unused items.',
    );
    const faqs = extractFaqs([p]);
    expect(faqs).toHaveLength(2);
    expect(faqs[0]).toEqual({
      question: 'Do you ship internationally?',
      answer: 'Yes, to over 40 countries.',
    });
    expect(faqs[1]?.question).toBe('What is your return policy?');
  });
});

describe('extractTechnologies', () => {
  it('matches whole words only', () => {
    const p = page('https://a.com/', 'Built with React and PostgreSQL on AWS.');
    const tech = extractTechnologies([p]);
    expect(tech).toContain('React');
    expect(tech).toContain('PostgreSQL');
    expect(tech).toContain('AWS');
    expect(tech).not.toContain('Java'); // must not match inside "JavaScript"
  });
});

describe('siteNameOf', () => {
  it('takes the brand (last segment), not the page title', () => {
    // Real case: books.toscrape.com's home title is "All products | Books to Scrape".
    expect(
      siteNameOf(page('https://a.com/', '', { title: 'All products | Books to Scrape' })),
    ).toBe('Books to Scrape');
  });

  it('prefers og:site_name when present', () => {
    expect(
      siteNameOf(page('https://a.com/', '', { title: 'All products | X', ogSiteName: 'Acme Inc' })),
    ).toBe('Acme Inc');
  });

  it('uses the whole title when there is no separator', () => {
    expect(siteNameOf(page('https://a.com/', '', { title: 'Acme' }))).toBe('Acme');
  });
});

describe('organizeSiteKnowledge', () => {
  it('organizes a crawl into sections with de-duplicated image count', () => {
    const pages = [
      page('https://shop.com/', '# Acme\n![logo](/logo.png)', {
        title: 'Home | Acme',
        description: 'We sell laptops.',
        favicon: 'https://shop.com/fav.ico',
      }),
      page('https://shop.com/about', '# About\n' + 'x'.repeat(80), { title: 'About' }),
      page('https://shop.com/products/laptop', '![l](/logo.png)\nBuy now $999.00 add to cart', {
        title: 'Laptop',
      }),
      page('https://shop.com/faq', '## Is it fast?\nVery fast.', { title: 'FAQ' }),
    ];
    const k = organizeSiteKnowledge(pages);

    expect(k.company.name).toBe('Acme');
    expect(k.company.description).toBe('We sell laptops.');
    expect(k.products).toHaveLength(1);
    expect(k.products[0]?.price).toBe('$999.00');
    expect(k.faqs[0]?.question).toBe('Is it fast?');
    expect(k.about.length).toBeGreaterThan(0);
    expect(k.importantPages).toHaveLength(4);
    // /logo.png appears on two pages but is one distinct image.
    expect(k.imageCount).toBe(1);
  });
});
