import 'dotenv/config';
import assert from 'node:assert/strict';
import {
  canAdminDeleteOwnAccount,
  FRESH_LOGIN_WINDOW_MS,
  isRecentSignIn,
  validateDeleteAccountInput,
} from '../server/accountApi';

function runUnitTests() {
  const fixedNow = Date.parse('2026-12-24T12:00:00.000Z');

  // 1. Fresh sign-in window checks (10 minutes)
  assert.equal(
    isRecentSignIn('2026-12-24T11:58:00.000Z', fixedNow),
    true,
    'Sign-in 2 minutes ago must be accepted as fresh'
  );
  assert.equal(
    isRecentSignIn('2026-12-24T11:50:01.000Z', fixedNow),
    true,
    'Sign-in 9m59s ago must be accepted as fresh'
  );
  assert.equal(
    isRecentSignIn('2026-12-24T11:49:00.000Z', fixedNow),
    false,
    'Sign-in 11 minutes ago must be rejected as stale'
  );
  assert.equal(
    isRecentSignIn(
      new Date(fixedNow - FRESH_LOGIN_WINDOW_MS - 1000).toISOString(),
      fixedNow
    ),
    false
  );
  assert.equal(isRecentSignIn(null, fixedNow), false);
  assert.equal(isRecentSignIn('not-a-date', fixedNow), false);

  // 2. Typed DELETE confirmation validation
  const lower = validateDeleteAccountInput({
    confirmText: 'delete',
    password: 'my-password',
  });
  assert.equal(lower.ok, false);
  if (!lower.ok) {
    assert.equal(lower.code, 'CONFIRMATION_REQUIRED');
  }

  const emptyConfirm = validateDeleteAccountInput({ confirmText: '' });
  assert.equal(emptyConfirm.ok, false);
  if (!emptyConfirm.ok) {
    assert.equal(emptyConfirm.code, 'CONFIRMATION_REQUIRED');
  }

  const trimmedValid = validateDeleteAccountInput({
    confirmText: ' DELETE ',
    password: 'secret-password',
  });
  assert.deepEqual(trimmedValid, {
    ok: true,
    password: 'secret-password',
  });

  const oauthValid = validateDeleteAccountInput({ confirmText: 'DELETE' });
  assert.deepEqual(oauthValid, {
    ok: true,
    password: '',
  });

  // 3. Last-admin guard
  assert.equal(
    canAdminDeleteOwnAccount('user', 0),
    true,
    'Normal users can delete their own account regardless of admin count'
  );
  assert.equal(
    canAdminDeleteOwnAccount('moderator', 0),
    true,
    'Moderators can delete their own account regardless of other admin count'
  );
  assert.equal(
    canAdminDeleteOwnAccount('admin', 0),
    false,
    'The last admin must not be allowed to delete their own account'
  );
  assert.equal(
    canAdminDeleteOwnAccount('admin', 1),
    true,
    'An admin may delete their own account when at least one other admin exists'
  );

  console.log('[PASS] All Part C account export & deletion unit checks passed.');
}

runUnitTests();
