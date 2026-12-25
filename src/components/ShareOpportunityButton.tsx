import { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, Share, Share2 } from 'lucide-react';
import { formatDeadlineText } from '../types/opportunity';

export interface ShareableOpportunity {
  slug: string;
  title: string;
  summary: string;
  organisation?: {
    name: string;
  } | null;
  deadline_at: string | null;
  deadline_timezone: string | null;
  is_rolling: boolean;
}

interface ShareOpportunityButtonProps {
  opportunity: ShareableOpportunity;
  variant?: 'card' | 'detail';
  className?: string;
}

const CANONICAL_SHARE_ORIGIN = 'https://opportunityforus.tech';

export function getCanonicalListingUrl(slug: string): string {
  return `${CANONICAL_SHARE_ORIGIN}/opportunities/${encodeURIComponent(slug)}`;
}

export function buildListingWhatsAppMessage(
  opportunity: ShareableOpportunity
): string {
  const lines = [opportunity.title];
  if (opportunity.organisation?.name) {
    lines.push(`Organisation: ${opportunity.organisation.name}`);
  }
  lines.push(`Deadline: ${formatDeadlineText(opportunity)}`);
  lines.push(getCanonicalListingUrl(opportunity.slug));
  return lines.join('\n');
}

export function ShareOpportunityButton({
  opportunity,
  variant = 'card',
  className = '',
}: ShareOpportunityButtonProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [supportsNativeShare, setSupportsNativeShare] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    setSupportsNativeShare(
      typeof navigator !== 'undefined' && typeof navigator.share === 'function'
    );
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const listingUrl = getCanonicalListingUrl(opportunity.slug);
  const whatsAppMessage = buildListingWhatsAppMessage(opportunity);
  const whatsAppHref = `https://wa.me/?text=${encodeURIComponent(whatsAppMessage)}`;

  const handleCopyLink = async () => {
    let didCopy = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(listingUrl);
        didCopy = true;
      }
    } catch {
      didCopy = false;
    }

    if (!didCopy) {
      try {
        const tempInput = document.createElement('textarea');
        tempInput.value = listingUrl;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        didCopy = document.execCommand('copy');
        document.body.removeChild(tempInput);
      } catch {
        didCopy = false;
      }
    }

    if (didCopy) {
      setCopied(true);
      setStatusMessage('Link copied');
      window.setTimeout(() => {
        setCopied(false);
        setStatusMessage(null);
      }, 2400);
    } else {
      setStatusMessage('Could not copy link');
      window.setTimeout(() => setStatusMessage(null), 2400);
    }
    setOpen(false);
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return;
    }
    try {
      await navigator.share({
        title: opportunity.title,
        text: opportunity.organisation?.name
          ? `${opportunity.title} — ${opportunity.organisation.name} (Deadline: ${formatDeadlineText(opportunity)})`
          : `${opportunity.title} (Deadline: ${formatDeadlineText(opportunity)})`,
        url: listingUrl,
      });
      setStatusMessage('Shared');
      window.setTimeout(() => setStatusMessage(null), 2400);
    } catch {
      // User cancelled native share sheet
    } finally {
      setOpen(false);
    }
  };

  const buttonClasses =
    variant === 'detail'
      ? 'ofu-btn-interactive inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2.5 text-sm font-semibold text-primary hover:border-primary/40 cursor-pointer'
      : 'ofu-btn-interactive inline-flex h-11 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 text-sm font-semibold text-primary hover:border-primary/40 cursor-pointer';

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={open ? menuId : undefined}
        aria-label={`Share ${opportunity.title}`}
        className={buttonClasses}
      >
        {copied || statusMessage ? (
          <Check className="h-4 w-4 shrink-0 text-verified" aria-hidden="true" />
        ) : (
          <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>{statusMessage || 'Share'}</span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={`Share options for ${opportunity.title}`}
          className="absolute bottom-full right-0 z-30 mb-2 w-56 rounded-[var(--radius-control)] border border-hairline bg-white p-1.5 shadow-[0_14px_30px_-10px_rgba(11,31,68,0.28)] sm:left-0 sm:right-auto"
        >
          {/* 1. WhatsApp first */}
          <a
            role="menuitem"
            href={whatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-semibold text-[#0B1F44] hover:bg-canvas"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 shrink-0 text-[#15803D]"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.81 14.02c-.25.7-1.44 1.34-2 1.42-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.28-5.06-4.48-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.38.79-.38.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.85 2.08.92 2.23.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.46.54-.15.15-.31.32-.13.62.18.3.79 1.3 1.7 2.11 1.17 1.04 2.15 1.36 2.46 1.51.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.4-.25.68-.15.28.1 1.76.83 2.06.98.3.15.5.23.58.35.08.13.08.73-.17 1.43z" />
            </svg>
            <span>WhatsApp</span>
          </a>

          {/* 2. Copy link */}
          <button
            type="button"
            role="menuitem"
            onClick={() => void handleCopyLink()}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-semibold text-[#0B1F44] hover:bg-canvas cursor-pointer"
          >
            <Copy className="h-4 w-4 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
            <span>Copy link</span>
          </button>

          {/* 3. Phone's share sheet (Web Share API when supported) */}
          {supportsNativeShare && (
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleNativeShare()}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-semibold text-[#0B1F44] hover:bg-canvas cursor-pointer"
            >
              <Share className="h-4 w-4 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
              <span>Share via device</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
