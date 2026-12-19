import { createClient, SupabaseClient } from '@supabase/supabase-js';

function getRequiredEnv(name: string): string | undefined {
  const val = process.env[name]?.trim();
  return val && !val.startsWith('YOUR_') ? val : undefined;
}

export function getSupabaseServerConfigStatus() {
  const url =
    getRequiredEnv('SUPABASE_URL') ?? getRequiredEnv('VITE_SUPABASE_URL');
  const anonKey =
    getRequiredEnv('SUPABASE_ANON_KEY') ??
    getRequiredEnv('VITE_SUPABASE_ANON_KEY');
  const serviceRoleKey = getRequiredEnv('SUPABASE_SERVICE_ROLE_KEY');

  return {
    hasUrl: Boolean(url),
    hasAnonKey: Boolean(anonKey),
    hasServiceRoleKey: Boolean(serviceRoleKey),
    isConfigured: Boolean(url && anonKey && serviceRoleKey),
  };
}

/**
 * Public/Anon server client — obeys Row-Level Security.
 */
export function createSupabaseAnonClient(): SupabaseClient | null {
  const url =
    getRequiredEnv('SUPABASE_URL') ?? getRequiredEnv('VITE_SUPABASE_URL');
  const anonKey =
    getRequiredEnv('SUPABASE_ANON_KEY') ??
    getRequiredEnv('VITE_SUPABASE_ANON_KEY');

  if (!url || !anonKey) {
    return null;
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * User-scoped server client — forwards the verified caller JWT so Postgres RLS
 * enforces ownership on every read and write.
 */
export function createSupabaseUserClient(
  accessToken: string
): SupabaseClient | null {
  const url =
    getRequiredEnv('SUPABASE_URL') ?? getRequiredEnv('VITE_SUPABASE_URL');
  const anonKey =
    getRequiredEnv('SUPABASE_ANON_KEY') ??
    getRequiredEnv('VITE_SUPABASE_ANON_KEY');
  const token = accessToken.trim();

  if (!url || !anonKey || !token) {
    return null;
  }

  return createClient(url, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Privileged service-role client — strictly server-side only.
 * Never expose this client, its key, or raw database error internals to the browser.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  const url =
    getRequiredEnv('SUPABASE_URL') ?? getRequiredEnv('VITE_SUPABASE_URL');
  const serviceRoleKey = getRequiredEnv('SUPABASE_SERVICE_ROLE_KEY');

  if (!url || !serviceRoleKey) {
    return null;
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
