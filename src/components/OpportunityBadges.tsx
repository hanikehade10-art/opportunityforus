import { Clock, ShieldCheck, Sparkles, Tag } from 'lucide-react';
import { OpportunityLabels } from '../types/opportunity';

interface OpportunityBadgesProps {
  isSample: boolean;
  isVerified: boolean;
  labels: OpportunityLabels;
}

export function OpportunityBadges({
  isSample,
  isVerified,
  labels,
}: OpportunityBadgesProps) {
  const hasAny =
    isSample ||
    isVerified ||
    labels.isExpired ||
    labels.isClosingSoon ||
    labels.isRecentlyAdded;

  if (!hasAny) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {isSample && (
        <span className="inline-flex items-center gap-1 rounded-md border border-primary/35 bg-accent/25 px-2 py-0.5 text-xs font-bold tracking-wide text-primary">
          <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>SAMPLE</span>
        </span>
      )}

      {isVerified && (
        <span className="inline-flex items-center gap-1 rounded-md border border-verified/40 bg-verified-surface px-2 py-0.5 text-xs font-semibold text-primary">
          <ShieldCheck className="h-3.5 w-3.5 text-verified shrink-0" aria-hidden="true" />
          <span>Verified</span>
        </span>
      )}

      {labels.isExpired && (
        <span className="inline-flex items-center gap-1 rounded-md border border-hairline bg-surface-white px-2 py-0.5 text-xs font-semibold text-ink-muted">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Expired</span>
        </span>
      )}

      {!labels.isExpired && labels.isClosingSoon && (
        <span className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-accent/20 px-2 py-0.5 text-xs font-semibold text-primary">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Closing soon</span>
        </span>
      )}

      {labels.isRecentlyAdded && (
        <span className="inline-flex items-center gap-1 rounded-md border border-hairline bg-surface-white px-2 py-0.5 text-xs font-medium text-primary">
          <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Recently added</span>
        </span>
      )}
    </div>
  );
}
