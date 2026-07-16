const CACHE_VERSION = 'v4'
const STATIC_CACHE = `sleepify-static-${CACHE_VERSION}`
const RUNTIME_CACHE = `sleepify-runtime-${CACHE_VERSION}`
const RUNTIME_MAX_ENTRIES = 80

const IMMUTABLE_PATH_PREFIXES = ['/_next/static/']
const STATIC_PATH_PREFIXES = ['/assets/', '/_next/image']
const STATIC_EXTENSIONS = [
    '.png',
    '.jpg',
    '.jpeg',
    '.svg',
    '.webp',
    '.ico',
    '.css',
    '.js',
    '.woff2',
    '.webmanifest',
]

const PRECACHE_URLS = [
    '/site.webmanifest',
    '/favicon.ico',
    '/favicon-16x16.png',
    '/favicon-32x32.png',
    '/apple-touch-icon.png',
    '/android-chrome-192x192.png',
    '/android-chrome-512x512.png',
]
const PRECACHE_URL_SET = new Set(PRECACHE_URLS)

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(STATIC_CACHE)
            .then((cache) => cache.addAll(PRECACHE_URLS))
            .then(() => self.skipWaiting())
    )
})

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== STATIC_CACHE && key !== RUNTIME_CACHE)
                        .map((key) => caches.delete(key))
                )
            )
            .then(() => self.clients.claim())
    )
})

self.addEventListener('fetch', (event) => {
    const { request } = event

    if (request.method !== 'GET') {
        return
    }

    const url = new URL(request.url)

    if (url.origin !== self.location.origin) {
        return
    }

    if (url.pathname.startsWith('/v1/') || url.pathname === '/sw.js') {
        return
    }

    if (request.headers.get('RSC') === '1' || url.searchParams.has('_rsc')) {
        return
    }

    if (request.mode === 'navigate') {
        event.respondWith(networkFirstNavigate(event, request))
        return
    }

    if (isImmutableAsset(url.pathname)) {
        event.respondWith(cacheFirst(event, request))
        return
    }

    if (PRECACHE_URL_SET.has(url.pathname)) {
        event.respondWith(staleWhileRevalidate(event, request, STATIC_CACHE))
        return
    }

    if (isStaticAsset(url.pathname)) {
        event.respondWith(staleWhileRevalidate(event, request, RUNTIME_CACHE))
    }
})

function isCacheableResponse(response) {
    return Boolean(
        response && response.status === 200 && response.type === 'basic' && !response.redirected
    )
}

async function networkFirstNavigate(event, request) {
    const cache = await caches.open(RUNTIME_CACHE)
    const url = new URL(request.url)

    try {
        const response = await fetch(request)
        if (isCacheableResponse(response) && url.pathname !== '/sign') {
            event.waitUntil(
                cache
                    .put(request, response.clone())
                    .then(() => trimCache(RUNTIME_CACHE, RUNTIME_MAX_ENTRIES))
            )
        }
        return response
    } catch {
        const cached = await cache.match(request)
        if (cached) {
            return cached
        }

        const fallback = await cache.match('/')
        if (fallback) {
            return fallback
        }

        return new Response('当前处于离线状态，请检查网络连接后重试。', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
    }
}

async function cacheFirst(event, request) {
    const cache = await caches.open(RUNTIME_CACHE)
    const cached = await cache.match(request)
    if (cached) {
        return cached
    }

    try {
        const response = await fetch(request)
        if (isCacheableResponse(response)) {
            event.waitUntil(
                cache
                    .put(request, response.clone())
                    .then(() => trimCache(RUNTIME_CACHE, RUNTIME_MAX_ENTRIES))
            )
        }
        return response
    } catch {
        return Response.error()
    }
}

async function staleWhileRevalidate(event, request, cacheName) {
    const cache = await caches.open(cacheName)
    const cached = (await cache.match(request)) ?? (await caches.match(request))

    const networkPromise = fetch(request)
        .then((response) => {
            if (isCacheableResponse(response)) {
                event.waitUntil(
                    cache.put(request, response.clone()).then(() => {
                        if (cacheName === RUNTIME_CACHE) {
                            return trimCache(RUNTIME_CACHE, RUNTIME_MAX_ENTRIES)
                        }
                    })
                )
            }
            return response
        })
        .catch(() => null)

    event.waitUntil(networkPromise)

    if (cached) {
        return cached
    }

    const networkResponse = await networkPromise
    if (networkResponse) {
        return networkResponse
    }

    return Response.error()
}

function isImmutableAsset(pathname) {
    return IMMUTABLE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

function isStaticAsset(pathname) {
    if (STATIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
        return true
    }

    return STATIC_EXTENSIONS.some((ext) => pathname.endsWith(ext))
}

async function trimCache(cacheName, maxEntries) {
    const cache = await caches.open(cacheName)
    const keys = await cache.keys()

    if (keys.length <= maxEntries) {
        return
    }

    const excessCount = keys.length - maxEntries
    await Promise.all(keys.slice(0, excessCount).map((key) => cache.delete(key)))
}
