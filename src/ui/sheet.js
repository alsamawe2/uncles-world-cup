/* النوافذ السفلية مبنية على <dialog>: المتصفح يتكفّل بحصر التركيز وزر Esc وقارئ الشاشة.
   كل نافذة خطوة في سجل المتصفح، فزر رجوع الجهاز يغلقها قبل أن يخرج من اللعبة. */
import { esc, icon } from "../core/dom.js";
import { interceptBack } from "../core/router.js";
import { t } from "../i18n/index.js";

let open = null; // { el, onClose, after }

function dispose() {
  if (!open) return false;
  const { el, onClose, after } = open;
  open = null;
  el.close();
  el.remove();
  onClose?.();
  after?.();
  return true;
}

interceptBack(dispose);

/** حاوية الرسائل العائمة: داخل النافذة المفتوحة إن وُجدت لأنها فوق كل الصفحة. */
export const overlayRoot = () => open?.el ?? document.body;

/** يغلق النافذة المفتوحة ثم ينفّذ after (أو ينفّذه مباشرة إن لم توجد نافذة). */
export function closeSheet(after) {
  if (!open) {
    after?.();
    return;
  }
  open.after = after;
  history.back();
}

export function openSheet(title, body, { onClose, className = "" } = {}) {
  const el = document.createElement("dialog");
  el.className = `sheet ${className}`;
  el.setAttribute("aria-label", title);
  el.innerHTML = `<div class="sheet__box">
      <header class="sheet__head"><h2>${esc(title)}</h2>
        <button class="icon-btn" data-close aria-label="${esc(t("ui.close"))}">${icon("close")}</button></header>
      <div class="sheet__body">${body}</div>
    </div>`;
  el.addEventListener("click", (event) => {
    if (event.target === el || event.target.closest("[data-close]")) closeSheet();
  });
  el.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeSheet();
  });
  document.body.append(el);
  if (open) {
    /* نافذة فوق نافذة: الجديدة تأخذ خطوة السجل نفسها */
    const previous = open;
    open = null;
    previous.el.close();
    previous.el.remove();
    previous.onClose?.();
  } else {
    history.pushState({ ...history.state, sheet: true }, "");
  }
  open = { el, onClose };
  el.showModal();
  return el;
}

/** بديل confirm(): يعيد وعدًا بقيمة true عند الموافقة. */
export function confirmSheet({ title, text, ok, danger = false }) {
  return new Promise((resolve) => {
    let agreed = false;
    const el = openSheet(
      title,
      `<p>${esc(text)}</p>
       <div class="btn-row"><button class="btn btn--quiet" data-close>${esc(t("common.cancel"))}</button>
       <button class="btn ${danger ? "btn--danger" : "btn--primary"}" data-ok>${esc(ok)}</button></div>`,
      { onClose: () => resolve(agreed) },
    );
    el.querySelector("[data-ok]").addEventListener("click", () => {
      agreed = true;
      closeSheet();
    });
  });
}
