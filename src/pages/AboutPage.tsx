import { ArrowRight, CheckCircle2, Compass, Globe, ShieldCheck, Users } from 'lucide-react';
import { BackButton } from '../components/BackButton';

interface AboutPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

export function AboutPage({ hasPreviousPage, onBack, onNavigate }: AboutPageProps) {
  return (
    <div className="bg-canvas min-h-[70vh]">
      <section className="surface-primary ofu-navy-band text-white">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-5">
          <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
            <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
          </div>

          <header className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FCA311]">
              Built in Nigeria. Open to everyone. Designed for global impact.
            </p>
            <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
              About OpportunityForUs (OFU)
            </h1>
            <p className="max-w-3xl text-base leading-relaxed text-slate-200">
              Opportunities Without Limits. OpportunityForUs brings genuine opportunities
              across education, work, funding, skilled trades, agriculture, creative
              industries, hackathons, competitions, business, and community impact into one
              clear, plain-language directory.
            </p>
          </header>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-6">

      <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-primary">
          <Users className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-primary">Open to everyone</h2>
        </div>
        <p className="text-sm leading-relaxed text-ink sm:text-base">
          OpportunityForUs is not only for students or university graduates. Your
          educational background, formal qualifications, profession, skill level, social
          status, financial status, or location never decide whether this platform is
          meant for you.
        </p>
        <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
          You never need a degree, school name, or CV just to search listings or create
          an account. Whether you are a farmer looking for an equipment grant, a tailor
          bidding for a contract, a builder joining a hackathon, or a learner applying
          for a scholarship, you belong here.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <article className="rounded-[var(--radius-card)] border border-hairline bg-card p-5 space-y-2.5">
          <div className="flex items-center gap-2.5 text-primary">
            <Compass className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2 className="font-sans text-base font-semibold text-primary">
              Plain language &amp; mobile first
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">
            Listings highlight who can apply, eligible countries, format, funding or
            reward, required documents, and real deadlines—built to load fast on everyday
            phones and slower data connections.
          </p>
        </article>

        <article className="rounded-[var(--radius-card)] border border-hairline bg-card p-5 space-y-2.5">
          <div className="flex items-center gap-2.5 text-primary">
            <Globe className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2 className="font-sans text-base font-semibold text-primary">
              Apply straight at the source
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">
            OpportunityForUs never collects third-party applications or asks you to pay
            for access to a listing. Every opportunity links straight to the publishing
            organisation’s official site.
          </p>
        </article>
      </section>

      <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-primary">
          <ShieldCheck className="h-5 w-5 shrink-0 text-verified" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-primary">
            Trust &amp; responsible verification
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-ink sm:text-base">
          <strong>Verification means a real review and is not a guarantee.</strong> A
          Verified badge is applied only after an administrator reviews supporting
          evidence against the real source and records that review. Payment, automated
          tools, or self-submission can never automatically mark a listing as Verified.
        </p>
        <div className="flex items-start gap-2.5 pt-1 text-sm text-ink-muted">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Anyone can flag suspicious, outdated, or wrong listings using the “Report
            this listing” button on any opportunity page.
          </span>
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-3 pt-1">
        <a
          href="/explore"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/explore');
          }}
          className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-bold text-ink hover:bg-accent-hover"
        >
          <span>Explore Opportunities</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
        <a
          href="/faq"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/faq');
          }}
          className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] border border-primary/35 bg-card px-5 py-2.5 text-sm font-semibold text-primary hover:bg-surface-white"
        >
          Read the FAQ
        </a>
        <a
          href="/for-organisations"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/for-organisations');
          }}
          className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-primary px-5 py-2.5 text-sm font-semibold text-surface-white hover:bg-primary-hover"
        >
          For Organisations
        </a>
      </section>
    </div>
    </div>
  );
}
