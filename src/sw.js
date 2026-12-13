/* Service worker do TaskFlow Portal (PWA).
 * - Cache do "shell" para abrir offline e instalar como app.
 * - Recebe Web Push (alertas de prazo D-1 gerados pela IA) e mostra a notificação.
 * - Atualiza o número (badge) no ícone do app quando o navegador suporta.
 * Chamadas à API (outra origem) nunca passam pelo cache. */
const VERSION = 'v1';
const CACHE = 'taskflow-' + VERSION;
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/assets/icons/icon-192.png', '/assets/icons/icon-512.png'];
const MAX_ENTRIES = 80;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(SHELL.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('taskflow-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_ENTRIES; i++) {
    await cache.delete(keys[i]);
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname === '/sw.js') return;

  // Navegação (SPA): rede primeiro, com o index.html em cache como fallback offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('/index.html', copy));
          return res;
        })
        .catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
    );
    return;
  }

  // Arquivos estáticos: devolve do cache e atualiza em segundo plano.
  const estatico = ['script', 'style', 'font', 'image'].includes(req.destination) ||
    url.pathname.startsWith('/assets/') || url.pathname === '/manifest.webmanifest';
  if (!estatico) return;

  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then((cached) => {
        const rede = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              cache.put(req, res.clone()).then(() => trim(cache));
            }
            return res;
          })
          .catch(() => cached);
        return cached || rede;
      })
    )
  );
});

function definirBadge(valor) {
  const nav = self.navigator;
  if (!nav || typeof valor !== 'number') return Promise.resolve();
  try {
    if (valor > 0 && 'setAppBadge' in nav) return nav.setAppBadge(valor).catch(() => {});
    if (valor <= 0 && 'clearAppBadge' in nav) return nav.clearAppBadge().catch(() => {});
  } catch (e) { /* sem suporte */ }
  return Promise.resolve();
}

self.addEventListener('push', (event) => {
  let dados = {};
  try {
    dados = event.data ? event.data.json() : {};
  } catch (e) {
    dados = { body: event.data ? event.data.text() : '' };
  }
  const titulo = dados.title || 'TaskFlow Portal';
  const opcoes = {
    body: dados.body || '',
    icon: '/assets/icons/icon-192.png',
    badge: '/assets/icons/badge-96.png',
    vibrate: [120, 60, 120],
    data: { url: dados.url || '/', tarefaId: dados.tarefaId || null }
  };
  if (dados.tag) {
    opcoes.tag = dados.tag;
    opcoes.renotify = true;
  }
  event.waitUntil(Promise.all([
    self.registration.showNotification(titulo, opcoes),
    definirBadge(dados.badge)
  ]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const alvo = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      for (const janela of janelas) {
        if ('focus' in janela) {
          janela.postMessage({ type: 'atualizar-notificacoes' });
          return janela.focus();
        }
      }
      return self.clients.openWindow ? self.clients.openWindow(alvo) : undefined;
    })
  );
});
