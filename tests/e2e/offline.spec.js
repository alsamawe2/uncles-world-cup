/* العمل بلا إنترنت، وتحديث النسخة بلا قطع لعبة جارية */
import { serve } from "../../tools/server.mjs";
import { expect, test } from "./support/fixtures.js";
import { playUntilResult } from "./support/rooms.js";

const waitForWorker = (page) =>
  page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");

test("بعد أول زيارة يعمل كل شيء بلا إنترنت", async ({ device }) => {
  test.slow();
  const page = await device({ name: "علي", path: "?sw&fast" });
  await waitForWorker(page);
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.locator("[data-go=dom]")).toBeVisible();
  for (const id of ["quiz", "said", "salfa", "mafia"]) {
    await page.click(`[data-go=${id}]`);
    await expect(
      page.locator(`[data-screen=${id}] .panel, [data-screen=${id}] .stage`).first(),
    ).toBeVisible();
    await page.click("[data-home]");
  }
  await page.click("[data-go=dom]");
  await page.click("[data-do=solo]");
  await playUntilResult(page, "dom");
  await page.click("[data-settings]");
  await page.selectOption("[data-setting=lang]", "es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

test.describe("نسخة جديدة", () => {
  /** موقع يمكن تبديل نسخته أثناء الاختبار. */
  async function updatableSite() {
    let version = "one";
    const server = await serve("www", {
      patch: (path, body) => (path === "sw.js" ? `${body}\n/* ${version} */` : body),
    });
    return { ...server, release: () => (version = "two") };
  }

  test("تُثبّت وحدها في الرئيسية", async ({ device }) => {
    const site = await updatableSite();
    const page = await device();
    await page.goto(`${site.url}?sw`);
    await waitForWorker(page);
    site.release();
    const reloaded = page.waitForEvent("load");
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await reloaded;
    await expect(page.locator("[data-go=dom]")).toBeVisible();
    site.close();
  });

  test("تنتظر إذن اللاعب أثناء اللعب", async ({ device }) => {
    const site = await updatableSite();
    const page = await device({ name: "علي" });
    await page.goto(`${site.url}?sw&fast#dom`);
    await waitForWorker(page);
    await page.click("[data-do=solo]");
    await page.evaluate(() => (window.isSamePage = true));
    site.release();
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await expect(page.locator(".update-bar")).toBeVisible();
    await expect(page.locator(".tiles")).toBeVisible();
    expect(await page.evaluate(() => window.isSamePage)).toBe(true);
    const reloaded = page.waitForEvent("load");
    await page.click(".update-bar button");
    await reloaded;
    site.close();
  });
});
