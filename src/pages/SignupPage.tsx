import { FormEvent, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, UserPlus } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { BrandLogo } from '../components/BrandLogo';
import { SocialAuthButtons } from '../components/SocialAuthButtons';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES } from '../data/homepageContent';
import { ALL_COUNTRIES, PRIORITY_COUNTRIES } from '../data/countries';
import { TurnstileWidget } from '../components/TurnstileWidget';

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
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [turnstileEnabled, setTurnstileEnabled] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const remainingCountries = ALL_COUNTRIES.filter(
    (c) => !PRIORITY_COUNTRIES.includes(c)
  );

  const toggleCategory = (slug: string) => {
    setErrorMsg(null);
    setSelectedCategories((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((item) => item !== slug);
      }
      if (prev.length >= 5) {
        setErrorMsg('You can select up to 5 categories only.');
        return prev;
      }
      return [...prev, slug];
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsDuplicate(false);

    if (selectedCategories.length === 0) {
      setErrorMsg('Please select at least 1 opportunity category (up to 5).');
      return;
    }

    if (selectedCategories.length > 5) {
      setErrorMsg('You can select up to 5 categories only.');
      return;
    }

    if (!acceptedTerms) {
      setErrorMsg(
        'Please tick the box to agree to the Terms of Use and Privacy Policy before creating an account.'
      );
      return;
    }

    if (turnstileEnabled && !turnstileToken) {
      setErrorMsg('Please complete the quick human check before creating an account.');
      return;
    }

    setSubmitting(true);

    const res = await signUp({
      fullName,
      email,
      password: password,
      country,
      selectedCategories,
      acceptedTerms,
      turnstileToken,
    });

    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Could not create your account right now.');
      setIsDuplicate(Boolean(res.duplicateAccount));
      setTurnstileResetKey((n) => n + 1);
      return;
    }

    if (res.needsVerification) {
      onNavigate('/verify-email');
    } else {
      onNavigate('/dashboard');
    }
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
                Built in Nigeria. Open to everyone.
              </p>
              <p className="text-sm leading-relaxed text-slate-200">
                Join free to bookmark real scholarships, grants, jobs, training,
                fellowships, and competitions—and stay ahead of every deadline.
              </p>
            </div>
          </div>

          <ul className="mt-8 hidden space-y-3 border-t border-white/15 pt-5 text-xs text-slate-200 lg:block">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA311]" aria-hidden="true" />
              <span>Free forever for individuals seeking opportunities.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA311]" aria-hidden="true" />
              <span>No school name, degree, formal qualification, or CV required.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA311]" aria-hidden="true" />
              <span>Save deadlines in one calm, private workspace.</span>
            </li>
          </ul>
        </aside>

        {/* White Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-6 bg-white">
          <header className="space-y-2 border-b border-hairline pb-5">
            <div className="flex items-center gap-2.5 text-primary">
              <UserPlus className="h-5 w-5 shrink-0 text-[#4B6CB7]" aria-hidden="true" />
              <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
                Create your account
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Takes under a minute. Education details and CVs are never required.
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
            showConsentNotice
            onError={(msg) => {
              setIsDuplicate(false);
              setErrorMsg(msg);
            }}
          />

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-2">
              <label
                htmlFor="signup-fullname"
                className="block text-sm font-semibold text-primary"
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
                className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-canvas px-4 py-2.5 text-base text-ink placeholder:text-ink-muted focus:bg-white"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="signup-email"
                className="block text-sm font-semibold text-primary"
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
                className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-canvas px-4 py-2.5 text-base text-ink placeholder:text-ink-muted focus:bg-white"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="signup-password"
                className="block text-sm font-semibold text-primary"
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
                  className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-canvas pl-4 pr-12 py-2.5 text-base text-ink placeholder:text-ink-muted focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded text-ink-muted hover:text-primary cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="text-sm text-ink-muted">
                Use at least 8 characters with a mix of letters and numbers.
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="signup-country"
                className="block text-sm font-semibold text-primary"
              >
                Country
              </label>
              <select
                id="signup-country"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-canvas px-4 py-2.5 text-base text-ink focus:bg-white"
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

            <fieldset className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-sm font-semibold text-primary">
                  Select your opportunity categories (up to 5)
                </legend>
                <span className="inline-flex items-center rounded-[var(--radius-control)] border border-hairline bg-canvas px-2.5 py-1 text-xs font-bold text-primary">
                  {selectedCategories.length} of 5 selected
                </span>
              </div>
              <p className="text-sm leading-relaxed text-ink-muted">
                Your dashboard, search, and alerts will show only published
                opportunities from your selected categories. You can update them
                anytime in Profile.
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {CATEGORIES.map((cat) => {
                  const checked = selectedCategories.includes(cat.id);
                  const disabled = !checked && selectedCategories.length >= 5;
                  return (
                    <label
                      key={cat.id}
                      className={`flex min-h-12 items-center gap-3 rounded-[var(--radius-control)] border px-3.5 py-2.5 text-sm sm:text-base transition-colors ${
                        checked
                          ? 'border-[#0B1F44] bg-[#0B1F44]/5 font-semibold text-primary cursor-pointer'
                          : disabled
                            ? 'border-hairline bg-canvas/60 text-ink-muted opacity-55 cursor-not-allowed'
                            : 'border-hairline bg-canvas text-ink hover:border-primary/40 cursor-pointer'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggleCategory(cat.id)}
                        className="h-5 w-5 shrink-0 accent-[#0B1F44]"
                      />
                      <span className="leading-snug">{cat.name}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-3.5 text-sm text-red-900 space-y-2"
              >
                <p className="font-medium">{errorMsg}</p>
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

            <div className="pt-1">
              <label
                htmlFor="signup-consent"
                className="flex min-h-12 items-start gap-3 rounded-[var(--radius-control)] border border-hairline bg-canvas px-3.5 py-3 text-sm leading-snug text-ink cursor-pointer hover:border-primary/40 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#0B1F44]"
              >
                <input
                  id="signup-consent"
                  name="acceptedTerms"
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  required
                  aria-required="true"
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-hairline accent-[#0B1F44] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F44]"
                />
                <span>
                  I agree to the{' '}
                  <a
                    href="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="font-semibold text-primary underline underline-offset-4 hover:text-[#4B6CB7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F44] rounded-xs"
                  >
                    Terms of Use
                  </a>{' '}
                  and{' '}
                  <a
                    href="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="font-semibold text-primary underline underline-offset-4 hover:text-[#4B6CB7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F44] rounded-xs"
                  >
                    Privacy Policy
                  </a>
                </span>
              </label>
            </div>

            <TurnstileWidget
              resetKey={turnstileResetKey}
              onTokenChange={setTurnstileToken}
              onEnabledChange={setTurnstileEnabled}
            />

            <button
              type="submit"
              disabled={submitting || !authAvailable || !acceptedTerms}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-control)] bg-[#FCA311] px-5 py-3 text-base font-bold text-[#0B1F44] hover:bg-[#E5920A] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <div className="border-t border-hairline pt-4 text-base text-ink-muted">
            Already have an account?{' '}
            <a
              href="/login"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/login');
              }}
              className="inline-flex min-h-11 items-center font-semibold text-[#4B6CB7] hover:text-primary underline underline-offset-4"
            >
              Log in
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
