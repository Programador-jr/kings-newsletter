// Service worker da King's Newsletter (PWA).
//
// Rede primeiro para páginas, CSS, JS e dados: o site continua sempre atualizado
// (as URLs não levam query de versão) e a cópia salva só entra sem conexão.
// Fontes e imagens de /assets usam a cópia salva primeiro, porque raramente mudam.
// API, painel e as extensões (Legis, Sports, Economy, Finance) passam direto pela rede.
//
// Troque CACHE_VERSION quando mudar a lista de PRECACHE ou a estratégia.
const CACHE_VERSION = 'kn-v5';
const PAGES_CACHE = `${CACHE_VERSION}-pages`;
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const OFFLINE_URL = '/offline.html';
const PRECACHE = [
  OFFLINE_URL,
  '/assets/icons/kn-crown-192.png',
  '/favicon.ico'
];
const BYPASS = /^\/(api|admin|legis|sports|economy|finance|radar|_next|brand|scripts|fotos|assets\/style\.css|assets\/ilhas|fonts\/atkinson-hyperlegible-next-)(\/|$|\.)/;
const CACHE_FIRST = /^\/(fonts|assets)\//;
const MAX_PAGES = 40;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => !key.startsWith(CACHE_VERSION))
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

const trimCache = async (name, limit) => {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - limit)).map(key => cache.delete(key)));
};

const networkFirst = async (request, cacheName) => {
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') {
      const cache = await caches.open(cacheName);
      await cache.put(request, response.clone());
      if (cacheName === PAGES_CACHE) trimCache(PAGES_CACHE, MAX_PAGES);
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request, { ignoreSearch: request.mode !== 'navigate' });
    if (cached) return cached;
    if (request.mode === 'navigate') return caches.match(OFFLINE_URL);
    throw error;
  }
};

const cacheFirst = async request => {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') {
    const cache = await caches.open(STATIC_CACHE);
    await cache.put(request, response.clone());
  }
  return response;
};

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || BYPASS.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, PAGES_CACHE));
  } else if (CACHE_FIRST.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(networkFirst(request, STATIC_CACHE));
  }
});
