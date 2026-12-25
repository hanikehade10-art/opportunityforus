import { Request, Response } from 'express';

export type RateLimitScope =
  | 'signup'
  | 'login'
  | 'password_reset'
  | 'report'
  | 'contact';

export interface RateLimitRule {
  windowMs: number;
  maxRequests: number;
  buildFriendlyMessage: (waitText: string) => string;
}

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const MAX_BUCKETS = 10_000;

export function formatWaitTime(retryAfterSeconds: number): string {
  const secs = Math.max(1, Math.ceil(retryAfterSeconds));
  if (secs < 60) {
    return secs <= 10 ? 'a few seconds' : `about ${secs} seconds`;
  }
  const minutes = Math.ceil(secs / 60);
  return minutes === 1 ? 'about 1 minute' : `about ${minutes} minutes`;
}

export const RATE_LIMIT_RULES: Record<RateLimitScope, RateLimitRule> = {
  signup: {
    windowMs: FIFTEEN_MINUTES_MS,
    maxRequests: 5,
    buildFriendlyMessage: (waitText) =>
      `Too many sign-up attempts in a short time. Please wait ${waitText} before trying again.`,
  },
  login: {
    windowMs: FIFTEEN_MINUTES_MS,
    maxRequests: 10,
    buildFriendlyMessage: (waitText) =>
      `Too many login attempts right now. Please wait ${waitText} before trying again, or use "Forgot password?" if you need a reset link.`,
  },
  password_reset: {
    windowMs: FIFTEEN_MINUTES_MS,
    maxRequests: 4,
    buildFriendlyMessage: (waitText) =>
      `Too many password reset requests in a short time. Please wait ${waitText} before requesting another link.`,
  },
  report: {
    windowMs: FIFTEEN_MINUTES_MS,
    maxRequests: 5,
    buildFriendlyMessage: (waitText) =>
      `You have sent several reports in a short time. Please wait ${waitText} before submitting another report.`,
  },
  contact: {
    windowMs: FIFTEEN_MINUTES_MS,
    maxRequests: 5,
    buildFriendlyMessage: (waitText) =>
      `Too many contact requests in a short time. Please wait ${waitText} before trying again, or email hello.opportunityforus@gmail.com directly.`,
  },
};

interface RateLimitBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateLimitBucket>();

function pruneBuckets(nowMs: number): void {
  if (rateBuckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of rateBuckets.entries()) {
    const newest = bucket.timestamps[bucket.timestamps.length - 1] ?? 0;
    if (nowMs - newest > FIFTEEN_MINUTES_MS) {
      rateBuckets.delete(key);
    }
    if (rateBuckets.size < MAX_BUCKETS * 0.8) break;
  }
  while (rateBuckets.size >= MAX_BUCKETS) {
    const firstKey = rateBuckets.keys().next().value;
    if (!firstKey) break;
    rateBuckets.delete(firstKey);
  }
}

export function clearAllRateLimits(): void {
  rateBuckets.clear();
}

export function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  const rawFromHeader = Array.isArray(xff)
    ? xff[0]
    : typeof xff === 'string'
      ? xff.split(',')[0]
      : '';
  const raw =
    (rawFromHeader && rawFromHeader.trim()) ||
    (typeof req.ip === 'string' && req.ip.trim()) ||
    (req.socket?.remoteAddress ?? 'unknown');

  return raw.replace(/^::ffff:/i, '').trim() || 'unknown';
}

export function checkAndConsumeRateLimit(
  scope: RateLimitScope,
  key: string,
  nowMs = Date.now(),
  overrideRule?: Partial<Pick<RateLimitRule, 'windowMs' | 'maxRequests'>>
):
  | { allowed: true; remaining: number }
  | { allowed: false; retryAfterSeconds: number; message: string } {
  const baseRule = RATE_LIMIT_RULES[scope];
  const windowMs = overrideRule?.windowMs ?? baseRule.windowMs;
  const maxRequests = overrideRule?.maxRequests ?? baseRule.maxRequests;
  const bucketKey = `${scope}:${key}`;

  pruneBuckets(nowMs);

  const existing = rateBuckets.get(bucketKey);
  const cutoff = nowMs - windowMs;
  const activeTimestamps = existing
    ? existing.timestamps.filter((ts) => ts > cutoff)
    : [];

  if (activeTimestamps.length >= maxRequests) {
    const oldestInWindow = activeTimestamps[0] ?? nowMs;
    const retryAfterMs = Math.max(1000, oldestInWindow + windowMs - nowMs);
    const retryAfterSeconds = Math.ceil(retryAfterMs / 1000);
    const waitText = formatWaitTime(retryAfterSeconds);

    rateBuckets.set(bucketKey, { timestamps: activeTimestamps });
    return {
      allowed: false,
      retryAfterSeconds,
      message: baseRule.buildFriendlyMessage(waitText),
    };
  }

  activeTimestamps.push(nowMs);
  rateBuckets.set(bucketKey, { timestamps: activeTimestamps });

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - activeTimestamps.length),
  };
}

export function resetRateLimitKey(scope: RateLimitScope, key: string): void {
  rateBuckets.delete(`${scope}:${key}`);
}

export function enforceRouteRateLimit(
  req: Request,
  res: Response,
  scope: RateLimitScope,
  extraKeyPart?: string
): boolean {
  const ip = getClientIp(req);
  const cleanExtra = extraKeyPart?.trim().toLowerCase() ?? '';
  const compositeKey = cleanExtra ? `${ip}|${cleanExtra}` : ip;

  const result = checkAndConsumeRateLimit(scope, compositeKey);
  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSeconds));
    res.status(429).json({
      code: 'RATE_LIMITED',
      error: result.message,
      retryAfterSeconds: result.retryAfterSeconds,
    });
    return false;
  }

  // Also enforce an IP-wide cap when a per-identifier key was used so cycling emails/listings cannot bypass IP throttling
  if (cleanExtra) {
    const ipCap = RATE_LIMIT_RULES[scope].maxRequests + 5;
    const ipResult = checkAndConsumeRateLimit(scope, `ip:${ip}`, Date.now(), {
      maxRequests: ipCap,
    });
    if (!ipResult.allowed) {
      res.setHeader('Retry-After', String(ipResult.retryAfterSeconds));
      res.status(429).json({
        code: 'RATE_LIMITED',
        error: ipResult.message,
        retryAfterSeconds: ipResult.retryAfterSeconds,
      });
      return false;
    }
  }

  return true;
}

export function resetRouteRateLimit(
  req: Request,
  scope: RateLimitScope,
  extraKeyPart?: string
): void {
  const ip = getClientIp(req);
  const cleanExtra = extraKeyPart?.trim().toLowerCase() ?? '';
  const compositeKey = cleanExtra ? `${ip}|${cleanExtra}` : ip;
  resetRateLimitKey(scope, compositeKey);
}

// ---------------------------------------------------------------------------
// Cloudflare Turnstile (privacy-friendly human check for sign-up & reports)
// ---------------------------------------------------------------------------

const PLACEHOLDER_PATTERNS = [
  /^your_/i,
  /^replace_/i,
  /^changeme/i,
  /^example/i,
];

function cleanEnvValue(raw: string | undefined): string | null {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return null;
  if (PLACEHOLDER_PATTERNS.some((rx) => rx.test(trimmed))) return null;
  return trimmed;
}

export function getTurnstileSiteKey(): string | null {
  return (
    cleanEnvValue(process.env.VITE_TURNSTILE_SITE_KEY) ||
    cleanEnvValue(process.env.TURNSTILE_SITE_KEY)
  );
}

export function getTurnstileSecretKey(): string | null {
  return cleanEnvValue(process.env.TURNSTILE_SECRET_KEY);
}

export function isTurnstileEnabled(): boolean {
  return Boolean(getTurnstileSiteKey() && getTurnstileSecretKey());
}

export interface TurnstileVerificationResult {
  ok: true;
}

export interface TurnstileVerificationFailure {
  ok: false;
  status: number;
  code: string;
  message: string;
}

const TURNSTILE_VERIFY_ENDPOINT =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verifyTurnstileToken(
  token: unknown,
  clientIp: string
): Promise<TurnstileVerificationResult | TurnstileVerificationFailure> {
  const siteKey = getTurnstileSiteKey();
  const secretKey = getTurnstileSecretKey();

  // If keys have not been added yet, skip Turnstile enforcement without breaking forms
  if (!siteKey || !secretKey) {
    return { ok: true };
  }

  const trimmedToken = typeof token === 'string' ? token.trim() : '';
  if (!trimmedToken) {
    return {
      ok: false,
      status: 400,
      code: 'HUMAN_CHECK_REQUIRED',
      message: 'Please complete the quick human check before submitting.',
    };
  }

  try {
    const body = new URLSearchParams({
      secret: secretKey,
      response: trimmedToken,
    });
    if (clientIp && clientIp !== 'unknown') {
      body.set('remoteip', clientIp);
    }

    const response = await fetch(TURNSTILE_VERIFY_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
      signal: AbortSignal.timeout(6000),
    });

    if (!response.ok) {
      return {
        ok: false,
        status: 503,
        code: 'HUMAN_CHECK_UNAVAILABLE',
        message:
          'We could not complete the human check right now. Please try again in a moment.',
      };
    }

    const outcome = (await response.json()) as {
      success?: boolean;
      'error-codes'?: string[];
    };

    if (outcome.success !== true) {
      return {
        ok: false,
        status: 400,
        code: 'HUMAN_CHECK_FAILED',
        message:
          'The human check did not pass or has expired. Please tick the check again and resubmit.',
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      status: 503,
      code: 'HUMAN_CHECK_UNAVAILABLE',
      message:
        'We could not complete the human check right now. Please try again in a moment.',
    };
  }
}
