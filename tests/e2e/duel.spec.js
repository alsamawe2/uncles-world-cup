/* «1 ضد 1» في ألعاب الجهاز الواحد: ضد الروبوت، ووجهًا لوجه مع صديق */
import { expect, test } from "./support/fixtures.js";
import { inspect, SIZES } from "./support/inspect.js";

const GAMES = ["quiz", "guess", "said", "pic"];
const NEAR = 0; // صاحب الجهاز
const FAR = 1; // الجالس قبالته

const side = (page, seat) => page.locator(`.side[data-seat="${seat}"]`);
const count = (page) => page.locator(".versus__count").first();

async function startWithFriend(page) {
  await page.click("[data-do=friend]");
  await page.fill("[name=p0]", "علي");
  await page.fill("[name=p1]", "محمد");
  await page.press("[name=p1]", "Enter");
  await expect(page.locator(".sheet")).toHaveCount(0);
}

const bothReady = async (page) => {
  for (const seat of [NEAR, FAR]) await side(page, seat).locator("[data-do=ready]").click();
};

/** يجيب عن كل سؤال من كل جهة حتى تظهر النتيجة. */
const playToEnd = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const timer = setInterval(() => {
          for (const box of document.querySelectorAll(".side")) {
            box.querySelector(".option:not(:disabled)")?.click();
          }
          if (!document.querySelector(".duel-end__title")) return;
          clearInterval(timer);
          resolve();
        }, 20);
      }),
  );

for (const id of GAMES) {
  test(`ضد الروبوت: مباراة كاملة وحدك (${id})`, async ({ device }) => {
    const page = await device({ name: "علي", path: `?fast#${id}` });
    await expect(page.locator(".players")).toHaveCount(0);
    await page.click("[data-do=robot]");
    await expect(page.locator(".app-foot")).toBeHidden();
    await expect(page.locator(".option")).toHaveCount(4);
    await playToEnd(page);
    await expect(page.locator(".ranking li")).toHaveCount(2);
    await expect(page.locator(".ranking li").first()).toContainText("علي");
    await expect(page.locator(".ranking small").first()).toContainText("10");
    await expect(page.locator(".table__xp")).toContainText("XP");
    await expect(page.locator(".app-foot")).toBeVisible();
    await page.click("[data-do=again]");
    await expect(count(page)).toHaveText("1/10");
  });
}

test("ضد الروبوت: لا يظهر الصحيح ولا اختياره حتى يجيب الاثنان", async ({ device }) => {
  const page = await device({ path: "#quiz" });
  await page.clock.install();
  await page.click("[data-do=robot]");
  await expect(page.locator(".option")).toHaveCount(4);
  await page.clock.pauseAt(Date.now() + 1000);
  await page.locator(".option").first().click();
  await expect(page.locator(".option[aria-pressed=true]")).toHaveCount(1);
  await expect(page.locator(".option:disabled")).toHaveCount(4);
  await expect(page.locator(".option.is-right, .option__who")).toHaveCount(0);
  await page.clock.runFor(2000);
  await expect(page.locator(".option.is-right")).toHaveCount(1);
  await expect(page.locator(".option.is-right .option__mark")).toHaveAccessibleName("صحيح!");
  await expect(page.locator(".option__who .avatar")).toHaveCount(2);
  await expect(count(page)).toHaveText("1/10");
  await page.click("[data-do=skip]");
  await expect(count(page)).toHaveText("2/10");
  await expect(page.locator(".option:disabled")).toHaveCount(0);

  await page.clock.runFor(16_000); // انتهى الوقت بلا جواب مني
  await expect(page.locator(".option.is-right")).toHaveCount(1);
  await expect(page.locator(".side__foot p")).toContainText("انتهى الوقت");
});

test("وجهًا لوجه: يبدأ حين يجهز الاثنان، ولكل منهما خياراته ونتيجته", async ({ device }) => {
  const page = await device({ path: "#quiz" });
  await page.clock.install();
  await startWithFriend(page);
  const [near, far] = [side(page, NEAR), side(page, FAR)];
  await near.locator("[data-do=ready]").click();
  await expect(page.locator(".option")).toHaveCount(0);
  await far.locator("[data-do=ready]").click();
  await expect(page.locator(".option")).toHaveCount(8);
  await page.clock.pauseAt(Date.now() + 1000);
  const options = async (box) => (await box.locator(".option").allInnerTexts()).sort();
  expect(await options(near)).toEqual(await options(far));
  await expect(near.locator(".stage__text")).toHaveText(await far.locator(".stage__text").innerText());

  await near.locator(".option").first().click();
  await expect(near.locator(".option:disabled")).toHaveCount(4);
  await expect(far.locator(".option:disabled")).toHaveCount(0);
  await expect(page.locator(".option[aria-pressed=true], .option__who, .option.is-right")).toHaveCount(0);

  await far.locator(".option").first().click();
  await page.clock.runFor(200);
  const [right] = await near.locator(".option.is-right .option__text").allInnerTexts();
  await expect(far.locator(".option.is-right .option__text")).toHaveText(right);
  const scores = (box) => box.locator(".versus__score b").allInnerTexts();
  expect(await scores(near)).toEqual((await scores(far)).reverse());

  await page.clock.runFor(4000);
  await expect(count(page)).toHaveText("2/10");
  /* إصبعان في اللحظة نفسها: المتصفح يطلق pointerdown وحده */
  for (const box of [near, far]) await box.locator(".option").last().dispatchEvent("pointerdown");
  await page.clock.runFor(200);
  await expect(page.locator(".option.is-right")).toHaveCount(2);
});

test("وجهًا لوجه: النتيجة بالأسماء، والأسماء محفوظة للمرة القادمة", async ({ device }) => {
  const page = await device({ path: "?fast#guess" });
  await startWithFriend(page);
  await bothReady(page);
  await playToEnd(page);
  await expect(page.locator(".ranking li")).toContainText(["علي", "محمد"]);
  await expect(page.locator(".table__xp")).toHaveCount(0);
  await page.click("[data-do=start]");
  await page.click("[data-do=friend]");
  await expect(page.locator("[name=p1]")).toHaveValue("محمد");
});

test("الرجوع يوقف المباراة، و«تابع» يكملها من السؤال نفسه", async ({ device }) => {
  const page = await device({ path: "#pic" });
  await page.clock.install();
  await page.click("[data-do=robot]");
  const photo = await page.locator(".stage__photo").getAttribute("src");
  await page.click("[data-settings]");
  await page.clock.runFor(60_000);
  await page.click("[data-close]");
  await expect(count(page)).toHaveText("1/10");
  await page.goBack();
  await expect(page.locator("[data-do=resume]")).toBeVisible();
  await expect(page.locator(".app-foot")).toBeVisible();
  await page.goBack();
  await expect(page.locator("[data-screen=home]")).toBeVisible();
  await page.clock.runFor(60_000);
  await page.click("[data-go=pic]");
  await page.click("[data-do=resume]");
  await expect(page.locator(".stage__photo")).toHaveAttribute("src", photo);
  await expect(count(page)).toHaveText("1/10");
});

test("الموضوع ومستوى الروبوت محفوظان، والأسئلة من الموضوع المختار", async ({ device }) => {
  const page = await device({ path: "?fast#quiz", lang: "en" });
  await page.click(".more-options summary");
  await page.selectOption("[name=pack]", "3");
  await page.click("[data-do='level:2']");
  await expect(page.locator("[data-do='level:2']")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[name=pack]")).toHaveValue("3");
  await page.reload();
  await page.click(".more-options summary");
  await expect(page.locator("[data-do='level:2']")).toHaveAttribute("aria-pressed", "true");
  const topic = await page.locator("[name=pack] option:checked").innerText();
  await page.click("[data-do=robot]");
  for (let n = 1; n <= 4; n++) {
    await expect(count(page)).toHaveText(`${n}/10`);
    await expect(page.locator(".stage__head")).toContainText(topic);
  }
});

test("تغيير اللغة وسط المباراة يرجع إلى البداية باللغة الجديدة", async ({ device }) => {
  const page = await device({ path: "#guess" });
  await page.click("[data-do=robot]");
  await expect(page.locator(".option")).toHaveCount(4);
  await page.click("[data-settings]");
  await page.selectOption("[data-setting=lang]", "en");
  await page.click("[data-close]");
  await expect(page.locator("[data-do=robot]")).toHaveText("Against the bot");
  await expect(page.locator("[data-do=resume]")).toHaveCount(0);
});

for (const lang of ["ar", "en", "es"]) {
  test(`كل شاشات «1 ضد 1» و«جماعي» سليمة بكل المقاسات (${lang})`, async ({ device }) => {
    test.slow();
    const page = await device({ lang });
    const check = async (what) => expect(await inspect(page), what).toEqual([]);
    /** المباراة تملأ الشاشة بلا تمرير. */
    const checkMatch = async (what) => {
      await check(what);
      const extra = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      expect(extra, `${what}: تمرير`).toBeLessThanOrEqual(0);
    };
    for (const id of GAMES) {
      if (id === "said" && lang !== "ar") continue;
      await page.click(`[data-go=${id}]`);
      const button = (name) => page.locator(`[data-screen=${id}] [data-do=${name}]`);
      for (const { width, height } of SIZES) {
        const at = `${id} ${width}`;
        await page.setViewportSize({ width, height });
        await button("robot").click();
        await expect(page.locator(".option")).toHaveCount(4);
        await checkMatch(`${at} robot`);
        await page.goBack();
        await expect(button("resume")).toBeVisible();
        await check(`${at} paused`);
        await button("friend").click();
        await check(`${at} names`);
        await page.press("[name=p1]", "Enter");
        await expect(page.locator(".sheet")).toHaveCount(0);
        await checkMatch(`${at} ready`);
        await bothReady(page);
        await expect(page.locator(".option")).toHaveCount(8);
        await checkMatch(`${at} face`);
        await page.goBack();
        await button("group").click();
        await expect(page.locator(".players")).toBeVisible();
        await check(`${at} group`);
        await page.goBack();
        await expect(button("group")).toBeVisible();
      }
      await page.goBack();
    }
  });
}
