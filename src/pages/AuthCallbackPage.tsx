import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { BrandLogo } from '../components/BrandLogo';
import { CategoryOnboardingCard } from '../components/CategoryOnboardingCard';
import { useAuth } from '../context/AuthContext';
import { getSupabaseBrowserClient } from '../lib/supabaseClient';
import { toFriendlyAuthError } from '../lib/authErrors';

interface AuthCallbackPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

function consumeSafeNextPath(): string | null {
  try {
    const saved = window.sessionStorage.getItem('ofu_auth_next');
    window.sessionStorage.removeItem('ofu_auth_next');
    if (saved && saved.startsWith('/') && !saved.startsWith('//')) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function AuthCallbackPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: AuthCallbackPageProps) {
  const { refreshAccount, isVerified, profile, role } = useAuth();
  const [status, setStatus] = useState<'checking' | 'verified' | 'error'>(
    'checking'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const runCallback = async () => {
      const sp = new URLSearchParams(window.location.search);
      const hashStr = window.location.hash.startsWith('#')
        ? window.location.hash.slice(1)
        : '';
      const hp = new URLSearchParams(hashStr);

      const urlErrorDesc =
        sp.get('error_description') ||
        hp.get('error_description') ||
        sp.get('error') ||
        hp.get('error');

      if (urlErrorDesc) {
        if (!active) return;
        setErrorMsg(
          toFriendlyAuthError(
            urlErrorDesc,
            'This sign-in or verification link has expired or could not be completed.'
          )
        );
        setStatus('error');
        return;
      }

      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        if (!active) return;
        setErrorMsg('The authentication service is unavailable right now.');
        setStatus('error');
        return;
      }

      const code = sp.get('code');
      const tokenHash = sp.get('token_hash');
      const typeParam = sp.get('type');

      try {
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            if (!active) return;
            setErrorMsg(toFriendlyAuthError(error));
            setStatus('error');
            return;
          }
        } else if (
          tokenHash &&
          (typeParam === 'signup' ||
            typeParam === 'email' ||
            typeParam === 'recovery')
        ) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: typeParam,
          });
          if (error) {
            if (!active) return;
            setErrorMsg(toFriendlyAuthError(error));
            setStatus('error');
            return;
          }
          if (typeParam === 'recovery') {
            if (active) {
              onNavigate('/reset-password');
            }
            return;
          }
        }

        await refreshAccount();
        const { data } = await supabase.auth.getSession();
        if (!active) return;

        if (data.session?.user?.email_confirmed_at) {
          const savedNext = consumeSafeNextPath();
          if (savedNext) {
            onNavigate(savedNext);
            return;
          }
          setStatus('verified');
        } else if (data.session?.user) {
          setErrorMsg(
            'Please verify your email address first before continuing to your account.'
          );
          setStatus('error');
        } else {
          setErrorMsg(
            'We could not complete sign-in from this link. It may have expired or already been used.'
          );
          setStatus('error');
        }
      } catch (err) {
        if (!active) return;
        setErrorMsg(toFriendlyAuthError(err));
        setStatus('error');
      }
    };

    void runCallback();

    return () => {
      active = false;
    };
  }, [onNavigate, refreshAccount]);

  const effectiveStatus = isVerified ? 'verified' : status;
  const needsOnboarding =
    effectiveStatus === 'verified' &&
    role === 'user' &&
    (profile?.selected_categories?.length ?? 0) === 0;

  return (
    <div
      className={`mx-auto px-4 py-8 sm:px-6 sm:py-12 space-y-6 ${
        needsOnboarding ? 'max-w-3xl' : 'max-w-lg'
      }`}
    >
      <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-hairline bg-white shadow-[0_12px_32px_-20px_rgba(11,31,68,0.2)]">
        <div className="surface-primary ofu-navy-band px-6 py-4">
          <BrandLogo variant="light" size="sm" />
        </div>
        <div className="p-6 sm:p-8 space-y-5">
        {effectiveStatus === 'checking' ? (
          <>
            <h1 className="text-2xl font-semibold text-primary">
              Completing sign-in...
            </h1>
            <p className="text-base text-ink-muted">
              Please wait a moment while we confirm your account.
            </p>
          </>
        ) : effectiveStatus === 'verified' ? (
          <>
            <div className="flex items-center gap-2.5 text-verified">
              <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h1 className="text-2xl font-semibold text-primary">
                Your account is ready
              </h1>
            </div>
            <p className="text-base leading-relaxed text-ink">
              Your email is confirmed and your OpportunityForUs session is active.
            </p>
            {needsOnboarding ? (
              <CategoryOnboardingCard
                onSaved={() => {
                  void refreshAccount().then(() => onNavigate('/dashboard'));
                }}
              />
            ) : (
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard')}
                  className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-accent px-6 py-3 text-base font-bold text-ink hover:bg-accent-hover cursor-pointer"
                >
                  Go to Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/explore')}
                  className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-primary px-6 py-3 text-base font-semibold text-surface-white hover:bg-primary-hover cursor-pointer"
                >
                  Explore Opportunities
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex items-center gap-2.5 text-primary">
              <AlertCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h1 className="text-2xl font-semibold">
                Could not complete sign-in
              </h1>
            </div>
            <p className="text-base leading-relaxed text-ink-muted">
              {errorMsg}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-accent px-6 py-3 text-base font-bold text-ink hover:bg-accent-hover cursor-pointer"
              >
                Return to Log in
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/verify-email')}
                className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-primary px-6 py-3 text-base font-semibold text-surface-white hover:bg-primary-hover cursor-pointer"
              >
                Resend verification link
              </button>
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  );
}
