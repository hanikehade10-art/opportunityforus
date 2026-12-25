import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  LogOut,
  Mail,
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
import {
  BrowserPushPermission,
  disableBrowserPushNotifications,
  enableBrowserPushNotifications,
  fetchNotificationServerStatus,
  getBrowserPushPermission,
  hasActiveBrowserPushSubscription,
  ServerPushConfig,
} from '../lib/pushNotifications';

const MAX_SELECTED_CATEGORIES = 5;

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
      <label htmlFor={id} className="block text-sm font-semibold text-primary">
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
          className="min-h-12 flex-1 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2.5 text-base text-ink placeholder:text-ink-muted"
        />
        <button
          type="button"
          onClick={addItem}
          className="inline-flex min-h-12 items-center gap-1.5 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2.5 text-sm font-semibold text-primary hover:border-primary/40 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>
      <p className="text-sm text-ink-muted">{helperText}</p>
      {items.length > 0 && (
        <ul className="flex flex-wrap gap-2 pt-1">
          {items.map((item) => (
            <li
              key={item}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-hairline bg-canvas px-3 py-1.5 text-sm font-medium text-primary"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => removeItem(item)}
                aria-label={`Remove ${item}`}
                className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-muted hover:text-primary cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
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
    updateNotificationPreferences,
    refreshAccount,
    updatePassword,
    signInWithProvider,
    signOut,
  } = useAuth();

  // Profile form state
  const [displayName, setDisplayName] = useState('');
  const [country, setCountry] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [professions, setProfessions] = useState<string[]>([]);
  const [preferredLocations, setPreferredLocations] = useState<string[]>([]);
  const [educationLevel, setEducationLevel] = useState('');
  const [fieldOfStudy, setFieldOfStudy] = useState('');
  const [institution, setInstitution] = useState('');

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Notification preferences & Chrome Push state
  const [serverNotifConfig, setServerNotifConfig] = useState<ServerPushConfig>({
    configured: false,
    publicKey: null,
    emailConfigured: false,
  });
  const [pushPermission, setPushPermission] = useState<BrowserPushPermission>(() =>
    getBrowserPushPermission()
  );
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [savingNotifPrefs, setSavingNotifPrefs] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const [notifError, setNotifError] = useState<string | null>(null);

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

    const rawSelected = Array.isArray(profile.selected_categories)
      ? profile.selected_categories
      : [];
    if (rawSelected.length > 0) {
      setSelectedCategories(rawSelected.slice(0, MAX_SELECTED_CATEGORIES));
    } else if (Array.isArray(profile.interests) && profile.interests.length > 0) {
      const mapped = CATEGORIES.filter((cat) =>
        profile.interests.some(
          (i) =>
            i.trim().toLowerCase() === cat.id ||
            i.trim().toLowerCase() === cat.name.toLowerCase()
        )
      )
        .map((cat) => cat.id)
        .slice(0, MAX_SELECTED_CATEGORIES);
      setSelectedCategories(mapped);
    } else {
      setSelectedCategories([]);
    }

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

  useEffect(() => {
    let active = true;
    setPushPermission(getBrowserPushPermission());

    void Promise.all([
      fetchNotificationServerStatus(),
      hasActiveBrowserPushSubscription(),
    ]).then(([cfg, hasSub]) => {
      if (!active) return;
      setServerNotifConfig(cfg);
      setPushSubscribed(hasSub);
      setPushPermission(getBrowserPushPermission());
    });

    return () => {
      active = false;
    };
  }, []);

  const remainingCountries = ALL_COUNTRIES.filter(
    (c) => !PRIORITY_COUNTRIES.includes(c)
  );

  const toggleCategorySlug = (slug: string) => {
    setProfileError(null);
    setProfileStatus(null);
    setSelectedCategories((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((item) => item !== slug);
      }
      if (prev.length >= MAX_SELECTED_CATEGORIES) {
        setProfileError(
          `You can select up to ${MAX_SELECTED_CATEGORIES} categories only.`
        );
        return prev;
      }
      return [...prev, slug];
    });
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

    if (selectedCategories.length === 0) {
      setProfileError(
        'Please select at least 1 opportunity category (up to 5) before saving.'
      );
      return;
    }

    if (selectedCategories.length > MAX_SELECTED_CATEGORIES) {
      setProfileError(
        `You can select up to ${MAX_SELECTED_CATEGORIES} categories only.`
      );
      return;
    }

    const selectedInterestNames = CATEGORIES.filter((cat) =>
      selectedCategories.includes(cat.id)
    ).map((cat) => cat.name);

    setSavingProfile(true);
    const res = await updateProfile({
      display_name: cleanName,
      country: country.trim() || null,
      selected_categories: selectedCategories,
      interests: selectedInterestNames,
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

    setProfileStatus(
      'Your profile and selected categories have been saved. Your opportunity feeds now reflect these choices.'
    );
  };

  const emailUpdatesEnabled =
    profile?.notification_preferences?.email_updates ?? false;

  const handleToggleEmailAlerts = async () => {
    setNotifError(null);
    setNotifStatus(null);
    setSavingNotifPrefs(true);
    const nextValue = !emailUpdatesEnabled;
    const res = await updateNotificationPreferences({ email_updates: nextValue });
    setSavingNotifPrefs(false);

    if (!res.ok) {
      setNotifError(
        res.error || 'Could not update email alert preferences right now.'
      );
      return;
    }

    setNotifStatus(
      nextValue
        ? serverNotifConfig.emailConfigured
          ? 'Email alerts are turned on for newly published opportunities in your selected categories.'
          : 'Email preference saved as on. Note: SMTP email credentials still need to be configured on the server before live emails can send.'
        : 'Email alerts are turned off. You will not receive opportunity emails.'
    );
  };

  const handleEnablePush = async () => {
    if (!session?.access_token) return;
    setNotifError(null);
    setNotifStatus(null);
    setPushBusy(true);
    const res = await enableBrowserPushNotifications(session.access_token);
    setPushPermission(getBrowserPushPermission());

    if (!res.ok) {
      setPushBusy(false);
      setNotifError(res.message);
      return;
    }

    setPushSubscribed(true);
    await refreshAccount();
    setPushBusy(false);
    setNotifStatus(
      'Browser push notifications are enabled for newly published opportunities in your selected categories.'
    );
  };

  const handleDisablePush = async () => {
    if (!session?.access_token) return;
    setNotifError(null);
    setNotifStatus(null);
    setPushBusy(true);
    const res = await disableBrowserPushNotifications(session.access_token);

    if (!res.ok) {
      setPushBusy(false);
      setNotifError(
        res.error || 'Could not turn off push notifications right now.'
      );
      return;
    }

    setPushSubscribed(false);
    await refreshAccount();
    setPushBusy(false);
    setNotifStatus('Browser push notifications have been turned off.');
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

            <div className="space-y-2.5 max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-widest text-[#FCA311]">
                Account Settings
              </p>
              <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
                Profile &amp; account
              </h1>
              <p className="text-base leading-relaxed text-slate-200">
                Choose your 1 to 5 opportunity categories, manage email or Chrome
                push notifications, and update your details anytime. Education
                fields remain strictly optional.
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
                <h2 className="font-sans text-xl font-semibold">
                  Your profile
                </h2>
              </div>
              <p className="inline-flex items-center gap-1.5 text-sm font-bold text-primary">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-verified" aria-hidden="true" />
                <span>Verified email: {user?.email}</span>
              </p>
            </div>

            <form onSubmit={handleProfileSubmit} className="space-y-6" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-name"
                    className="block text-sm font-semibold text-primary"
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
                    className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2.5 text-base text-ink"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-country"
                    className="block text-sm font-semibold text-primary"
                  >
                    Country
                  </label>
                  <select
                    id="profile-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2.5 text-base text-ink"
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

              {/* Personalised Opportunity Categories (1 to 5 max) */}
              <fieldset className="space-y-3 border-t border-hairline pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <legend className="text-base font-bold text-primary">
                    Selected opportunity categories (1 to 5 maximum)
                  </legend>
                  <span className="inline-flex min-h-9 items-center rounded-[var(--radius-control)] border border-hairline bg-canvas px-3 py-1 text-sm font-bold text-primary">
                    {selectedCategories.length} of {MAX_SELECTED_CATEGORIES} selected
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-ink-muted">
                  You will only see published opportunities, search matches, and
                  alerts within the categories selected here.
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {CATEGORIES.map((category) => {
                    const checked = selectedCategories.includes(category.id);
                    const disabled =
                      !checked &&
                      selectedCategories.length >= MAX_SELECTED_CATEGORIES;
                    return (
                      <label
                        key={category.id}
                        className={`flex min-h-12 items-center gap-3 rounded-[var(--radius-control)] border px-3.5 py-2.5 text-base ${
                          checked
                            ? 'border-primary bg-surface-white font-semibold text-primary cursor-pointer'
                            : disabled
                              ? 'border-hairline bg-canvas/60 text-ink-muted opacity-55 cursor-not-allowed'
                              : 'border-hairline bg-canvas text-ink hover:border-primary/40 cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggleCategorySlug(category.id)}
                          className="h-5 w-5 shrink-0 accent-primary"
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
                  <legend className="text-base font-semibold text-primary">
                    Education details (optional)
                  </legend>
                  <p className="text-sm leading-relaxed text-ink-muted">
                    Leave all three blank if you prefer. These fields are never
                    required to use OpportunityForUs or save opportunities.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-education-level"
                      className="block text-sm font-semibold text-primary"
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
                      className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-field-study"
                      className="block text-sm font-semibold text-primary"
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
                      className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-institution"
                      className="block text-sm font-semibold text-primary"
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
                      className="min-h-12 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted"
                    />
                  </div>
                </div>
              </fieldset>

              {profileError && (
                <p
                  role="alert"
                  className="rounded-[var(--radius-control)] border border-primary/40 bg-canvas p-4 text-sm font-medium text-primary"
                >
                  {profileError}
                </p>
              )}
              {profileStatus && (
                <p
                  role="status"
                  className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface p-4 text-sm font-medium text-primary"
                >
                  {profileStatus}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-accent px-6 py-3 text-base font-bold text-ink hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
                >
                  {savingProfile ? 'Saving profile...' : 'Save profile'}
                </button>
                <a
                  href="/dashboard"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/dashboard');
                  }}
                  className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white px-5 py-3 text-base font-semibold text-primary hover:border-primary/40"
                >
                  Back to Dashboard
                </a>
              </div>
            </form>
          </section>

          {/* Right Column: Notifications, Password & Session, Data Export, Delete Account */}
          <aside className="lg:col-span-4 space-y-6">
            {/* Notification Preferences */}
            <section
              id="notifications"
              className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-5"
            >
              <div className="flex items-center gap-2 text-primary border-b border-hairline pb-3">
                <Bell className="h-5 w-5 shrink-0 text-[#FCA311]" aria-hidden="true" />
                <h2 className="font-sans text-xl font-semibold">
                  Notifications
                </h2>
              </div>

              <p className="text-sm leading-relaxed text-ink-muted">
                Get notified when a new published opportunity matches your
                selected categories.
              </p>

              {/* Email notifications */}
              <div className="rounded-[var(--radius-control)] border border-hairline bg-surface-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-primary font-semibold text-base">
                      <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Email alerts</span>
                    </div>
                    <p className="text-sm leading-relaxed text-ink-muted">
                      Receive an email with title, summary, deadline, and direct
                      link when matching opportunities are published.
                    </p>
                  </div>
                </div>

                {!serverNotifConfig.emailConfigured && (
                  <p className="rounded-[var(--radius-control)] border border-amber-200 bg-amber-50 p-2.5 text-xs leading-relaxed text-amber-950">
                    Server SMTP email delivery is not configured yet. Your
                    preference is saved and will take effect once configured.
                  </p>
                )}

                <button
                  type="button"
                  disabled={savingNotifPrefs}
                  onClick={() => void handleToggleEmailAlerts()}
                  className={`inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-control)] px-4 py-2.5 text-sm font-bold cursor-pointer disabled:opacity-50 ${
                    emailUpdatesEnabled
                      ? 'border border-primary bg-primary text-white hover:bg-primary-hover'
                      : 'bg-accent text-ink hover:bg-accent-hover'
                  }`}
                >
                  {savingNotifPrefs
                    ? 'Updating...'
                    : emailUpdatesEnabled
                      ? 'Email alerts: On (tap to disable)'
                      : 'Enable email alerts'}
                </button>
              </div>

              {/* Chrome / Browser push notifications */}
              <div className="rounded-[var(--radius-control)] border border-hairline bg-surface-white p-4 space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-primary font-semibold text-base">
                    {pushSubscribed ? (
                      <Bell className="h-4 w-4 shrink-0 text-verified" aria-hidden="true" />
                    ) : (
                      <BellOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>Browser push alerts</span>
                  </div>
                  <p className="text-sm leading-relaxed text-ink-muted">
                    Receive clickable alerts in Chrome or supported browsers
                    when new matching opportunities go live.
                  </p>
                </div>

                {pushPermission === 'unsupported' ? (
                  <p className="rounded-[var(--radius-control)] border border-hairline bg-canvas p-3 text-sm text-ink-muted">
                    Browser push notifications are not supported in this browser.
                    Try Chrome, Edge, or Firefox on desktop or Android.
                  </p>
                ) : (
                  <>
                    {!serverNotifConfig.configured && (
                      <p className="rounded-[var(--radius-control)] border border-amber-200 bg-amber-50 p-2.5 text-xs leading-relaxed text-amber-950">
                        Browser push VAPID keys are not configured on the server
                        yet, so subscriptions cannot be activated yet.
                      </p>
                    )}

                    {pushPermission === 'denied' && (
                      <p className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                        Notifications are currently blocked for this site in your
                        browser settings. Allow notifications in Chrome site
                        settings and try again.
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {!pushSubscribed ? (
                        <button
                          type="button"
                          disabled={pushBusy || !serverNotifConfig.configured}
                          onClick={() => void handleEnablePush()}
                          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-4 py-2.5 text-sm font-bold text-ink hover:bg-accent-hover disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            {pushBusy
                              ? 'Checking permission...'
                              : 'Enable browser notifications'}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={() => void handleDisablePush()}
                          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-canvas px-4 py-2.5 text-sm font-semibold text-primary hover:border-primary/40 disabled:opacity-50 cursor-pointer"
                        >
                          <BellOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            {pushBusy
                              ? 'Turning off...'
                              : 'Disable browser notifications'}
                          </span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>

              {notifError && (
                <p
                  role="alert"
                  className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900"
                >
                  {notifError}
                </p>
              )}
              {notifStatus && (
                <p
                  role="status"
                  className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface p-3 text-sm font-medium text-primary"
                >
                  {notifStatus}
                </p>
              )}
            </section>

            <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-5">
              <div className="flex items-center gap-2 text-primary border-b border-hairline pb-3">
                <Shield className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="font-sans text-xl font-semibold">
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
