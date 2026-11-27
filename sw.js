// المثاني — العمل دون إنترنت. يمسح فقط ذاكرته القديمة (rf-) ولا يلمس ذاكرة أي تطبيق آخر على النطاق.
const VERSION = 'rf-cache-v1';
const SHELL = ['./','index.html','manifest.json','core/tokens.css','core/store.js','core/audio.js','core/sheet.js',
  'app/app.css','app/app.js','data/fatiha.json','assets/fonts/cairo.woff2','assets/fonts/amiri-quran-fatiha.woff2',
  'assets/icons/icon-192.png','assets/icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('rf-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // الصوت والتفسير تديرهما الصفحة نفسها
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); } return r;
  }).catch(() => caches.match('index.html'))));
});
