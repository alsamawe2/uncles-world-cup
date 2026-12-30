/* يشغّل نسخة النشر نفسها على محاكي أو هاتف موصول، ويمر على ما لا تراه بقية الاختبارات: كود أندرويد.
   R8 يحذف منه ما يظنه غير مستعمل، والخطأ فيه لا يظهر إلا وقت التشغيل.
     node tests/android/launch.mjs out/uncles-world-cup.apk */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const APP = "com.unclesworldcup.app";
const WAIT_MS = 90_000;
const texts = JSON.parse(readFileSync("src/i18n/ar.json", "utf8"));

const adb = (...args) => execFileSync("adb", args, { encoding: "utf8", maxBuffer: 2 ** 26 });
const shell = (...args) => adb("shell", ...args);
const back = () => shell("input", "keyevent", "BACK");
const tap = ({ x, y }) => shell("input", "tap", String(x), String(y));

/** ما يصل إلى قارئ الشاشة، ومنه نصوص الصفحة داخل التطبيق: [{text, x, y}]. */
function onScreen() {
  const xml = adb("exec-out", "uiautomator", "dump", "/dev/tty");
  return [...xml.matchAll(/<node [^>]*>/g)].flatMap(([node]) => {
    const value = (name) => node.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? "";
    const text = value("text") || value("content-desc");
    const [left, top, right, bottom] = (value("bounds").match(/\d+/g) ?? []).map(Number);
    return text ? [{ text, x: (left + right) >> 1, y: (top + bottom) >> 1 }] : [];
  });
}

async function until(what, check) {
  for (const end = Date.now() + WAIT_MS; Date.now() < end; await sleep(1000)) {
    try {
      const found = check();
      if (found) return found;
    } catch {
      /* الشاشة تتحرك أو النظام مشغول: نحاول من جديد */
    }
  }
  const seen = onScreen().map(({ text }) => text);
  throw new Error(`${what}\nعلى الشاشة: ${seen.join(" | ") || "لا شيء"}`);
}

/** ينتظر النص، ويفضّل الزر الذي هذا اسمه على جملة تذكره. */
const see = (key) =>
  until(`لم يظهر «${texts[key]}»`, () => {
    const nodes = onScreen();
    return (
      nodes.find(({ text }) => text === texts[key]) ?? nodes.find(({ text }) => text.includes(texts[key]))
    );
  });

/** ما يفعله المتصفح بعد صفحة الدخول بحساب Google: يفتح رابط التطبيق، وهنا كأن المستخدم ألغى. */
const returnFromGoogle = () =>
  shell("am", "start", "-a", "android.intent.action.VIEW", "-d", `'${APP}://auth?error=access_denied'`);

const isOpen = () => /ResumedActivity.*/.exec(shell("dumpsys", "activity", "activities"))?.[0].includes(APP);

async function play() {
  adb("install", "-r", process.argv[2]);
  shell("settings", "put", "global", "hide_error_dialogs", "1"); // رسائل بطء المحاكي لا تغطي التطبيق
  adb("logcat", "-c");
  shell("am", "start", "-W", "-n", `${APP}/.MainActivity`);
  tap(await see("tab.quiz"));
  tap(await see("duel.groupGo"));
  tap(await see("quiz.new"));
  await see("quiz.reveal");
  back(); // زر الهاتف يصل إلى الصفحة عبر إضافة App: خطوة داخل اللعبة، ثم إلى الرئيسية، ثم إلى الهاتف
  await see("duel.robot");
  back();
  await see("home.local");
  back();
  await until("زر الرجوع لم يُخرج من الرئيسية", () => !isOpen());
  returnFromGoogle(); // والتطبيق في الخلفية
  await see("acc.errCancel");
  shell("am", "force-stop", APP);
  returnFromGoogle(); // وأندرويد أغلقه لضيق الذاكرة
  await see("acc.errCancel");
}

/* في GitHub Actions تظهر النتيجة ملخصًا أعلى صفحة التشغيل */
const report = (level, message) =>
  console.log(`::${level} title=Android launch::${message.trim().replaceAll("\n", "%0A")}`);

try {
  await play();
  const version = shell("getprop", "ro.build.version.release").trim();
  const webView = /Current WebView package.*?, ([\d.]+)/.exec(shell("dumpsys", "webviewupdate"))?.[1];
  report("notice", `Android ${version}, WebView ${webView}`);
} catch (error) {
  report("error", `${error.message}\n${adb("logcat", "-d", "-b", "crash").slice(-3000)}`);
  process.exitCode = 1;
}
