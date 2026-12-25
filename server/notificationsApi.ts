import crypto from 'crypto';
import nodemailer from 'nodemailer';
import * as webpush from 'web-push';
import { Request } from 'express';
import { verifyAuthenticatedAccount } from './authApi';
import {
  createSupabaseAdminClient,
  createSupabaseUserClient,
} from './supabaseAdmin';
import { formatDeadlineText } from '../src/types/opportunity';

export interface NotificationPreferencesPayload {
  email_updates: boolean;
  deadline_reminders: boolean;
  push_updates: boolean;
}

export interface NotificationServiceStatus {
  emailConfigured: boolean;
  pushConfigured: boolean;
  vapidPublicKey: string | null;
}

const EPHEMERAL_SIGNING_FALLBACK = crypto.randomBytes(32).toString('hex');
const UNSUBSCRIBE_TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readEnvClean(name: string): string | undefined {
  const raw = process.env[name]?.trim();
  if (!raw || raw.startsWith('YOUR_') || raw.startsWith('MY_')) {
    return undefined;
  }
  return raw;
}

function getSigningSecret(): string {
  return (
    readEnvClean('NOTIFICATION_SIGNING_SECRET') ??
    readEnvClean('SUPABASE_SERVICE_ROLE_KEY') ??
    EPHEMERAL_SIGNING_FALLBACK
  );
}

export function getNotificationServiceStatus(): NotificationServiceStatus {
  const smtpHost = readEnvClean('SMTP_HOST');
  const smtpUser = readEnvClean('SMTP_USER');
  const smtpPass = readEnvClean('SMTP_PASS');

  const vapidPublicKey = readEnvClean('VAPID_PUBLIC_KEY') ?? null;
  const vapidPrivateKey = readEnvClean('VAPID_PRIVATE_KEY') ?? null;

  return {
    emailConfigured: Boolean(smtpHost && smtpUser && smtpPass),
    pushConfigured: Boolean(vapidPublicKey && vapidPrivateKey),
    vapidPublicKey: vapidPublicKey && vapidPrivateKey ? vapidPublicKey : null,
  };
}

export function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeOriginUrl(siteOrigin: string): string {
  try {
    const parsed = new URL(siteOrigin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fallback below
  }
  return 'https://opportunityforus.tech';
}

export function createUnsubscribeToken(
  userId: string,
  nowMs = Date.now()
): string {
  const payload = {
    uid: userId,
    action: 'email_unsub' as const,
    exp: nowMs + UNSUBSCRIBE_TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyUnsubscribeToken(
  tokenRaw: string,
  nowMs = Date.now()
): { valid: true; userId: string } | { valid: false } {
  const clean = tokenRaw.trim();
  const dotIdx = clean.indexOf('.');
  if (dotIdx <= 0 || dotIdx === clean.length - 1) {
    return { valid: false };
  }
  const payloadB64 = clean.slice(0, dotIdx);
  const sigProvidedB64 = clean.slice(dotIdx + 1);
  if (!payloadB64 || !sigProvidedB64) {
    return { valid: false };
  }

  const expectedSigB64 = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');

  const bufProvided = Buffer.from(sigProvidedB64, 'utf8');
  const bufExpected = Buffer.from(expectedSigB64, 'utf8');
  if (
    bufProvided.length !== bufExpected.length ||
    !crypto.timingSafeEqual(bufProvided, bufExpected)
  ) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { uid?: unknown; action?: unknown; exp?: unknown };

    if (
      typeof parsed.uid !== 'string' ||
      !UUID_REGEX.test(parsed.uid) ||
      parsed.action !== 'email_unsub' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < nowMs
    ) {
      return { valid: false };
    }

    return { valid: true, userId: parsed.uid };
  } catch {
    return { valid: false };
  }
}

export interface OpportunityNotificationInput {
  id: string;
  slug: string;
  title: string;
  summary: string;
  categoryName: string;
  deadline_at: string | null;
  deadline_timezone: string | null;
  is_rolling: boolean;
}

export function buildOpportunityEmailContent(
  opp: OpportunityNotificationInput,
  siteOrigin: string,
  unsubscribeToken: string
): {
  subject: string;
  text: string;
  html: string;
} {
  const origin = safeOriginUrl(siteOrigin);
  const oppUrl = `${origin}/opportunities/${encodeURIComponent(opp.slug)}`;
  const unsubscribeUrl = `${origin}/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;
  const preferencesUrl = `${origin}/account#notifications`;
  const deadlineLabel = formatDeadlineText({
    deadline_at: opp.deadline_at,
    deadline_timezone: opp.deadline_timezone,
    is_rolling: opp.is_rolling,
  });

  const subject = `New ${opp.categoryName} opportunity: ${opp.title}`;

  const textLines = [
    `OpportunityForUs (OFU) — New ${opp.categoryName} Opportunity`,
    '',
    opp.title,
    '',
    opp.summary,
    '',
    `Category: ${opp.categoryName}`,
    `Deadline: ${deadlineLabel}`,
    `View and apply: ${oppUrl}`,
    '',
    '---',
    `Unsubscribe from email alerts: ${unsubscribeUrl}`,
    `Manage notification preferences: ${preferencesUrl}`,
  ];

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
    <div style="background:#0B1F44;padding:20px 24px;">
      <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#FCA311;">OpportunityForUs (OFU)</p>
      <h1 style="margin:6px 0 0;font-size:20px;line-height:1.35;color:#FFFFFF;">New ${escapeEmailHtml(opp.categoryName)} opportunity</h1>
    </div>
    <div style="padding:24px;">
      <h2 style="margin:0 0 10px;font-size:20px;line-height:1.35;color:#0B1F44;">${escapeEmailHtml(opp.title)}</h2>
      <p style="margin:0 0 18px;font-size:16px;line-height:1.6;color:#334155;">${escapeEmailHtml(opp.summary)}</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;">
        <tr>
          <td style="padding:10px 14px;font-size:14px;color:#475569;font-weight:600;width:110px;">Category</td>
          <td style="padding:10px 14px;font-size:14px;color:#0F172A;font-weight:600;">${escapeEmailHtml(opp.categoryName)}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;font-size:14px;color:#475569;font-weight:600;border-top:1px solid #E2E8F0;">Deadline</td>
          <td style="padding:10px 14px;font-size:14px;color:#0F172A;border-top:1px solid #E2E8F0;">${escapeEmailHtml(deadlineLabel)}</td>
        </tr>
      </table>
      <a href="${escapeEmailHtml(oppUrl)}" style="display:inline-block;padding:13px 22px;background:#FCA311;color:#0B1F44;font-size:15px;font-weight:700;text-decoration:none;border-radius:10px;">View opportunity on OFU</a>
    </div>
    <div style="padding:16px 24px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:13px;line-height:1.5;color:#475569;">
      <p style="margin:0 0 6px;">You received this alert because you selected <strong>${escapeEmailHtml(opp.categoryName)}</strong> and enabled email alerts on OpportunityForUs.</p>
      <p style="margin:0;">
        <a href="${escapeEmailHtml(unsubscribeUrl)}" style="color:#0B1F44;font-weight:600;">Unsubscribe from email alerts</a>
        &nbsp;·&nbsp;
        <a href="${escapeEmailHtml(preferencesUrl)}" style="color:#0B1F44;font-weight:600;">Notification preferences</a>
      </p>
    </div>
  </div>
</body>
</html>`;

  return {
    subject,
    text: textLines.join('\n'),
    html,
  };
}

export function buildOpportunityPushPayload(
  opp: OpportunityNotificationInput
): string {
  const shortSummary =
    opp.summary.length > 130
      ? `${opp.summary.slice(0, 127).trim()}...`
      : opp.summary;
  return JSON.stringify({
    title: `New ${opp.categoryName} opportunity`,
    body: `${opp.title} — ${shortSummary}`,
    url: `/opportunities/${encodeURIComponent(opp.slug)}`,
    tag: `ofu-opp-${opp.id}`,
  });
}

function parsePreferences(raw: unknown): NotificationPreferencesPayload {
  const obj =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    email_updates: obj.email_updates === true,
    deadline_reminders: obj.deadline_reminders === true,
    push_updates: obj.push_updates === true,
  };
}

function isMissingPushTableError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /push_subscriptions|notification_deliveries|selected_categories/i.test(
      err.message ?? ''
    )
  );
}

export async function updateNotificationPreferences(req: Request): Promise<
  | {
      ok: true;
      data: {
        notification_preferences: NotificationPreferencesPayload;
        serviceStatus: NotificationServiceStatus;
      };
    }
  | { ok: false; status: number; code: string; message: string }
> {
  const auth = await verifyAuthenticatedAccount(req);
  if (!auth.ok) return auth;

  const userClient = createSupabaseUserClient(auth.accessToken);
  if (!userClient) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Unable to save your notification preferences right now.',
    };
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const current = parsePreferences(auth.data.profile.notification_preferences);
  const next: NotificationPreferencesPayload = {
    email_updates:
      typeof body.email_updates === 'boolean'
        ? body.email_updates
        : current.email_updates,
    deadline_reminders:
      typeof body.deadline_reminders === 'boolean'
        ? body.deadline_reminders
        : current.deadline_reminders,
    push_updates:
      typeof body.push_updates === 'boolean'
        ? body.push_updates
        : current.push_updates,
  };

  const { data: updated, error } = await userClient
    .from('profiles')
    .update({ notification_preferences: next })
    .eq('id', auth.data.user.id)
    .select('notification_preferences')
    .single();

  if (error || !updated) {
    return {
      ok: false,
      status: 503,
      code: 'PREFERENCES_SAVE_FAILED',
      message: 'Could not save your notification preferences right now.',
    };
  }

  return {
    ok: true,
    data: {
      notification_preferences: parsePreferences(
        (updated as { notification_preferences?: unknown }).notification_preferences
      ),
      serviceStatus: getNotificationServiceStatus(),
    },
  };
}

function isValidPushEndpoint(rawEndpoint: string): boolean {
  try {
    const parsed = new URL(rawEndpoint);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function savePushSubscription(req: Request): Promise<
  | {
      ok: true;
      data: {
        subscribed: true;
        notification_preferences: NotificationPreferencesPayload;
      };
    }
  | { ok: false; status: number; code: string; message: string }
> {
  const auth = await verifyAuthenticatedAccount(req);
  if (!auth.ok) return auth;

  const status = getNotificationServiceStatus();
  if (!status.pushConfigured) {
    return {
      ok: false,
      status: 503,
      code: 'PUSH_NOT_CONFIGURED',
      message:
        'Browser push notifications are not yet enabled on the server. Push credentials (VAPID keys) are required.',
    };
  }

  const body = (req.body ?? {}) as {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  };
  const endpoint =
    typeof body.endpoint === 'string' ? body.endpoint.trim().slice(0, 1500) : '';
  const p256dh =
    typeof body.keys?.p256dh === 'string'
      ? body.keys.p256dh.trim().slice(0, 500)
      : '';
  const authSecret =
    typeof body.keys?.auth === 'string'
      ? body.keys.auth.trim().slice(0, 500)
      : '';

  if (!endpoint || !isValidPushEndpoint(endpoint) || !p256dh || !authSecret) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_PUSH_SUBSCRIPTION',
      message: 'The browser push subscription payload is incomplete or invalid.',
    };
  }

  const userClient = createSupabaseUserClient(auth.accessToken);
  if (!userClient) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Unable to save push subscription right now.',
    };
  }

  const userAgent =
    typeof req.headers['user-agent'] === 'string'
      ? req.headers['user-agent'].slice(0, 250)
      : null;

  const { error: subErr } = await userClient.from('push_subscriptions').upsert(
    {
      user_id: auth.data.user.id,
      endpoint,
      p256dh,
      auth_secret: authSecret,
      user_agent: userAgent,
    },
    { onConflict: 'endpoint' }
  );

  if (subErr) {
    if (isMissingPushTableError(subErr)) {
      return {
        ok: false,
        status: 409,
        code: 'MIGRATION_REQUIRED',
        message:
          'Run migration 014_personalised_categories_and_notifications.sql in Supabase before enabling push notifications.',
      };
    }
    return {
      ok: false,
      status: 503,
      code: 'PUSH_SAVE_FAILED',
      message: 'Could not save your browser push subscription right now.',
    };
  }

  const nextPrefs: NotificationPreferencesPayload = {
    ...parsePreferences(auth.data.profile.notification_preferences),
    push_updates: true,
  };
  await userClient
    .from('profiles')
    .update({ notification_preferences: nextPrefs })
    .eq('id', auth.data.user.id);

  return {
    ok: true,
    data: {
      subscribed: true,
      notification_preferences: nextPrefs,
    },
  };
}

export async function removePushSubscription(req: Request): Promise<
  | {
      ok: true;
      data: {
        subscribed: false;
        notification_preferences: NotificationPreferencesPayload;
      };
    }
  | { ok: false; status: number; code: string; message: string }
> {
  const auth = await verifyAuthenticatedAccount(req);
  if (!auth.ok) return auth;

  const userClient = createSupabaseUserClient(auth.accessToken);
  if (!userClient) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Unable to update push notification settings right now.',
    };
  }

  const body = (req.body ?? {}) as { endpoint?: unknown };
  const endpoint =
    typeof body.endpoint === 'string' ? body.endpoint.trim().slice(0, 1500) : '';

  let deleteQuery = userClient
    .from('push_subscriptions')
    .delete()
    .eq('user_id', auth.data.user.id);

  if (endpoint) {
    deleteQuery = deleteQuery.eq('endpoint', endpoint);
  }

  const { error: delErr } = await deleteQuery;
  if (delErr && !isMissingPushTableError(delErr)) {
    return {
      ok: false,
      status: 503,
      code: 'PUSH_DELETE_FAILED',
      message: 'Could not disable push notifications right now.',
    };
  }

  const nextPrefs: NotificationPreferencesPayload = {
    ...parsePreferences(auth.data.profile.notification_preferences),
    push_updates: false,
  };
  await userClient
    .from('profiles')
    .update({ notification_preferences: nextPrefs })
    .eq('id', auth.data.user.id);

  return {
    ok: true,
    data: {
      subscribed: false,
      notification_preferences: nextPrefs,
    },
  };
}

export async function previewUnsubscribeToken(
  token: string
): Promise<{ valid: boolean; displayName: string | null }> {
  const verified = verifyUnsubscribeToken(token);
  if (!verified.valid) {
    return { valid: false, displayName: null };
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { valid: true, displayName: null };
  }

  const { data } = await admin
    .from('profiles')
    .select('display_name')
    .eq('id', verified.userId)
    .maybeSingle();

  const name =
    data && typeof data.display_name === 'string' && data.display_name.trim()
      ? data.display_name.trim()
      : null;
  return { valid: true, displayName: name };
}

export async function confirmUnsubscribeToken(token: string): Promise<
  | { ok: true; data: { unsubscribed: true; displayName: string | null } }
  | { ok: false; status: number; code: string; message: string }
> {
  const verified = verifyUnsubscribeToken(token);
  if (!verified.valid) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_OR_EXPIRED_TOKEN',
      message:
        'This unsubscribe link is invalid or has expired. You can also manage your alert settings from your account page.',
    };
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return {
      ok: false,
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Notification preference service is temporarily unavailable.',
    };
  }

  const { data: profile, error: fetchErr } = await admin
    .from('profiles')
    .select('display_name, notification_preferences')
    .eq('id', verified.userId)
    .maybeSingle();

  if (fetchErr || !profile) {
    return {
      ok: false,
      status: 404,
      code: 'ACCOUNT_NOT_FOUND',
      message: 'This account could not be found.',
    };
  }

  const nextPrefs: NotificationPreferencesPayload = {
    ...parsePreferences(profile.notification_preferences),
    email_updates: false,
  };

  const { error: updateErr } = await admin
    .from('profiles')
    .update({ notification_preferences: nextPrefs })
    .eq('id', verified.userId);

  if (updateErr) {
    return {
      ok: false,
      status: 503,
      code: 'UNSUBSCRIBE_FAILED',
      message: 'Could not update your email alert setting right now.',
    };
  }

  return {
    ok: true,
    data: {
      unsubscribed: true,
      displayName:
        typeof profile.display_name === 'string' && profile.display_name.trim()
          ? profile.display_name.trim()
          : null,
    },
  };
}

export interface NotificationDispatchSummary {
  skipped: boolean;
  reason?: string;
  emailSent: number;
  pushSent: number;
  emailFailed: number;
  pushFailed: number;
}

/**
 * Dispatches deduplicated Email + Chrome Web Push notifications whenever a
 * non-sample opportunity transitions to `published` (never for drafts).
 */
export async function dispatchPublishedOpportunityNotifications(
  opportunityId: string,
  siteOrigin: string
): Promise<NotificationDispatchSummary> {
  const empty: NotificationDispatchSummary = {
    skipped: true,
    emailSent: 0,
    pushSent: 0,
    emailFailed: 0,
    pushFailed: 0,
  };

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { ...empty, reason: 'ADMIN_CLIENT_UNAVAILABLE' };
  }

  const serviceStatus = getNotificationServiceStatus();
  if (!serviceStatus.emailConfigured && !serviceStatus.pushConfigured) {
    return { ...empty, reason: 'NOTIFICATION_CHANNELS_NOT_CONFIGURED' };
  }

  const { data: oppRow, error: oppErr } = await admin
    .from('opportunities')
    .select(
      'id, slug, title, summary, status, is_sample, deadline_at, deadline_timezone, is_rolling, categories ( name, slug )'
    )
    .eq('id', opportunityId)
    .maybeSingle();

  if (oppErr || !oppRow) {
    return { ...empty, reason: 'OPPORTUNITY_NOT_FOUND' };
  }

  if (oppRow.status !== 'published' || oppRow.is_sample === true) {
    return { ...empty, reason: 'NOT_ELIGIBLE_STATUS' };
  }

  const catObj = Array.isArray(oppRow.categories)
    ? oppRow.categories[0]
    : oppRow.categories;
  const categorySlug =
    catObj && typeof catObj.slug === 'string' ? catObj.slug : '';
  const categoryName =
    catObj && typeof catObj.name === 'string' ? catObj.name : 'Opportunity';

  if (!categorySlug) {
    return { ...empty, reason: 'MISSING_CATEGORY' };
  }

  // Find subscribed users who chose this category
  const { data: matchingProfiles, error: profErr } = await admin
    .from('profiles')
    .select('id, selected_categories, notification_preferences')
    .contains('selected_categories', [categorySlug]);

  if (profErr) {
    return {
      ...empty,
      reason: isMissingPushTableError(profErr)
        ? 'MIGRATION_014_REQUIRED'
        : 'PROFILE_QUERY_FAILED',
    };
  }

  const candidates = (matchingProfiles ?? []) as Array<{
    id: string;
    selected_categories?: string[] | null;
    notification_preferences?: unknown;
  }>;

  if (candidates.length === 0) {
    return {
      skipped: false,
      emailSent: 0,
      pushSent: 0,
      emailFailed: 0,
      pushFailed: 0,
    };
  }

  const oppInput: OpportunityNotificationInput = {
    id: String(oppRow.id),
    slug: String(oppRow.slug),
    title: String(oppRow.title),
    summary: String(oppRow.summary),
    categoryName,
    deadline_at: (oppRow.deadline_at as string | null) ?? null,
    deadline_timezone: (oppRow.deadline_timezone as string | null) ?? null,
    is_rolling: Boolean(oppRow.is_rolling),
  };

  // Lazy configure nodemailer & web-push only when configured
  let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;
  let emailFrom =
    readEnvClean('EMAIL_FROM') ??
    'OpportunityForUs <no-reply@opportunityforus.tech>';

  if (serviceStatus.emailConfigured) {
    const host = readEnvClean('SMTP_HOST')!;
    const port = Number(readEnvClean('SMTP_PORT') ?? '587') || 587;
    const user = readEnvClean('SMTP_USER')!;
    const pass = readEnvClean('SMTP_PASS')!;
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  if (serviceStatus.pushConfigured) {
    const publicKey = readEnvClean('VAPID_PUBLIC_KEY')!;
    const privateKey = readEnvClean('VAPID_PRIVATE_KEY')!;
    const subject =
      readEnvClean('VAPID_SUBJECT') ?? 'mailto:hello.opportunityforus@gmail.com';
    webpush.setVapidDetails(subject, publicKey, privateKey);
  }

  const summary: NotificationDispatchSummary = {
    skipped: false,
    emailSent: 0,
    pushSent: 0,
    emailFailed: 0,
    pushFailed: 0,
  };

  const pushPayload = buildOpportunityPushPayload(oppInput);

  for (const candidate of candidates) {
    const prefs = parsePreferences(candidate.notification_preferences);

    // 1. Email delivery (deduplicated via unique constraint)
    if (transporter && prefs.email_updates) {
      const { error: claimErr } = await admin
        .from('notification_deliveries')
        .insert({
          opportunity_id: oppInput.id,
          user_id: candidate.id,
          channel: 'email',
          status: 'sent',
        });

      if (!claimErr) {
        try {
          const { data: userLookup } = await admin.auth.admin.getUserById(
            candidate.id
          );
          const recipientEmail = userLookup?.user?.email?.trim();
          const confirmed = Boolean(userLookup?.user?.email_confirmed_at);

          if (!recipientEmail || !confirmed) {
            await admin
              .from('notification_deliveries')
              .update({
                status: 'skipped',
                error_message: 'Unverified or missing email address',
              })
              .eq('opportunity_id', oppInput.id)
              .eq('user_id', candidate.id)
              .eq('channel', 'email');
          } else {
            const unsubToken = createUnsubscribeToken(candidate.id);
            const emailMsg = buildOpportunityEmailContent(
              oppInput,
              siteOrigin,
              unsubToken
            );
            await transporter.sendMail({
              from: emailFrom,
              to: recipientEmail,
              subject: emailMsg.subject,
              text: emailMsg.text,
              html: emailMsg.html,
            });
            summary.emailSent += 1;
          }
        } catch (err) {
          summary.emailFailed += 1;
          await admin
            .from('notification_deliveries')
            .update({
              status: 'failed',
              error_message:
                err instanceof Error ? err.message.slice(0, 300) : 'SMTP error',
            })
            .eq('opportunity_id', oppInput.id)
            .eq('user_id', candidate.id)
            .eq('channel', 'email');
        }
      }
    }

    // 2. Chrome / Browser Web Push delivery (deduplicated via unique constraint)
    if (serviceStatus.pushConfigured && prefs.push_updates) {
      const { data: subs } = await admin
        .from('push_subscriptions')
        .select('id, endpoint, p256dh, auth_secret')
        .eq('user_id', candidate.id);

      const userSubs = (subs ?? []) as Array<{
        id: string;
        endpoint: string;
        p256dh: string;
        auth_secret: string;
      }>;

      if (userSubs.length > 0) {
        const { error: claimErr } = await admin
          .from('notification_deliveries')
          .insert({
            opportunity_id: oppInput.id,
            user_id: candidate.id,
            channel: 'push',
            status: 'sent',
          });

        if (!claimErr) {
          let anySentForUser = false;
          for (const sub of userSubs) {
            try {
              await webpush.sendNotification(
                {
                  endpoint: sub.endpoint,
                  keys: {
                    p256dh: sub.p256dh,
                    auth: sub.auth_secret,
                  },
                },
                pushPayload,
                { TTL: 86_400 }
              );
              anySentForUser = true;
            } catch (err) {
              const statusCode =
                err && typeof err === 'object' && 'statusCode' in err
                  ? Number((err as { statusCode?: unknown }).statusCode)
                  : 0;
              if (statusCode === 404 || statusCode === 410) {
                await admin
                  .from('push_subscriptions')
                  .delete()
                  .eq('id', sub.id);
              }
            }
          }

          if (anySentForUser) {
            summary.pushSent += 1;
          } else {
            summary.pushFailed += 1;
            await admin
              .from('notification_deliveries')
              .update({
                status: 'failed',
                error_message: 'All browser push endpoints failed',
              })
              .eq('opportunity_id', oppInput.id)
              .eq('user_id', candidate.id)
              .eq('channel', 'push');
          }
        }
      }
    }
  }

  return summary;
}
