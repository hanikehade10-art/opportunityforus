import {
  ArrowRight,
  Banknote,
  Calendar,
  Globe,
  Laptop,
} from 'lucide-react';
import {
  OpportunitySummary,
  formatFormatLabel,
  formatFundingText,
  formatLocationOrCountries,
  formatOpeningAndDeadlineSummary,
} from '../types/opportunity';
import { OpportunityBadges } from './OpportunityBadges';
import { SaveButton } from './SaveButton';
import { ShareOpportunityButton } from './ShareOpportunityButton';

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
      className={`ofu-card-interactive ofu-card-enter relative focus-within:z-20 flex flex-col justify-between rounded-[var(--radius-card)] border border-hairline bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(11,31,68,0.04)] space-y-4 ${className}`}
    >
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#4B6CB7] truncate">
            {opportunity.category?.name ?? 'General'}
          </p>
          <OpportunityBadges
            isSample={opportunity.is_sample}
            isVerified={opportunity.is_verified}
            labels={opportunity.labels}
          />
        </div>

        <div className="space-y-1">
          <h3 className="font-display text-lg font-bold leading-snug text-[#0B1F44]">
            <a
              href={href}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(href);
              }}
              className="hover:text-[#4B6CB7] transition-colors"
            >
              {opportunity.title}
            </a>
          </h3>
          {opportunity.organisation?.name && (
            <p className="text-xs font-medium text-ink-muted">
              {opportunity.organisation.name}
            </p>
          )}
        </div>

        <p className="text-sm leading-relaxed text-ink-muted line-clamp-3">
          {opportunity.summary}
        </p>

        <dl className="grid gap-2.5 border-t border-hairline pt-3.5 text-xs text-ink-muted sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="sr-only">Location or eligible countries</dt>
              <dd className="truncate font-medium text-ink">{formatLocationOrCountries(opportunity)}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Laptop className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="sr-only">Format</dt>
              <dd className="truncate font-medium text-ink">{formatFormatLabel(opportunity.format)}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Banknote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="sr-only">Funding or reward</dt>
              <dd className="truncate font-medium text-ink">{formatFundingText(opportunity)}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="sr-only">Application dates</dt>
              <dd className="font-medium text-ink">{formatOpeningAndDeadlineSummary(opportunity)}</dd>
            </div>
          </div>
        </dl>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-hairline/70">
        <a
          href={href}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(href);
          }}
          className="group ofu-btn-interactive inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[#0B1F44] px-4 text-sm font-semibold text-white hover:bg-[#071633] whitespace-nowrap sm:flex-none"
        >
          <span>View details</span>
          <ArrowRight
            className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 text-[#FCA311]"
            aria-hidden="true"
          />
        </a>
        <SaveButton
          opportunity={opportunity}
          onNavigate={onNavigate}
          nextPath={nextPath || href}
          variant="card"
        />
        <ShareOpportunityButton opportunity={opportunity} variant="card" />
      </div>
    </article>
  );
}
