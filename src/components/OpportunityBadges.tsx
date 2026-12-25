import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Repeat,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { OpportunityLabels } from '../types/opportunity';

interface OpportunityBadgesProps {
  isSample: boolean;
  isVerified: boolean;
  labels: OpportunityLabels;
  showOpenNow?: boolean;
}

function formatClosingBadgeText(days: number): string {
  if (days <= 0) return 'Closes today';
  if (days === 1) return 'Closes tomorrow';
  return `Closes in ${days} days`;
}

function formatOpeningBadgeText(days: number): string {
  if (days <= 0) return 'Opens today';
  if (days === 1) return 'Opens in 1 day';
  return `Opens in ${days} days`;
}

export function OpportunityBadges({
  isSample,
  isVerified,
  labels,
  showOpenNow = false,
}: OpportunityBadgesProps) {
  const showClosingBadge =
    !labels.isExpired &&
    !labels.isOpensSoon &&
    !labels.isRolling &&
    labels.daysUntilClose !== null &&
    (labels.isClosingSoon || labels.daysUntilClose <= 14);

  const showOpeningBadge =
    !labels.isExpired && labels.isOpensSoon && labels.daysUntilOpen !== null;

  const showOpenNowBadge =
    showOpenNow &&
    !labels.isExpired &&
    !labels.isOpensSoon &&
    !labels.isRolling &&
    labels.isOpenNow;

  const showRollingBadge =
    !labels.isExpired && !labels.isOpensSoon && labels.isRolling;

  const hasAny =
    isSample ||
    isVerified ||
    labels.isExpired ||
    showOpeningBadge ||
    showOpenNowBadge ||
    showRollingBadge ||
    showClosingBadge;

  if (!hasAny) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {labels.isExpired && (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Expired</span>
        </span>
      )}

      {showOpeningBadge && labels.daysUntilOpen !== null && (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#4B6CB7]/40 bg-[#EEF2FA] px-2 py-0.5 text-[11px] font-semibold text-[#0B1F44]">
          <CalendarClock
            className="h-3 w-3 shrink-0 text-[#4B6CB7]"
            aria-hidden="true"
          />
          <span>{formatOpeningBadgeText(labels.daysUntilOpen)}</span>
        </span>
      )}

      {showClosingBadge && labels.daysUntilClose !== null && (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#EA580C]/45 bg-[#FFEDD5] px-2 py-0.5 text-[11px] font-bold text-[#7C2D12]">
          <Clock className="h-3 w-3 shrink-0 text-[#C2410C]" aria-hidden="true" />
          <span>{formatClosingBadgeText(labels.daysUntilClose)}</span>
        </span>
      )}

      {showRollingBadge && (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#4B6CB7]/35 bg-[#EEF2FA] px-2 py-0.5 text-[11px] font-semibold text-[#0B1F44]">
          <Repeat
            className="h-3 w-3 shrink-0 text-[#4B6CB7]"
            aria-hidden="true"
          />
          <span>Rolling</span>
        </span>
      )}

      {showOpenNowBadge && (
        <span className="inline-flex items-center gap-1 rounded-md bg-[#0B1F44] px-2 py-0.5 text-[11px] font-semibold text-white">
          <CheckCircle2
            className="h-3 w-3 shrink-0 text-[#FCA311]"
            aria-hidden="true"
          />
          <span>Open now</span>
        </span>
      )}

      {isVerified && (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#4B6CB7]/35 bg-[#EEF2FA] px-2 py-0.5 text-[11px] font-semibold text-[#0B1F44]">
          <ShieldCheck
            className="h-3.5 w-3.5 shrink-0 text-[#4B6CB7]"
            aria-hidden="true"
          />
          <span>Verified</span>
        </span>
      )}

      {isSample && (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#D97706]/50 bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#0B1F44]">
          <Tag className="h-3 w-3 shrink-0 text-[#92400E]" aria-hidden="true" />
          <span>SAMPLE</span>
        </span>
      )}
    </div>
  );
}
