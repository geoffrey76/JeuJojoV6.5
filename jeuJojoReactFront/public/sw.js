// Service worker : il ne sert qu'à recevoir les notifications de la question du jour,
// même quand le site est fermé. Il ne met rien en cache, donc il ne peut jamais servir une ancienne version du site.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (error) {
    data = { body: event.data ? event.data.text() : '' };
  }
  // Chaque notification reçue doit être affichée (obligatoire sur iPhone)
  event.waitUntil(
    self.registration.showNotification(data.title || 'Question du jour', {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      tag: data.tag, // une notification du même jour remplace la précédente au lieu de s'ajouter
      renotify: true, // et elle sonne / s'affiche de nouveau, au lieu de remplacer l'ancienne en silence
      data: { url: data.url || '/questionDuJour' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // On n'ouvre que des pages de ce site
  let target = new URL('/questionDuJour', self.location.origin);
  try {
    const requested = new URL((event.notification.data && event.notification.data.url) || '/questionDuJour', self.location.origin);
    if (requested.origin === self.location.origin) target = requested;
  } catch (error) {
    // adresse illisible : on garde la page par défaut
  }
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          if ('navigate' in client) client.navigate(target.href);
          return client.focus();
        }
      }
      return self.clients.openWindow(target.href);
    }),
  );
});
