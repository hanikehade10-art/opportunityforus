/* OpportunityForUs (OFU) Service Worker — Web Push Notifications */

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    const text = event.data ? event.data.text() : '';
    payload = { body: text };
  }

  const title = typeof payload.title === 'string' && payload.title.trim()
    ? payload.title.trim()
    : 'New opportunity on OpportunityForUs';

  const body = typeof payload.body === 'string' && payload.body.trim()
    ? payload.body.trim()
    : 'A newly published opportunity matches your selected categories.';

  const targetUrl = typeof payload.url === 'string' && payload.url.startsWith('/')
    ? payload.url
    : '/explore';

  const tag = typeof payload.tag === 'string' && payload.tag.trim()
    ? payload.tag.trim()
    : 'ofu-opportunity-alert';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/og-share.png',
      badge: '/og-share.png',
      tag,
      renotify: false,
      data: { url: targetUrl },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl = event.notification && event.notification.data && event.notification.data.url
    ? String(event.notification.data.url)
    : '/explore';

  const destination = new URL(rawUrl, self.location.origin);
  if (destination.origin !== self.location.origin) {
    return;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          return client.navigate(destination.href).then((navigated) => {
            return (navigated || client).focus();
          });
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(destination.href);
      }
      return undefined;
    })
  );
});
