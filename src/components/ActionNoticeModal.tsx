import { useEffect } from 'react';
import { X, Mail } from 'lucide-react';
import { ModalIntent } from './Header';

interface ActionNoticeModalProps {
  intent: ModalIntent | null;
  onClose: () => void;
}

const MODAL_COPY: Record<
  ModalIntent,
  { title: string; body: string; note: string }
> = {
  login: {
    title: 'Log in to OpportunityForUs',
    body: 'Sign in with your verified account to view your saved opportunities, upcoming deadlines, and optional preferences.',
    note: 'You never need an account to search or read public opportunities.',
  },
  signup: {
    title: 'Get Started with OpportunityForUs',
    body: 'Create a free account in under a minute. Education fields, school names, and CVs are always optional.',
    note: 'Questions or feedback? Reach us anytime at hello.opportunityforus@gmail.com.',
  },
  'post-opportunity': {
    title: 'Share an opportunity with OFU',
    body: 'Organisations, businesses, community leaders, and institutions can share genuine opportunities for review before publication.',
    note: 'Visit the For Organisations page to copy the submission checklist, or email official source links to hello.opportunityforus@gmail.com.',
  },
};

export function ActionNoticeModal({ intent, onClose }: ActionNoticeModalProps) {
  useEffect(() => {
    if (!intent) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [intent, onClose]);

  if (!intent) return null;

  const content = MODAL_COPY[intent];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[var(--radius-card)] border border-hairline bg-canvas p-6 shadow-lg space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2
            id="modal-heading"
            className="text-xl font-semibold text-primary leading-snug"
          >
            {content.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-card text-ink hover:text-primary cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-ink">{content.body}</p>
        <p className="rounded-[var(--radius-control)] border border-hairline bg-card p-3.5 text-sm leading-relaxed text-ink-muted">
          {content.note}
        </p>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <a
            href="mailto:hello.opportunityforus@gmail.com"
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] bg-accent px-4 py-2 text-sm font-semibold text-primary hover:bg-accent-hover transition-colors duration-150"
          >
            <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Email Us</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-primary px-4 py-2 text-sm font-semibold text-surface-white hover:bg-primary-hover transition-colors duration-150 cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
