/* تعبئة نص الترجمة: صيغة الجمع حسب {n} ثم المتغيرات. دالة نقية لأن سكربت البناء يستعملها أيضًا. */

/** @param {string|object} entry نص، أو صيغ الجمع {one, two, few, many, other} */
export function format(entry, vars, plurals) {
  const text =
    typeof entry === "string" ? entry : (entry[plurals.select(Number(vars?.n) || 0)] ?? entry.other);
  if (!vars) return text;
  /* النصوص (أسماء اللاعبين…) معزولة الاتجاه كي لا ينقلب ترتيبها داخل جملة عربية */
  return text.replace(/\{(\w+)\}/g, (match, name) => {
    const value = vars[name];
    if (value === undefined || value === null) return match;
    return typeof value === "string" ? `\u2068${value}\u2069` : String(value);
  });
}
