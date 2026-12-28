/* رموز الغرف، وتنظيف ما يصل من الأجهزة الأخرى، وحدّ معدل الرسائل (نقي ومفحوص) */
import { pick, randomHex } from "../core/random.js";
import { store } from "../core/storage.js";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // بلا I و O و 0 و 1 المتشابهة
export const CODE_LENGTH = 6;

export const newCode = () => Array.from({ length: CODE_LENGTH }, () => pick(ALPHABET)).join("");

export const normalizeCode = (text) =>
  String(text ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, CODE_LENGTH);

/** نص قادم من جهاز آخر: بلا رموز تحكم أو علامات HTML، وبطول محدود. */
export const cleanText = (text, max) =>
  String(text ?? "")
    // eslint-disable-next-line no-control-regex -- حذف رموز التحكم هو المطلوب هنا
    .replace(/[\u0000-\u001f\u007f<>"'`]/g, "")
    .trim()
    .slice(0, max);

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

/* رمز سرّي لكل جهاز: يعيد اللاعب لمقعده بعد الانقطاع، ويمنع غيره من انتحاله */
const TOKEN_KEY = "uwcTok";
let memoryToken = "";

export function deviceToken() {
  const saved = store.get(TOKEN_KEY, "") || memoryToken;
  if (/^[0-9a-f]{32}$/.test(saved)) return saved;
  memoryToken = randomHex(16);
  store.set(TOKEN_KEY, memoryToken);
  return memoryToken;
}
