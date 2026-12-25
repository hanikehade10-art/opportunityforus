import { useEffect, useState } from 'react';
import { BellOff, CheckCircle2, AlertCircle } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { BrandLogo } from '../components/BrandLogo';

interface UnsubscribePageProps {
  queryString?: string;
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

export function UnsubscribePage({
  queryString,
  hasPreviousPage,
  onBack,
  onNavigate,
}: UnsubscribePageProps) {
  const token = (() => {
    const search =
      typeof queryString === 'string'
        ? queryString
        : typeof window !== 'undefined'
          ? window.location.search
          : '';
    return new URLSearchParams(search).get('token') ?? '';
  })();

  const [checking, setChecking] = useState(true);
  const [isValidToken, setIsValidToken] = useState(false);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [unsubscribed, setUnsubscribed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token.trim()) {
      setChecking(false);
      setIsValidToken(false);
      return;
    }

    let cancelled = false;
    fetch(`/api/notifications/unsubscribe?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (!res.ok) return { valid: false, displayName: null };
        return (await res.json()) as {
          valid: boolean;
          displayName: string | null;
        };
      })
      .then((json) => {
        if (!cancelled) {
          setIsValidToken(json.valid === true);
          setDisplayName(json.displayName ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsValidToken(false);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleConfirmUnsubscribe = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/notifications/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        unsubscribed?: boolean;
        error?: string;
      };
      if (!res.ok || !json.unsubscribed) {
        setErrorMsg(
          json.error ||
            'Could not update your email preferences right now. Please try from your account settings.'
        );
        return;
      }
      setUnsubscribed(true);
    } catch {
      setErrorMsg('Could not update your email preferences right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-hairline bg-white shadow-[0_12px_32px_-20px_rgba(11,31,68,0.2)]">
        <div className="surface-primary ofu-navy-band px-6 py-4">
          <BrandLogo variant="light" size="sm" />
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          {checking ? (
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold text-primary">
                Checking your unsubscribe link...
              </h1>
              <p className="text-base text-ink-muted">
                Please wait a moment while we verify this request.
              </p>
            </div>
          ) : unsubscribed ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-verified">
                <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                <h1 className="font-display text-2xl font-bold text-primary">
                  Email alerts turned off
                </h1>
              </div>
              <p className="text-base leading-relaxed text-ink">
                {displayName ? `${displayName}, you` : 'You'} have been unsubscribed
                from new-opportunity email notifications on OpportunityForUs. Your
                account and selected categories remain unchanged.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/account')}
                  className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-primary px-5 py-3 text-base font-semibold text-white hover:bg-primary-hover cursor-pointer"
                >
                  Notification preferences
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-canvas px-5 py-3 text-base font-semibold text-primary hover:border-primary/40 cursor-pointer"
                >
                  Go to homepage
                </button>
              </div>
            </div>
          ) : isValidToken ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-primary">
                <BellOff className="h-6 w-6 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
                <h1 className="font-display text-2xl font-bold">
                  Unsubscribe from email alerts
                </h1>
              </div>
              <p className="text-base leading-relaxed text-ink">
                {displayName ? `Hi ${displayName}, confirm` : 'Confirm'} below to
                stop receiving emails whenever a new opportunity matching your
                selected categories is published. You can turn email alerts back on
                anytime in your account preferences.
              </p>

              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-900"
                >
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmUnsubscribe()}
                  className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-[#FCA311] px-6 py-3 text-base font-bold text-[#0B1F44] hover:bg-[#E5920A] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Updating...' : 'Unsubscribe from email alerts'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/account')}
                  className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-canvas px-5 py-3 text-base font-semibold text-primary hover:border-primary/40 cursor-pointer"
                >
                  Manage in Account
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-primary">
                <AlertCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
                <h1 className="font-display text-2xl font-bold">
                  Invalid or expired link
                </h1>
              </div>
              <p className="text-base leading-relaxed text-ink-muted">
                This unsubscribe link is invalid or has expired. You can sign in to
                your account settings to manage your email and push notification
                preferences anytime.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('/account')}
                  className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-primary px-5 py-3 text-base font-semibold text-white hover:bg-primary-hover cursor-pointer"
                >
                  Go to Account Settings
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-canvas px-5 py-3 text-base font-semibold text-primary hover:border-primary/40 cursor-pointer"
                >
                  Homepage
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
