/* TaskFlow – service worker (PWA): cache offline basico + Web Push + contador (badge) no icone. */
'use strict';

const VERSION = 'v2';
const CACHE = 'taskflow-' + VERSION;
const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png'
];
const ICON = '/assets/icons/icon-192.png';
const BADGE_ICON = '/assets/icons/badge-96.png';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // tolerante: um recurso faltando nao pode impedir a instalacao do service worker
      .then((cache) => Promise.all(SHELL.map((url) => cache.add(url).catch(() => undefined))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith('taskflow-')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // API (outro dominio), Google Sign-In, etc.: nunca interceptar nem cachear
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  // Navegacao (SPA): rede primeiro, cai no index.html em cache quando offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
    );
    return;
  }

  // Estaticos (js/css/imagens): usa o cache e atualiza em segundo plano
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});

function setBadge(count) {
  const nav = self.navigator;
  if (!nav) return Promise.resolve();
  try {
    if (count > 0 && nav.setAppBadge) return nav.setAppBadge(count).catch(() => undefined);
    if (count <= 0 && nav.clearAppBadge) return nav.clearAppBadge().catch(() => undefined);
  } catch (e) { /* Badging API indisponivel */ }
  return Promise.resolve();
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'TaskFlow';
  const badge = Number.isFinite(Number(data.badge)) ? Number(data.badge) : 1;

  event.waitUntil((async () => {
    await setBadge(badge);

    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    windows.forEach((c) => c.postMessage({ type: 'PUSH_RECEIVED', badge, tarefaId: data.tarefaId || null }));

    // App aberto e visivel: o proprio dashboard atualiza a lista; evita notificacao duplicada na tela
    // (exceto o push de teste, que sempre aparece para o usuario poder conferir o resultado)
    if (data.tipo !== 'TESTE' && windows.some((c) => c.visibilityState === 'visible')) return;

    await self.registration.showNotification(title, {
      body: data.body || '',
      icon: ICON,
      badge: BADGE_ICON,
      // tag unica: cada lembrete vira uma notificacao propria (o Android conta as ativas no icone)
      tag: 'taskflow-' + (data.tarefaId || 'geral') + '-' + Date.now(),
      timestamp: Date.now(),
      vibrate: [120, 60, 120],
      data: { url: data.url || '/usuario/dashboard', tarefaId: data.tarefaId || null }
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || '/usuario/dashboard';

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client && !client.url.endsWith(target)) {
          try { await client.navigate(target); } catch (e) { /* ignora */ }
        }
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SET_BADGE') event.waitUntil(setBadge(Number(msg.count) || 0));
  if (msg.type === 'SKIP_WAITING') self.skipWaiting();
});
