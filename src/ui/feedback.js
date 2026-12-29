/* رسائل عابرة: توست، شريط إعادة الاتصال، شريط النسخة الجديدة */
import { esc, icon } from "../core/dom.js";
import { t } from "../i18n/index.js";
import { overlayRoot } from "./sheet.js";

const TOAST_MS = 2800;
const queue = [];
let showing = false;

function nextToast() {
  const item = queue.shift();
  showing = Boolean(item);
  if (!item) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.innerHTML = `${item.icon ? icon(item.icon) : ""}<span>${esc(item.text)}</span>`;
  overlayRoot().append(el);
  setTimeout(() => {
    el.remove();
    nextToast();
  }, TOAST_MS);
}

/** رسائل متتابعة: كل واحدة تنتظر دورها بدل أن تتراكم فوق بعض. */
export function toast(text, { icon: name = "" } = {}) {
  queue.push({ text, icon: name });
  if (!showing) nextToast();
}

let banner = null;

export function connectionBanner(on) {
  banner?.remove();
  banner = null;
  if (!on) return;
  banner = document.createElement("div");
  banner.className = "banner";
  banner.setAttribute("role", "status");
  banner.innerHTML = `<i class="spinner"></i><span>${esc(t("ui.reconn"))}</span>`;
  document.body.append(banner);
}

export function updateBanner(onAccept) {
  if (document.querySelector(".update-bar")) return;
  const el = document.createElement("div");
  el.className = "update-bar";
  el.setAttribute("role", "status");
  el.innerHTML = `<span>${esc(t("ui.upd"))}</span><button class="btn btn--primary btn--sm">${esc(t("ui.updGo"))}</button>`;
  el.querySelector("button").addEventListener("click", () => {
    el.remove();
    onAccept();
  });
  document.body.append(el);
}
