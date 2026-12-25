export type BrowserPushPermission =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

export interface ServerPushConfig {
  configured: boolean;
  publicKey: string | null;
  emailConfigured: boolean;
}

export function isPushSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

export function getBrowserPushPermission(): BrowserPushPermission {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

export async function fetchNotificationServerStatus(): Promise<ServerPushConfig> {
  try {
    const res = await fetch('/api/notifications/push/config');
    if (!res.ok) {
      return { configured: false, publicKey: null, emailConfigured: false };
    }
    const json = (await res.json()) as Partial<ServerPushConfig>;
    return {
      configured: json.configured === true,
      publicKey: typeof json.publicKey === 'string' ? json.publicKey : null,
      emailConfigured: json.emailConfigured === true,
    };
  } catch {
    return { configured: false, publicKey: null, emailConfigured: false };
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function hasActiveBrowserPushSubscription(): Promise<boolean> {
  if (!isPushSupported()) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg) return false;
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

export type PushSubscribeResult =
  | { ok: true; permission: NotificationPermission }
  | {
      ok: false;
      code:
        | 'UNSUPPORTED'
        | 'NOT_CONFIGURED'
        | 'PERMISSION_DENIED'
        | 'PERMISSION_DISMISSED'
        | 'FAILED';
      message: string;
    };

export async function enableBrowserPushNotifications(
  accessToken: string
): Promise<PushSubscribeResult> {
  if (!isPushSupported()) {
    return {
      ok: false,
      code: 'UNSUPPORTED',
      message:
        'Your current browser does not support push notifications. Try Chrome, Edge, or Firefox on desktop or Android.',
    };
  }

  const serverConfig = await fetchNotificationServerStatus();
  if (!serverConfig.configured || !serverConfig.publicKey) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message:
        'Browser push notifications require VAPID keys on the server before subscriptions can be activated.',
    };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission === 'denied') {
    return {
      ok: false,
      code: 'PERMISSION_DENIED',
      message:
        'Notifications are blocked in your browser settings. Please allow notifications for this site in Chrome and try again.',
    };
  }

  if (permission !== 'granted') {
    return {
      ok: false,
      code: 'PERMISSION_DISMISSED',
      message: 'Browser notification permission was dismissed. No alerts were enabled.',
    };
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
    });
    const readyReg = await navigator.serviceWorker.ready;
    const activeReg = readyReg || registration;

    let subscription = await activeReg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await activeReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(serverConfig.publicKey),
      });
    }

    const subJson = subscription.toJSON();
    const res = await fetch('/api/notifications/push/subscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subJson.keys?.p256dh ?? '',
          auth: subJson.keys?.auth ?? '',
        },
      }),
    });

    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        code: 'FAILED',
        message:
          errJson.error || 'Could not save your browser push subscription right now.',
      };
    }

    return { ok: true, permission };
  } catch {
    return {
      ok: false,
      code: 'FAILED',
      message: 'Could not enable browser push notifications right now.',
    };
  }
}

export async function disableBrowserPushNotifications(
  accessToken: string
): Promise<{ ok: boolean; error?: string }> {
  let endpoint = '';
  if (isPushSupported()) {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        endpoint = sub.endpoint;
        await sub.unsubscribe().catch(() => {});
      }
    } catch {
      // Continue server-side cleanup even if browser unsubscribed manually
    }
  }

  try {
    const res = await fetch('/api/notifications/push/subscribe', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ endpoint }),
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        error: errJson.error || 'Could not turn off push notifications right now.',
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Could not turn off push notifications right now.',
    };
  }
}
