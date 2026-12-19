import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { getSupabaseBrowserClient } from '../lib/supabaseClient';
import { toFriendlyAuthError } from '../lib/authErrors';

interface ResetPasswordPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

function readUrlAuthError(): string | null {
  const queryParams = new URLSearchParams(window.location.search);
  const hashStr = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : '';
  const hashParams = new URLSearchParams(hashStr);
  const desc =
    queryParams.get('error_description') ||
    hashParams.get('error_description') ||
    queryParams.get('error') ||
    hashParams.get('error');

  if (!desc) return null;
  return toFriendlyAuthError(
    desc,
    'This password reset link has expired or is no longer valid. Please request a new reset link.'
  );
}

export function ResetPasswordPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: ResetPasswordPageProps) {
  const { updatePassword, session, passwordRecoveryReady, loading } = useAuth();
  const [exchanging, setExchanging] = useState(true);
  const [linkError, setLinkError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    let active = true;
    const urlErr = readUrlAuthError();
    if (urlErr) {
      setLinkError(urlErr);
      setExchanging(false);
      return;
    }

    const supabase = getSupabaseBrowserClient();
    const code = new URLSearchParams(window.location.search).get('code');

    if (supabase && code) {
      supabase.auth
        .exchangeCodeForSession(code)
        .then(({ error }) => {
          if (!active) return;
          if (error) {
            setLinkError(toFriendlyAuthError(error));
          }
        })
        .catch(() => {
          if (active) {
            setLinkError(
              'This password reset link has expired or has already been used.'
            );
          }
        })
        .finally(() => {
          if (active) setExchanging(false);
        });
    } else {
      setExchanging(false);
    }

    return () => {
      active = false;
    };
  }, []);

  const canReset = Boolean(session || passwordRecoveryReady);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (newPassword.length < 8) {
      setFormError('Please choose a password with at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError('Both passwords must match.');
      return;
    }

    setSubmitting(true);
    const res = await updatePassword(newPassword);
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error || 'Could not update your password right now.');
      return;
    }

    setUpdated(true);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-hairline bg-white shadow-[0_12px_32px_-20px_rgba(11,31,68,0.2)]">
        <div className="surface-primary ofu-navy-band px-6 py-4">
          <BrandLogo variant="light" size="sm" />
        </div>
        <div className="p-6 sm:p-8 space-y-6">
        <header className="space-y-2 border-b border-hairline pb-5">
          <div className="flex items-center gap-2.5 text-primary">
            <KeyRound className="h-5 w-5 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
              Choose a new password
            </h1>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">
            Enter a new password of at least 8 characters for your
            OpportunityForUs account.
          </p>
        </header>

        {exchanging || loading ? (
          <p className="text-sm text-ink-muted">Checking your reset link...</p>
        ) : updated ? (
          <div
            role="status"
            className="space-y-4 rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface p-4 text-sm text-primary"
          >
            <p className="font-semibold">Your password has been updated.</p>
            <p className="text-ink">
              You can now continue to your dashboard or browse opportunities.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-accent px-4 py-2 text-sm font-bold text-ink hover:bg-accent-hover cursor-pointer"
              >
                Go to Dashboard
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/explore')}
                className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-primary px-4 py-2 text-sm font-semibold text-surface-white hover:bg-primary-hover cursor-pointer"
              >
                Explore Opportunities
              </button>
            </div>
          </div>
        ) : linkError || !canReset ? (
          <div className="space-y-4 rounded-[var(--radius-control)] border border-primary/35 bg-canvas p-4 text-sm text-ink">
            <p className="font-medium text-primary">
              {linkError ||
                'This password reset link is missing, expired, or has already been used.'}
            </p>
            <a
              href="/forgot-password"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/forgot-password');
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-accent px-4 py-2 text-sm font-bold text-ink hover:bg-accent-hover"
            >
              Request a new reset link
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="reset-password-new"
                className="block text-xs font-semibold text-primary"
              >
                New password
              </label>
              <div className="relative">
                <input
                  id="reset-password-new"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white pl-3.5 pr-11 py-2 text-sm text-ink"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded text-ink-muted hover:text-primary cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reset-password-confirm"
                className="block text-xs font-semibold text-primary"
              >
                Confirm new password
              </label>
              <input
                id="reset-password-confirm"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Type your new password again"
                className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
              />
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-[var(--radius-control)] border border-primary/40 bg-canvas p-3 text-sm font-medium text-primary"
              >
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-bold text-ink hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Updating password...' : 'Update password'}
            </button>
          </form>
        )}
        </div>
      </div>
    </div>
  );
}
