/* ما يختلف داخل تطبيق أندرويد: زر الرجوع، المشاركة، الدخول عبر المتصفح، والنطق بإضافة النظام */
import { expect, test } from "./support/fixtures.js";
import { createRoom } from "./support/rooms.js";

/** جسر Capacitor وهمي: يسجّل ما يُطلب من النظام في window.calls. */
function fakeCapacitor() {
  const listeners = {};
  window.calls = [];
  window.fire = (event, data) => listeners[event](data);
  const plugin = (name, methods = {}) =>
    new Proxy(methods, {
      get:
        (target, method) =>
        async (...args) => {
          window.calls.push({
            call: `${name}.${String(method)}`,
            options: typeof args[0] === "object" ? args[0] : null,
          });
          return target[method]?.(...args) ?? {};
        },
    });
  window.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      App: plugin("App", { addListener: (event, fn) => void (listeners[event] = fn) }),
      Browser: plugin("Browser"),
      Share: plugin("Share"),
      TextToSpeech: plugin("TextToSpeech", {
        getSupportedVoices: () => ({
          voices: [
            { name: "en-us-x-iol-local", lang: "en-US" },
            { name: "ar-xa-x-arz-local", lang: "ar-XA" },
            { name: "ar-xa-x-ard-local", lang: "ar-XA" },
          ],
        }),
      }),
    },
  };
}

const callsTo = (page, name) =>
  page.evaluate(
    (wanted) => window.calls.filter(({ call }) => call === wanted).map(({ options }) => options),
    name,
  );

test("زر الرجوع خطوة للخلف، ومن الرئيسية يخرج إلى الهاتف", async ({ device }) => {
  const page = await device({ init: fakeCapacitor });
  await page.click("[data-go=quiz]");
  await expect(page.locator("[data-screen=quiz]")).toBeVisible();
  await page.evaluate(() => window.fire("backButton", { canGoBack: true }));
  await expect(page.locator("[data-screen=home]")).toBeVisible();
  expect(await callsTo(page, "App.minimizeApp")).toHaveLength(0);
  await page.evaluate(() => window.fire("backButton", { canGoBack: false }));
  expect(await callsTo(page, "App.minimizeApp")).toHaveLength(1);
});

test("مشاركة الغرفة ترسل رابط الموقع إلى نافذة النظام", async ({ device }) => {
  const page = await device({ name: "علي", init: fakeCapacitor, path: "#dom" });
  const code = await createRoom(page, "dom");
  await page.click("[data-screen=dom] [data-do=share]");
  const [{ url }] = await callsTo(page, "Share.share");
  expect(url).toBe(`https://alsamawe2.github.io/uncles-world-cup/?g=dom&room=${code}#dom`);
});

test("الدخول يفتح المتصفح ثم يعود للتطبيق", async ({ device, cloud }) => {
  cloud.addUser("ali", "علي", "ALI234");
  const page = await device({ init: fakeCapacitor });
  await page.click("[data-account]");
  await page.click("[data-do=sign-in]");
  await expect.poll(() => callsTo(page, "Browser.open")).toHaveLength(1);
  const [{ url }] = await callsTo(page, "Browser.open");
  expect(new URL(url).searchParams.get("redirect_to")).toBe("com.unclesworldcup.app://auth");
  await page.evaluate(() => window.fire("appUrlOpen", { url: "com.unclesworldcup.app://auth?code=ali" }));
  await expect(page.locator("[data-form=rename] input")).toHaveValue("علي");
  expect(await callsTo(page, "Browser.close")).toHaveLength(1);
});

test("المذيع ينطق بصوت رجل من أصوات النظام", async ({ device }) => {
  const page = await device({ init: fakeCapacitor, path: "#mafia", storage: { voiceCfg: { on: true } } });
  await page.click("[data-keep=voice] summary");
  await expect(page.locator("[name=voice] option")).toHaveCount(2);
  await page.click("[data-do=try-voice]");
  await expect.poll(() => callsTo(page, "TextToSpeech.speak")).toHaveLength(1);
  const [options] = await callsTo(page, "TextToSpeech.speak");
  expect(options).toMatchObject({ lang: "ar-SA", voice: 2 });
});
