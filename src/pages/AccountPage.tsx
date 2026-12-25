import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  LogOut,
  Plus,
  Shield,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { ProtectedRouteGate } from '../components/ProtectedRouteGate';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES } from '../data/homepageContent';
import { ALL_COUNTRIES, PRIORITY_COUNTRIES } from '../data/countries';

interface AccountPageProps {
  hasPreviousPage: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

interface TagListEditorProps {
  id: string;
  label: string;
  helperText: string;
  placeholder: string;
  items: string[];
  onChange: (next: string[]) => void;
}

function TagListEditor({
  id,
  label,
  helperText,
  placeholder,
  items,
  onChange,
}: TagListEditorProps) {
  const [draft, setDraft] = useState('');

  const addItem = () => {
    const clean = draft.trim().replace(/\s+/g, ' ');
    if (!clean) return;
    if (items.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setDraft('');
      return;
    }
    if (items.length >= 25) return;
    onChange([...items, clean]);
    setDraft('');
  };

  const removeItem = (target: string) => {
    onChange(items.filter((item) => item !== target));
  };

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-xs font-semibold text-primary">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              addItem();
            }
          }}
          placeholder={placeholder}
          className="min-h-11 flex-1 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted"
        />
        <button
          type="button"
          onClick={addItem}
          className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm font-semibold text-primary hover:border-primary/40 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>
      <p className="text-xs text-ink-muted">{helperText}</p>
      {items.length > 0 && (
        <ul className="flex flex-wrap gap-2 pt-1">
          {items.map((item) => (
            <li
              key={item}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-hairline bg-canvas px-2.5 py-1 text-xs font-medium text-primary"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => removeItem(item)}
                aria-label={`Remove ${item}`}
                className="inline-flex h-5 w-5 items-center justify-center rounded text-ink-muted hover:text-primary cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AccountPage({
  hasPreviousPage,
  onBack,
  onNavigate,
}: AccountPageProps) {
  const {
    user,
    session,
    profile,
    role,
    updateProfile,
    updatePassword,
    signInWithProvider,
    signOut,
  } = useAuth();

  // Profile form state
  const [displayName, setDisplayName] = useState('');
  const [country, setCountry] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [professions, setProfessions] = useState<string[]>([]);
  const [preferredLocations, setPreferredLocations] = useState<string[]>([]);
  const [educationLevel, setEducationLevel] = useState('');
  const [fieldOfStudy, setFieldOfStudy] = useState('');
  const [institution, setInstitution] = useState('');

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password form state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Data export state
  const [exportingData, setExportingData] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Delete account state
  const [deleteOpen, setDeleteOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('confirm_delete') === '1';
  });
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [reauthingProvider, setReauthingProvider] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name || '');
    setCountry(profile.country || '');
    setInterests(Array.isArray(profile.interests) ? profile.interests : []);
    setSkills(Array.isArray(profile.skills) ? profile.skills : []);
    setProfessions(
      Array.isArray(profile.professions) ? profile.professions : []
    );
    setPreferredLocations(
      Array.isArray(profile.preferred_locations)
        ? profile.preferred_locations
        : []
    );
    setEducationLevel(profile.education_level || '');
    setFieldOfStudy(profile.field_of_study || '');
    setInstitution(profile.institution || '');
  }, [profile]);

  const remainingCountries = ALL_COUNTRIES.filter(
    (c) => !PRIORITY_COUNTRIES.includes(c)
  );

  const toggleInterest = (categoryName: string) => {
    setInterests((prev) =>
      prev.includes(categoryName)
        ? prev.filter((item) => item !== categoryName)
        : [...prev, categoryName]
    );
  };

  const handleProfileSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileStatus(null);
    setProfileError(null);

    const cleanName = displayName.trim();
    if (!cleanName) {
      setProfileError('Please enter your name before saving.');
      return;
    }

    setSavingProfile(true);
    const res = await updateProfile({
      display_name: cleanName,
      country: country.trim() || null,
      interests,
      skills,
      professions,
      preferred_locations: preferredLocations,
      education_level: educationLevel.trim() || null,
      field_of_study: fieldOfStudy.trim() || null,
      institution: institution.trim() || null,
    });
    setSavingProfile(false);

    if (!res.ok) {
      setProfileError(
        res.error || 'Could not save your profile changes right now.'
      );
      return;
    }

    setProfileStatus('Your profile changes have been saved.');
  };

  const handlePasswordChange = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordStatus(null);
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError('Please choose a password with at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Both passwords must match.');
      return;
    }

    setSavingPassword(true);
    const res = await updatePassword(newPassword);
    setSavingPassword(false);

    if (!res.ok) {
      setPasswordError(
        res.error || 'Could not update your password right now.'
      );
      return;
    }

    setNewPassword('');
    setConfirmPassword('');
    setPasswordStatus('Your password has been updated.');
  };

  const handleLogout = async () => {
    await signOut();
    onNavigate('/login');
  };

  // Detect sign-in methods and whether the current sign-in is within 10 minutes
  const providersList = Array.isArray(user?.app_metadata?.providers)
    ? (user.app_metadata.providers as string[])
    : [];
  const primaryProvider =
    typeof user?.app_metadata?.provider === 'string'
      ? user.app_metadata.provider.toLowerCase()
      : 'email';
  const hasPasswordLogin =
    providersList.includes('email') ||
    primaryProvider === 'email' ||
    Boolean(user?.identities?.some((id) => id.provider === 'email'));
  const socialProvider: 'google' | 'github' | null =
    providersList.includes('google') || primaryProvider === 'google'
      ? 'google'
      : providersList.includes('github') || primaryProvider === 'github'
        ? 'github'
        : null;

  const lastSignInMs = user?.last_sign_in_at
    ? Date.parse(user.last_sign_in_at)
    : Number.NaN;
  const isFreshSignIn =
    !Number.isNaN(lastSignInMs) && Date.now() - lastSignInMs <= 10 * 60 * 1000;

  const canSubmitDelete =
    deleteConfirmText.trim() === 'DELETE' &&
    (hasPasswordLogin ? deletePassword.length > 0 : isFreshSignIn) &&
    !deletingAccount;

  const handleDownloadData = async () => {
    if (!session?.access_token) {
      setExportError('Please log in again to download your data.');
      return;
    }

    setExportingData(true);
    setExportError(null);
    setExportStatus(null);

    try {
      const res = await fetch('/api/account/export', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        setExportError(
          errJson.error || 'Could not download your data right now. Please try again.'
        );
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const filenameMatch = disposition.match(/filename="?([^"]+)"?/i);
      const filename =
        filenameMatch?.[1] ||
        `opportunityforus-my-data-${new Date().toISOString().slice(0, 10)}.json`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      setExportStatus('Your data file has been downloaded.');
    } catch {
      setExportError('Could not download your data right now. Please try again.');
    } finally {
      setExportingData(false);
    }
  };

  const handleFreshProviderLogin = async () => {
    if (!socialProvider) return;
    setDeleteError(null);
    setReauthingProvider(true);
    const res = await signInWithProvider(
      socialProvider,
      '/account?confirm_delete=1',
      { reauthenticate: true }
    );
    if (!res.ok) {
      setReauthingProvider(false);
      setDeleteError(
        res.error || 'Could not start fresh sign-in right now. Please try again.'
      );
    }
  };

  const handleDeleteAccount = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setDeleteError(null);

    if (!session?.access_token) {
      setDeleteError('Your session has expired. Please log in again to continue.');
      return;
    }

    if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteError('Please type DELETE to confirm permanent deletion.');
      return;
    }

    if (hasPasswordLogin && deletePassword.length === 0) {
      setDeleteError('Please enter your current password to verify your identity.');
      return;
    }

    if (!hasPasswordLogin && !isFreshSignIn) {
      setDeleteError('Please sign in again before deleting your account.');
      return;
    }

    setDeletingAccount(true);
    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          confirmText: deleteConfirmText.trim(),
          password: hasPasswordLogin ? deletePassword : '',
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        deleted?: boolean;
        error?: string;
      };

      if (!res.ok || !json.deleted) {
        setDeleteError(
          json.error || 'Could not delete your account right now. Please try again.'
        );
        setDeletingAccount(false);
        return;
      }

      if (user?.id) {
        try {
          window.localStorage.removeItem(`ofu_recent_${user.id}`);
        } catch {
          // Ignore storage restrictions
        }
      }

      await signOut();
      onNavigate('/login?deleted=1');
    } catch {
      setDeleteError('Could not delete your account right now. Please try again.');
      setDeletingAccount(false);
    }
  };

  return (
    <ProtectedRouteGate
      currentPath="/account"
      hasPreviousPage={hasPreviousPage}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="bg-canvas min-h-[70vh]">
        <section className="surface-primary ofu-navy-band text-white">
          <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-5">
            <div className="[&_button]:text-slate-200 [&_button]:hover:text-white [&_button]:hover:bg-white/10 [&_button]:border-white/25 [&_button]:bg-white/5">
              <BackButton hasPreviousPage={hasPreviousPage} onBack={onBack} />
            </div>

            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#FCA311]">
                Account Settings
              </p>
              <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
                Profile &amp; account
              </h1>
              <p className="text-sm text-slate-200">
                Update your details at any time. OpportunityForUs is open to
                everyone—education details and CVs are strictly optional and
                never required.
              </p>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-8">

        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Editable Profile Form */}
          <section className="lg:col-span-8 rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-4">
              <div className="flex items-center gap-2 text-primary">
                <User className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="font-sans text-lg font-semibold">
                  Your profile
                </h2>
              </div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Verified email: {user?.email}</span>
              </p>
            </div>

            <form onSubmit={handleProfileSubmit} className="space-y-6" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-semibold text-primary"
                  >
                    Full name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    required
                    maxLength={100}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-country"
                    className="block text-xs font-semibold text-primary"
                  >
                    Country
                  </label>
                  <select
                    id="profile-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
                  >
                    <option value="">Choose a country</option>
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
              </div>

              {/* Interests */}
              <fieldset className="space-y-2.5">
                <legend className="text-xs font-semibold text-primary">
                  Interests (choose any that apply)
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {CATEGORIES.map((category) => {
                    const checked = interests.includes(category.name);
                    return (
                      <label
                        key={category.id}
                        className={`flex min-h-11 items-center gap-2.5 rounded-[var(--radius-control)] border px-3 py-2 text-sm cursor-pointer transition-colors ${
                          checked
                            ? 'border-primary/45 bg-surface-white font-medium text-primary'
                            : 'border-hairline bg-canvas text-ink hover:border-primary/30'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleInterest(category.name)}
                          className="h-4 w-4 accent-primary"
                        />
                        <span>{category.name}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {/* Skills, Professions, Preferred Locations */}
              <div className="space-y-5 border-t border-hairline pt-5">
                <TagListEditor
                  id="profile-skills-input"
                  label="Skills"
                  helperText="Press Enter or tap Add. Examples: tailoring, solar repair, farming, baking, writing, video editing."
                  placeholder="Add a skill..."
                  items={skills}
                  onChange={setSkills}
                />

                <TagListEditor
                  id="profile-professions-input"
                  label="Professions or work roles"
                  helperText="Examples: artisan, farmer, shop owner, creative designer, teacher, community volunteer."
                  placeholder="Add a profession or role..."
                  items={professions}
                  onChange={setProfessions}
                />

                <TagListEditor
                  id="profile-locations-input"
                  label="Preferred locations"
                  helperText="Examples: Lagos, Abuja, Accra, Nairobi, Online, Hybrid."
                  placeholder="Add a city, country, or Online..."
                  items={preferredLocations}
                  onChange={setPreferredLocations}
                />
              </div>

              {/* Strictly Optional Education Section */}
              <fieldset className="space-y-4 border-t border-hairline pt-5">
                <div className="space-y-1">
                  <legend className="text-sm font-semibold text-primary">
                    Education details (optional)
                  </legend>
                  <p className="text-xs text-ink-muted">
                    Leave all three blank if you prefer. These fields are never
                    required to use OpportunityForUs or save opportunities.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-education-level"
                      className="block text-xs font-semibold text-primary"
                    >
                      Level (optional)
                    </label>
                    <input
                      id="profile-education-level"
                      type="text"
                      maxLength={80}
                      value={educationLevel}
                      onChange={(e) => setEducationLevel(e.target.value)}
                      placeholder="e.g. Vocational, Secondary"
                      className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-field-study"
                      className="block text-xs font-semibold text-primary"
                    >
                      Field of study (optional)
                    </label>
                    <input
                      id="profile-field-study"
                      type="text"
                      maxLength={100}
                      value={fieldOfStudy}
                      onChange={(e) => setFieldOfStudy(e.target.value)}
                      placeholder="e.g. Agriculture, Design"
                      className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-institution"
                      className="block text-xs font-semibold text-primary"
                    >
                      School or centre (optional)
                    </label>
                    <input
                      id="profile-institution"
                      type="text"
                      maxLength={120}
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      placeholder="Leave blank if none"
                      className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
                    />
                  </div>
                </div>
              </fieldset>

              {profileError && (
                <p
                  role="alert"
                  className="rounded-[var(--radius-control)] border border-primary/40 bg-canvas p-3 text-sm font-medium text-primary"
                >
                  {profileError}
                </p>
              )}
              {profileStatus && (
                <p
                  role="status"
                  className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface p-3 text-sm font-medium text-primary"
                >
                  {profileStatus}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-bold text-ink hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
                >
                  {savingProfile ? 'Saving profile...' : 'Save profile'}
                </button>
                <a
                  href="/dashboard"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/dashboard');
                  }}
                  className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2.5 text-sm font-semibold text-primary hover:border-primary/40"
                >
                  Back to Dashboard
                </a>
              </div>
            </form>
          </section>

          {/* Right Column: Password & Session, Data Export, Delete Account */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-5">
              <div className="flex items-center gap-2 text-primary border-b border-hairline pb-3">
                <Shield className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="font-sans text-lg font-semibold">
                  Password &amp; session
                </h2>
              </div>

              <form onSubmit={handlePasswordChange} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="account-new-password"
                    className="block text-xs font-semibold text-primary"
                  >
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="account-new-password"
                      type={showPassword ? 'text' : 'password'}
                      minLength={8}
                      required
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
                    htmlFor="account-confirm-password"
                    className="block text-xs font-semibold text-primary"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="account-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    minLength={8}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Type password again"
                    className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
                  />
                </div>

                {passwordError && (
                  <p
                    role="alert"
                    className="rounded-[var(--radius-control)] border border-primary/40 bg-canvas p-3 text-sm font-medium text-primary"
                  >
                    {passwordError}
                  </p>
                )}
                {passwordStatus && (
                  <p
                    role="status"
                    className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface p-3 text-sm font-medium text-primary"
                  >
                    {passwordStatus}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] bg-accent px-4 py-2 text-sm font-bold text-ink hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
                >
                  {savingPassword ? 'Updating...' : 'Update password'}
                </button>
              </form>

              <div className="border-t border-hairline pt-4">
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-primary px-4 py-2 text-sm font-semibold text-surface-white hover:bg-primary-hover cursor-pointer"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Log out</span>
                </button>
              </div>
            </div>

            {/* Download My Data */}
            <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-4">
              <div className="flex items-center gap-2 text-primary border-b border-hairline pb-3">
                <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="font-sans text-lg font-semibold">
                  Your data
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-ink-muted">
                Download a copy of your profile details, interests, skills,
                preferred locations, and saved opportunities as a portable file.
              </p>

              {exportError && (
                <p
                  role="alert"
                  className="rounded-[var(--radius-control)] border border-primary/40 bg-canvas p-3 text-xs font-medium text-primary"
                >
                  {exportError}
                </p>
              )}
              {exportStatus && (
                <p
                  role="status"
                  className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface p-3 text-xs font-medium text-primary"
                >
                  {exportStatus}
                </p>
              )}

              <button
                type="button"
                disabled={exportingData}
                onClick={() => void handleDownloadData()}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2 text-sm font-semibold text-primary hover:border-primary/40 disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{exportingData ? 'Preparing file...' : 'Download my data'}</span>
              </button>
            </div>

            {/* Delete Account */}
            <div className="rounded-[var(--radius-card)] border border-red-200 bg-card p-6 space-y-4">
              <div className="flex items-center gap-2 text-red-700 border-b border-red-100 pb-3">
                <Trash2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="font-sans text-lg font-semibold">
                  Delete my account
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-ink-muted">
                Permanently remove your OpportunityForUs profile, saved items,
                interests, roles, and sign-in account. You may want to download your
                data first.
              </p>

              {!deleteOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setDeleteOpen(true);
                    setDeleteError(null);
                  }}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Delete my account</span>
                </button>
              ) : (
                <form
                  onSubmit={handleDeleteAccount}
                  className="space-y-4 rounded-[var(--radius-control)] border border-red-200 bg-red-50/60 p-4"
                  noValidate
                >
                  <div className="flex items-start gap-2.5 text-xs leading-relaxed text-red-900">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                      aria-hidden="true"
                    />
                    <div className="space-y-1.5">
                      <p>
                        <strong>Permanent action:</strong> Deleting your account removes
                        your profile, saved opportunities, interests, and roles, keeps any
                        submitted reports with your identity removed, and deletes your
                        sign-in account. This cannot be undone.
                      </p>
                      {role === 'admin' && (
                        <p className="font-semibold">
                          Admin protection: You cannot delete your own account if you are
                          the last admin.
                        </p>
                      )}
                    </div>
                  </div>

                  {hasPasswordLogin ? (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="delete-account-password"
                        className="block text-xs font-semibold text-primary"
                      >
                        Current password
                      </label>
                      <div className="relative">
                        <input
                          id="delete-account-password"
                          type={showDeletePassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          placeholder="Enter your current password"
                          className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white pl-3.5 pr-11 py-2 text-sm text-ink"
                        />
                        <button
                          type="button"
                          onClick={() => setShowDeletePassword((prev) => !prev)}
                          aria-label={
                            showDeletePassword ? 'Hide password' : 'Show password'
                          }
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded text-ink-muted hover:text-primary cursor-pointer"
                        >
                          {showDeletePassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  ) : isFreshSignIn ? (
                    <p
                      role="status"
                      className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface p-2.5 text-xs font-medium text-primary"
                    >
                      Recent sign-in verified. You can confirm deletion below.
                    </p>
                  ) : (
                    <div className="space-y-2 rounded-[var(--radius-control)] border border-hairline bg-surface-white p-3">
                      <p className="text-xs leading-relaxed text-ink">
                        For your security, please sign in again before deleting your
                        account.
                      </p>
                      {socialProvider && (
                        <button
                          type="button"
                          disabled={reauthingProvider}
                          onClick={() => void handleFreshProviderLogin()}
                          className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] bg-primary px-4 py-2 text-xs font-semibold text-surface-white hover:bg-primary-hover disabled:opacity-50 cursor-pointer"
                        >
                          {reauthingProvider
                            ? 'Redirecting...'
                            : `Sign in again with ${
                                socialProvider === 'google' ? 'Google' : 'GitHub'
                              }`}
                        </button>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor="delete-account-confirm"
                      className="block text-xs font-semibold text-primary"
                    >
                      Type DELETE to confirm
                    </label>
                    <input
                      id="delete-account-confirm"
                      type="text"
                      required
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="DELETE"
                      className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm font-semibold uppercase tracking-wide text-ink"
                    />
                  </div>

                  {deleteError && (
                    <p
                      role="alert"
                      className="rounded-[var(--radius-control)] border border-red-300 bg-white p-3 text-xs font-medium text-red-800"
                    >
                      {deleteError}
                    </p>
                  )}

                  <div className="flex flex-col gap-2">
                    <button
                      type="submit"
                      disabled={!canSubmitDelete}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-red-700 px-4 py-2 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {deletingAccount
                          ? 'Deleting account...'
                          : 'Permanently delete my account'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={deletingAccount}
                      onClick={() => {
                        setDeleteOpen(false);
                        setDeletePassword('');
                        setDeleteConfirmText('');
                        setDeleteError(null);
                      }}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2 text-sm font-semibold text-ink hover:border-primary/40 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </aside>
        </div>
      </div>
      </div>
    </ProtectedRouteGate>
  );
}
