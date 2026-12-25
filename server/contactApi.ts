export const CONTACT_INBOX_EMAIL = 'hello.opportunityforus@gmail.com';

export const ALLOWED_CONTACT_TOPICS = new Set([
  'General question',
  'Listing correction',
  'Report an issue',
  'Organisation submission',
  'Partnership',
]);

export type ContactSubmissionResult =
  | {
      ok: true;
      data: {
        mailtoUrl: string;
        formattedMessage: string;
      };
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
    };

export function prepareContactSubmission(rawBody: unknown): ContactSubmissionResult {
  const body = (rawBody ?? {}) as {
    name?: unknown;
    email?: unknown;
    topic?: unknown;
    message?: unknown;
  };

  const cleanName =
    typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
  const cleanEmail =
    typeof body.email === 'string' ? body.email.trim().slice(0, 254) : '';
  const rawTopic =
    typeof body.topic === 'string' ? body.topic.trim() : 'General question';
  const topic = ALLOWED_CONTACT_TOPICS.has(rawTopic)
    ? rawTopic
    : 'General question';
  const cleanMessage =
    typeof body.message === 'string' ? body.message.trim().slice(0, 3000) : '';

  if (!cleanName) {
    return {
      ok: false,
      status: 400,
      code: 'MISSING_NAME',
      message: 'Please enter your name so we know how to address you.',
    };
  }

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_EMAIL',
      message: 'Please enter a valid email address so we can reply.',
    };
  }

  if (cleanMessage.length < 10) {
    return {
      ok: false,
      status: 400,
      code: 'MESSAGE_TOO_SHORT',
      message: 'Please write a short message (at least 10 characters).',
    };
  }

  const formattedMessage = [
    `Topic: ${topic}`,
    `Name: ${cleanName}`,
    `Reply email: ${cleanEmail}`,
    '',
    cleanMessage,
  ].join('\n');

  const subject = `[OpportunityForUs] ${topic} — ${cleanName}`;
  const mailtoUrl = `mailto:${CONTACT_INBOX_EMAIL}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(formattedMessage)}`;

  return {
    ok: true,
    data: {
      mailtoUrl,
      formattedMessage,
    },
  };
}
