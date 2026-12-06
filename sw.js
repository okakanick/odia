/* odia · service worker
   cache-first: depois do primeiro acesso, tudo abre sem internet.
   pra publicar uma correção, troque o número da versão abaixo (odia-v10 → odia-v11).
   quem já instalou recebe a versão nova sozinho: o app confere ao abrir e
   recarrega na hora (ou na próxima vez que voltar pra ele, se você já estiver mexendo). */

const CACHE = 'odia-v10';

const CORE = [
  './',
  './index.html',
  './app.js',
  './style.css',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];
const FONT = './fonts/orbit.woff2';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })));
    // a fonte entra junto; se o arquivo ainda não estiver no site, o app usa a fonte do sistema
    try { await cache.add(new Request(FONT, { cache: 'reload' })); } catch (e) { /* sem fonte por enquanto */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('odia-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // o app é uma página só (as telas vivem depois do #): abrir o odia sempre devolve o index.html guardado.
  // outras páginas do site (os testes, a licença) vão direto pra rede.
  if (req.mode === 'navigate') {
    const scope = new URL(self.registration.scope).pathname;
    if (url.pathname !== scope && url.pathname !== scope + 'index.html') return;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = (await cache.match('./index.html')) || (await cache.match('./'));
      if (hit) return hit;
      return fetch(req);
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    } catch (e) {
      return new Response('', { status: 504, statusText: 'offline' });
    }
  })());
});
