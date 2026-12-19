import { FormEvent, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

interface ForgotPasswordPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

export function ForgotPasswordPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: ForgotPasswordPageProps) {
  const { requestPasswordReset, authAvailable } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSent(false);

    const res = await requestPasswordReset(email);
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(
        res.error || 'Could not send a password reset email right now.'
      );
      return;
    }

    setSent(true);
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
                Reset your password
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Enter your account email address and we will send you a link to set
              a new password.
            </p>
          </header>

        {sent ? (
          <div
            role="status"
            className="space-y-4 rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface p-4 text-sm text-primary"
          >
            <p className="font-semibold">Check your email inbox</p>
            <p className="leading-relaxed text-ink">
              If an account matches <strong>{email.trim().toLowerCase()}</strong>,
              a password reset link has been sent. Check your spam or promotions
              folder if it does not arrive within a minute.
            </p>
            <a
              href="/login"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/login');
              }}
              className="inline-flex min-h-10 items-center font-semibold text-primary underline underline-offset-4"
            >
              Return to Log in
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="forgot-email"
                className="block text-xs font-semibold text-primary"
              >
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted"
              />
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="rounded-[var(--radius-control)] border border-primary/40 bg-canvas p-3 text-sm font-medium text-primary"
              >
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !authAvailable}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-bold text-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Sending link...' : 'Send reset link'}
            </button>
          </form>
        )}
        </div>
      </div>
    </div>
  );
}
