/* مولّدات HTML نقية (بلا DOM): تعمل في المتصفح وفي سكربت البناء الذي يرسم الرئيسية مسبقًا */

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** تهريب أي نص قبل وضعه داخل قالب HTML. */
export const esc = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** أيقونة خطية من src/icons. */
export const icon = (name, cls = "") =>
  `<svg class="i${cls ? " " + cls : ""}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

/** رسمة ملوّنة من src/art. */
export const art = (name, cls = "") =>
  `<svg class="art${cls ? " " + cls : ""}" viewBox="0 0 64 64" aria-hidden="true"><use href="#a-${name}"/></svg>`;

/** صفة class من الأسماء الصحيحة فقط: cls("a", on && "b"). */
export const cls = (...names) => names.filter(Boolean).join(" ");
