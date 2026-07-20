import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service · ChatBot Pro AI',
  description: 'The terms governing use of ChatBot Pro AI.',
};

const UPDATED = 'July 15, 2026';

/**
 * Public Terms of Service. Required for Shopify App Store submission. Good-faith
 * template — have it reviewed by legal counsel and replace the entity/contact
 * placeholders before publishing.
 */
export default function TermsOfServicePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Terms of Service</h1>
      <p className="text-muted-foreground mt-2 text-sm">Last updated: {UPDATED}</p>

      <div className="text-foreground/90 mt-8 space-y-8 text-sm leading-relaxed">
        <section>
          <p>
            These Terms of Service (&ldquo;Terms&rdquo;) govern your access to and use of ChatBot
            Pro AI (the &ldquo;Service&rdquo;). By installing or using the Service you agree to
            these Terms. If you do not agree, do not use the Service.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">1. The Service</h2>
          <p className="mt-2">
            ChatBot Pro AI adds an AI support assistant to your Shopify store, grounded in content
            you connect. Features, plans, and limits are described in the app and may evolve.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">2. Accounts &amp; acceptable use</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              You are responsible for the content you ingest and for your end-customers&rsquo; use.
            </li>
            <li>
              Do not use the Service to violate law, infringe rights, transmit malware, or attempt
              to disrupt, reverse-engineer, or gain unauthorized access to the Service.
            </li>
            <li>You must not exceed documented rate limits or circumvent plan restrictions.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold">3. Billing</h2>
          <p className="mt-2">
            Paid plans are billed through Shopify Billing according to the plan you select. Charges,
            trials, and cancellations are governed by the plan terms shown at checkout and by
            Shopify&rsquo;s billing policies. Fees are non-refundable except where required by law.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">4. AI-generated content</h2>
          <p className="mt-2">
            The assistant generates responses from your connected content using automated models.
            Output may be inaccurate or incomplete; you are responsible for reviewing and for any
            reliance on it. The Service is a tool, not professional advice.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">5. Data</h2>
          <p className="mt-2">
            Our handling of data is described in the{' '}
            <a className="underline" href="/privacy">
              Privacy Policy
            </a>
            . You retain ownership of your content; you grant us the rights needed to operate the
            Service on your behalf.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">6. Warranties &amp; liability</h2>
          <p className="mt-2">
            The Service is provided &ldquo;as is&rdquo; without warranties of any kind to the
            maximum extent permitted by law. To the extent permitted by law, our aggregate liability
            is limited to the amounts you paid for the Service in the twelve months preceding the
            claim.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">7. Termination</h2>
          <p className="mt-2">
            You may stop using the Service at any time by uninstalling the app. We may suspend or
            terminate access for breach of these Terms. Data deletion follows the Privacy Policy.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold">8. Changes &amp; contact</h2>
          <p className="mt-2">
            We may update these Terms; material changes will be communicated in-app or by email.
            Questions: <strong>legal@chatbotpro.ai</strong>.
          </p>
        </section>
      </div>
    </main>
  );
}
