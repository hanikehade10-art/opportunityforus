import { BackButton } from '../components/BackButton';

interface TermsPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

export function TermsPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: TermsPageProps) {
  return (
    <div className="bg-canvas min-h-[70vh]">
      <section className="surface-primary ofu-navy-band text-white">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-5">
          <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
            <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
          </div>

          <header className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FCA311]">
              Last updated: December 2026
            </p>
            <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
              Terms of Use
            </h1>
            <p className="text-base leading-relaxed text-slate-200">
              These terms explain what OpportunityForUs offers and what we ask from visitors
              and organisations using the platform—written clearly and fairly.
            </p>
          </header>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-8">

      <div className="space-y-6">
        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            1. What OpportunityForUs is
          </h2>
          <p className="text-sm leading-relaxed text-ink sm:text-base">
            OpportunityForUs is a free, inclusive opportunity-discovery directory open
            to everyone. We do not accept, review, or process applications for external
            programmes, and we never guarantee acceptance, funding, or job outcomes.
          </p>
        </section>

        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            2. Verification means a real review, not a guarantee
          </h2>
          <p className="text-sm leading-relaxed text-ink sm:text-base">
            <strong>Verification means a real review and is not a guarantee.</strong> A
            Verified badge shows that an administrator checked supporting evidence
            against the real source at the time of review. External organisations may
            change deadlines, requirements, or terms without notice, so always confirm
            final details on the official site before applying or paying any fee.
          </p>
        </section>

        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            3. Responsible use
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink sm:text-base">
            <li>Keep your login details private and use accurate contact information.</li>
            <li>Do not submit false reports, spam, scams, or misleading listings.</li>
            <li>
              Do not try to access other people’s private accounts, saved lists, or
              administrative areas.
            </li>
            <li>
              Treat other community members and publishing organisations with respect.
            </li>
          </ul>
        </section>

        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            4. Organisations sharing opportunities
          </h2>
          <p className="text-sm leading-relaxed text-ink sm:text-base">
            Organisations submitting an opportunity confirm that they have the right to
            share the listing, that the details and deadlines are accurate, and that any
            application or participation fees are stated clearly. We may edit, decline,
            expire, or remove any listing to protect visitors.
          </p>
        </section>

        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            5. Pre-launch sample listings
          </h2>
          <p className="text-sm leading-relaxed text-ink sm:text-base">
            While OpportunityForUs is in pre-launch testing, fictional placeholder
            listings are labelled <strong>SAMPLE</strong>. They are for demonstration
            only and are not real applications.
          </p>
        </section>

        <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-2.5">
          <h2 className="text-xl font-semibold text-primary">
            6. Changes and contact
          </h2>
          <p className="text-sm leading-relaxed text-ink sm:text-base">
            We may update these terms as OpportunityForUs grows and will keep the
            updated date at the top of this page. Questions? Email{' '}
            <a
              href="mailto:hello.opportunityforus@gmail.com"
              className="font-semibold text-primary underline underline-offset-4 break-all"
            >
              hello.opportunityforus@gmail.com
            </a>{' '}
            or visit the{' '}
            <a
              href="/contact"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/contact');
              }}
              className="font-semibold text-primary underline underline-offset-4"
            >
              Contact page
            </a>
            .
          </p>
        </section>
      </div>
    </div>
    </div>
  );
}
