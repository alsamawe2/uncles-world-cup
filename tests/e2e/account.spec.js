/* الحساب: الدخول، الأصدقاء، الكلانات، الدعوات، وترتيب الأسبوع */
import { expect, test } from "./support/fixtures.js";
import { expectPlayers, playUntilResult, text } from "./support/rooms.js";

test.beforeEach(({ cloud }) => {
  cloud.addUser("ali", "علي", "ALI234");
  cloud.addUser("mhd", "محمد", "MHD567");
});

const openTab = (page, id) => page.click(`[data-do='tab:${id}']`);
const profileName = (page) => page.locator("[data-form=rename] input");

test("العودة من Google تسجّل الدخول وتنظّف الرابط", async ({ device }) => {
  const page = await device({ path: "?code=ali", storage: { "uwc-auth-code-verifier": "verifier" } });
  await expect(profileName(page)).toHaveValue("علي");
  await expect.poll(() => new URL(page.url()).search).toBe("");
  await page.reload();
  await expect(profileName(page)).toHaveValue("علي");
  /* اسم الحساب جاهز في الغرف */
  await page.click("[data-home]");
  await page.click("[data-go=dom]");
  await expect(page.locator("[name=player]")).toHaveValue("علي");
});

test("إلغاء الدخول له رسالة واضحة", async ({ device }) => {
  const page = await device({ path: "?error=access_denied&error_description=User+denied+access" });
  await expect(page.locator(".note--error")).toHaveText(text("acc.errCancel"));
  await expect(page.locator("[data-do=sign-in]")).toBeEnabled();
});

test("الأصدقاء: طلب، وقبول من الهاتف الثاني، ثم لعبة معًا", async ({ device }) => {
  const ali = await device({ user: "ali", path: "#acct" });
  const mhd = await device({ user: "mhd", path: "#acct" });
  await expect(profileName(mhd)).toHaveValue("محمد");
  await ali.fill("[data-form=friend] input", "zzz");
  await ali.click("[data-form=friend] button");
  await expect(ali.locator(".toast")).toHaveText(text("acc.badId"));
  await ali.fill("[data-form=friend] input", "mhd567");
  await ali.click("[data-form=friend] button");
  await mhd.click("[data-do='accept-friend:ali']");
  await ali.click("[data-do='play:u:mhd']");
  await ali.click("[data-do='game:dom']");
  await expectPlayers(ali, "dom", 1);
  await mhd.click("[data-screen=acct] [data-do^='accept:']");
  await expectPlayers(ali, "dom", 2);
  await expectPlayers(mhd, "dom", 2);
  await expect(ali.locator("[data-screen=dom] .roster")).toContainText("محمد");
});

test("الكلان: إنشاء، وانضمام برابط، ودعوة الأعضاء، وإخراج عضو", async ({ device, cloud }) => {
  const ali = await device({ user: "ali", path: "#acct" });
  await openTab(ali, "clans");
  await ali.fill("[data-form=clan] input", "عمام الحي");
  await ali.click("[data-form=clan] button");
  await ali.click("details summary");
  const code = await ali.locator("[data-do^='share-clan'] b").innerText();
  expect(code).toBe(cloud.tables.clans[0].code);

  const mhd = await device({ user: "mhd", path: `?clan=${code}#acct` });
  await expect(mhd.locator("details summary")).toContainText("عمام الحي");
  await expect(ali.locator("details .roster li")).toHaveCount(2);
  await mhd.click("[data-home]");
  await ali.click("[data-do^='play:c:']");
  await ali.click("[data-do='game:mafia']");
  await expect(mhd.locator(".invite-bar")).toContainText("عمام الحي");
  await mhd.click(".invite-bar [data-do^='accept:']");
  await expectPlayers(ali, "mafia", 2);

  await ali.click("[data-home]");
  await ali.click("[data-account]");
  await ali.click("[data-do^='kick:']");
  await expect(ali.locator("[data-screen=acct] details .roster li")).toHaveCount(1);
});

test("نتيجة الجولة تدخل ترتيب الأسبوع", async ({ device, cloud }) => {
  cloud.befriend("ali", "mhd");
  const page = await device({ user: "ali", path: "?fast#dom" });
  await expect(page.locator("[name=player]")).toHaveValue("علي");
  await page.click("[data-do=solo]");
  await playUntilResult(page, "dom");
  await expect.poll(() => cloud.tables.results.length).toBe(1);
  expect(cloud.tables.results[0]).toMatchObject({ user: "ali", game: "dom", solo: true });
  await expect.poll(() => cloud.tables.progress.length).toBe(1);
  await page.click("[data-home]");
  await page.click("[data-account]");
  await openTab(page, "week");
  await expect(page.locator(".ranking li")).toHaveCount(1);
  await expect(page.locator(".ranking li")).toContainText("علي");
});

test("تسجيل الخروج وحذف الحساب", async ({ device, cloud }) => {
  const page = await device({ user: "ali", path: "#acct" });
  await page.click("[data-do=sign-out]");
  await expect(page.locator("[data-do=sign-in]")).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-do=sign-in]")).toBeVisible();

  const other = await device({ user: "mhd", path: "#acct" });
  await other.click("[data-do=delete]");
  await other.click(".sheet [data-ok]");
  await expect(other.locator("[data-do=sign-in]")).toBeVisible();
  expect(cloud.tables.profiles.map(({ id }) => id)).toEqual(["ali"]);
});

test("الاسم الجديد يصل للأصدقاء", async ({ device, cloud }) => {
  cloud.befriend("ali", "mhd");
  const page = await device({ user: "ali", path: "#acct" });
  await profileName(page).fill("أبو حسين");
  await page.click("[data-form=rename] button");
  await expect(page.locator(".toast")).toHaveText(text("acc.saved"));
  const friend = await device({ user: "mhd", path: "#acct" });
  await expect(friend.locator(".roster")).toContainText("أبو حسين");
});
