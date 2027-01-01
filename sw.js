/* Simple Sky Planner — Lightweight Offline Service Worker */
const CACHE_NAME = 'ssp-v7';

const APP_SHELL = [
    './',
    './index.html',
    './horizon_mapper.html',
    './manifest.json?v=4',
    './css/styles.css',
    './js/i18n.js',
    './js/catalog.js',
    './js/astro.js',
    './js/charts.js',
    './js/starfield.js',
    './js/app.js',
    './icon-192.png?v=4',
    './icon-512.png?v=4',
    './icon-192-maskable.png?v=4',
    './icon-512-maskable.png?v=4',
    './apple-touch-icon.png?v=4'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(APP_SHELL).catch(() => {});
        }).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys.filter((k) => k.startsWith('ssp-') && k !== CACHE_NAME)
                    .map((k) => caches.delete(k))
            )
        ).then(() => self.clients.claim())
    );
});

async function networkFirst(request) {
    const cache = await caches.open(CACHE_NAME);
    try {
        const response = await fetch(request);
        if (response && (response.ok || response.type === 'opaque')) {
            try {
                await cache.put(request, response.clone());
            } catch (e) {}
        }
        return response;
    } catch (e) {
        const cached = await cache.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
            const fallback = await cache.match('./index.html');
            if (fallback) return fallback;
        }
        throw e;
    }
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    const fetchPromise = fetch(request).then((response) => {
        if (response && (response.ok || response.type === 'opaque')) {
            try {
                cache.put(request, response.clone()).catch(() => {});
            } catch (e) {}
        }
        return response;
    }).catch(() => cached);
    return cached || fetchPromise;
}

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    let url;
    try {
        url = new URL(req.url);
    } catch (e) {
        return;
    }

    const isSameOrigin = url.origin === self.location.origin;
    const isNetworkFirstHost =
        url.hostname === 'api.open-meteo.com' ||
        url.hostname === 'alasky.cds.unistra.fr';
    const isCdnHost =
        url.hostname === 'cdn.tailwindcss.com' ||
        url.hostname === 'cdn.jsdelivr.net' ||
        url.hostname === 'fonts.googleapis.com' ||
        url.hostname === 'fonts.gstatic.com';

    if (isSameOrigin || isNetworkFirstHost) {
        event.respondWith(networkFirst(req));
    } else if (isCdnHost) {
        event.respondWith(staleWhileRevalidate(req));
    }
});
