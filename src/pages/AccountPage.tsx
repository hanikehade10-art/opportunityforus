import { FormEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  LogOut,
  Plus,
  Shield,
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
  const { user, profile, updateProfile, updatePassword, signOut } = useAuth();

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

          {/* Password & Session */}
          <aside className="lg:col-span-4 rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-5">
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
          </aside>
        </div>
      </div>
      </div>
    </ProtectedRouteGate>
  );
}
