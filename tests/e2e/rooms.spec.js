/* الغرف: كل «هاتف» متصفح مستقل، والاتصال بينها حقيقي */
import { expect, test } from "./support/fixtures.js";
import { createRoom, expectPlayers, inviteLink, playUntilResult, text } from "./support/rooms.js";

const TABLES = ["dom", "kon", "tar", "trx"];

for (const game of TABLES) {
  test(`${game}: a full round against bots`, async ({ device }) => {
    test.slow();
    const page = await device({ name: "علي", path: `?fast#${game}` });
    await page.click(`[data-screen="${game}"] [data-do=solo]`);
    await playUntilResult(page, game);
    await expect(page.locator(".table__over h2")).not.toBeEmpty();
    await expect(page.locator(".table__xp")).toHaveCount(game === "trx" ? 0 : 1); // التركس: الخبرة للمباراة كلها
    await page.click("[data-do=next]");
    await expect(page.locator(".table__over")).toBeHidden();
  });

  test(`${game}: two phones and bots play a round`, async ({ device }) => {
    test.slow();
    const host = await device({ name: "علي", path: `?fast#${game}` });
    const code = await createRoom(host, game);
    const guest = await device({ name: "محمد", path: inviteLink(game, code, "&fast") });
    await expectPlayers(host, game, 2);
    await expectPlayers(guest, game, 2);
    await host.click("[data-do=start]");
    await Promise.all([playUntilResult(host, game), playUntilResult(guest, game)]);
    const title = await host.locator(".table__over h2").innerText();
    await expect(guest.locator(".table__over h2")).toHaveText(title);
    await expect(guest.locator(".table__over .note").last()).toBeVisible(); // بانتظار المنظّم
    await host.click("[data-do=lobby]");
    await expectPlayers(host, game, game === "dom" || game === "kon" ? 2 : 4);
    await expect(guest.locator(".roster")).toBeVisible();
  });
}

test("quiz room: everyone answers, and all see the same ranking", async ({ device }) => {
  const host = await device({ name: "علي", path: "?fast#qz" });
  const code = await createRoom(host, "qz");
  const guest = await device({ name: "محمد", path: inviteLink("qz", code, "&fast") });
  await expectPlayers(host, "qz", 2);
  await host.click("[data-do=start]");
  await expect(guest.locator(".option")).toHaveCount(4);
  await expect(guest.locator(".stage__text")).toHaveText(await host.locator(".stage__text").innerText());
  await guest.locator(".option").first().click();
  await expect(host.locator("[data-do=again]")).toBeVisible({ timeout: 40_000 });
  await expect(host.locator(".ranking li")).toHaveCount(2);
  const names = (page) => page.locator(".ranking .players__name").allInnerTexts();
  expect(await names(guest)).toEqual(await names(host));
});

test("feast: phones see the same map and the same end", async ({ device }) => {
  test.slow();
  const host = await device({ name: "علي", path: "?fast#azm" });
  const code = await createRoom(host, "azm");
  const guest = await device({ name: "محمد", path: inviteLink("azm", code, "&fast") });
  await expectPlayers(host, "azm", 2);
  for (let i = 0; i < 3; i++) await host.click("[data-do=add-bot]");
  await host.click("[data-do=start]");
  await expect(guest.locator("canvas")).toBeVisible();
  await expect(guest.locator(".feast__needs li")).not.toHaveCount(0);
  await expect(host.locator(".feast__over h2")).toBeVisible({ timeout: 60_000 });
  await expect(guest.locator(".feast__over h2")).toHaveText(await host.locator(".feast__over h2").innerText());
});

test("a player who loses the connection returns to the same seat", async ({ device }) => {
  const host = await device({ name: "علي", path: "?fast#dom" });
  const code = await createRoom(host, "dom");
  const guest = await device({ name: "محمد", path: inviteLink("dom", code, "&fast") });
  await expectPlayers(host, "dom", 2);
  await host.click("[data-do=start]");
  await expect(guest.locator(".tiles .domino")).toHaveCount(7);
  const hand = await guest.locator(".tiles").innerHTML();
  await guest.reload();
  await expect(guest.locator(".tiles .domino")).toHaveCount(7);
  expect((await guest.locator(".tiles").innerHTML()).match(/tile:\d-\d/g)).toEqual(hand.match(/tile:\d-\d/g));
  await expect(host.locator(".seat.is-away")).toHaveCount(0);
});

test("same names are told apart, a removed player cannot return, closing tells everyone", async ({ device }) => {
  const host = await device({ name: "علي", path: "#dom" });
  const code = await createRoom(host, "dom");
  const first = await device({ name: "محمد", path: inviteLink("dom", code) });
  await expectPlayers(host, "dom", 2);
  const second = await device({ name: "محمد", path: inviteLink("dom", code) });
  await expectPlayers(host, "dom", 3);
  await expect(host.locator(".roster")).toContainText("محمد 2");

  await host.locator("[data-do^='kick:']").first().click();
  await expect(first.locator(".note--error")).toHaveText(text("net.bye"));
  await expectPlayers(second, "dom", 2);
  await first.fill("[name=code]", code);
  await first.press("[name=code]", "Enter");
  await expect(first.locator(".note--error")).toBeVisible();
  await expectPlayers(host, "dom", 2);

  await host.click("[data-do=leave]");
  await expect(second.locator(".note--error")).toBeVisible();
});

test("a wrong code, a full room, and a game that already started", async ({ device }) => {
  const host = await device({ name: "علي", path: "?fast#tar" });
  const code = await createRoom(host, "tar");
  for (let i = 0; i < 3; i++) await host.click("[data-do=add-bot]");
  const late = await device({ name: "محمد", path: inviteLink("tar", code, "&fast") });
  await expect(late.locator(".note--error")).toHaveText(text("net.full"));
  await late.fill("[name=code]", "ZZZZZZ");
  await late.press("[name=code]", "Enter");
  await expect(late.locator(".note--error")).toHaveText(text("net.nocode"));
  await host.locator("[data-do^='kick:']").first().click();
  await host.click("[data-do=start]");
  await late.fill("[name=code]", code);
  await late.press("[name=code]", "Enter");
  await expect(late.locator(".note--error")).toHaveText(text("net.started"));
});

test("leaving a game asks first, and the home screen offers the way back", async ({ device }) => {
  const page = await device({ name: "علي", path: "?fast#dom" });
  await page.click("[data-do=solo]");
  await expect(page.locator(".tiles .domino")).toHaveCount(7);
  await page.click("[data-home]");
  await expect(page.locator(".room-bar")).toBeVisible();
  await page.click(".room-bar [data-go]");
  await expect(page.locator(".tiles")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".sheet [data-ok]")).toBeVisible();
  await page.click(".sheet .btn[data-close]");
  await expect(page.locator(".sheet")).toHaveCount(0);
  await expect(page.locator(".tiles")).toBeVisible();
  await page.goBack();
  await page.click(".sheet [data-ok]");
  await expect(page.locator("[data-do=solo]")).toBeVisible();
});

test("reactions reach every phone", async ({ device }) => {
  const host = await device({ name: "علي", path: "?fast#dom" });
  const code = await createRoom(host, "dom");
  const guest = await device({ name: "محمد", path: inviteLink("dom", code, "&fast") });
  await expectPlayers(host, "dom", 2);
  await host.click("[data-do=start]");
  await guest.click("[data-do=reactions]");
  await guest.click("[data-do='react:0']");
  await expect(host.locator(".bubble")).toHaveText("😂");
  await expect(guest.locator(".bubble")).toHaveText("😂");
});
