import 'dotenv/config';
import assert from 'node:assert/strict';
import {
  checkAndConsumeRateLimit,
  clearAllRateLimits,
  formatWaitTime,
  isTurnstileEnabled,
  RATE_LIMIT_RULES,
  RateLimitScope,
  resetRateLimitKey,
  verifyTurnstileToken,
} from '../server/spamProtection';
import { prepareContactSubmission } from '../server/contactApi';

async function runUnitTests() {
  clearAllRateLimits();
  const baseNow = Date.parse('2026-12-24T12:00:00.000Z');

  // 1. Verify all 5 scopes enforce maxRequests + window expiration + friendly messages
  const scopes: RateLimitScope[] = [
    'signup',
    'login',
    'password_reset',
    'report',
    'contact',
  ];

  for (const scope of scopes) {
    const rule = RATE_LIMIT_RULES[scope];
    const key = `198.51.100.10|${scope}`;

    for (let i = 0; i < rule.maxRequests; i++) {
      const okRes = checkAndConsumeRateLimit(scope, key, baseNow + i * 1000);
      assert.equal(okRes.allowed, true, `${scope} attempt ${i + 1} should succeed`);
    }

    const blocked = checkAndConsumeRateLimit(
      scope,
      key,
      baseNow + rule.maxRequests * 1000
    );
    assert.equal(blocked.allowed, false, `${scope} should block after maxRequests`);
    if (!blocked.allowed) {
      assert.ok(blocked.retryAfterSeconds > 0);
      assert.ok(
        blocked.message.toLowerCase().includes('wait'),
        `${scope} rate-limit message should stay friendly and clear`
      );
      assert.ok(
        !blocked.message.toLowerCase().includes('supabase') &&
          !blocked.message.toLowerCase().includes('turnstile'),
        `${scope} rate-limit message must not expose provider names`
      );
    }

    // Window expires cleanly after 15 minutes
    const afterWindow = checkAndConsumeRateLimit(
      scope,
      key,
      baseNow + rule.windowMs + 2000
    );
    assert.equal(
      afterWindow.allowed,
      true,
      `${scope} should allow requests again after window expires`
    );
  }

  // 2. Login rate limit resets cleanly on successful login
  clearAllRateLimits();
  for (let i = 0; i < RATE_LIMIT_RULES.login.maxRequests; i++) {
    assert.equal(checkAndConsumeRateLimit('login', '198.51.100.20|a@b.com', baseNow).allowed, true);
  }
  assert.equal(checkAndConsumeRateLimit('login', '198.51.100.20|a@b.com', baseNow).allowed, false);
  resetRateLimitKey('login', '198.51.100.20|a@b.com');
  assert.equal(checkAndConsumeRateLimit('login', '198.51.100.20|a@b.com', baseNow).allowed, true);

  // 3. Friendly wait formatting checks
  assert.equal(formatWaitTime(5), 'a few seconds');
  assert.equal(formatWaitTime(45), 'about 45 seconds');
  assert.equal(formatWaitTime(60), 'about 1 minute');
  assert.equal(formatWaitTime(75), 'about 2 minutes');
  assert.equal(formatWaitTime(620), 'about 11 minutes');

  // 4. Contact submission validation & mailto building
  const badContact = prepareContactSubmission({
    name: 'Amina',
    email: 'invalid',
    topic: 'General question',
    message: 'Short',
  });
  assert.equal(badContact.ok, false);

  const okContact = prepareContactSubmission({
    name: 'Amina Bello',
    email: 'amina@example.com',
    topic: 'Listing correction',
    message: 'Please update the closing date on this fellowship listing.',
  });
  assert.equal(okContact.ok, true);
  if (okContact.ok) {
    assert.ok(okContact.data.mailtoUrl.startsWith('mailto:hello.opportunityforus@gmail.com?'));
    assert.ok(okContact.data.formattedMessage.includes('Topic: Listing correction'));
  }

  // 5. Turnstile verification checks (both unconfigured fallback and configured enforcement)
  const prevSite = process.env.VITE_TURNSTILE_SITE_KEY;
  const prevSecret = process.env.TURNSTILE_SECRET_KEY;
  const originalFetch = globalThis.fetch;

  try {
    delete process.env.VITE_TURNSTILE_SITE_KEY;
    delete process.env.TURNSTILE_SECRET_KEY;
    assert.equal(isTurnstileEnabled(), false);
    const skipped = await verifyTurnstileToken('', '198.51.100.1');
    assert.equal(skipped.ok, true, 'Unconfigured Turnstile must allow preview usage');

    // Configure keys and verify missing token is rejected
    process.env.VITE_TURNSTILE_SITE_KEY = '0x4AAAAAAATestSiteKey';
    process.env.TURNSTILE_SECRET_KEY = '0x4AAAAAAATestSecretKey';
    assert.equal(isTurnstileEnabled(), true);

    const missing = await verifyTurnstileToken('', '198.51.100.1');
    assert.equal(missing.ok, false);
    if (!missing.ok) {
      assert.equal(missing.code, 'HUMAN_CHECK_REQUIRED');
    }

    // Mock Cloudflare siteverify success & failure responses
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
    const valid = await verifyTurnstileToken('valid-token', '198.51.100.1');
    assert.equal(valid.ok, true);

    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({ success: false, 'error-codes': ['invalid-input-response'] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;
    const rejected = await verifyTurnstileToken('bad-token', '198.51.100.1');
    assert.equal(rejected.ok, false);
    if (!rejected.ok) {
      assert.equal(rejected.code, 'HUMAN_CHECK_FAILED');
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (prevSite === undefined) delete process.env.VITE_TURNSTILE_SITE_KEY;
    else process.env.VITE_TURNSTILE_SITE_KEY = prevSite;
    if (prevSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = prevSecret;
  }

  clearAllRateLimits();
  console.log('[PASS] All Part D rate-limit, contact, and Turnstile unit checks passed.');
}

void runUnitTests();
