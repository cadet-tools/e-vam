'use strict';
const scope = self.registration.scope;
const stateUrl = new URL('__evam_device_state', scope);
const cacheName = 'evam-device-state:' + scope;
const messages = {notifications: 'E-VAM ir jauns paziņojums.', chat: 'E-VAM ir jauna čata ziņa.', test: 'E-VAM Web Push darbojas.'};

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let payload;
    try { payload = event.data?.json(); } catch { return; }
    if (!payload || !Object.prototype.hasOwnProperty.call(messages, payload.kind)) return;
    const state = await (await caches.open(cacheName)).match(stateUrl);
    if (!state) return;
    const saved = await state.json();
    if (!saved.active || String(saved.account) !== String(payload.account)) return;
    await self.registration.showNotification('E-VAM', {
      body: messages[payload.kind], icon: new URL('icon-192.png', scope).href,
      tag: String(payload.tag || payload.kind), data: {kind: payload.kind}
    });
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const kind = event.notification.data?.kind === 'chat' ? 'chat' : 'notifications';
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    const target = new URL(scope);
    const app = windows.find(client => {
      const url = new URL(client.url);
      return url.origin === target.origin && (url.pathname === target.pathname || url.pathname === target.pathname+'index.html');
    });
    if (app) {
      app.postMessage({type: 'evam-device-notice', kind});
      await app.focus();
    } else {
      target.searchParams.set('deviceNotice', kind);
      await self.clients.openWindow(target.href);
    }
  })());
});
