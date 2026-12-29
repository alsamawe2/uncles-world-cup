/* المافيا: جولة كاملة على جهاز واحد، وجولة في غرفة يختار فيها كل لاعب من موبايله */
import { expect, test } from "./support/fixtures.js";
import { createRoom, expectPlayers, inviteLink, text } from "./support/rooms.js";

const NAMES = ["علي", "محمد", "سجاد", "حسن", "كرار", "جعفر"];

/** يلعب الجولة حتى تظهر بطاقة الفائز: أي زر متاح بترتيب الأولوية. */
const playToEnd = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const root = document.querySelector("[data-screen=mafia]");
        const STEPS = [
          "[data-do=seen]",
          "[data-do=confirm-pick]:not(:disabled)",
          "[data-do^='select:'][aria-pressed=false]",
          "[data-do=announce]",
          "[data-do=confirm-vote]",
          "[data-do^='vote:']",
        ];
        const timer = setInterval(() => {
          if (
            root.querySelector(
              ".secret__card--face[data-tone] ~ *, .secret .secret__card--face[data-tone]",
            ) &&
            root.querySelector("ol.group")
          ) {
            clearInterval(timer);
            resolve();
            return;
          }
          for (const step of STEPS) {
            const button = root.querySelector(step);
            if (button) return button.click();
          }
        }, 40);
      }),
  );

test("جهاز واحد: البطاقات بترتيب الأسماء، ثم ليالٍ وتصويت حتى الفوز", async ({ device }) => {
  test.slow();
  const page = await device({ path: "?fast#mafia" });
  await page.fill("[data-names]", NAMES.join("\n"));
  await expect(page.locator("[data-do=deal]")).toBeEnabled();
  await page.click("[data-do=deal]");
  const roles = [];
  for (const name of NAMES) {
    await expect(page.locator(".secret__card--back h2")).toHaveText(name);
    await page.click("[data-do=reveal]");
    roles.push(await page.locator(".secret__card--face h2").innerText());
    await page.click("[data-do=hide]");
  }
  expect(new Set(roles).size).toBeGreaterThan(2);
  await expect(page.locator("[data-do=begin]")).toBeVisible();
  await expect(page.locator("[data-screen=mafia]")).not.toContainText(roles[0]); // لا أدوار ظاهرة قبل البدء
  await page.click("[data-do=begin]");
  await expect(page.locator(".night")).toBeVisible();
  await playToEnd(page);
  await expect(page.locator("ol.group li")).toHaveCount(NAMES.length);
  await page.click("[data-do=exit]");
  await expect(page.locator("[data-names]")).toHaveValue(NAMES.join("\n"));
});

test("جهاز واحد: منظّم بشري يحدد من مات ويوقف الجولة", async ({ device }) => {
  const page = await device({ path: "?fast#mafia", storage: { devLead: false } });
  await page.fill("[data-names]", NAMES.join("\n"));
  await page.click("[data-do=deal]");
  for (let i = 0; i < NAMES.length; i++) {
    await page.click("[data-do=reveal]");
    await page.click("[data-do=hide]");
  }
  await page.click("[data-do=begin]");
  await page.click("[data-do='dead:0']", { timeout: 20_000 });
  await page.click("[data-do=announce]");
  await expect(page.locator("[data-do^='vote:']").first()).toBeVisible();
  await expect(page.locator("[data-do='vote:0']")).toHaveCount(0); // الميت لا يُصوَّت عليه
  await page.goBack();
  await expect(page.locator("[data-do=begin]")).toBeVisible();
});

test("غرفة: لكل هاتف بطاقته السرية، ويختار منه ليلًا", async ({ device }) => {
  test.slow();
  const host = await device({ name: NAMES[0], path: "?fast#mafia", storage: { hostPlays: true } });
  await host.click("[data-do='mode:room']");
  const code = await createRoom(host, "mafia");
  const guests = [];
  for (const name of NAMES.slice(1, 5))
    guests.push(await device({ name, path: inviteLink("mafia", code, "&fast") }));
  await expectPlayers(host, "mafia", 5);
  await host.click("[data-do=start]");
  const phones = [host, ...guests];
  const roles = [];
  for (const phone of phones) {
    await phone.click("[data-do=card]");
    roles.push(await phone.locator(".secret__card--face h2").innerText());
    await phone.click("[data-do=card]");
  }
  expect(roles).toContain(text("role.mafia"));

  /* كل موبايل يختار أول هدف حين يُنادى دوره */
  for (const phone of phones) {
    await phone.evaluate(() => {
      const root = document.querySelector("[data-screen=mafia]");
      setInterval(() => {
        const isChosen = root.querySelector("[data-do^='target:'][aria-pressed=true]");
        if (!isChosen) root.querySelector("[data-do^='target:']")?.click();
      }, 50);
    });
  }
  await host.click("[data-do=begin]");
  await expect(guests[0].locator(".phase--night")).toBeVisible();
  await playToEnd(host);
  const winner = await host.locator(".secret .secret__card--face h2").first().innerText();
  for (const guest of guests) await expect(guest.locator(".secret__card--face h2")).toHaveText(winner);
  await host.click("[data-do=exit]");
  await expectPlayers(host, "mafia", 5);
});

test("رابط غرفة قديم بلا اسم لعبة يفتح المافيا", async ({ device }) => {
  const host = await device({ name: "علي", path: "#mafia" });
  await host.click("[data-do='mode:room']");
  const code = await createRoom(host, "mafia");
  const guest = await device({ name: "محمد", path: `?room=${code}` });
  await expectPlayers(host, "mafia", 2);
  await expectPlayers(guest, "mafia", 2);
});
