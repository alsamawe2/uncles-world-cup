/* الترجمة: ملف JSON لكل لغة، ولا يُحمَّل إلا ملف اللغة المختارة.
   القيمة نص، أو كائن صيغ الجمع {one, two, few, many, other} تُختار حسب {n}. */
import { emit } from "../core/bus.js";
import { store } from "../core/storage.js";

export const LANGUAGES = {
  ar: { name: "العربية", dir: "rtl" },
  en: { name: "English", dir: "ltr" },
  es: { name: "Español", dir: "ltr" },
};

const loaders = {
  ar: () => import("./ar.json"),
  en: () => import("./en.json"),
  es: () => import("./es.json"),
};

let current = "ar";
let strings = {};
let plurals = new Intl.PluralRules(current);

export const language = () => current;

export function t(key, vars) {
  const entry = strings[key];
  if (entry === undefined) return key;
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

/** يجمع قائمة أسماء: «أ، ب وج». */
export function joinNames(names) {
  if (names.length < 2) return names.join("");
  const comma = current === "ar" ? "، " : ", ";
  return names.slice(0, -1).join(comma) + t("and") + names.at(-1);
}

export const savedLanguage = () => {
  const saved = store.get("lang", "ar");
  return saved in LANGUAGES ? saved : "ar";
};

export async function setLanguage(lang) {
  if (!(lang in LANGUAGES)) return;
  strings = (await loaders[lang]()).default;
  current = lang;
  plurals = new Intl.PluralRules(lang);
  store.set("lang", lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = LANGUAGES[lang].dir;
  document.title = t("title");
  translate(document);
  emit("lang", lang);
}

/** يملأ العناصر الثابتة: data-t للنص، data-t-label لوصف قارئ الشاشة. */
export function translate(root) {
  for (const el of root.querySelectorAll("[data-t]")) el.textContent = t(el.dataset.t);
  for (const el of root.querySelectorAll("[data-t-label]")) {
    el.setAttribute("aria-label", t(el.dataset.tLabel));
  }
}
