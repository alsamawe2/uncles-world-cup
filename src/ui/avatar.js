/* صورة اللاعب أو الحرف الأول من اسمه. تُقبل فقط روابط صور الحسابات الموثوقة. */
import { SUPABASE_URL } from "../core/config.js";
import { esc, icon } from "../core/dom.js";

const TRUSTED = [
  `${SUPABASE_URL}/storage/v1/object/public/avatars/`,
  ...["3", "4", "5", "6"].map((n) => `https://lh${n}.googleusercontent.com/`),
];
const MAX_LENGTH = 500;
const TONES = 6;

export const isTrustedAvatar = (url) =>
  typeof url === "string" &&
  url.length <= MAX_LENGTH &&
  !/[\s"'<>]/.test(url) &&
  TRUSTED.some((prefix) => url.startsWith(prefix));

/* لون ثابت لكل اسم حتى يميّز اللاعبون بعضهم بنظرة */
const toneOf = (name) => [...name].reduce((sum, c) => (sum * 31 + c.codePointAt(0)) >>> 0, 7) % TONES;

export function avatar({ name = "", url = "", bot = false }, cls = "") {
  const classes = `avatar${cls ? " " + cls : ""}`;
  if (bot) return `<span class="${classes} avatar--bot">${icon("bot")}</span>`;
  if (isTrustedAvatar(url)) {
    return `<img class="${classes}" src="${esc(url)}" alt="" referrerpolicy="no-referrer">`;
  }
  const label = String(name).trim() || "?";
  return `<span class="${classes}" data-tone="${toneOf(label)}">${esc([...label][0].toUpperCase())}</span>`;
}
