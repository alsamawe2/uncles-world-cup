/* الهيكل: كل الشاشات بكل اللغات والمقاسات، التباين، الإعدادات، وزر الرجوع */
import { readFileSync } from "node:fs";
import { expect, test } from "./support/fixtures.js";

const KEYS = Object.keys(JSON.parse(readFileSync("src/i18n/ar.json", "utf8")));

const SCREENS = [
  "home",
  "quiz",
  "guess",
  "said",
  "pic",
  "salfa",
  "mafia",
  "qz",
  "azm",
  "dom",
  "kon",
  "tar",
  "trx",
  "acct",
  "privacy",
];
const SIZES = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

/** يفحص الشاشة الظاهرة: لا تمرير أفقي، لا مفاتيح ترجمة خام، لا أيقونة مفقودة، وأزرار تُلمس بسهولة. */
const inspect = (page) =>
  page.evaluate(
    (keys) => {
      const isShown = (el) => el.checkVisibility();
      const problems = [];
      if (document.documentElement.scrollWidth > innerWidth) problems.push("horizontal scroll");
      const words = document.body.innerText.split(/\s+/);
      const raw = words.find((word) => keys.includes(word) || ["undefined", "null", "NaN"].includes(word));
      if (raw) problems.push(`raw text ${raw}`);
      for (const use of document.querySelectorAll("use")) {
        const id = use.getAttribute("href");
        if (!document.querySelector(id)) problems.push(`missing icon ${id}`);
      }
      for (const button of document.querySelectorAll("button:not(.link-btn), .select, .input")) {
        const { width, height } = button.getBoundingClientRect();
        if (isShown(button) && (height < 34 || width < 34))
          problems.push(`small target ${button.className} ${width}x${height}`);
      }
      for (const button of document.querySelectorAll("button")) {
        if (isShown(button) && !button.innerText.trim() && !button.ariaLabel)
          problems.push(`unnamed button ${button.outerHTML.slice(0, 80)}`);
      }
      return [...new Set(problems)];
    },
    KEYS.filter((key) => key.includes(".")),
  );

const openScreen = async (page, id) => {
  await page.evaluate((hash) => (location.hash = hash), id === "home" ? "" : id);
  await expect(page.locator(`[data-screen="${id}"]`)).toBeVisible();
  await expect(page.locator("[data-loading]")).toBeHidden();
};

for (const lang of ["ar", "en", "es"]) {
  test(`كل الشاشات سليمة بكل المقاسات (${lang})`, async ({ device }) => {
    const page = await device({ lang });
    await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    for (const size of SIZES) {
      await page.setViewportSize(size);
      for (const id of SCREENS) {
        if (id === "said" && lang !== "ar") continue;
        await openScreen(page, id);
        expect(await inspect(page), `${id} at ${size.width}`).toEqual([]);
      }
    }
  });
}

for (const theme of ["light", "dark"]) {
  test(`النص مقروء على خلفيته (${theme})`, async ({ device }) => {
    const page = await device({ theme });
    const low = await page.evaluate(() => {
      const styles = getComputedStyle(document.documentElement);
      const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      const luminance = (name) => {
        canvas.fillStyle = styles.getPropertyValue(name);
        canvas.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => {
          const part = value / 255;
          return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = ([a, b]) => {
        const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return (light + 0.05) / (dark + 0.05);
      };
      return [
        ["--on-felt", "--felt"],
        ["--on-felt-soft", "--felt"],
        ["--on-felt-soft", "--felt-deep"],
        ["--ink", "--paper"],
        ["--ink-soft", "--paper"],
        ["--ink-soft", "--paper-2"],
        ["--brand-ink", "--paper"],
        ["--red-ink", "--paper"],
        ["--red-ink", "--red-tint"],
        ["--card-red", "--card"],
        ["--on-felt", "--brand"],
        ["--on-felt", "--red"],
      ].filter((pair) => ratio(pair) < 4.5);
    });
    expect(low).toEqual([]);
  });
}

test("اللغة والمظهر يتغيران من الإعدادات ويُحفظان", async ({ device }) => {
  const page = await device();
  await page.click("[data-settings]");
  await page.selectOption("[data-setting=lang]", "en");
  await expect(page.locator(".sheet h2")).toHaveText("Settings");
  await expect(page.locator("[data-title]")).toHaveText("Uncles World Cup");
  await page.click("[data-do='theme:dark']");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.click("[data-close]");
  await expect(page.locator(".sheet")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("[data-title]")).toHaveText("Uncles World Cup");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("زر الرجوع يغلق النافذة ثم اللعبة", async ({ device }) => {
  const page = await device();
  await page.click("[data-go=kon]");
  await page.click("[data-help]");
  await expect(page.locator(".sheet li")).not.toHaveCount(0);
  await page.goBack();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page.locator("[data-screen=kon]")).toBeVisible();
  await page.click("[data-help]");
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page.locator("[data-screen=kon]")).toBeVisible();
  await page.goBack();
  await expect(page.locator("[data-screen=home]")).toBeVisible();
});

test("رابط يفتح لعبة مباشرة: الرجوع منه إلى الرئيسية", async ({ device }) => {
  const page = await device({ path: "#dom" });
  await expect(page.locator("[data-screen=dom]")).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-screen=dom]")).toBeVisible();
  await page.goBack();
  await expect(page.locator("[data-screen=home]")).toBeVisible();
});

test("شريط المستوى يفتح الإنجازات", async ({ device }) => {
  const page = await device();
  await page.click("[data-level]");
  await expect(page.locator(".sheet .level-head")).toBeVisible();
});
