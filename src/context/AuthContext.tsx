import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Session, User } from '@supabase/supabase-js';
import { getSupabaseBrowserClient } from '../lib/supabaseClient';
import { toFriendlyAuthError } from '../lib/authErrors';

export interface NotificationPreferences {
  email_updates: boolean;
  deadline_reminders: boolean;
  push_updates: boolean;
}

export interface AccountProfile {
  display_name: string;
  country: string | null;
  interests: string[];
  selected_categories: string[];
  notification_preferences: NotificationPreferences;
  skills: string[];
  professions: string[];
  preferred_locations: string[];
  education_level: string | null;
  field_of_study: string | null;
  institution: string | null;
  created_at: string | null;
  terms_accepted_at?: string | null;
  privacy_accepted_at?: string | null;
  terms_version?: string | null;
}

export interface UpdateProfileInput {
  display_name: string;
  country: string | null;
  selected_categories?: string[];
  interests: string[];
  skills: string[];
  professions: string[];
  preferred_locations: string[];
  education_level: string | null;
  field_of_study: string | null;
  institution: string | null;
}

export type UserRole = 'user' | 'moderator' | 'admin';

export interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
  country: string;
  selectedCategories: string[];
  acceptedTerms: boolean;
  turnstileToken?: string;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  needsVerification?: boolean;
  duplicateAccount?: boolean;
}

export type SocialProvider = 'google' | 'github';

interface AuthContextValue {
  loading: boolean;
  authAvailable: boolean;
  session: Session | null;
  user: User | null;
  isVerified: boolean;
  profile: AccountProfile | null;
  role: UserRole;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  pendingVerificationEmail: string | null;
  setPendingVerificationEmail: (email: string | null) => void;
  passwordRecoveryReady: boolean;
  clearPasswordRecovery: () => void;
  signUp: (input: SignUpInput) => Promise<AuthActionResult>;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signInWithProvider: (
    provider: SocialProvider,
    nextPath?: string,
    options?: { reauthenticate?: boolean }
  ) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  resendVerification: (email: string) => Promise<AuthActionResult>;
  requestPasswordReset: (email: string) => Promise<AuthActionResult>;
  updatePassword: (newPassword: string) => Promise<AuthActionResult>;
  updateProfile: (input: UpdateProfileInput) => Promise<AuthActionResult>;
  updateNotificationPreferences: (
    prefs: Partial<NotificationPreferences>
  ) => Promise<AuthActionResult>;
  refreshAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const supabase = getSupabaseBrowserClient();
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [role, setRole] = useState<UserRole>('user');
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<
    string | null
  >(null);
  const [passwordRecoveryReady, setPasswordRecoveryReady] = useState(false);
  const hadSessionRef = useRef(false);

  const clearAccountState = useCallback(() => {
    setSession(null);
    setUser(null);
    setIsVerified(false);
    setProfile(null);
    setRole('user');
  }, []);

  const syncVerifiedAccount = useCallback(
    async (activeSession: Session | null) => {
      if (!activeSession?.user) {
        clearAccountState();
        return;
      }

      const confirmed = Boolean(activeSession.user.email_confirmed_at);
      setSession(activeSession);
      setUser(activeSession.user);

      if (!confirmed) {
        setIsVerified(false);
        setProfile(null);
        setRole('user');
        setPendingVerificationEmail(activeSession.user.email ?? null);
        return;
      }

      // Verify token and fetch authoritative profile + role on the server
      try {
        const res = await fetch('/api/auth/me', {
          headers: {
            Authorization: `Bearer ${activeSession.access_token}`,
          },
        });

        if (res.status === 401) {
          if (supabase) {
            await supabase.auth.signOut({ scope: 'local' });
          }
          clearAccountState();
          setSessionNotice('Your session has expired. Please log in again to continue.');
          return;
        }

        if (res.status === 403) {
          setIsVerified(false);
          setProfile(null);
          setRole('user');
          setPendingVerificationEmail(activeSession.user.email ?? null);
          return;
        }

        if (res.ok) {
          const payload = (await res.json()) as {
            profile: AccountProfile;
            role: UserRole;
          };
          setIsVerified(true);
          setProfile(payload.profile);
          setRole(payload.role);
          hadSessionRef.current = true;
          return;
        }
      } catch {
        // Fallback to metadata summary if server momentarily unreachable while keeping verified check
      }

      const meta = (activeSession.user.user_metadata ?? {}) as Record<
        string,
        unknown
      >;
      const fallbackName =
        (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
        (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
        (typeof meta.name === 'string' && meta.name.trim()) ||
        (typeof meta.user_name === 'string' && meta.user_name.trim()) ||
        '';
      setIsVerified(confirmed);
      setProfile({
        display_name: fallbackName,
        country: typeof meta.country === 'string' ? meta.country : null,
        interests: Array.isArray(meta.interests)
          ? (meta.interests.filter((i) => typeof i === 'string') as string[])
          : [],
        selected_categories: Array.isArray(meta.selected_categories)
          ? (meta.selected_categories.filter(
              (i) => typeof i === 'string'
            ) as string[]).slice(0, 5)
          : [],
        notification_preferences: {
          email_updates: false,
          deadline_reminders: false,
          push_updates: false,
        },
        skills: [],
        professions: [],
        preferred_locations: [],
        education_level: null,
        field_of_study: null,
        institution: null,
        created_at: activeSession.user.created_at ?? null,
      });
      setRole('user');
    },
    [clearAccountState, supabase]
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    const init = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!mounted) return;
        if (error) {
          clearAccountState();
          setSessionNotice(toFriendlyAuthError(error));
        } else if (data.session) {
          await syncVerifiedAccount(data.session);
        } else {
          clearAccountState();
        }
      } catch {
        if (mounted) {
          clearAccountState();
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryReady(true);
      }

      if (event === 'SIGNED_OUT') {
        if (hadSessionRef.current) {
          hadSessionRef.current = false;
        }
        clearAccountState();
        setLoading(false);
        return;
      }

      if (nextSession) {
        void syncVerifiedAccount(nextSession).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        clearAccountState();
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [clearAccountState, supabase, syncVerifiedAccount]);

  const signUp = useCallback(
    async (input: SignUpInput): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          ok: false,
          error:
            'Account registration is temporarily unavailable. Please try again shortly.',
        };
      }

      if (!input.acceptedTerms) {
        return {
          ok: false,
          error:
            'Please tick the box to agree to the Terms of Use and Privacy Policy before creating an account.',
        };
      }

      const fullName = input.fullName.trim();
      const email = input.email.trim().toLowerCase();
      const country = input.country.trim();
      const selectedCategories = Array.from(
        new Set(
          (input.selectedCategories ?? [])
            .map((c) => c.trim().toLowerCase())
            .filter(Boolean)
        )
      );

      if (!fullName || !email || !input.password || !country) {
        return {
          ok: false,
          error: 'Please complete your full name, email, password, and country.',
        };
      }

      if (selectedCategories.length === 0) {
        return {
          ok: false,
          error: 'Please select at least 1 opportunity category (up to 5).',
        };
      }

      if (selectedCategories.length > 5) {
        return {
          ok: false,
          error: 'You can select up to 5 categories only.',
        };
      }

      if (input.password.length < 8) {
        return {
          ok: false,
          error: 'Please choose a password with at least 8 characters.',
        };
      }

      try {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName,
            email,
            password: input.password,
            country,
            selectedCategories,
            acceptedTerms: true,
            turnstileToken: input.turnstileToken ?? '',
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          duplicateAccount?: boolean;
          needsVerification?: boolean;
          session?: { access_token: string; refresh_token: string } | null;
        };

        if (!res.ok) {
          return {
            ok: false,
            error:
              payload.error ||
              'We could not create your account right now. Please check your details and try again.',
            duplicateAccount: Boolean(payload.duplicateAccount),
          };
        }

        if (payload.session) {
          await supabase.auth.setSession(payload.session);
        }

        setPendingVerificationEmail(email);
        setSessionNotice(null);

        return {
          ok: true,
          needsVerification: payload.needsVerification !== false,
        };
      } catch (err) {
        return { ok: false, error: toFriendlyAuthError(err) };
      }
    },
    [supabase]
  );

  const signIn = useCallback(
    async (emailInput: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          ok: false,
          error: 'Sign-in is temporarily unavailable. Please try again shortly.',
        };
      }

      const email = emailInput.trim().toLowerCase();
      if (!email || !password) {
        return {
          ok: false,
          error: 'Please enter both your email address and password.',
        };
      }

      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          needsVerification?: boolean;
          session?: { access_token: string; refresh_token: string };
        };

        if (!res.ok || !payload.session) {
          if (payload.needsVerification) {
            setPendingVerificationEmail(email);
          }
          return {
            ok: false,
            needsVerification: Boolean(payload.needsVerification),
            error:
              payload.error ||
              'The email address or password you entered does not match an account. Please check and try again.',
          };
        }

        const { data: sessionData, error: sessionErr } =
          await supabase.auth.setSession(payload.session);
        if (sessionErr || !sessionData.session) {
          return {
            ok: false,
            error: toFriendlyAuthError(sessionErr),
          };
        }

        setSessionNotice(null);
        await syncVerifiedAccount(sessionData.session);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: toFriendlyAuthError(err) };
      }
    },
    [supabase, syncVerifiedAccount]
  );

  const signOut = useCallback(async () => {
    hadSessionRef.current = false;
    setSessionNotice(null);
    setPendingVerificationEmail(null);
    setPasswordRecoveryReady(false);
    clearAccountState();
    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
  }, [clearAccountState, supabase]);

  const resendVerification = useCallback(
    async (emailInput: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          ok: false,
          error: 'Unable to send verification emails right now.',
        };
      }

      const email = emailInput.trim().toLowerCase();
      if (!email) {
        return {
          ok: false,
          error: 'Please enter your email address first.',
        };
      }

      try {
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) {
          return { ok: false, error: toFriendlyAuthError(error) };
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: toFriendlyAuthError(err) };
      }
    },
    [supabase]
  );

  const requestPasswordReset = useCallback(
    async (emailInput: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          ok: false,
          error: 'Password reset is temporarily unavailable right now.',
        };
      }

      const email = emailInput.trim().toLowerCase();
      if (!email) {
        return {
          ok: false,
          error: 'Please enter the email address for your account.',
        };
      }

      try {
        const res = await fetch('/api/auth/password-reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          sent?: boolean;
          error?: string;
        };

        if (!res.ok) {
          return {
            ok: false,
            error:
              payload.error ||
              'Could not send a password reset email right now. Please try again.',
          };
        }

        return { ok: true };
      } catch (err) {
        return { ok: false, error: toFriendlyAuthError(err) };
      }
    },
    [supabase]
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          ok: false,
          error: 'Unable to update your password right now.',
        };
      }

      if (newPassword.length < 8) {
        return {
          ok: false,
          error: 'Please choose a password with at least 8 characters.',
        };
      }

      try {
        const { data, error } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (error) {
          return { ok: false, error: toFriendlyAuthError(error) };
        }
        if (data.user) {
          const { data: sessData } = await supabase.auth.getSession();
          if (sessData.session) {
            await syncVerifiedAccount(sessData.session);
          }
        }
        setPasswordRecoveryReady(false);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: toFriendlyAuthError(err) };
      }
    },
    [supabase, syncVerifiedAccount]
  );

  const refreshAccount = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) {
      if (hadSessionRef.current) {
        setSessionNotice('Your session has expired. Please log in again to continue.');
      }
      clearAccountState();
      return;
    }
    await syncVerifiedAccount(data.session);
  }, [clearAccountState, supabase, syncVerifiedAccount]);

  const signInWithProvider = useCallback(
    async (
      provider: SocialProvider,
      nextPath?: string,
      options?: { reauthenticate?: boolean }
    ): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          ok: false,
          error: 'Sign-in is temporarily unavailable right now.',
        };
      }

      if (nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')) {
        try {
          window.sessionStorage.setItem('ofu_auth_next', nextPath);
        } catch {
          // Ignore storage restrictions
        }
      }

      try {
        const { error } = await supabase.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo: `${window.location.origin}/auth/callback`,
            ...(options?.reauthenticate && provider === 'google'
              ? { queryParams: { prompt: 'select_account' } }
              : {}),
          },
        });
        if (error) {
          return { ok: false, error: toFriendlyAuthError(error) };
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: toFriendlyAuthError(err) };
      }
    },
    [supabase]
  );

  const updateProfile = useCallback(
    async (input: UpdateProfileInput): Promise<AuthActionResult> => {
      if (!session?.access_token || !isVerified) {
        return {
          ok: false,
          error: 'Please log in with a verified account to save your profile.',
        };
      }

      try {
        const res = await fetch('/api/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify(input),
        });

        if (res.status === 401) {
          if (supabase) {
            await supabase.auth.signOut({ scope: 'local' });
          }
          clearAccountState();
          setSessionNotice('Your session has expired. Please log in again to continue.');
          return {
            ok: false,
            error: 'Your session has expired. Please log in again.',
          };
        }

        const json = (await res.json().catch(() => ({}))) as {
          profile?: AccountProfile;
          error?: string;
        };

        if (!res.ok || !json.profile) {
          return {
            ok: false,
            error: json.error || 'Could not save your profile changes right now.',
          };
        }

        setProfile(json.profile);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Could not save your profile changes right now. Please try again.',
        };
      }
    },
    [clearAccountState, isVerified, session, supabase]
  );

  const updateNotificationPreferences = useCallback(
    async (
      prefs: Partial<NotificationPreferences>
    ): Promise<AuthActionResult> => {
      if (!session?.access_token || !isVerified) {
        return {
          ok: false,
          error: 'Please log in with a verified account to update notification settings.',
        };
      }

      try {
        const res = await fetch('/api/notifications/preferences', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify(prefs),
        });

        if (res.status === 401) {
          if (supabase) {
            await supabase.auth.signOut({ scope: 'local' });
          }
          clearAccountState();
          return {
            ok: false,
            error: 'Your session has expired. Please log in again.',
          };
        }

        const json = (await res.json().catch(() => ({}))) as {
          notification_preferences?: NotificationPreferences;
          error?: string;
        };

        if (!res.ok || !json.notification_preferences) {
          return {
            ok: false,
            error:
              json.error || 'Could not update notification preferences right now.',
          };
        }

        setProfile((prev) =>
          prev
            ? {
                ...prev,
                notification_preferences: json.notification_preferences!,
              }
            : prev
        );
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Could not update notification preferences right now.',
        };
      }
    },
    [clearAccountState, isVerified, session, supabase]
  );

  return (
    <AuthContext.Provider
      value={{
        loading,
        authAvailable: Boolean(supabase),
        session,
        user,
        isVerified,
        profile,
        role,
        sessionNotice,
        clearSessionNotice: () => setSessionNotice(null),
        pendingVerificationEmail,
        setPendingVerificationEmail,
        passwordRecoveryReady,
        clearPasswordRecovery: () => setPasswordRecoveryReady(false),
        signUp,
        signIn,
        signInWithProvider,
        signOut,
        resendVerification,
        requestPasswordReset,
        updatePassword,
        updateProfile,
        updateNotificationPreferences,
        refreshAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
