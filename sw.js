// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The offline helper (a "service worker"): keeps a copy of the game in the
// browser, so it opens at once next time and plays with no internet (online
// play still needs it). Only this site's own files are kept, nothing else.
// The page always checks for a newer version first when there is internet,
// so an update shows up on the next visit; the old copy is then removed.
// `npm run build` fills in VERSION (from the files' contents) and FILES.
'use strict';

const VERSION = '01c79a4cca';
const FILES = ["./","index.html","manifest.json","icon.svg","css/style.css?v=06ea8facc5","js/game.js?v=2356534a1a"];
const CACHE = `anirumble-${VERSION}`;

// Installing: keep the game's files.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

// A new version took over: remove the old copies.
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith('anirumble-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

// The page asks for a file: the page itself from the internet first (for
// updates), the rest from the kept copy first (their names change when they do).
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return; // other sites: never touched
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request)
      .then((response) => keep(request, response))
      .catch(() => caches.match(request, { ignoreSearch: true }).then((r) => r || caches.match('./'))));
    return;
  }
  event.respondWith(caches.match(request).then((kept) => kept || fetch(request).then((response) => keep(request, response))));
});

// Keeps a good answer from this site (the 3D and online libraries the first time they are used).
function keep(request, response) {
  if (response.ok && response.type === 'basic') {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}
