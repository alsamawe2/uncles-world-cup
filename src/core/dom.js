/* أدوات DOM صغيرة تستعملها كل الشاشات */
import { esc } from "./html.js";

export * from "./html.js";

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export const show = (el, on = true) => el?.classList.toggle("hide", !on);

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** مستمع واحد للحاوية: يستدعي fn(element, event) عند الحدث على أي عنصر داخلها يطابق selector. */
export function delegate(root, type, selector, fn) {
  root.addEventListener(type, (event) => {
    const el = event.target instanceof Element ? event.target.closest(selector) : null;
    if (el && root.contains(el) && !el.disabled) fn(el, event);
  });
}

/** أزرار [data-do="name:arg"] ← actions.name(arg, button). */
export function onAction(root, actions) {
  delegate(root, "click", "[data-do]", (button) => {
    const [name, ...args] = button.dataset.do.split(":");
    actions[name]?.(args.join(":"), button);
  });
}

/** محدّد يصل للعنصر نفسه بعد إعادة الرسم: باسم الحقل داخل نموذجه، أو بفعل الزر. */
function selectorOf(el) {
  const form = el.form?.dataset.form;
  if (el.name) return `${form ? `[data-form="${form}"] ` : ""}[name="${CSS.escape(el.name)}"]`;
  return el.dataset.do ? `[data-do="${CSS.escape(el.dataset.do)}"]` : "";
}

/** يعيد رسم الحاوية ويُبقي ما يخص المستخدم: التركيز، وما يكتبه الآن، وأقسام [data-keep] المفتوحة. */
export function rerender(root, html) {
  const opened = $$("details[open][data-keep]", root).map((el) => el.dataset.keep);
  const active = root.contains(document.activeElement) ? document.activeElement : null;
  const selector = active && selectorOf(active);
  root.innerHTML = html;
  for (const el of $$("details[data-keep]", root)) el.open ||= opened.includes(el.dataset.keep);
  const next = selector && $(selector, root);
  if (!next) return;
  if (active.matches("input[type=text], input:not([type]), textarea")) next.value = active.value;
  next.focus({ preventScroll: true });
}

export const prefersCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** صورة بتحميل كسول وهيكل مؤقت حتى تكتمل. */
export const picture = (src, className = "", alt = "") =>
  `<img class="${className} skeleton" loading="lazy" decoding="async" width="256" height="256" alt="${esc(alt)}" src="${esc(src)}">`;

/* حدث load لا يصعد (bubble)، فنلتقطه في طور الالتقاط بدل onload مضمّن تمنعه CSP */
document.addEventListener(
  "load",
  ({ target }) => target instanceof HTMLImageElement && target.classList.remove("skeleton"),
  true,
);

/** قائمة طويلة تُعرض على دفعات مع زر «المزيد». */
export function pagedList(el, items, render, { size = 30, more }) {
  let shown = size;
  const draw = () => {
    const rest = items.length - shown;
    el.innerHTML =
      items.slice(0, shown).map(render).join("") +
      (rest > 0
        ? `<li class="more"><button class="btn btn--quiet btn--sm" data-more>${esc(more)} (${rest})</button></li>`
        : "");
  };
  el.onclick = (event) => {
    if (!event.target.closest("[data-more]")) return;
    shown += size;
    draw();
  };
  draw();
}
