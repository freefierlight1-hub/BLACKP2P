const CACHE_NAME = 'daman-p2p-v1.6.3';
const ASSETS = [
    './',
    './index.html',
    './kyc.html',
    './style.css',
    './script.js',
    './pay-logos.js',
    './manifest.json',
    'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css',
    'https://cdn.jsdelivr.net/npm/sweetalert2@11',
    'https://cdn.tailwindcss.com'
];

self.addEventListener('install', (e) => {
    self.skipWaiting();
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return Promise.allSettled(ASSETS.map(a => cache.add(a)));
        })
    );
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.map((key) => {
                    if (key !== CACHE_NAME) return caches.delete(key);
                })
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    // لا نخزن طلبات Firebase أو API في الكاش
    if (e.request.url.includes('firebaseio.com') || e.request.url.includes('workers.dev') || e.request.url.includes('imgbb.com')) {
        return;
    }
    if (e.request.method !== 'GET') return;
    const u = new URL(e.request.url);
    if (u.origin === location.origin && /\.(js|css|html)$|\/$/.test(u.pathname)) {
        e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE_NAME).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
        return;
    }
    e.respondWith(
        caches.match(e.request).then((res) => {
            return res || fetch(e.request).catch(() => {
                if (e.request.mode === 'navigate') {
                    return caches.match('./index.html');
                }
            });
        })
    );
});
