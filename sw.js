var CACHE_NAME = 'jslog-cache-v3';
//Keep the version params in sync with index.html and script.js
var urlsToCache = [
    '/',
    '/index.html',
    '/style.css?ver=9',
    '/darkmode.css?ver=4',
    '/codemirror.js?ver=1',
    '/script.js?ver=17',
    '/manifest.json?ver=2',
    '/favicon.ico',
    '/icon-192.png',
    '/icon-512.png'
];

self.addEventListener('install', function(event) {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(function(cache) {
                //Skip the browser's HTTP cache so stale files aren't stored
                return cache.addAll(urlsToCache.map(function(url) {
                    return new Request(url, { cache: 'reload' });
                }));
            })
            .then(function() {
                return self.skipWaiting();
            })
    );
});

self.addEventListener('activate', function(event) {
    event.waitUntil(
        caches.keys()
            .then(function(names) {
                return Promise.all(names
                    .filter(function(name) { return name !== CACHE_NAME; })
                    .map(function(name) { return caches.delete(name); }));
            })
            .then(function() {
                return self.clients.claim();
            })
    );
});

//Network first so that updates show up right away, falling back to the cache when offline
self.addEventListener('fetch', function(event) {
    var request = event.request;
    var url = new URL(request.url);

    //Leave requests made by the user's code alone
    if(request.method !== 'GET' || url.origin !== self.location.origin) {
        return;
    }

    event.respondWith(
        fetch(request).then(function(response) {
            //Only refresh the files listed above, so shared links don't pile up in the cache
            if(response.ok && urlsToCache.indexOf(url.pathname + url.search) !== -1) {
                var responseToCache = response.clone();
                event.waitUntil(caches.open(CACHE_NAME).then(function(cache) {
                    return cache.put(request, responseToCache);
                }));
            }
            return response;
        }).catch(function(error) {
            //Every page load is the same page, whatever its url params are
            var cached = request.mode === 'navigate'
                ? caches.match('/index.html')
                : caches.match(request);

            return cached.then(function(response) {
                if(response) {
                    return response;
                }
                throw error;
            });
        })
    );
});
