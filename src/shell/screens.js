/* الشاشات: كل شاشة ملف مستقل يُحمَّل أول مرة تُفتح، ثم تبقى في الصفحة.
   واجهة الشاشة:
     render(root)    يرسمها، ويُستدعى أيضًا عند تغيير اللغة
     enter(intent)   في كل مرة تُعرض. intent ما طُلب منها، مثل {join: رمز} أو {host: true}
     leave()         عند الانتقال منها
     back()          خطوة رجوع داخلها، وتعيد true إن عالجتها
     isBusy()        دور هذا الجهاز في غرفة مفتوحة (solo | host | guest) أو ""
     quit()          مغادرة الغرفة بعد التأكيد
     hasScores       تعرض لوحة نقاط الجهاز الواحد أسفلها */
import { on } from "../core/bus.js";
import { $, show } from "../core/dom.js";
import { currentScreen, goHome, HOME } from "../core/router.js";
import { gameById, GAMES } from "../games/registry.js";
import { language, t } from "../i18n/index.js";
import { toast } from "../ui/feedback.js";
import { hasHelp } from "../ui/help.js";
import { attachScoreboard } from "../ui/scoreboard.js";
import { closeSheet } from "../ui/sheet.js";

const loaders = {
  ...Object.fromEntries(GAMES.map(({ id, load }) => [id, load])),
  acct: () => import("../social/screen.js"),
  privacy: () => import("../ui/privacy.js"),
};
const TITLES = { [HOME]: "title", acct: "acc.h", privacy: "priv.h" };

const main = $("main");
const home = $("[data-screen=home]");
const loading = $("[data-loading]");
const title = $("[data-title]");
const opened = new Map(); // المعرّف ← وعد {root, screen}
const ready = new Map(); // المعرّف ← {root, screen} بعد التحميل

const isAvailable = (id) => {
  const { only } = gameById(id) ?? {};
  return !only || only === language();
};

export const hasScreen = (id) => Object.hasOwn(loaders, id) && isAvailable(id);

/* تنسيقات الألعاب ملف منفصل، فلا تؤخر ظهور الرئيسية */
let styles = null;
function loadStyles() {
  styles ??= new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = __SCREEN_STYLES__;
    link.onload = resolve;
    link.onerror = () => {
      styles = null;
      link.remove();
      reject(new Error("styles"));
    };
    document.head.append(link);
  });
  return styles;
}

/** تجهيز مسبق في وقت الفراغ، فتُفتح أول لعبة بلا انتظار. */
export const warmUp = () => loadStyles().catch(() => {});

async function load(id) {
  const [{ default: screen }] = await Promise.all([loaders[id](), loadStyles()]);
  const root = document.createElement("section");
  root.className = "screen hide";
  root.dataset.screen = id;
  main.append(root);
  await screen.render(root);
  const entry = { root, screen };
  ready.set(id, entry);
  return entry;
}

function open(id) {
  if (!opened.has(id)) {
    const promise = load(id);
    promise.catch(() => opened.delete(id)); // فشل التحميل لا يُحفظ، فتنجح المحاولة التالية
    opened.set(id, promise);
  }
  return opened.get(id);
}

function drawBar(id) {
  document.body.dataset.at = id === HOME ? HOME : "screen";
  title.textContent = t(TITLES[id] ?? `tab.${id}`);
  show($("[data-help]"), hasHelp(id));
}

export async function showScreen(id, previous, intent) {
  if (previous !== id) ready.get(previous)?.screen.leave?.();
  drawBar(id);
  show(home, id === HOME);
  for (const [other, { root }] of ready) show(root, other === id);
  if (previous !== id) scrollTo(0, 0);
  if (id === HOME) return show(loading, false);
  show(loading, !ready.has(id));
  try {
    const { root, screen } = await open(id);
    if (currentScreen() !== id) return; // انتقل المستخدم أثناء التحميل
    show(root);
    if (screen.hasScores) attachScoreboard(root);
    screen.enter?.(intent);
  } catch (error) {
    if (currentScreen() !== id) return;
    toast(t("ui.loadError"));
    goHome();
    console.error(error);
  } finally {
    if (currentScreen() === id) show(loading, false);
  }
}

export const stepBack = (id) => Boolean(ready.get(id)?.screen.back?.());

/** الغرف المفتوحة الآن: [{id, role, quit}]. */
export const openRooms = () =>
  [...ready].flatMap(([id, { screen }]) => {
    const role = screen.isBusy?.();
    return role ? [{ id, role, quit: screen.quit }] : [];
  });

on("lang", () => {
  const id = currentScreen();
  drawBar(id);
  for (const [other, { root, screen }] of ready) {
    screen.render(root);
    if (other === id && screen.hasScores) attachScoreboard(root);
  }
  if (id !== HOME && !hasScreen(id)) closeSheet(goHome);
});
