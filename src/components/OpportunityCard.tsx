import {
  ArrowRight,
  Banknote,
  Calendar,
  Globe,
  Laptop,
} from 'lucide-react';
import {
  OpportunitySummary,
  formatDeadlineText,
  formatFormatLabel,
  formatFundingText,
  formatLocationOrCountries,
} from '../types/opportunity';
import { OpportunityBadges } from './OpportunityBadges';
import { SaveButton } from './SaveButton';

interface OpportunityCardProps {
  opportunity: OpportunitySummary;
  onNavigate: (path: string) => void;
  nextPath?: string;
  className?: string;
}

export function OpportunityCard({
  opportunity,
  onNavigate,
  nextPath,
  className = '',
}: OpportunityCardProps) {
  const href = `/opportunities/${opportunity.slug}`;

  return (
    <article
      className={`ofu-card-interactive ofu-card-enter flex flex-col justify-between rounded-[var(--radius-card)] border border-hairline bg-card p-5 sm:p-6 space-y-4 ${className}`}
    >
      <div className="space-y-3">
        <OpportunityBadges
          isSample={opportunity.is_sample}
          isVerified={opportunity.is_verified}
          labels={opportunity.labels}
        />

        <div className="space-y-1">
          <p className="text-xs font-semibold text-primary">
            {opportunity.category?.name ?? 'General'}
            {opportunity.organisation?.name ? ` · ${opportunity.organisation.name}` : ''}
          </p>
          <h3 className="font-sans text-lg font-semibold leading-snug text-primary">
            <a
              href={href}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(href);
              }}
              className="hover:underline underline-offset-4"
            >
              {opportunity.title}
            </a>
          </h3>
        </div>

        <p className="text-sm leading-relaxed text-ink">{opportunity.summary}</p>

        <dl className="grid gap-2 border-t border-hairline pt-3 text-xs text-ink-muted sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="sr-only">Location or eligible countries</dt>
              <dd>{formatLocationOrCountries(opportunity)}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Laptop className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="sr-only">Format</dt>
              <dd>{formatFormatLabel(opportunity.format)}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Banknote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="sr-only">Funding or reward</dt>
              <dd>{formatFundingText(opportunity)}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="sr-only">Deadline</dt>
              <dd>{formatDeadlineText(opportunity)}</dd>
            </div>
          </div>
        </dl>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <a
          href={href}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(href);
          }}
          className="group ofu-btn-interactive inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-4 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover whitespace-nowrap sm:flex-none"
        >
          <span>View details</span>
          <ArrowRight
            className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </a>
        <SaveButton
          opportunity={opportunity}
          onNavigate={onNavigate}
          nextPath={nextPath || href}
          variant="card"
        />
      </div>
    </article>
  );
}
