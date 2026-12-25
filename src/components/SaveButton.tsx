import { Bookmark, BookmarkCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSaved } from '../context/SavedContext';
import { OpportunitySummary } from '../types/opportunity';

interface SaveButtonProps {
  opportunity: OpportunitySummary;
  onNavigate: (path: string) => void;
  nextPath?: string;
  variant?: 'card' | 'detail';
  onStatusChange?: (status: {
    action: 'saved' | 'removed' | 'error';
    message: string;
  }) => void;
}

export function SaveButton({
  opportunity,
  onNavigate,
  nextPath,
  variant = 'card',
  onStatusChange,
}: SaveButtonProps) {
  const { user, isVerified } = useAuth();
  const { isSaved, pendingIds, lastReaction, toggleSave } = useSaved();

  const saved = isVerified && isSaved(opportunity.id);
  const pending = pendingIds.has(opportunity.id);
  const justReacted =
    lastReaction?.opportunityId === opportunity.id ? lastReaction.action : null;

  if (opportunity.labels.isExpired && !saved) {
    return null;
  }

  const handleClick = async () => {
    if (!user) {
      const target =
        nextPath || `/opportunities/${encodeURIComponent(opportunity.slug)}`;
      onNavigate(`/login?next=${encodeURIComponent(target)}`);
      return;
    }

    if (!isVerified) {
      onNavigate('/verify-email');
      return;
    }

    const res = await toggleSave(opportunity.id, opportunity);
    if (!res.ok) {
      if (res.error && onStatusChange) {
        onStatusChange({ action: 'error', message: res.error });
      }
      return;
    }

    if (onStatusChange) {
      onStatusChange({
        action: res.saved ? 'saved' : 'removed',
        message: res.saved
          ? 'Saved to your list. View it anytime on your Saved page.'
          : 'Removed from your saved list.',
      });
    }
  };

  const label = pending
    ? saved
      ? 'Removing...'
      : 'Saving...'
    : saved
      ? justReacted === 'saved'
        ? 'Saved!'
        : 'Saved'
      : 'Save';

  const baseClass =
    variant === 'detail'
      ? 'inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60'
      : 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60';

  const stateClass = saved
    ? 'border border-verified/45 bg-verified-surface text-primary hover:bg-verified-surface/80'
    : variant === 'detail'
      ? 'bg-primary text-surface-white hover:bg-primary-hover'
      : 'border border-hairline bg-surface-white text-primary hover:border-primary/40 hover:bg-canvas';

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={pending}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${opportunity.title} from saved` : `Save ${opportunity.title}`}
      className={`${baseClass} ${stateClass}`}
    >
      {saved ? (
        <BookmarkCheck
          className="h-4 w-4 shrink-0 text-verified"
          aria-hidden="true"
        />
      ) : (
        <Bookmark className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </button>
  );
}
