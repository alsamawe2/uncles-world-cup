/* ألعاب الجهاز الواحد بطورها الجماعي: جولة كاملة من كل لعبة («1 ضد 1» في duel.spec.js) */
import { expect, test } from "./support/fixtures.js";

const PHOTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

/** يفتح اللعبة على «جماعي». */
async function openGroup(device, options) {
  const page = await device(options);
  await page.click("[data-do=group]");
  return page;
}

const addPlayer = async (page, name) => {
  await page.fill(".players input", name);
  await page.press(".players input", "Enter");
  await expect(page.locator(".players__list")).toContainText(name);
};

test("المسابقة: كشف الجواب ومنح النقاط، واللوحة نفسها في كل الألعاب", async ({ device }) => {
  const page = await openGroup(device, { path: "#quiz" });
  await addPlayer(page, "علي");
  await addPlayer(page, "محمد");
  await page.click("[data-do=next]");
  await expect(page.locator(".stage__text")).not.toBeEmpty();
  await expect(page.locator(".stage__answer")).toHaveCount(0);
  await page.click("[data-do=reveal]");
  await expect(page.locator(".stage__answer")).not.toBeEmpty();
  await page.click("[data-do='award:0']");
  await expect(page.locator(".players__list li").first()).toContainText("علي");
  await expect(page.locator(".players__list li b").first()).not.toHaveText("0");

  await page.click("[data-home]");
  await page.click("[data-go=said]");
  await page.click("[data-screen=said] [data-do=group]");
  await expect(page.locator(".players__list li")).toHaveCount(2);
  await page.click("[data-do=zero]");
  await expect(page.locator(".players__list li b").first()).toHaveText("0");
});

test("المسابقة: اختيارات ووقت، والجواب الصحيح يظهر عند انتهائه", async ({ device }) => {
  const page = await openGroup(device, { path: "#quiz" });
  await page.click("[data-do='mode:opt']");
  await page.click("[data-do=next]");
  await expect(page.locator(".option")).toHaveCount(4);
  await page.locator(".option").first().click();
  await expect(page.locator(".option.is-right")).toHaveCount(1);
  await page.clock.install();
  await page.click("[data-do=next]");
  await page.clock.runFor(21_000);
  await expect(page.locator(".option.is-right")).toHaveCount(1);
  await expect(page.locator(".stage__answer")).toContainText("انتهى الوقت");
});

test("المسابقة: التصنيف يعطي أسئلته فقط وبلا تكرار", async ({ device }) => {
  const page = await openGroup(device, { path: "#quiz", lang: "en" });
  await page.click("[data-do='category:0']");
  const name = await page.locator("[data-do='category:0']").innerText();
  const left = Number((await page.locator("[data-meta] span").innerText()).match(/\d+/)[0]);
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    await page.click("[data-do=next]");
    await expect(page.locator(".stage__head")).toContainText(name);
    seen.add(await page.locator(".stage__text").innerText());
  }
  expect(seen.size).toBe(12);
  await expect(page.locator("[data-meta] span")).toContainText(String(left - 12));
});

test("خمّن الشخصية: التلميحات، و20 سؤال بسجل الأسئلة", async ({ device }) => {
  const page = await openGroup(device, { path: "#guess" });
  await addPlayer(page, "علي");
  await page.click("[data-do=character]");
  await expect(page.locator(".clues li")).toHaveCount(1);
  await page.click("[data-do=hint]");
  await expect(page.locator(".clues li")).toHaveCount(2);
  await page.click("[data-do=reveal]");
  await expect(page.locator(".stage__answer b")).not.toBeEmpty();

  await page.click("[data-do='mode:q20']");
  await page.click("[data-do=random]");
  const secret = await page.inputValue("[name=secret]");
  await page.click("[data-do=start]");
  await page.fill("[name=question]", "هل هو حي؟");
  await page.click("[data-do='answer:n']");
  await expect(page.locator(".qa-log li")).toHaveCount(1);
  await expect(page.locator(".stage")).not.toContainText(secret);
  await page.click("[data-do=guessed]");
  await expect(page.locator(".stage__answer")).toContainText(secret);
  await page.goBack();
  await expect(page.locator("[name=secret]")).toBeVisible();
});

test("من القائل، وأكمل البيت", async ({ device }) => {
  const page = await openGroup(device, { path: "#said" });
  for (const mode of ["who", "verse"]) {
    await page.click(`[data-do='mode:${mode}']`);
    await page.click("[data-do=next]");
    await expect(page.locator(".stage__text")).not.toBeEmpty();
    await page.click("[data-do=reveal]");
    await expect(page.locator(".stage__answer")).not.toBeEmpty();
  }
});

test("من الصورة: المشاهير، وصور المستخدم", async ({ device }) => {
  const page = await openGroup(device, { path: "#pic" });
  await page.click("[data-do=next]");
  await expect(page.locator(".stage__photo")).toHaveJSProperty("complete", true);
  expect(await page.locator(".stage__photo").evaluate((img) => img.naturalWidth)).toBeGreaterThan(100);
  await page.click("[data-do=reveal]");
  await expect(page.locator(".stage__answer")).not.toBeEmpty();

  await page.click("[data-do='mode:mine']");
  await page.fill("[name=name]", "عمو جاسم");
  await page.setInputFiles("input[type=file]", { name: "a.png", mimeType: "image/png", buffer: PHOTO });
  await expect(page.locator(".photo-list li")).toHaveCount(1);
  await page.click("[data-do=next]");
  await page.click("[data-do=reveal]");
  await expect(page.locator(".stage__answer")).toHaveText("عمو جاسم");
  await page.reload();
  await page.click("[data-do=group]");
  await page.click("[data-do='mode:mine']");
  await page.click("[data-do='remove:0']");
  await expect(page.locator(".photo-list")).toHaveCount(0);
});

test("برّه السالفة: الكل يرى الموضوع نفسه إلا واحدًا", async ({ device }) => {
  const page = await device({ path: "#salfa" });
  for (let i = 0; i < 4; i++) await page.click("[data-do='players:-1']");
  await page.fill("textarea", "علي\nمحمد\nسجاد\nحسن");
  await page.click("[data-do=deal]");
  const faces = [];
  for (const name of ["علي", "محمد", "سجاد", "حسن"]) {
    await expect(page.locator(".secret__card--back h2")).toHaveText(name);
    await page.click("[data-do=reveal]");
    faces.push(await page.locator(".secret__card--face").innerText());
    await page.click("[data-do=hide]");
  }
  expect(new Set(faces).size).toBe(2);
  const counts = faces.map((face) => faces.filter((other) => other === face).length).sort();
  expect(counts).toEqual([1, 3, 3, 3]);
  await page.click("[data-do=showAll]");
  await page.click("[data-do=showAll]");
  await expect(page.locator(".group")).toBeVisible();
  await page.click("[data-do=again]");
  await expect(page.locator("textarea")).toBeVisible();
});
