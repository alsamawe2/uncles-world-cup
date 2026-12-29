/* عامل الخدمة: التطبيق كله من الكاش فورًا، فيفتح بلا إنترنت ويتحدّث دفعة واحدة مع كل نسخة.
   سكربت البناء يضع هنا __BUILD__ (بصمة المحتوى) و __FILES__ (كل ملفات التطبيق). */
const CORE = `uncles-${__BUILD__}`;
const FIGURES = "uncles-img-v2"; // صور الشخصيات: لا تتغير مع النسخ
const ROOT = new URL("./", location.href).pathname;

/* الملفات المبصومة (assets) لا يتغير محتواها، فتُنسخ من النسخة السابقة ولا ينزل إلا الجديد */
async function store(cache, path) {
  const known = path.startsWith("assets/") && (await caches.match(path));
  if (known) await cache.put(path, known);
  else await cache.add(new Request(path, { cache: "reload" }));
}

async function install() {
  const cache = await caches.open(CORE);
  await Promise.all(__FILES__.map((path) => store(cache, path)));
}

async function activate() {
  const names = await caches.keys();
  const old = names.filter((name) => name.startsWith("uncles-") && name !== CORE && name !== FIGURES);
  await Promise.all(old.map((name) => caches.delete(name)));
  await clients.claim();
}

/** من الكاش، وإلا من الشبكة مع الحفظ. */
async function cacheFirst(request, name) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.status === 200) {
    const cache = await caches.open(name);
    cache.put(request, response.clone()).catch(() => {}); // امتلأت المساحة
  }
  return response;
}

addEventListener("install", (event) => event.waitUntil(install()));
addEventListener("activate", (event) => event.waitUntil(activate()));
/* الكلمة نفسها منذ أول نسخة: صفحة قديمة مفتوحة تفعّل بها النسخة الجديدة */
addEventListener("message", ({ data }) => data === "skip" && skipWaiting());

addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname, search } = new URL(request.url);
  if (request.method !== "GET" || origin !== location.origin || !pathname.startsWith(ROOT)) return;
  const path = pathname.slice(ROOT.length);
  if (request.mode === "navigate") {
    /* الرابط قد يحمل رمز غرفة أو دخول: الصفحة نفسها من الكاش، والرابط لا يُحفظ */
    if (path === "" || path === "index.html") {
      event.respondWith(caches.match("index.html").then((page) => page ?? fetch(request)));
    }
    return;
  }
  /* الموسيقى يتولاها المتصفح مباشرة (طلبات Range) */
  if (search || path === "sw.js" || path.startsWith("audio/")) return;
  event.respondWith(cacheFirst(request, path.startsWith("img/figs/") ? FIGURES : CORE));
});
