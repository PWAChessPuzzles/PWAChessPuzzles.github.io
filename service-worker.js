const CACHE_VERSION = "v2";
const CACHE_NAME = `midnight-chess-${CACHE_VERSION}`;

const PRECACHE_URLS = [
    "/",
    "index.html",
    "styles.css",
    "app.js",
    "manifest.json",
    "data/problems.json",
    "vendor/chess.js/chess.js",
    "vendor/jquery-3.6.4.min.js",
    "vendor/chessboardjs/chessboard-1.0.0.min.js",
    "vendor/chessboardjs/chessboard-1.0.0.min.css",
    "icons/icon-192.svg",
    "icons/icon-512.svg",
    "icons/apple-touch-icon.png",
    "assets/pieces/wikipedia/wK.png",
    "assets/pieces/wikipedia/wQ.png",
    "assets/pieces/wikipedia/wR.png",
    "assets/pieces/wikipedia/wB.png",
    "assets/pieces/wikipedia/wN.png",
    "assets/pieces/wikipedia/wP.png",
    "assets/pieces/wikipedia/bK.png",
    "assets/pieces/wikipedia/bQ.png",
    "assets/pieces/wikipedia/bR.png",
    "assets/pieces/wikipedia/bB.png",
    "assets/pieces/wikipedia/bN.png",
    "assets/pieces/wikipedia/bP.png",
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
    );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== CACHE_NAME)
                        .map((key) => caches.delete(key))
                )
            )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET") {
        return;
    }

    if (request.mode === "navigate") {
        event.respondWith(
            caches
                .match("index.html")
                .then((cached) => cached || fetch(request))
        );
        return;
    }

    event.respondWith(
        caches.match(request).then(
            (cached) =>
                cached ||
                fetch(request).then((response) => {
                    const cloned = response.clone();
                    caches
                        .open(CACHE_NAME)
                        .then((cache) => cache.put(request, cloned));
                    return response;
                })
        )
    );
});
