import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { SocialAuthButtons } from '../components/SocialAuthButtons';
import { useAuth } from '../context/AuthContext';

interface LoginPageProps {
  queryString: string;
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

function getSafeNextPath(queryString: string): string {
  const sp = new URLSearchParams(queryString);
  const next = sp.get('next')?.trim() ?? '';
  if (next.startsWith('/') && !next.startsWith('//')) {
    return next;
  }
  return '/dashboard';
}

export function LoginPage({
  queryString,
  hasPreviousPage,
  onBack,
  onNavigate,
}: LoginPageProps) {
  const {
    signIn,
    isVerified,
    loading,
    authAvailable,
    sessionNotice,
    clearSessionNotice,
    setPendingVerificationEmail,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);

  const nextPath = getSafeNextPath(queryString);

  useEffect(() => {
    if (!loading && isVerified) {
      onNavigate(nextPath);
    }
  }, [isVerified, loading, nextPath, onNavigate]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setNeedsVerification(false);
    clearSessionNotice();

    const res = await signIn(email, password);
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Unable to log in right now.');
      setNeedsVerification(Boolean(res.needsVerification));
      return;
    }

    onNavigate(nextPath);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />

      <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-8 space-y-6">
        <header className="space-y-2 border-b border-hairline pb-5">
          <div className="flex items-center gap-2.5 text-primary">
            <LogIn className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h1 className="text-2xl font-semibold sm:text-3xl">Log in</h1>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">
            Sign in to view your verified dashboard and account details.
          </p>
        </header>

        {sessionNotice && (
          <div
            role="status"
            className="rounded-[var(--radius-control)] border border-primary/40 bg-accent/20 p-3.5 text-sm font-medium text-primary"
          >
            {sessionNotice}
          </div>
        )}

        {!authAvailable && (
          <div
            role="status"
            className="rounded-[var(--radius-control)] border border-hairline bg-canvas p-3.5 text-sm text-ink-muted"
          >
            Sign-in is temporarily unavailable. Public opportunity pages remain
            open without an account.
          </div>
        )}

        <SocialAuthButtons
          nextPath={nextPath}
          disabled={submitting}
          onError={(msg) => {
            setNeedsVerification(false);
            setErrorMsg(msg);
          }}
        />

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-primary"
            >
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-primary"
              >
                Password
              </label>
              <a
                href="/forgot-password"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/forgot-password');
                }}
                className="text-xs font-semibold text-primary underline underline-offset-4"
              >
                Forgot password?
              </a>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
                className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white pl-3.5 pr-11 py-2 text-sm text-ink placeholder:text-ink-muted"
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

          {errorMsg && (
            <div
              role="alert"
              className="rounded-[var(--radius-control)] border border-primary/40 bg-canvas p-3.5 text-sm text-ink space-y-2"
            >
              <p className="font-medium text-primary">{errorMsg}</p>
              {needsVerification && (
                <button
                  type="button"
                  onClick={() => {
                    if (email.trim()) {
                      setPendingVerificationEmail(email.trim().toLowerCase());
                    }
                    onNavigate('/verify-email');
                  }}
                  className="text-xs font-semibold text-primary underline underline-offset-4 cursor-pointer"
                >
                  Open email verification instructions &amp; resend link
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !authAvailable}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-semibold text-primary transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <div className="border-t border-hairline pt-4 text-sm text-ink-muted">
          Do not have an account yet?{' '}
          <a
            href="/signup"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/signup');
            }}
            className="font-semibold text-primary underline underline-offset-4"
          >
            Get Started
          </a>
        </div>
      </div>
    </div>
  );
}
