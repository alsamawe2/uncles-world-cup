/* تعبئة نص الترجمة: صيغة الجمع حسب {n} ثم المتغيرات. دالة نقية لأن سكربت البناء يستعملها أيضًا. */

/* عزل الاتجاه: بدونه تنقلب «−5» إلى «5−» ويتبدل ترتيب الأسماء داخل الجملة العربية */
const LTR = "\u2066";
const AUTO = "\u2068";
const END = "\u2069";

/** رقم بإشارته يُعرض صحيحًا بكل اللغات. plus = "+" يظهر قبل الموجب. */
export const signed = (value, plus = "") =>
  `${LTR}${value > 0 ? plus : ""}${String(value).replace("-", "−")}${END}`;

const isolateSigned = (text) =>
  text.replace(/(^|[^\d\w])([+−]\d+)/g, (_, before, number) => before + LTR + number + END);

/** @param {string|object} entry نص، أو صيغ الجمع {one, two, few, many, other} */
export function format(entry, vars, plurals) {
  const text = isolateSigned(
    typeof entry === "string" ? entry : (entry[plurals.select(Number(vars?.n) || 0)] ?? entry.other),
  );
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => {
    const value = vars[name];
    if (value === undefined || value === null) return match;
    if (typeof value === "string") return AUTO + value + END;
    return value < 0 ? signed(value) : String(value);
  });
}
