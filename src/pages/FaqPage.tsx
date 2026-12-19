import { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { OFU_FAQS } from '../data/faqContent';

interface FaqPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

export function FaqPage({ hasPreviousPage, onBack, onNavigate }: FaqPageProps) {
  const [openId, setOpenId] = useState<string | null>(OFU_FAQS[0].id);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 space-y-8">
      <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />

      <header className="space-y-3 border-b border-hairline pb-6">
        <h1 className="text-3xl font-semibold text-primary sm:text-4xl">
          Frequently Asked Questions
        </h1>
        <p className="text-base leading-relaxed text-ink-muted">
          Plain-language answers about who OpportunityForUs is for, how listings are
          checked, saving opportunities, reporting issues, and sharing programmes.
        </p>
      </header>

      <section aria-label="Questions and answers" className="space-y-3">
        {OFU_FAQS.map((item) => {
          const isOpen = openId === item.id;
          const panelId = `faq-panel-${item.id}`;
          const buttonId = `faq-button-${item.id}`;
          return (
            <div
              key={item.id}
              className="rounded-[var(--radius-card)] border border-hairline bg-card overflow-hidden"
            >
              <h2 className="font-sans">
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-primary hover:bg-surface-white/60 transition-colors duration-150 cursor-pointer"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-primary transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </h2>
              {isOpen && (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className="border-t border-hairline px-5 pb-4 pt-3 text-sm leading-relaxed text-ink sm:text-base"
                >
                  <p className="mb-1.5 text-xs font-semibold text-primary">
                    {item.category}
                  </p>
                  <p>{item.answer}</p>
                </div>
              )}
            </div>
          );
        })}
      </section>

      <section className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-3">
        <h2 className="text-xl font-semibold text-primary">
          Still have a question?
        </h2>
        <p className="text-sm leading-relaxed text-ink-muted">
          If you did not find your answer above, reach out anytime at{' '}
          <a
            href="mailto:hello.opportunityforus@gmail.com"
            className="font-semibold text-primary underline underline-offset-4 break-all"
          >
            hello.opportunityforus@gmail.com
          </a>{' '}
          or send a note from the Contact page.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <a
            href="/contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/contact');
            }}
            className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover"
          >
            <span>Go to Contact</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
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
        </div>
      </section>
    </div>
  );
}
