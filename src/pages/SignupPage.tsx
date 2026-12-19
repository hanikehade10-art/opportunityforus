import { FormEvent, useState } from 'react';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { SocialAuthButtons } from '../components/SocialAuthButtons';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES } from '../data/homepageContent';
import { ALL_COUNTRIES, PRIORITY_COUNTRIES } from '../data/countries';

interface SignupPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

export function SignupPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: SignupPageProps) {
  const { signUp, authAvailable } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [country, setCountry] = useState('Nigeria');
  const [interest, setInterest] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDuplicate, setIsDuplicate] = useState(false);

  const remainingCountries = ALL_COUNTRIES.filter(
    (c) => !PRIORITY_COUNTRIES.includes(c)
  );

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setIsDuplicate(false);

    const res = await signUp({
      fullName,
      email,
      password,
      country,
      interest,
    });

    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Could not create your account right now.');
      setIsDuplicate(Boolean(res.duplicateAccount));
      return;
    }

    if (res.needsVerification) {
      onNavigate('/verify-email');
    } else {
      onNavigate('/dashboard');
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />

      <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-8 space-y-6">
        <header className="space-y-2 border-b border-hairline pb-5">
          <div className="flex items-center gap-2.5 text-primary">
            <UserPlus className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h1 className="text-2xl font-semibold sm:text-3xl">
              Create your account
            </h1>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">
            Free and open to everyone. No school name, degree, formal
            qualification, or CV is ever required.
          </p>
        </header>

        {!authAvailable && (
          <div
            role="status"
            className="rounded-[var(--radius-control)] border border-hairline bg-canvas p-3.5 text-sm text-ink-muted"
          >
            Account registration is temporarily unavailable. You can still
            browse all published opportunities without an account.
          </div>
        )}

        <SocialAuthButtons
          nextPath="/dashboard"
          disabled={submitting}
          onError={(msg) => {
            setIsDuplicate(false);
            setErrorMsg(msg);
          }}
        />

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="signup-fullname"
              className="block text-xs font-semibold text-primary"
            >
              Full name
            </label>
            <input
              id="signup-fullname"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Amina Bello"
              className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="signup-email"
              className="block text-xs font-semibold text-primary"
            >
              Email address
            </label>
            <input
              id="signup-email"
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
            <label
              htmlFor="signup-password"
              className="block text-xs font-semibold text-primary"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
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
            <p className="text-xs text-ink-muted">
              Use at least 8 characters with a mix of letters and numbers.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="signup-country"
              className="block text-xs font-semibold text-primary"
            >
              Country
            </label>
            <select
              id="signup-country"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
            >
              <optgroup label="Common regions">
                {PRIORITY_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </optgroup>
              <optgroup label="All countries">
                {remainingCountries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="signup-interest"
              className="block text-xs font-semibold text-primary"
            >
              Main interest <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <select
              id="signup-interest"
              value={interest}
              onChange={(e) => setInterest(e.target.value)}
              className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
            >
              <option value="">Choose an area (optional)</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-[var(--radius-control)] border border-primary/40 bg-canvas p-3.5 text-sm text-ink space-y-2"
            >
              <p className="font-medium text-primary">{errorMsg}</p>
              {isDuplicate && (
                <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold">
                  <a
                    href="/login"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/login');
                    }}
                    className="text-primary underline underline-offset-4"
                  >
                    Log in instead
                  </a>
                  <a
                    href="/forgot-password"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/forgot-password');
                    }}
                    className="text-primary underline underline-offset-4"
                  >
                    Forgot password?
                  </a>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !authAvailable}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-semibold text-primary transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <div className="border-t border-hairline pt-4 text-sm text-ink-muted">
          Already have an account?{' '}
          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/login');
            }}
            className="font-semibold text-primary underline underline-offset-4"
          >
            Log in
          </a>
        </div>
      </div>
    </div>
  );
}
