/* المسار البديل: شبكات تمنع الاتصال المباشر بين الأجهزة، أو خادم تعارف متوقف */
import { expect, test } from "./support/fixtures.js";
import { createRoom, expectPlayers, inviteLink, playUntilResult } from "./support/rooms.js";

const openRoomWithGuest = async (device, game = "dom") => {
  const host = await device({ name: "علي", path: `?fast#${game}` });
  const code = await createRoom(host, game);
  const guest = await device({ name: "محمد", path: inviteLink(game, code, "&fast") });
  await expectPlayers(host, game, 2);
  await expectPlayers(guest, game, 2);
  return { host, guest, code };
};

test("شبكة تمنع الاتصال المباشر: اللعب عبر البديل المشفّر", async ({ device, cloud }) => {
  cloud.signalling.blocksDirect = true;
  const { host, guest } = await openRoomWithGuest(device);
  await host.click("[data-do=start]");
  await Promise.all([playUntilResult(host, "dom"), playUntilResult(guest, "dom")]);
  await expect(guest.locator(".table__over h2")).toHaveText(
    await host.locator(".table__over h2").innerText(),
  );

  const messages = cloud.realtime.broadcasts.filter(({ event }) => event === "m");
  expect(messages.length).toBeGreaterThan(5);
  for (const { payload } of messages) expect(Object.keys(payload).sort()).toEqual(["d", "n"]);
  expect(JSON.stringify(cloud.realtime.broadcasts)).not.toMatch(/علي|محمد|scores|hand/);
});

test("خادم التعارف متوقف: الغرفة تُفتح والعودة للمقعد تعمل", async ({ device, cloud }) => {
  cloud.signalling.isDown = true;
  const { host, guest } = await openRoomWithGuest(device);
  await host.click("[data-do=start]");
  await expect(guest.locator(".tiles .domino")).toHaveCount(7);
  await guest.reload();
  await expect(guest.locator(".tiles .domino")).toHaveCount(7);
});

test("انقطاع خادم التعارف لا ينهي الغرفة، ولاعبون جدد ينضمون", async ({ device, cloud }) => {
  const { host, guest, code } = await openRoomWithGuest(device);
  cloud.signalling.dropAll();
  await expect.poll(() => cloud.signalling.peerCount).toBeGreaterThan(0);
  const third = await device({ name: "سجاد", path: inviteLink("dom", code, "&fast") });
  await expectPlayers(host, "dom", 3);
  await expectPlayers(guest, "dom", 3);
  await expectPlayers(third, "dom", 3);
});
