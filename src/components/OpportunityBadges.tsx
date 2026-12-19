import { CalendarClock, CheckCircle2, Clock, ShieldCheck, Sparkles, Tag } from 'lucide-react';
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
    labels.isOpensSoon ||
    labels.isOpenNow ||
    labels.isClosingSoon ||
    labels.isRecentlyAdded;

  if (!hasAny) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {isSample && (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#FCA311]/60 bg-[#FCA311]/15 px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#0B1F44]">
          <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>SAMPLE</span>
        </span>
      )}

      {isVerified && (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#4B6CB7]/35 bg-[#EEF2FA] px-2 py-0.5 text-[11px] font-semibold text-[#0B1F44]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#4B6CB7] shrink-0" aria-hidden="true" />
          <span>Verified</span>
        </span>
      )}

      {labels.isExpired && (
        <span className="inline-flex items-center gap-1 rounded-md border border-hairline bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Expired</span>
        </span>
      )}

      {!labels.isExpired && labels.isOpensSoon && (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#4B6CB7]/35 bg-[#EEF2FA] px-2 py-0.5 text-[11px] font-semibold text-[#0B1F44]">
          <CalendarClock className="h-3 w-3 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
          <span>Opens soon</span>
        </span>
      )}

      {!labels.isExpired && !labels.isOpensSoon && labels.isOpenNow && (
        <span className="inline-flex items-center gap-1 rounded-md bg-[#0B1F44] px-2 py-0.5 text-[11px] font-semibold text-white">
          <CheckCircle2 className="h-3 w-3 shrink-0 text-[#FCA311]" aria-hidden="true" />
          <span>Open now</span>
        </span>
      )}

      {!labels.isExpired && labels.isClosingSoon && (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#FCA311]/70 bg-[#FCA311]/20 px-2 py-0.5 text-[11px] font-bold text-[#0B1F44]">
          <Clock className="h-3 w-3 shrink-0 text-[#0B1F44]" aria-hidden="true" />
          <span>Closing soon</span>
        </span>
      )}

      {labels.isRecentlyAdded && (
        <span className="inline-flex items-center gap-1 rounded-md border border-hairline bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-muted">
          <Sparkles className="h-3 w-3 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
          <span>New</span>
        </span>
      )}
    </div>
  );
}
