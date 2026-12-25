import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { OFU_FAQS } from '../data/faqContent';
import {
  FloatingDocument3D,
  FloatingGlobe3D,
  FloatingLightbulb3D,
} from './FloatingIllustrations';

/* =========================================================================
   1. How It Works — Midnight Navy Contrast Band (Static, instant display)
   ========================================================================= */
const TIMELINE_STEPS = [
  {
    number: 1,
    title: 'Create your free account',
    description:
      'Sign up with email, Google, or GitHub. A degree, school name, or CV is never required to join OpportunityForUs.',
  },
  {
    number: 2,
    title: 'Discover relevant opportunities',
    description:
      'Explore across opportunity categories—from scholarships, jobs, and remote roles to grants, trades, agriculture, creative work, and competitions.',
  },
  {
    number: 3,
    title: 'Review eligibility & real dates',
    description:
      'See clear plain-language eligibility, location coverage, funding information, and exact opening and closing dates.',
  },
  {
    number: 4,
    title: 'Apply directly on the official site',
    description:
      'Follow verified direct links to apply with the organising institution. We never act as a hidden middleman.',
  },
  {
    number: 5,
    title: 'Save and track deadlines',
    description:
      'Bookmark opportunities in your dashboard, watch upcoming closing dates, and flag anything that looks outdated.',
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="surface-primary ofu-navy-band text-white"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-4 space-y-4">
            <h2
              id="how-it-works-heading"
              className="text-3xl font-extrabold text-white sm:text-4xl"
            >
              How OpportunityForUs works
            </h2>
            <p className="text-base leading-relaxed text-slate-300">
              A clear, transparent five-step path from discovering an opportunity
              to applying through the official source—built to load fast on any phone.
            </p>
            <div className="pt-2">
              <span
                aria-hidden="true"
                className="block h-1 w-14 rounded-full bg-[#FCA311]"
              />
            </div>
            <div className="flex items-center gap-4 pt-2 sm:gap-5 lg:pt-5">
              <FloatingLightbulb3D className="h-12 w-12 sm:h-14 sm:w-14" />
              <FloatingDocument3D className="h-12 w-12 sm:h-14 sm:w-14" />
            </div>
          </div>

          <div className="lg:col-span-8 relative space-y-5 pl-14 sm:pl-16">
            <div
              aria-hidden="true"
              className="absolute bottom-5 left-[19px] top-5 w-[2px] rounded-full bg-[#FCA311] sm:left-[21px]"
            />

            {TIMELINE_STEPS.map((step) => (
              <div key={step.number} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-14 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#FCA311] bg-[#FCA311] text-sm font-bold tabular-nums text-[#0B1F44] sm:-left-16 sm:h-11 sm:w-11"
                >
                  {step.number}
                </span>

                <div className="rounded-[var(--radius-card)] border border-white/12 bg-white/[0.04] p-5 sm:p-6 space-y-2">
                  <h3 className="font-display text-lg font-bold text-white sm:text-xl">
                    {step.title}
                  </h3>
                  <p className="text-base leading-relaxed text-slate-200">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* =========================================================================
   2. FAQ Section (Ivory clean band)
   ========================================================================= */
const HOME_FAQS = OFU_FAQS.slice(0, 4);

export function HomepageFaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-b border-hairline bg-canvas"
    >
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2
            id="faq-heading"
            className="text-3xl font-extrabold text-primary sm:text-4xl"
          >
            Frequently asked questions
          </h2>
          <p className="text-base leading-relaxed text-ink-muted">
            Plain-language answers on how OpportunityForUs stays open, free, and transparent.
          </p>
        </div>

        <div className="space-y-3">
          {HOME_FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            const panelId = `home-faq-panel-${item.id}`;
            const btnId = `home-faq-btn-${item.id}`;
            return (
              <div
                key={item.id}
                className="rounded-[var(--radius-card)] border border-hairline bg-white overflow-hidden shadow-xs"
              >
                <button
                  id={btnId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-base font-bold text-primary hover:bg-canvas cursor-pointer sm:px-6"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-slate ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={btnId}
                    className="border-t border-hairline px-5 pb-5 pt-4 text-base leading-relaxed text-ink-muted sm:px-6"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* =========================================================================
   3. Conversion Banner (Midnight Navy + Gold CTA)
   ========================================================================= */
export function JoinBanner({
  isVerified,
  onNavigate,
  onPostOpportunity,
}: {
  isVerified: boolean;
  onNavigate: (path: string) => void;
  onPostOpportunity: () => void;
}) {
  return (
    <section aria-labelledby="cta-heading" className="bg-white overflow-x-clip">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="relative surface-primary ofu-navy-grid rounded-2xl border border-primary pt-14 px-8 pb-8 text-white sm:pt-16 sm:px-12 sm:pb-12 lg:p-14 shadow-[0_24px_50px_-20px_rgba(11,31,68,0.42)]">
          <FloatingGlobe3D className="absolute right-4 top-2 h-11 w-11 sm:right-6 sm:top-3 sm:h-12 sm:w-12 lg:right-8 lg:top-4 lg:h-14 lg:w-14" />
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <span
                aria-hidden="true"
                className="block h-1 w-12 rounded-full bg-[#FCA311]"
              />
              <h2
                id="cta-heading"
                className="font-display text-3xl font-extrabold text-white sm:text-4xl"
              >
                Ready to discover your next opportunity?
              </h2>
              <p className="text-base leading-relaxed text-slate-200 sm:text-lg">
                Join OpportunityForUs free to save listings, track closing dates,
                and stay ahead of genuine programmes open to everyone—or list an
                opportunity from your organisation.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center shrink-0">
              <a
                href={isVerified ? '/dashboard' : '/signup'}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(isVerified ? '/dashboard' : '/signup');
                }}
                className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-[#FCA311] px-6 py-3 text-base font-bold text-[#0B1F44] hover:bg-[#E5920A] whitespace-nowrap shadow-sm"
              >
                {isVerified ? 'Go to Dashboard' : 'Join OpportunityForUs'}
              </a>
              <a
                href="/explore"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/explore');
                }}
                className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-white/30 bg-white/10 px-6 py-3 text-base font-semibold text-white hover:bg-white/20 whitespace-nowrap"
              >
                Explore Opportunities
              </a>
              <button
                type="button"
                onClick={onPostOpportunity}
                className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] px-4 py-3 text-base font-semibold text-slate-200 underline underline-offset-4 decoration-[#FCA311]/70 hover:text-white whitespace-nowrap cursor-pointer"
              >
                For Organisations
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
