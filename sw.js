// Keeps Balance on the phone so it opens at once, with or without internet. Bump VERSION when files change.
const VERSION = 'ledger-3.0.0';
const FILES = ['./', './index.html', './css/app.css', './js/app.js', './js/calc.js', './js/store.js', './js/health.js', './js/training.js', './js/link.js', './js/exercises.js', './js/nutrition.js', './js/weightchart.js', './js/foods.js', './js/foods_more.js', './js/foods_pantry.js', './js/foods_amul.js', './js/foods_restaurant.js', './js/foods_menus.js', './js/foods_official.js', './js/scan.js', './js/icons.js', './js/sfx.js', './manifest.webmanifest', './icons/icon.svg', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];
const PATHS = new Map(FILES.map((f) => [new URL(f, location.href).pathname, f]));
// The background photo and the font never change, so they're kept across versions.
const LOOK = 'balance-look-1';
const LOOK_HOSTS = ['images.unsplash.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

// A new version is only used once every one of its files has arrived. GitHub Pages can hand out a mix of old and new
// files for a few minutes after an update, so the one that carries the version number is checked too.
const get = async (f) => {
  const r = await fetch(`${f}?v=${VERSION}`, { cache: 'no-cache', credentials: 'same-origin' });
  if (!r.ok) throw new Error(`${f}: ${r.status}`);
  return r;
};
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const got = await Promise.all(FILES.map(async (f) => [f, await get(f)]));
    const store = await got.find(([f]) => f === './js/store.js')[1].clone().text();
    if (!store.includes(`'${VERSION.slice(7)}'`)) throw new Error('Not all of the new version is here yet');
    const c = await caches.open(VERSION);
    await Promise.all(got.map(([f, r]) => c.put(f, r)));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== LOOK).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

/** The copy on the phone first; the internet only when there isn't one. */
async function saved(cache, key, load) {
  const c = await caches.open(cache);
  const hit = await c.match(key); if (hit) return hit;
  const r = await load(); if (r.ok) c.put(key, r.clone()).catch(() => {});
  return r;
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin) { const f = PATHS.get(u.pathname); if (f) e.respondWith(saved(VERSION, f, () => get(f))); }
  else if (LOOK_HOSTS.includes(u.hostname)) e.respondWith(saved(LOOK, u.href, () => fetch(u.href, { mode: 'cors', credentials: 'omit' })));
});
