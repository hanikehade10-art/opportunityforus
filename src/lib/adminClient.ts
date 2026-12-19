export interface AdminFetchResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export async function adminFetch<T>(
  path: string,
  accessToken: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
  } = {}
): Promise<AdminFetchResult<T>> {
  try {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
      'Cache-Control': 'no-store',
    };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(path, {
      method: options.method ?? 'GET',
      headers,
      cache: 'no-store',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const json = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json?.error || 'That request could not be completed. Please try again.',
      };
    }

    return { ok: true, status: res.status, data: json };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Could not reach the server. Please check your connection and try again.',
    };
  }
}
