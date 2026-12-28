/*
 * Service worker for the hosted web version. The build fills in the file list and the version, so every release
 * gets its own cache and old ones are removed.
 */
const PREFIX = 'jcbkikhudai-';
const CACHE = `${PREFIX}__VERSION__`;
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  const download = async () => {
    const cache = await caches.open(CACHE);
    // Skips the browser's own cache, which may still hold the start page of the release before this one.
    await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
    await self.skipWaiting();
  };
  event.waitUntil(download());
});

self.addEventListener('activate', (event) => {
  const cleanUp = async () => {
    const names = await caches.keys();
    const old = names.filter((name) => name.startsWith(PREFIX) && name !== CACHE);
    await Promise.all(old.map((name) => caches.delete(name)));
    await self.clients.claim();
  };
  event.waitUntil(cleanUp());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // The files never depend on request headers, so a "Vary" header must not hide the saved copy.
  const options = { ignoreSearch: true, ignoreVary: true };
  const answer = async () => (await caches.match(request, options)) ?? fetch(request);
  event.respondWith(answer());
});
