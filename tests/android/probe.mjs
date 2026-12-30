/* تجربة مؤقتة: نعيد تشغيل الهاتف ونفتح التطبيق فورًا، قبل ظهور الشاشة الرئيسية */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
const APP = "com.unclesworldcup.app";
const texts = JSON.parse(readFileSync("src/i18n/ar.json", "utf8"));
const adb = (...args) => execFileSync("adb", args, { encoding: "utf8", maxBuffer: 2 ** 26 });
const shell = (...args) => adb("shell", ...args);
const resumed = () => /ResumedActivity.*?u0 (\S+)/.exec(shell("dumpsys", "activity", "activities"))?.[1] ?? "none";
const tasks = () => shell("dumpsys activity activities | grep -E '^ *\\* (Task|Hist)' | cut -c1-120").trim();
const until = async (check, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(300)) { try { if (check()) return true; } catch {} } return false; };
const seen = (key) => adb("exec-out", "uiautomator", "dump", "/dev/tty").includes(texts[key]);
const say = (level, title, message) => console.log(`::${level} title=${title}::${message.trim().replaceAll("%", "%25").replaceAll("\n", "%0A")}`);
const leaves = async () => {
  const shown = await until(() => seen("home.local"), 90000);
  const before = tasks();
  shell("input", "keyevent", "BACK");
  const left = await until(() => !resumed().includes(APP), 9000);
  return { shown, left, before };
};
const lines = [];
const step = async (fn) => { for (let i = 0; ; i++) { try { return fn(); } catch (error) { if (i > 30) throw error; await sleep(500); } } };
try {
  adb("install", "-r", process.argv[2]);
  for (let round = 1; round <= 4; round++) {
    adb("reboot");
    await sleep(6000);
    await step(() => adb("wait-for-device"));
    await until(() => shell("getprop", "sys.boot_completed").trim() === "1", 200000);
    const front = await step(resumed);
    await step(() => shell("am", "start", "-n", `${APP}/.MainActivity`));
    const first = await leaves();
    let line = `reboot ${round}: front before start=${front} app shown=${first.shown} back leaves=${first.left}\n${first.before}`;
    if (!first.left) {
      shell("input", "keyevent", "HOME");
      const launcher = await until(() => /launcher/i.test(resumed()), 60000);
      shell("am", "start", "-n", `${APP}/.MainActivity`);
      const second = await leaves();
      line += `\nafter HOME (launcher=${launcher}): app shown=${second.shown} back leaves=${second.left}\n${second.before}`;
    }
    lines.push(line);
  }
} catch (error) {
  lines.push(`STOPPED: ${error.message}`);
}
lines.forEach((line, i) => say("notice", `Probe ${i + 1}`, line));
