import { useState } from 'react';
import {
  OpportunitySummary,
  formatDeadlineDateOnly,
  getDefaultOpportunityImage,
} from '../types/opportunity';
import {
  CategoryIcon,
  getCategoryFallbackTheme,
  getCategoryIconName,
} from './CategoryVisual';
import { OpportunityBadges } from './OpportunityBadges';
import { SaveButton } from './SaveButton';
import { ShareOpportunityButton } from './ShareOpportunityButton';

interface OpportunityCardProps {
  opportunity: OpportunitySummary;
  onNavigate: (path: string) => void;
  nextPath?: string;
  headingLevel?: 'h2' | 'h3';
  footerNote?: string;
  onSaveStatusChange?: (status: {
    action: 'saved' | 'removed' | 'error';
    message: string;
  }) => void;
  className?: string;
}

export function OpportunityCard({
  opportunity,
  onNavigate,
  nextPath,
  headingLevel = 'h3',
  footerNote,
  onSaveStatusChange,
  className = '',
}: OpportunityCardProps) {
  const href = `/opportunities/${opportunity.slug}`;
  const [imgError, setImgError] = useState(false);

  const fallbackImage = getDefaultOpportunityImage(opportunity.slug);
  const imageUrl = opportunity.image_url || fallbackImage?.url || null;
  const imageAlt =
    opportunity.image_alt ||
    (opportunity.image_url ? opportunity.title : fallbackImage?.alt) ||
    opportunity.title;

  const hasImage = Boolean(imageUrl) && !imgError;
  const categorySlug = opportunity.category?.slug;
  const iconName = getCategoryIconName(categorySlug);
  const fallbackTheme = getCategoryFallbackTheme(categorySlug);
  const closingDateText = formatDeadlineDateOnly(opportunity);
  const HeadingTag = headingLevel;

  return (
    <article
      className={`relative focus-within:z-20 flex items-start gap-3.5 sm:gap-4 rounded-[var(--radius-card)] border border-hairline bg-white p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(11,31,68,0.04)] hover:border-[#4B6CB7]/55 ${className}`}
    >
      {/* Left Thumbnail (120x90 rounded) or Coloured Category Icon Block */}
      <a
        href={href}
        onClick={(e) => {
          e.preventDefault();
          onNavigate(href);
        }}
        aria-label={hasImage ? imageAlt : `View ${opportunity.title}`}
        className="shrink-0 self-start rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FCA311]"
      >
        {hasImage ? (
          <img
            src={imageUrl!}
            alt={imageAlt}
            width={120}
            height={90}
            loading="lazy"
            decoding="async"
            onError={() => setImgError(true)}
            className="block h-[84px] w-[112px] sm:h-[90px] sm:w-[120px] rounded-lg border border-hairline bg-surface-muted object-cover object-center"
          />
        ) : (
          <div
            className={`flex h-[84px] w-[112px] sm:h-[90px] sm:w-[120px] items-center justify-center rounded-lg ${fallbackTheme.container}`}
          >
            <CategoryIcon
              name={iconName}
              className={`h-7 w-7 sm:h-8 sm:w-8 ${fallbackTheme.icon}`}
            />
          </div>
        )}
      </a>

      {/* Right Content: Title (<= 3 lines), Organisation & Category, Badges, Actions */}
      <div className="min-w-0 flex-1 flex flex-col gap-2">
        <HeadingTag className="font-display text-base sm:text-[17px] font-bold leading-snug text-[#0B1F44]">
          <a
            href={href}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(href);
            }}
            className="line-clamp-3 rounded-sm hover:text-[#4B6CB7] hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FCA311]"
          >
            {opportunity.title}
          </a>
        </HeadingTag>

        <div className="space-y-1 text-sm text-ink-muted">
          <p className="truncate font-medium">
            {opportunity.organisation?.name ? (
              <>
                <span className="text-[#0B1F44]">
                  {opportunity.organisation.name}
                </span>
                <span aria-hidden="true"> · </span>
              </>
            ) : null}
            <span className="font-semibold text-[#4B6CB7]">
              {opportunity.category?.name ?? 'General'}
            </span>
          </p>
          {closingDateText && (
            <p className="text-xs sm:text-sm font-medium text-ink-muted">
              Closes {closingDateText}
            </p>
          )}
          {footerNote && (
            <p className="text-xs sm:text-sm text-ink-muted">{footerNote}</p>
          )}
        </div>

        <div className="pt-0.5">
          <OpportunityBadges
            isSample={opportunity.is_sample}
            isVerified={opportunity.is_verified}
            labels={opportunity.labels}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <SaveButton
            opportunity={opportunity}
            onNavigate={onNavigate}
            nextPath={nextPath || href}
            variant="card"
            onStatusChange={onSaveStatusChange}
          />
          <ShareOpportunityButton opportunity={opportunity} variant="card" />
        </div>
      </div>
    </article>
  );
}
