import { ReactNode } from 'react';
import { Lock, MailCheck } from 'lucide-react';
import { BackButton } from './BackButton';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteGateProps {
  currentPath: string;
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
  children: ReactNode;
}

export function ProtectedRouteGate({
  currentPath,
  hasPreviousPage,
  onBack,
  onNavigate,
  children,
}: ProtectedRouteGateProps) {
  const { loading, user, isVerified, signOut } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
        <div
          role="status"
          aria-label="Checking your session"
          className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-8 space-y-4"
        >
          <span className="sr-only">Checking your session...</span>
          <div aria-hidden="true" className="ofu-skeleton h-7 w-52" />
          <div aria-hidden="true" className="ofu-skeleton h-4 w-full" />
          <div aria-hidden="true" className="ofu-skeleton h-4 w-2/3" />
          <div aria-hidden="true" className="flex gap-3 pt-2">
            <div className="ofu-skeleton h-11 w-32 rounded-[var(--radius-control)]" />
            <div className="ofu-skeleton h-11 w-28 rounded-[var(--radius-control)]" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    const loginPath = `/login?next=${encodeURIComponent(currentPath)}`;
    return (
      <div className="mx-auto max-w-lg px-4 py-8 sm:px-6 sm:py-12 space-y-6">
        <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
        <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-primary">
            <Lock className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h1 className="text-2xl font-semibold">Log in required</h1>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">
            Please log in with a verified account to view this page. Public
            opportunity listings remain open to everyone without an account.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate(loginPath)}
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover cursor-pointer"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/signup')}
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-primary px-5 py-2.5 text-sm font-semibold text-surface-white hover:bg-primary-hover cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isVerified) {
    return (
      <div className="mx-auto max-w-lg px-4 py-8 sm:px-6 sm:py-12 space-y-6">
        <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
        <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-primary">
            <MailCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h1 className="text-2xl font-semibold">
              Email verification required
            </h1>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">
            Please verify your email address before opening your dashboard or
            account settings.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/verify-email')}
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover cursor-pointer"
            >
              Verify email
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2.5 text-sm font-semibold text-ink hover:text-primary cursor-pointer"
            >
              Log out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
