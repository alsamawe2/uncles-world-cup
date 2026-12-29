/* نقطة البداية: اللغة والمظهر، ثم الموجّه والشاشات، ثم الحساب والتحديث بالخلفية */
import { on } from "./core/bus.js";
import { $, icon } from "./core/dom.js";
import { wasSignedIn } from "./core/identity.js";
import { isNative, plugin } from "./core/platform.js";
import { currentScreen, go, goHome, startRouter } from "./core/router.js";
import { startSound } from "./core/sound.js";
import { language, savedLanguage, setLanguage, t } from "./i18n/index.js";
import { drawRooms, startHome } from "./shell/home.js";
import { readLink } from "./shell/links.js";
import { hasScreen, openRooms, showScreen, stepBack, warmUp } from "./shell/screens.js";
import { startUpdates } from "./shell/updates.js";
import { avatar } from "./ui/avatar.js";
import { toast } from "./ui/feedback.js";
import { openHelp } from "./ui/help.js";
import { closeSheet } from "./ui/sheet.js";
import { applyTheme, openSettings } from "./ui/settings.js";

const PRERENDERED = "ar"; // اللغة التي رسم بها البناء الرئيسية

/* الصفحة لا تعمل داخل إطار موقع آخر (clickjacking) */
if (window.top === window.self) start();
else document.documentElement.hidden = true;

async function start() {
  watchErrors();
  applyTheme();
  await setLanguage(savedLanguage());
  startHome(PRERENDERED);
  startBar();
  const { screen, intent } = readLink();
  startRouter(
    {
      has: hasScreen,
      show(...change) {
        showScreen(...change);
        drawRooms();
      },
      stepBack,
    },
    screen,
    intent,
  );
  document.documentElement.classList.remove("is-loading");
  startSound();
  startAccount();
  startUpdates();
  if (isNative) startBackButton();
  (window.requestIdleCallback ?? setTimeout)(warmUp);
}

function startBar() {
  $("[data-home]").addEventListener("click", goHome);
  $("[data-help]").addEventListener("click", () => openHelp(currentScreen()));
  $("[data-settings]").addEventListener("click", openSettings);
  $("[data-privacy]").addEventListener("click", () => go("privacy"));
  $("[data-account]").addEventListener("click", () => go("acct"));
  on("account", ({ me, incoming }) => {
    const button = $("[data-account]");
    button.innerHTML = me ? avatar({ name: me.name, url: me.avatar }) : icon("user");
    button.classList.toggle("has-dot", incoming.length > 0);
  });
}

/* زر الرجوع في أندرويد: خطوة للخلف داخل التطبيق، ومن الرئيسية إلى شاشة الهاتف */
function startBackButton() {
  const app = plugin("App");
  app?.addListener("backButton", ({ canGoBack }) => (canGoBack ? history.back() : app.minimizeApp()));
}

/* كود الحساب يُحمَّل لمن سجّل دخوله فقط */
function startAccount() {
  if (wasSignedIn()) import("./social/account.js").then((m) => m.startAccount()).catch(() => {}); // بلا إنترنت
  if (!isNative) return;
  const onUrl = async (url) => {
    const session = await import("./social/session.js");
    if (!session.isAppCallback(url)) return;
    try {
      await session.finishAppSignIn(url);
      closeSheet(() => go("acct", {}));
    } catch ({ message }) {
      closeSheet(() => go("acct", { problem: message }));
    }
  };
  plugin("App")?.addListener("appUrlOpen", ({ url }) => onUrl(url));
  plugin("App")
    ?.getLaunchUrl()
    .then((launch) => launch?.url && onUrl(launch.url));
}

/* المنظّم هو خادم غرفته: نسأله قبل أن يغلق الصفحة وفيها لاعبون */
addEventListener("beforeunload", (event) => {
  if (openRooms().some(({ role }) => role === "host")) event.preventDefault();
});

/* خطأ غير متوقع: رسالة واحدة للمستخدم، والتفاصيل في سجل المتصفح */
function watchErrors() {
  let warned = false;
  const warn = () => {
    if (warned || !language()) return;
    warned = true;
    toast(t("ui.error"));
  };
  addEventListener("error", warn);
  addEventListener("unhandledrejection", warn);
}
