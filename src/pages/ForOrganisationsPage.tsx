import { useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';

interface ForOrganisationsPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

const CONTACT_EMAIL = 'hello.opportunityforus@gmail.com';

const SUBMISSION_TEMPLATE = `Opportunity Title:
Organisation Name:
Category (e.g. Scholarships, Grants, Jobs, Hackathons, Skilled Trades, Agriculture):
Official Source / Programme Link (https://...):
Direct Application Link (https://...):
Short Summary (1–2 plain-language sentences):
Who Can Apply & Eligibility:
Eligible Countries or Location:
Format (Online / Physical / Hybrid):
Funding, Pay, or Reward (and currency, if any):
Deadline Date & Time Zone:
Required Documents (if any):
Application Instructions:
Organisation Contact Email (optional):`;

const CHECKLIST_ITEMS = [
  'Title, organisation name, and a clear 1–2 sentence summary in plain language',
  'Official programme link and direct application link (we never collect applications on your behalf)',
  'Category, format (online, physical, or hybrid), and eligible countries or location',
  'Exact deadline date and time zone (or clearly note if applications are rolling)',
  'Who can apply, eligibility rules, and whether any fee is required',
  'Funding, pay, prize, or benefits clearly stated with currency',
];

export function ForOrganisationsPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: ForOrganisationsPageProps) {
  const [copied, setCopied] = useState(false);

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    '[OpportunityForUs] Opportunity Submission'
  )}&body=${encodeURIComponent(SUBMISSION_TEMPLATE)}`;

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(SUBMISSION_TEMPLATE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="bg-canvas min-h-[70vh]">
      <section className="surface-primary ofu-navy-band text-white">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-5">
          <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
            <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
          </div>

          <header className="space-y-3 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#FCA311]">
              <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>For Organisations &amp; Providers</span>
            </div>
            <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
              Share an Opportunity with OpportunityForUs
            </h1>
            <p className="text-base leading-relaxed text-slate-200">
              Companies, nonprofits, schools, trade associations, farming cooperatives,
              creative hubs, event organisers, and community leaders are welcome to share
              genuine opportunities—open to people of every background.
            </p>
          </header>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-6">

      <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-4">
        <h2 className="text-xl font-semibold text-primary">
          What to prepare before submitting
        </h2>
        <p className="text-sm leading-relaxed text-ink-muted">
          To help readers decide quickly and safely—including on small phones and
          slower data connections—every submission should include these details:
        </p>
        <ul className="space-y-2.5">
          {CHECKLIST_ITEMS.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2.5 text-sm leading-relaxed text-ink sm:text-base"
            >
              <CheckCircle2
                className="mt-1 h-4 w-4 shrink-0 text-verified"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-primary">
          <ShieldCheck className="h-5 w-5 shrink-0 text-verified" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-primary">
            How review and verification work
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-ink sm:text-base">
          Our team reviews every submitted opportunity for clarity, relevance, and a
          working official source link before publishing it in the directory.
        </p>
        <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
          <strong className="text-ink">
            Verification means a real review and is not a guarantee.
          </strong>{' '}
          The Verified badge is separate from being published and is added only by an
          administrator after checking supporting evidence against the official source.
          Payment can never buy Verified status.
        </p>
      </section>

      <section className="rounded-[var(--radius-card)] border border-primary/25 bg-card p-6 space-y-4">
        <div className="space-y-1.5">
          <h2 className="text-xl font-semibold text-primary">
            How to submit right now
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted sm:text-base">
            While the self-service submission form is being prepared for a later phase,
            please email your opportunity details straight to{' '}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="font-semibold text-primary underline underline-offset-4 break-all"
            >
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </div>

        <pre className="overflow-x-auto rounded-[var(--radius-control)] border border-hairline bg-canvas p-4 font-sans text-xs leading-relaxed text-ink whitespace-pre-wrap sm:text-sm">
          {SUBMISSION_TEMPLATE}
        </pre>

        <div className="flex flex-wrap gap-3">
          <a
            href={mailtoHref}
            className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-bold text-ink hover:bg-accent-hover"
          >
            <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Open submission email</span>
          </a>
          <button
            type="button"
            onClick={handleCopyTemplate}
            className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-primary/35 bg-surface-white px-5 py-2.5 text-sm font-semibold text-primary hover:bg-canvas cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 shrink-0 text-verified" aria-hidden="true" />
                <span>Template copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Copy template</span>
              </>
            )}
          </button>
          <a
            href="/contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/contact');
            }}
            className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-primary px-5 py-2.5 text-sm font-semibold text-surface-white hover:bg-primary-hover"
          >
            Contact our team
          </a>
        </div>
      </section>
    </div>
    </div>
  );
}
