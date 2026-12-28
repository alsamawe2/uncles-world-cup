/* كل ما يصل من جهاز آخر غير موثوق: تنظيف النصوص، حدود للحجم والعمق، وحدّ معدل الرسائل (نقي ومفحوص) */

const MAX_TEXT = 500;
const MAX_DEPTH = 7;
const MAX_ITEMS = 400;
/* رموز التحكم، ورموز قلب اتجاه النص (تُستعمل لانتحال الأسماء)، وأقواس HTML */
// eslint-disable-next-line no-control-regex -- حذف رموز التحكم هو المطلوب هنا
const UNSAFE = /[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069<>]/g;

/** نص قصير بلا رموز خفية أو أقواس HTML. */
export const cleanText = (text, max = MAX_TEXT) =>
  String(text ?? "")
    .slice(0, MAX_TEXT)
    .replace(UNSAFE, "")
    .trim()
    .slice(0, max);

/** ينسخ رسالة قادمة من الشبكة: أرقام ونصوص منظّفة وقوائم محدودة فقط. */
export function sanitize(value, depth = 0) {
  if (typeof value === "string") return value.slice(0, MAX_TEXT).replace(UNSAFE, "");
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "boolean") return value;
  if (typeof value !== "object" || value === null || depth >= MAX_DEPTH) return null;
  if (Array.isArray(value)) return value.slice(0, MAX_ITEMS).map((item) => sanitize(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => /^\w{1,24}$/.test(key) && key !== "__proto__")
      .slice(0, MAX_ITEMS)
      .map(([key, item]) => [key, sanitize(item, depth + 1)]),
  );
}

/** يضمن اسمًا غير مكرر داخل الغرفة: «علي 2». */
export function uniqueName(name, taken) {
  if (!taken.includes(name)) return name;
  let n = 2;
  while (taken.includes(`${name} ${n}`)) n++;
  return `${name} ${n}`;
}

/** يعيد دالة تقول هل الرسالة ضمن الحد المسموح في الثانية. */
export function rateLimiter(perSecond, now = Date.now) {
  let count = 0;
  let windowStart = now();
  return () => {
    if (now() - windowStart > 1000) {
      windowStart = now();
      count = 0;
    }
    return ++count <= perSecond;
  };
}
