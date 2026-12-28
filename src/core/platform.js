/* الفروق بين المتصفح وتطبيق أندرويد (Capacitor) */
const capacitor = window.Capacitor;

export const isNative = Boolean(capacitor?.isNativePlatform?.());
export const plugin = (name) => (isNative ? (capacitor.Plugins?.[name] ?? null) : null);

/* داخل التطبيق العنوان هو https://localhost فلا يصلح للمشاركة، فنستعمل رابط الموقع */
export const SITE = "https://alsamawe2.github.io/uncles-world-cup/";
export const siteUrl = () => (isNative ? SITE : location.origin + location.pathname);

export const isLocalDev = !isNative && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

/* للاختبار المحلي: ?fast يسرّع الروبوتات وساعات اللعب */
const speed = isLocalDev && new URLSearchParams(location.search).has("fast") ? 0.04 : 1;
export const pace = (ms) => ms * speed;

export const vibrate = (pattern) => navigator.vibrate?.(pattern);

/* إبقاء الشاشة مضاءة أثناء غرفة مفتوحة أو ليل المافيا */
let lock = null;
let wanted = false;

export async function keepAwake(on) {
  wanted = Boolean(on);
  try {
    if (wanted && !lock && "wakeLock" in navigator) {
      lock = await navigator.wakeLock.request("screen");
      lock.addEventListener("release", () => (lock = null));
    } else if (!wanted && lock) {
      const current = lock;
      lock = null;
      await current.release();
    }
  } catch {
    lock = null;
  }
}

/* المتصفح يُسقط القفل عند الخروج من الصفحة، فنطلبه من جديد عند العودة */
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && wanted && !lock) keepAwake(true);
});
