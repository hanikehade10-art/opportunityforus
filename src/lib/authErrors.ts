/**
 * Maps authentication failures into plain-language messages.
 * Never exposes provider names, stack traces, database identifiers, or internal codes.
 */
export function toFriendlyAuthError(error: unknown, fallback?: string): string {
  const raw =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message?: unknown }).message ?? '')
          : '';

  const msg = raw.toLowerCase();

  if (
    msg.includes('already registered') ||
    msg.includes('already exists') ||
    msg.includes('user_already_exists') ||
    msg.includes('email_exists')
  ) {
    return 'An account with this email address already exists. Try logging in or resetting your password instead.';
  }

  if (
    msg.includes('invalid login credentials') ||
    msg.includes('invalid_credentials') ||
    msg.includes('invalid email or password')
  ) {
    return 'The email address or password you entered does not match an account. Please check and try again.';
  }

  if (
    msg.includes('email not confirmed') ||
    msg.includes('email_not_confirmed')
  ) {
    return 'Please verify your email address first using the link sent to your inbox before logging in.';
  }

  if (
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('over_email_send_rate_limit') ||
    msg.includes('429')
  ) {
    return 'Too many attempts in a short time. Please wait a couple of minutes before trying again.';
  }

  if (
    msg.includes('weak password') ||
    msg.includes('password should be') ||
    msg.includes('weak_password')
  ) {
    return 'Please choose a stronger password with at least 8 characters.';
  }

  if (
    msg.includes('same_password') ||
    msg.includes('different from the old password')
  ) {
    return 'Your new password must be different from your previous password.';
  }

  if (
    msg.includes('otp_expired') ||
    msg.includes('expired') ||
    msg.includes('invalid link') ||
    msg.includes('token has expired') ||
    msg.includes('flow_state_not_found') ||
    msg.includes('code verifier')
  ) {
    return 'This link has expired or has already been used. Please request a fresh verification or password reset link.';
  }

  if (
    msg.includes('session_not_found') ||
    msg.includes('refresh_token') ||
    msg.includes('jwt') ||
    msg.includes('unauthorized')
  ) {
    return 'Your session has expired. Please log in again to continue.';
  }

  if (
    msg.includes('invalid email') ||
    msg.includes('unable to validate email')
  ) {
    return 'Please enter a valid email address.';
  }

  if (
    msg.includes('access_denied') ||
    msg.includes('cancelled') ||
    msg.includes('canceled')
  ) {
    return 'Sign-in was cancelled before finishing. You can try again anytime.';
  }

  if (
    msg.includes('provider is not enabled') ||
    msg.includes('unsupported provider') ||
    msg.includes('oauth')
  ) {
    return 'That sign-in option is not available right now. Please try another option or use your email and password.';
  }

  if (
    msg.includes('email not provided') ||
    msg.includes('error getting user email')
  ) {
    return 'We could not read a verified email address from that account. Please make sure your email is verified there or register with email and password.';
  }

  if (msg.includes('signup is disabled')) {
    return 'New account registration is temporarily unavailable. Please try again shortly.';
  }

  if (msg.includes('network') || msg.includes('failed to fetch')) {
    return 'We could not connect right now. Please check your internet connection and try again.';
  }

  return (
    fallback ??
    'We could not complete your request right now. Please check your details and try again.'
  );
}
