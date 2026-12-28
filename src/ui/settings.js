/* الإعدادات: اللغة، المظهر، الصوت، تثبيت التطبيق */
import { delegate, esc, icon, onAction } from "../core/dom.js";
import { soundSettings, updateSound } from "../core/sound.js";
import { store } from "../core/storage.js";
import { language, LANGUAGES, setLanguage, t } from "../i18n/index.js";
import { segmented, switchField } from "./controls.js";
import { openSheet } from "./sheet.js";

const THEMES = { auto: "auto", light: "sun", dark: "moon" };
const THEME_COLOR = { light: "#0e4632", dark: "#0a2219" };

const currentTheme = () => {
  const saved = store.get("theme", "auto");
  return saved in THEMES ? saved : "auto";
};

const darkQuery = matchMedia("(prefers-color-scheme: dark)");

export function applyTheme() {
  const theme = currentTheme();
  const dark = theme === "dark" || (theme === "auto" && darkQuery.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]').content = THEME_COLOR[dark ? "dark" : "light"];
}

darkQuery.addEventListener("change", applyTheme);

/* المتصفح يعرض التثبيت مرة واحدة، فنحتفظ بالحدث حتى يطلبه المستخدم */
let installPrompt = null;
addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
});
addEventListener("appinstalled", () => (installPrompt = null));

const body = () => `
  <div class="group">
    <label class="field"><span>${esc(t("set.lang"))}</span>
      <select class="select" data-setting="lang">${Object.entries(LANGUAGES)
        .map(([id, { name }]) => `<option value="${id}"${id === language() ? " selected" : ""}>${name}</option>`)
        .join("")}</select></label>
    <div class="field field--stack"><span>${esc(t("set.theme"))}</span>
      ${segmented(
        "theme",
        Object.entries(THEMES).map(([id, name]) => ({ id, label: t(`set.${id}`), icon: name })),
        currentTheme(),
      )}</div>
  </div>
  <div class="group">
    ${switchField("music", t("snd.music"), soundSettings.music)}
    ${switchField("fx", t("snd.fx"), soundSettings.fx)}
    <label class="field"><span>${esc(t("snd.vol"))}</span>
      <input class="range" type="range" name="vol" min="0" max="1" step="0.05" value="${soundSettings.vol}"></label>
  </div>
  ${installPrompt ? `<button class="btn btn--primary btn--block" data-do="install">${icon("download")}${esc(t("set.install"))}</button>` : ""}
  <p class="version" dir="ltr">${__VERSION__}</p>`;

export function openSettings() {
  const el = openSheet(t("set.h"), body());
  const box = el.querySelector(".sheet__body");
  const redraw = () => {
    el.querySelector("h2").textContent = t("set.h");
    box.innerHTML = body();
  };
  delegate(box, "change", "[data-setting=lang]", async (select) => {
    await setLanguage(select.value);
    redraw();
  });
  delegate(box, "change", "input[type=checkbox]", (input) => updateSound({ [input.name]: input.checked }));
  delegate(box, "input", "input[type=range]", (input) => updateSound({ vol: Number(input.value) }));
  onAction(box, {
    theme(id) {
      store.set("theme", id);
      applyTheme();
      redraw();
    },
    install() {
      installPrompt?.prompt();
      installPrompt = null;
      redraw();
    },
  });
}
