/* مشاركة رابط الغرفة: نسخ، مشاركة النظام، رمز QR */
import { delegate, esc } from "../core/dom.js";
import { plugin } from "../core/platform.js";
import { t } from "../i18n/index.js";
import { toast } from "./feedback.js";
import { openSheet } from "./sheet.js";

/* متصفح أندرويد الداخلي بلا navigator.share، فالتطبيق يستعمل إضافة النظام */
const sharer = plugin("Share") ?? navigator;

export const canShare = () => typeof sharer.share === "function";

export const share = (data) => sharer.share({ ...data, dialogTitle: data.title }).catch(() => {}); // إلغاء المستخدم ليس خطأ

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast(t("room.copied"), { icon: "check" });
  } catch {
    /* الحافظة ممنوعة (إطار أو متصفح قديم): نعرض النص محددًا لينسخه المستخدم بنفسه */
    const el = openSheet(t("ui.copyManual"), `<input class="input" readonly value="${esc(text)}" dir="ltr">`);
    el.querySelector("input").select();
  }
}

/** رسم رمز QR كمسار SVG واحد. */
async function qrPath(text) {
  const { default: qrcode } = await import("qrcode-generator");
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  let path = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) if (code.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  }
  return { path, size };
}

export async function showQr(url, code) {
  const { path, size } = await qrPath(url);
  openSheet(
    t("ui.qr"),
    `<div class="qr"><svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="${esc(t("ui.qr"))}"><path d="${path}"/></svg></div>
     <p class="note">${esc(t("ui.qrTip", { c: code }))}</p>`,
  );
}

/* أزرار النسخ في أي مكان: data-copy="النص" */
delegate(document, "click", "[data-copy]", (button) => copyText(button.dataset.copy));
