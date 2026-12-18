// build-offline.mjs prepends VERSION and FILES from the finished web build.
const scope = self.registration.scope;
const prefix = 'meow-house:' + new URL(scope).pathname + ':';
const nameForBuild = prefix + VERSION;
const files = new Map(FILES.map(([path, hash]) => [new URL(path, scope).href, hash]));
const home = new URL('index.html', scope).href;

async function verified(response, hash) {
  if (!response?.ok || response.redirected || response.status !== 200) return false;
  const data = await response.clone().arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('') === hash;
}

async function download(url, hash) {
  // Reuse the initial page load. Bypass stale HTTP and CDN entries on a retry.
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const target = attempt ? url + '?v=' + hash : url;
      const response = await fetch(target, {
        cache: attempt ? 'reload' : 'force-cache', signal: controller.signal,
      });
      if (await verified(response, hash)) return response;
    } catch (e) {
      if (attempt) throw e;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Offline file mismatch: ' + url);
}

async function fillCache() {
  const cache = await caches.open(nameForBuild);
  const pending = [...files];
  let completed = 0;
  async function load() {
    while (pending.length) {
      const [url, hash] = pending.shift();
      const found = await cache.match(url, { ignoreVary: true });
      if (!found) await cache.put(url, await download(url, hash));
      completed++;
      if (completed % 10 === 0 || completed === files.size) {
        const clients = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
        for (const client of clients) if (client.url.startsWith(scope)) {
          client.postMessage({ type: 'meow-progress', completed, total: files.size });
        }
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, load));
}

// A failed install leaves the previous worker serving its complete version.
// The next attempt resumes the same content-addressed cache.
self.addEventListener('install', event => event.waitUntil(fillCache()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  await self.clients.claim();
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== nameForBuild).map(key => caches.delete(key)));
})()));

self.addEventListener('message', event => {
  if (event.data === 'meow-check') {
    event.waitUntil((async () => {
      const cache = await caches.open(nameForBuild);
      const keys = new Set((await cache.keys()).map(req => req.url));
      if ([...files.keys()].some(url => !keys.has(url))) await fillCache();
      event.ports[0].postMessage(true);
    })().catch(() => event.ports[0].postMessage(false)));
  }
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  const key = url.href === scope ? home : url.href;
  if (!files.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(nameForBuild);
    const hit = await cache.match(key, { ignoreVary: true });
    if (hit) return hit;
    const fresh = await download(key, files.get(key));
    await cache.put(key, fresh.clone());
    return fresh;
  })());
});
