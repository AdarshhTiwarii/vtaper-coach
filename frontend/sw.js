const CACHE_NAME = "vtaper-v3-shell-10";
const SHELL_ASSETS = [
  "./",
  "index.html",
  "styles.css",
  "js/config.js",
  "js/data.js",
  "js/ai.js",
  "js/sheets.js",
  "js/ui.js",
  "js/app.js",
  "manifest.json",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "assets/logo.webp",
  "assets/lat_pulldown.webp",
  "assets/lateral_raise.webp",
  "assets/pushup.webp",
  "assets/seated_row.webp",
  "assets/squat.webp",
  "assets/face_pull.webp",
  "assets/demos/brisk_walk_0.webp",
  "assets/demos/brisk_walk_1.webp",
  "assets/demos/curl_0.webp",
  "assets/demos/curl_1.webp",
  "assets/demos/dead_bug_0.webp",
  "assets/demos/dead_bug_1.webp",
  "assets/demos/face_pull_0.webp",
  "assets/demos/face_pull_1.webp",
  "assets/demos/lat_pulldown_0.webp",
  "assets/demos/lat_pulldown_1.webp",
  "assets/demos/lateral_raise_0.webp",
  "assets/demos/lateral_raise_1.webp",
  "assets/demos/lunge_0.webp",
  "assets/demos/lunge_1.webp",
  "assets/demos/overhead_press_0.webp",
  "assets/demos/overhead_press_1.webp",
  "assets/demos/plank_0.webp",
  "assets/demos/plank_1.webp",
  "assets/demos/pushdown_0.webp",
  "assets/demos/pushdown_1.webp",
  "assets/demos/pushup_0.webp",
  "assets/demos/pushup_1.webp",
  "assets/demos/rdl_0.webp",
  "assets/demos/rdl_1.webp",
  "assets/demos/seated_row_0.webp",
  "assets/demos/seated_row_1.webp",
  "assets/demos/squat_0.webp",
  "assets/demos/squat_1.webp"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(c => c.addAll(SHELL_ASSETS.map(u => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  const isAppCode = req.mode === "navigate"
    || /\.(html|css|js|json)$/i.test(url.pathname)
    || url.pathname.endsWith("/");

  if (isAppCode) {
    // Network-first so new Netlify deploys appear immediately; fall back to cache offline.
    e.respondWith(
      fetch(req).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then(m => m || caches.match("index.html")))
    );
    return;
  }

  // Cache-first for static media/icons (fast + offline).
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(cached => cached || fetch(req).then(res => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(req, copy));
      }
      return res;
    }))
  );
});
