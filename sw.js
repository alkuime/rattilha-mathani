// عامل الخدمة للمثاني 3.0: الواجهة والبيانات تعمل دون إنترنت، والصوت والخطوط تُحفظ عند أول استعمال
const SHELL = 'mt3-shell-3.1.0', RUNTIME = 'mt3-runtime-v1';
const FILES = ['./', 'index.html', 'manifest.json', 'css/app.css', 'js/app.js', 'js/audio.js', 'js/studio.js',
  'data/fatiha.json', 'audio/syllables/hamza/index.json', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png'];
const RUNTIME_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'api.quran.com', 'verses.quran.com', 'audio.qurancdn.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(FILES.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mt3-shell-') && k !== SHELL || k.startsWith('rf-shell-')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.get('range')) return;
  const url = new URL(req.url);
  if (RUNTIME_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(RUNTIME).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => null);
      return url.hostname === 'api.quran.com' ? ((await net) || hit || Response.error()) : (hit || (await net) || Response.error());
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // ملفات التطبيق: الشبكة أولاً ثم الذاكرة، حتى يصل كل تحديث فوراً
  e.respondWith(fetch(req).then(r => { if (r.ok) caches.open(SHELL).then(c => c.put(req, r.clone())); return r; })
    .catch(() => caches.match(req).then(h => h || caches.match('index.html'))));
});
