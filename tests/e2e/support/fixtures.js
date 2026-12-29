/* أدوات الاختبار: device() يفتح «هاتفًا» جديدًا، وكل خطأ في صفحته أو مخالفة لسياسة الأمان يُفشل الاختبار */
import { expect, test as base } from "@playwright/test";
import { serve } from "../../../tools/server.mjs";
import { Cloud, sessionOf } from "./cloud.js";

export { expect };

/* أخطاء شبكة متوقعة: خوادم الإنترنت محجوبة، والاتصال المباشر يُقطع عمدًا في بعض الاختبارات */
const EXPECTED = /ERR_FAILED|ERR_INTERNET_DISCONNECTED|WebSocket connection to/;

export const test = base.extend({
  site: [
    // eslint-disable-next-line no-empty-pattern -- الشكل الذي يطلبه Playwright
    async ({}, use) => {
      const server = await serve("www");
      await use(server.url);
      server.close();
    },
    { scope: "worker" },
  ],

  // eslint-disable-next-line no-empty-pattern -- الشكل الذي يطلبه Playwright
  cloud: async ({}, use) => use(new Cloud()),

  /**
   * device({name, path, lang, theme, user, storage, init}) ← صفحة جاهزة، وأي خيار آخر يذهب للمتصفح.
   * path: ما بعد عنوان الموقع، مثل "?fast#dom". user: معرّف حساب مسجّل دخوله مسبقًا.
   * init: دالة تعمل داخل الصفحة قبل كود التطبيق.
   */
  device: async ({ browser, site, cloud }, use) => {
    const contexts = [];
    const problems = [];
    await use(async ({ name = "", path = "", lang, theme, user, storage = {}, init, ...options } = {}) => {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        ...options,
      });
      contexts.push(context);
      await cloud.attach(context);
      const saved = {
        sfx3: { music: false, fx: false },
        voiceCfg: { on: false },
        ...(name && { joinName: name }),
        ...(lang && { lang }),
        ...(theme && { theme }),
        ...(user && { "uwc-auth": sessionOf(user), sbOn: 1 }),
        ...storage,
      };
      await context.addInitScript((entries) => {
        if (sessionStorage.prepared) return; // مرة واحدة: ما تغيّره الصفحة يبقى بعد تحديثها
        sessionStorage.prepared = "1";
        for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value));
      }, saved);
      if (init) await context.addInitScript(init);
      const page = await context.newPage();
      const report = (text) => problems.push(`${name || "device"}: ${text}`);
      page.on("pageerror", (error) => report(error.stack));
      page.on("console", (message) => {
        if (message.type() === "error" && !EXPECTED.test(message.text())) report(message.text());
      });
      await page.goto(site + path);
      return page;
    });
    await Promise.all(contexts.map((context) => context.close()));
    expect(problems).toEqual([]);
  },
});
