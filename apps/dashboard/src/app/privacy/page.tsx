import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy · ChatBot Pro AI',
  description: 'How ChatBot Pro AI collects, uses, and protects data.',
};

const UPDATED = 'July 15, 2026';

/**
 * Public Privacy Policy. Required for Shopify App Store submission. This is a
 * good-faith template describing the platform's actual data practices; have it
 * reviewed by legal counsel and replace the contact/entity placeholders before
 * publishing.
 */
export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
      <p className="text-muted-foreground mt-2 text-sm">Last updated: {UPDATED}</p>

      <div className="text-foreground/90 mt-8 space-y-8 text-sm leading-relaxed">
        <section>
          <p>
            This Privacy Policy explains how ChatBot Pro AI (&ldquo;we&rdquo;, &ldquo;us&rdquo;)
            collects, uses, discloses, and safeguards information when a Shopify merchant installs
            our app and when their customers interact with the AI assistant we power.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">1. Information we collect</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <strong>Merchant account &amp; store data</strong> — shop domain, organization
              details, and the storefront content you connect (products, pages, policies, uploaded
              documents) to build the assistant&rsquo;s knowledge base.
            </li>
            <li>
              <strong>End-customer conversations</strong> — messages exchanged with the assistant
              and limited metadata (timestamps, a pseudonymous visitor identifier). We do not
              request or require customer names, addresses, or payment details.
            </li>
            <li>
              <strong>Operational data</strong> — logs, metrics, and error reports used to run and
              secure the service. Secrets and personally identifying fields are redacted from logs.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold">2. How we use information</h2>
          <p className="mt-2">
            To provide and improve the assistant (retrieval, grounded answers), to enforce plan
            limits and billing, to secure the service, and to comply with legal obligations. We do
            not sell personal information.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">3. AI processing &amp; subprocessors</h2>
          <p className="mt-2">
            To generate answers we send relevant knowledge-base excerpts and the customer&rsquo;s
            message to our large-language-model provider (Anthropic). We use infrastructure
            subprocessors for hosting, database, object storage, and error tracking. Providers are
            bound by data-processing terms and process data only to deliver the service.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">4. Data retention &amp; deletion</h2>
          <p className="mt-2">
            Knowledge-base content persists until you remove it or uninstall the app. We honor
            Shopify&rsquo;s mandatory data-request and redaction webhooks: on
            <code className="mx-1">customers/redact</code> we delete the identified customer&rsquo;s
            conversation data, and on <code className="mx-1">shop/redact</code> we delete all data
            for the shop. Uninstalling the app triggers cleanup of store data.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">5. Security</h2>
          <p className="mt-2">
            We apply defense-in-depth: encrypted stored credentials, HMAC-verified webhooks,
            role-based access control, a strict Content-Security-Policy, rate limiting, and
            validated configuration. See our{' '}
            <a className="underline" href="/terms">
              Terms of Service
            </a>{' '}
            for service commitments.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">6. Your rights</h2>
          <p className="mt-2">
            Depending on your jurisdiction (e.g. GDPR/CCPA), you may request access, correction, or
            deletion of personal data. Merchants can exercise end-customer requests through Shopify;
            you may also contact us directly.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">7. Contact</h2>
          <p className="mt-2">
            Questions or requests: <strong>privacy@chatbotpro.ai</strong>. For security issues, see
            our responsible-disclosure policy.
          </p>
        </section>
      </div>
    </main>
  );
}
