import { FormEvent, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

interface VerifyEmailPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

export function VerifyEmailPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: VerifyEmailPageProps) {
  const { pendingVerificationEmail, resendVerification, user, isVerified } =
    useAuth();
  const [email, setEmail] = useState(
    pendingVerificationEmail || user?.email || ''
  );
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleResend = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSending(true);
    setStatusMsg(null);
    setErrorMsg(null);

    const res = await resendVerification(email);
    setSending(false);

    if (!res.ok) {
      setErrorMsg(
        res.error || 'Could not resend the verification email right now.'
      );
      return;
    }

    setStatusMsg(
      'We have sent a fresh verification link. Please check your inbox and spam folder.'
    );
  };

  if (isVerified) {
    return (
      <div className="mx-auto max-w-md px-4 py-8 sm:px-6 sm:py-12 space-y-6">
        <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
        <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-8 space-y-4">
          <h1 className="text-2xl font-semibold text-primary">
            Your email is already verified
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted">
            Your account is active and ready to use.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-bold text-ink hover:bg-accent-hover cursor-pointer"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-hairline bg-white shadow-[0_12px_32px_-20px_rgba(11,31,68,0.2)]">
        <div className="surface-primary ofu-navy-band px-6 py-4">
          <BrandLogo variant="light" size="sm" />
        </div>
        <div className="p-6 sm:p-8 space-y-6">
        <header className="space-y-2 border-b border-hairline pb-5">
          <div className="flex items-center gap-2.5 text-primary">
            <MailCheck className="h-5 w-5 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
              Verify your email address
            </h1>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">
            We sent a confirmation link to{' '}
            {email ? <strong>{email}</strong> : 'your email address'}. You
            must click that link before you can access your dashboard or account
            features.
          </p>
        </header>

        <div className="rounded-[var(--radius-control)] border border-hairline bg-canvas p-4 text-sm text-ink space-y-1.5">
          <p className="font-semibold text-primary">Didn’t see the email?</p>
          <p className="text-ink-muted leading-relaxed">
            Check your spam or junk folder first. If it is not there, you can
            request another verification link below.
          </p>
        </div>

        <form onSubmit={handleResend} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="verify-email-input"
              className="block text-xs font-semibold text-primary"
            >
              Email address
            </label>
            <input
              id="verify-email-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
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
          {statusMsg && (
            <p
              role="status"
              className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface p-3 text-sm font-medium text-primary"
            >
              {statusMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={sending}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] bg-primary px-5 py-2.5 text-sm font-semibold text-surface-white hover:bg-primary-hover disabled:opacity-50 cursor-pointer"
          >
            {sending ? 'Sending link...' : 'Resend verification email'}
          </button>
        </form>

        <div className="border-t border-hairline pt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/login');
            }}
            className="font-semibold text-primary underline underline-offset-4"
          >
            Already verified? Log in
          </a>
          <a
            href="/explore"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/explore');
            }}
            className="text-ink-muted hover:text-primary underline underline-offset-4"
          >
            Browse public opportunities
          </a>
        </div>
        </div>
      </div>
    </div>
  );
}
