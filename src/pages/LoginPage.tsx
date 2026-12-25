import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, LogIn } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { BrandLogo } from '../components/BrandLogo';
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
  const accountDeleted = new URLSearchParams(queryString).get('deleted') === '1';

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
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-hairline bg-card shadow-[0_14px_38px_-22px_rgba(11,31,68,0.22)] lg:grid lg:grid-cols-12">
        {/* Midnight Navy Brand Panel */}
        <aside className="surface-primary ofu-navy-band lg:col-span-5 flex flex-col justify-between p-6 sm:p-8 text-white">
          <div className="space-y-6">
            <BrandLogo variant="light" size="md" showTagline />
            <div className="space-y-2.5 pt-2">
              <p className="font-display text-xl font-bold leading-snug text-white">
                Pick up right where you left off.
              </p>
              <p className="text-base leading-relaxed text-slate-200">
                Save listings, track real opening and closing dates, and manage
                your preferences from one focused dashboard.
              </p>
            </div>
          </div>

          <ul className="mt-8 hidden space-y-3 border-t border-white/15 pt-5 text-sm text-slate-200 lg:block">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA311]" aria-hidden="true" />
              <span>Always free to browse and save opportunities.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA311]" aria-hidden="true" />
              <span>No degree, school name, or CV ever required.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA311]" aria-hidden="true" />
              <span>Direct links to official publishing organisations.</span>
            </li>
          </ul>
        </aside>

        {/* White Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-6 bg-white">
          <header className="space-y-2 border-b border-hairline pb-5">
            <div className="flex items-center gap-2.5 text-primary">
              <LogIn className="h-5 w-5 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
              <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
                Log in
              </h1>
            </div>
            <p className="text-base leading-relaxed text-ink-muted">
              Sign in to access your verified dashboard and saved opportunities.
            </p>
          </header>

          {accountDeleted && (
            <div
              role="status"
              className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface p-3.5 text-sm font-medium text-primary"
            >
              Your account, profile, saved opportunities, and roles have been
              permanently deleted.
            </div>
          )}

          {sessionNotice && (
            <div
              role="status"
              className="rounded-[var(--radius-control)] border border-[#FCA311]/50 bg-[#FFF8E6] p-3.5 text-sm font-medium text-[#0B1F44]"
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
            <div className="space-y-2">
              <label
                htmlFor="login-email"
                className="block text-sm font-semibold text-primary"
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
                className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-canvas px-4 py-2.5 text-base text-ink placeholder:text-ink-muted focus:bg-white"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="login-password"
                  className="block text-sm font-semibold text-primary"
                >
                  Password
                </label>
                <a
                  href="/forgot-password"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/forgot-password');
                  }}
                  className="inline-flex min-h-9 items-center text-sm font-semibold text-[#4B6CB7] hover:text-primary underline underline-offset-4"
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
                  className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-canvas pl-4 pr-12 py-2.5 text-base text-ink placeholder:text-ink-muted focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded text-ink-muted hover:text-primary cursor-pointer"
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
                className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-4 text-sm text-red-900 space-y-2"
              >
                <p className="font-medium">{errorMsg}</p>
                {needsVerification && (
                  <button
                    type="button"
                    onClick={() => {
                      if (email.trim()) {
                        setPendingVerificationEmail(email.trim().toLowerCase());
                      }
                      onNavigate('/verify-email');
                    }}
                    className="inline-flex min-h-10 items-center text-sm font-semibold text-primary underline underline-offset-4 cursor-pointer"
                  >
                    Open email verification instructions &amp; resend link
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !authAvailable}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-control)] bg-[#FCA311] px-5 py-3 text-base font-bold text-[#0B1F44] hover:bg-[#E5920A] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Logging in...' : 'Log in'}
            </button>
          </form>

          <div className="border-t border-hairline pt-4 text-base text-ink-muted">
            Don’t have an account yet?{' '}
            <a
              href="/signup"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/signup');
              }}
              className="inline-flex min-h-10 items-center font-semibold text-[#4B6CB7] hover:text-primary underline underline-offset-4"
            >
              Create Account
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
