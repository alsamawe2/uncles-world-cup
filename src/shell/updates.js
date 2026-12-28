/* التحديث واللعب بلا إنترنت. النسخة الجديدة تنزل بالخلفية: تُفعّل فورًا إن كان المستخدم في الرئيسية
   بلا غرفة مفتوحة، وإلا يظهر شريط يختار منه الوقت المناسب، فلا تنقطع لعبة. */
import { loadFigures } from "../content/index.js";
import { isLocalDev, isNative } from "../core/platform.js";
import { currentScreen, HOME } from "../core/router.js";
import { updateBanner } from "../ui/feedback.js";
import { openRooms } from "./screens.js";

const ACTIVATION_MS = 2000;
const FIGURES_DELAY_MS = 4000;

const workers = navigator.serviceWorker;
let isReplacing = false;
let hasUpdate = false;

const canReload = () => currentScreen() === HOME && !openRooms().length;

function activate(worker) {
  isReplacing = true;
  worker.postMessage("skip-waiting");
  /* متصفح لم يبدّل النسخة (تبويب آخر مشغول): نلغي العامل القديم ونفتح النسخة الجديدة من الشبكة */
  setTimeout(async () => {
    if (worker.state !== "installed") return;
    await (await workers.getRegistration())?.unregister();
    location.reload();
  }, ACTIVATION_MS);
}

function offerUpdate(worker) {
  hasUpdate = true;
  if (canReload()) activate(worker);
  else updateBanner(() => activate(worker));
}

async function register() {
  workers.addEventListener("controllerchange", () => isReplacing && location.reload());
  const registration = await workers.register("sw.js", { updateViaCache: "none" });
  if (registration.waiting && workers.controller) offerUpdate(registration.waiting);
  registration.addEventListener("updatefound", () => {
    const worker = registration.installing;
    worker?.addEventListener("statechange", () => {
      if (worker.state === "installed" && workers.controller) offerUpdate(worker);
    });
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) registration.update().catch(() => {});
  });
}

/* صور الشخصيات (374) تُحفظ بالخلفية للعب بلا إنترنت، إلا مع توفير البيانات.
   من الصفحة لا من العامل نفسه: تنزيلها داخله يؤخر تفعيل النسخة الجديدة. */
async function cacheFigures() {
  if (!workers.controller || navigator.connection?.saveData) return;
  for (const { src } of await loadFigures()) {
    if (hasUpdate) return;
    if (!(await caches.match(src))) await (await fetch(src)).arrayBuffer();
  }
}

/* داخل تطبيق أندرويد الملفات في الحزمة نفسها، وكاش نسخة سابقة قد يعرض ملفات قديمة بعد التحديث */
async function removeWorkers() {
  const registrations = await workers.getRegistrations();
  await Promise.all(registrations.map((registration) => registration.unregister()));
  await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
}

export function startUpdates() {
  if (!workers) return;
  if (isNative) return void removeWorkers().catch(() => {});
  if (isLocalDev && !new URLSearchParams(location.search).has("sw")) return;
  register().catch(() => {}); // بلا عامل خدمة يبقى الموقع يعمل من الشبكة
  workers.ready.then(() => setTimeout(() => cacheFigures().catch(() => {}), FIGURES_DELAY_MS));
}
