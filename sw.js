// Origins offline service worker. Holds the pages, the tree, the fonts and the transcript, so everything
// but the recording works with no signal after one visit. The version in CACHE is set by tools/build.py
// from the files themselves. Every app on this address shares one origin: only ever delete "origins-" caches.
const CACHE = 'origins-55ae21fe7e';
const PRE = [
 "./",
 "index.html",
 "manifest.json",
 "assets/icon-192.png",
 "assets/icon-512.png",
 "assets/apple-touch-icon.png",
 "assets/words/hali.json?v=90f3998b",
 "assets/words/heather.json?v=1a67a21c",
 "assets/fonts/alegreya-sans-bold.woff2?v=1a2f3006",
 "assets/fonts/alegreya-sans.woff2?v=624ea7e8",
 "assets/fonts/kalam.woff2?v=257f0129",
 "assets/fonts/source-code-pro.woff2?v=8b774aaa",
 "assets/fonts/source-sans-3.woff2?v=19143dca",
 "assets/fonts/vollkorn-italic.woff2?v=6fb26f22",
 "assets/fonts/vollkorn.woff2?v=9378262a",
 "assets/notes/page-1.webp?v=8f7eb09f",
 "assets/notes/page-2.webp?v=8f7eb09f",
 "assets/notes/page-3.webp?v=8f7eb09f",
 "assets/notes/page-4.webp?v=8f7eb09f",
 "assets/notes/page-5.webp?v=8f7eb09f",
 "assets/notes/page-6.webp?v=8f7eb09f",
 "assets/tree/days.js?v=9ebfde90",
 "assets/tree/days.webp?v=86087f8c",
 "assets/tree/three.module.min.js",
 "assets/tree/tree.js?v=90ecff61",
 "assets/tree/tree.webp?v=47643bff"
];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => Promise.all(PRE.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('origins-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/audio/') || e.request.headers.has('range')) return;   // the recording always streams
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((k) => k.put('index.html', c)); } return r; }).catch(() => caches.open(CACHE).then((k) => k.match('index.html')))); return; }
  e.respondWith(caches.open(CACHE).then((k) => k.match(e.request).then((m) => m || fetch(e.request).then((r) => { if (r.ok) k.put(e.request, r.clone()); return r; }))));
});
