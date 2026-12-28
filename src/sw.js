/* الـ Service Worker: الملفات الأساسية من الكاش فورًا (فتح سريع وبلا إنترنت)، وتتحدّث كلها معًا مع كل نسخة.
   رقم النسخة يُختم تلقائيًا عند النشر (tools/build.mjs)، فلا حاجة لتغييره يدويًا. */
const V = "uncles-dev",
  IMG = "uncles-img-v2";
const CORE = [
  "index.html",
  "manifest.webmanifest",
  "icon-192.png",
  "css/style.css",
  "fonts/tajawal-arabic-400-normal.woff2",
  "fonts/tajawal-arabic-500-normal.woff2",
  "fonts/tajawal-arabic-700-normal.woff2",
  "fonts/tajawal-latin-400-normal.woff2",
  "fonts/tajawal-latin-500-normal.woff2",
  "fonts/tajawal-latin-700-normal.woff2",
  "fonts/reem-kufi-arabic-700-normal.woff2",
  "data/questions.js",
  "data/texts.js",
  "data/figures.js",
  "data/lang/en.js",
  "data/lang/es.js",
  "js/util.js",
  "js/i18n.js",
  "js/ui.js",
  "js/help.js",
  "js/figures.js",
  "js/score.js",
  "js/voice.js",
  "js/sfx.js",
  "js/room.js",
  "js/net.js",
  "js/stats.js",
  "js/table.js",
  "js/social.js",
  "js/app.js",
  "js/games/quiz.js",
  "js/games/guess.js",
  "js/games/said.js",
  "js/games/pic.js",
  "js/games/salfa.js",
  "js/games/mafia.js",
  "js/games/quizroom.js",
  "js/games/feast.js",
  "js/games/domino.js",
  "js/games/konkan.js",
  "js/games/tarneeb.js",
  "js/games/trix.js",
];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(V).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" }))))),
);
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((k) =>
        Promise.all(
          k.filter((x) => x.startsWith("uncles-") && x !== V && x !== IMG).map((x) => caches.delete(x)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("message", (e) => {
  if (e.data === "skip") self.skipWaiting();
});
/* من الكاش، وإلا من الشبكة مع الحفظ. لا نخزّن أبدًا رابطًا فيه معاملات (رموز دخول أو غرف) */
async function cached(r, name) {
  const hit = await caches.match(r, { ignoreSearch: true });
  if (hit) return hit;
  const n = await fetch(r);
  if (n.ok && n.status === 200 && !new URL(r.url).search) {
    const c = await caches.open(name);
    c.put(r, n.clone()).catch(() => {});
  }
  return n;
}
self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  const root = new URL("./", location.href).pathname,
    p = u.pathname;
  /* الموسيقى: يتولاها المتصفح مباشرة (طلبات Range) */
  if (!p.startsWith(root) || p.includes("/audio/") || p.endsWith("/sw.js")) return;
  if (r.mode === "navigate") {
    if (p === root || p === root + "index.html")
      e.respondWith(caches.match("index.html").then((h) => h || fetch(r)));
    return;
  }
  e.respondWith(cached(r, p.includes("/img/figs/") ? IMG : V));
});
