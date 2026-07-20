'use client';

import { Badge, Skeleton } from '@chatbot-pro/ui';
import {
  AtSign,
  Boxes,
  Building2,
  ChevronDown,
  Cpu,
  ExternalLink,
  FileText,
  HelpCircle,
  Info,
  Link2,
  MapPin,
  Phone,
  Share2,
  ShoppingBag,
  Tag,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';

/** Client mirror of core/website `SiteKnowledge`. */
export interface SiteKnowledge {
  company: { name: string | null; description: string | null; logo: string | null };
  about: string[];
  services: { name: string; url: string }[];
  products: {
    name: string;
    description: string | null;
    price: string | null;
    image: string | null;
    url: string;
  }[];
  technologies: string[];
  pricing: { label: string; price: string; url: string }[];
  faqs: { question: string; answer: string }[];
  contact: { emails: string[]; phones: string[]; addresses: string[] };
  social: { platform: string; url: string }[];
  importantPages: { title: string; url: string; section: string }[];
  imageCount: number;
}

function pathOf(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname === '/' ? '/' : u.pathname;
  } catch {
    return url;
  }
}

/** One collapsible knowledge section. Renders nothing when it has no content. */
function Section({
  icon: Icon,
  title,
  count,
  children,
  defaultOpen = false,
}: {
  icon: typeof Info;
  title: string;
  count: number;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  if (count === 0) return null;
  return (
    <div className="rounded-lg border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="hover:bg-accent/50 flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors"
      >
        <span className="bg-muted flex size-7 shrink-0 items-center justify-center rounded-md">
          <Icon className="size-3.5" />
        </span>
        <span className="flex-1 text-sm font-medium">{title}</span>
        <Badge variant="secondary" className="shrink-0 tabular-nums">
          {count}
        </Badge>
        <ChevronDown
          className={`text-muted-foreground size-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? <div className="flex flex-col gap-2 border-t p-3">{children}</div> : null}
    </div>
  );
}

function LinkRow({ title, url }: { title: string; url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="hover:bg-accent/50 flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors"
    >
      <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
      <span className="text-muted-foreground shrink-0 truncate">{pathOf(url)}</span>
      <ExternalLink className="text-muted-foreground size-3 shrink-0" />
    </a>
  );
}

/**
 * The organized knowledge repository for a trained website — company info,
 * about, services, products, technologies, pricing, FAQs, contact, social, and
 * important pages — instead of a dump of raw extracted text.
 */
export function WebsiteKnowledge({ sourceId }: { sourceId: string }) {
  const [knowledge, setKnowledge] = useState<SiteKnowledge | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'empty'>('loading');

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    void (async () => {
      try {
        const res = await fetch(
          `/api/knowledge-base/website/${encodeURIComponent(sourceId)}/knowledge`,
          { cache: 'no-store' },
        );
        if (cancelled) return;
        if (!res.ok) {
          setState('empty');
          return;
        }
        const data = (await res.json()) as { knowledge: SiteKnowledge };
        setKnowledge(data.knowledge);
        setState('ready');
      } catch {
        if (!cancelled) setState('empty');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sourceId]);

  if (state === 'loading') {
    return (
      <div className="flex flex-col gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    );
  }
  if (state === 'empty' || !knowledge) {
    return (
      <p className="text-muted-foreground py-6 text-center text-xs">
        No organized knowledge yet — re-index this website to build it.
      </p>
    );
  }

  const k = knowledge;
  const contactCount =
    k.contact.emails.length + k.contact.phones.length + k.contact.addresses.length;

  return (
    <div className="flex flex-col gap-2">
      <Section
        icon={Building2}
        title="Company Information"
        count={k.company.name || k.company.description ? 1 : 0}
        defaultOpen
      >
        <div className="flex items-start gap-3">
          {k.company.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={k.company.logo}
              alt=""
              className="size-8 shrink-0 rounded border"
              onError={(e) => (e.currentTarget.style.display = 'none')}
            />
          ) : null}
          <div className="flex min-w-0 flex-col">
            <span className="text-sm font-semibold">{k.company.name ?? 'Unknown'}</span>
            {k.company.description ? (
              <span className="text-muted-foreground text-xs">{k.company.description}</span>
            ) : null}
          </div>
        </div>
      </Section>

      <Section icon={Info} title="About Company" count={k.about.length}>
        {k.about.map((paragraph, i) => (
          <p key={i} className="text-foreground/80 text-xs leading-relaxed">
            {paragraph}
          </p>
        ))}
      </Section>

      <Section icon={Wrench} title="Services" count={k.services.length}>
        {k.services.map((service) => (
          <LinkRow key={service.url} title={service.name} url={service.url} />
        ))}
      </Section>

      <Section icon={ShoppingBag} title="Products" count={k.products.length}>
        {k.products.map((product) => (
          <a
            key={product.url}
            href={product.url}
            target="_blank"
            rel="noreferrer"
            className="hover:bg-accent/50 flex gap-2.5 rounded-md border p-2 transition-colors"
          >
            {product.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.image}
                alt=""
                className="bg-muted size-12 shrink-0 rounded border object-cover"
                onError={(e) => (e.currentTarget.style.display = 'none')}
              />
            ) : (
              <span className="bg-muted flex size-12 shrink-0 items-center justify-center rounded border">
                <ShoppingBag className="text-muted-foreground size-4" />
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col justify-center">
              <span className="truncate text-xs font-medium">{product.name}</span>
              {product.description ? (
                <span className="text-muted-foreground line-clamp-1 text-[11px]">
                  {product.description}
                </span>
              ) : null}
              {product.price ? (
                <span className="text-primary text-xs font-semibold">{product.price}</span>
              ) : null}
            </span>
          </a>
        ))}
      </Section>

      <Section icon={Cpu} title="Technologies" count={k.technologies.length}>
        <div className="flex flex-wrap gap-1.5">
          {k.technologies.map((tech) => (
            <Badge key={tech} variant="secondary" className="font-normal">
              {tech}
            </Badge>
          ))}
        </div>
      </Section>

      <Section icon={Tag} title="Pricing" count={k.pricing.length}>
        {k.pricing.map((plan) => (
          <a
            key={plan.url}
            href={plan.url}
            target="_blank"
            rel="noreferrer"
            className="hover:bg-accent/50 flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors"
          >
            <span className="truncate font-medium">{plan.label}</span>
            <span className="text-primary shrink-0 font-semibold">{plan.price}</span>
          </a>
        ))}
      </Section>

      <Section icon={HelpCircle} title="FAQs" count={k.faqs.length}>
        {k.faqs.map((faq, i) => (
          <div key={i} className="bg-muted/40 rounded-md border p-2">
            <p className="text-xs font-medium">{faq.question}</p>
            <p className="text-muted-foreground mt-0.5 text-[11px] leading-relaxed">{faq.answer}</p>
          </div>
        ))}
      </Section>

      <Section icon={AtSign} title="Contact Information" count={contactCount}>
        {k.contact.emails.map((email) => (
          <span key={email} className="flex items-center gap-2 text-xs">
            <AtSign className="text-muted-foreground size-3" /> {email}
          </span>
        ))}
        {k.contact.phones.map((phone) => (
          <span key={phone} className="flex items-center gap-2 text-xs">
            <Phone className="text-muted-foreground size-3" /> {phone}
          </span>
        ))}
        {k.contact.addresses.map((address) => (
          <span key={address} className="flex items-center gap-2 text-xs">
            <MapPin className="text-muted-foreground size-3 shrink-0" /> {address}
          </span>
        ))}
      </Section>

      <Section icon={Share2} title="Social Links" count={k.social.length}>
        <div className="flex flex-wrap gap-1.5">
          {k.social.map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="hover:bg-accent flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors"
            >
              <Link2 className="size-3" />
              {link.platform}
            </a>
          ))}
        </div>
      </Section>

      <Section icon={FileText} title="Important Pages" count={k.importantPages.length}>
        {k.importantPages.map((page) => (
          <LinkRow key={page.url} title={page.title} url={page.url} />
        ))}
      </Section>

      <Section icon={Boxes} title="Images Found" count={k.imageCount}>
        <p className="text-muted-foreground text-xs">
          {k.imageCount} distinct image{k.imageCount === 1 ? '' : 's'} discovered while training.
          Product images are attached to answers automatically.
        </p>
      </Section>
    </div>
  );
}
