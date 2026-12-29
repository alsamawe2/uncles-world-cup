import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createFeast, filled, motion, tick, view } from "../../src/games/feast/engine.js";
import { findPath, GENERATOR, isWalkable, ITEMS, POT, SHOPS, spawnPoint } from "../../src/games/feast/map.js";

const OPTIONS = { crashers: 1, minutes: 4, perPlayer: 8, meetingSeconds: 60 };
const STEP = 100;
const players = (count, humans = 0) =>
  Array.from({ length: count }, (_, i) => ({ name: `p${i}`, bot: i >= humans }));

test("كل المحلات والمولّدة يمكن الوصول إليها مشيًا", () => {
  for (const target of [...ITEMS.map((item) => SHOPS[item].stand), GENERATOR.stand]) {
    assert.ok(isWalkable(target.x, target.y));
    const path = findPath(spawnPoint(0, 4), target);
    assert.deepEqual(path.at(-1), target);
  }
});

test("مباريات روبوتات كاملة تنتهي بفائز واضح", () => {
  const winners = { cooks: 0, crashers: 0 };
  for (let game = 0; game < 40; game++) {
    const count = 4 + (game % 6);
    let now = 0;
    const state = createFeast(players(count), { ...OPTIONS, crashers: count > 6 ? 2 : 1 }, now);
    while (state.phase !== "end") {
      now += STEP;
      tick(state, now);
      assert.ok(now < 30 * 60 * 1000, "المباراة لا تنتهي");
      for (const item of ITEMS) assert.ok(state.got[item] >= 0 && state.got[item] <= state.need[item]);
    }
    winners[state.end.winner]++;
  }
  assert.ok(winners.cooks > 4 && winners.crashers > 4, JSON.stringify(winners));
});

test("الطبّاخ لا يعرف الطفيلي ولا يرى مواقع البعيدين", () => {
  const state = createFeast(players(6, 6), OPTIONS, 0);
  const [crasher] = state.crashers;
  const cook = (crasher + 1) % 6;
  assert.deepEqual(view(state, cook).crashers, []);
  assert.equal(view(state, cook).crasher, false);
  assert.deepEqual(view(state, crasher).crashers, [crasher]);
  assert.equal(motion(state, cook, 0).saltWait, 0);
  state.positions[crasher] = { x: 230, y: 252 };
  assert.equal(motion(state, cook, 0).positions[crasher], null);
});

test("الأفعال من بعيد أو بلا حق مرفوضة", () => {
  const state = createFeast(players(5, 5), OPTIONS, 0);
  const [crasher] = state.crashers;
  const cook = (crasher + 1) % 5;
  act(state, cook, { k: "take", item: "bread" }, 0);
  assert.equal(state.hands[cook], null, "بعيد عن المخبز");
  act(state, cook, { k: "move", x: 230, y: 252, stretch: 1 }, 0);
  assert.notDeepEqual(state.positions[cook], { x: 230, y: 252 }, "قفزة طويلة");
  act(state, cook, { k: "move", x: "x", y: null, stretch: 1 }, 0);
  act(state, cook, { k: "take", item: "__proto__" }, 0);
  state.positions[cook] = { ...POT, y: POT.y + 60 };
  act(state, cook, { k: "salt" }, 0);
  act(state, cook, { k: "cut" }, 0);
  assert.equal(state.dark, false);
  assert.equal(state.pendingSalt.length, 0);
});

test("رشّة الملح تترك أثرًا فيه الفاعل، والمجلس يُخرج الأكثر أصواتًا", () => {
  const state = createFeast(players(5, 5), OPTIONS, 0);
  const [crasher] = state.crashers;
  state.got.bread = state.need.bread;
  state.saltWait[crasher] = 0;
  act(state, crasher, { k: "salt" }, 0);
  for (let now = STEP; now <= 6000; now += STEP) tick(state, now);
  assert.equal(state.news.kind, "salted");
  assert.ok(state.trails[0].includes(crasher));
  assert.ok(filled(state) < state.need.bread);

  act(state, (crasher + 1) % 5, { k: "bell" }, 6000);
  assert.equal(state.phase, "meeting");
  for (let seat = 0; seat < 5; seat++)
    act(state, seat, { k: "vote", target: seat === crasher ? "skip" : crasher }, 6100);
  act(state, 0, { k: "vote", target: 1 }, 6100);
  tick(state, 7400);
  assert.equal(state.phase, "outcome");
  assert.deepEqual([state.outcome.seat, state.outcome.wasCrasher], [crasher, true]);
  tick(state, 12000);
  assert.deepEqual(state.end, { winner: "cooks", reason: "out" });
});

test("تعادل الأصوات لا يُخرج أحدًا، والجولة تكمل", () => {
  const state = createFeast(players(4, 4), OPTIONS, 0);
  act(state, 0, { k: "bell" }, 0);
  [1, 0, 1, 0].forEach((target, seat) => act(state, seat, { k: "vote", target }, 10));
  tick(state, 2000);
  assert.equal(state.outcome.seat, null);
  tick(state, 7000);
  assert.equal(state.phase, "cook");
  assert.equal(state.stretch, 2);
});
