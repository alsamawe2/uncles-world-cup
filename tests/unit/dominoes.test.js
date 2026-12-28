import assert from "node:assert/strict";
import { test } from "node:test";
import { botMove } from "../../src/games/dominoes/bot.js";
import {
  act,
  autoMove,
  canPlay,
  createGame,
  handPips,
  nextRound,
  sidesFor,
  view,
} from "../../src/games/dominoes/engine.js";

const names = (count) => ["a", "b", "c", "d"].slice(0, count);
const allTiles = (state) => [...state.hands.flat(), ...state.stock, ...state.chain];
const isConnected = (chain) => chain.every((tile, i) => i === 0 || chain[i - 1][1] === tile[0]);

/* يلعب جولة كاملة، والمقاعد في weak يلعبها اللعب التلقائي */
function playRound(state, weak = []) {
  for (let guard = 0; !state.over; guard++) {
    assert.ok(guard < 500, "الجولة لا تنتهي");
    const seat = state.turn;
    assert.equal(act(state, (seat + 1) % state.names.length, { k: "pass" }), false, "لعب في غير دوره");
    const moved = weak.includes(seat) ? autoMove(state, seat) : botMove(state, seat, false);
    assert.ok(moved, "الروبوت حاول حركة مرفوضة");
    assert.equal(allTiles(state).length, 28);
    assert.ok(isConnected(state.chain), "السلسلة مقطوعة");
  }
}

for (const count of [2, 3, 4]) {
  test(`جولات كاملة بعدد ${count} لاعبين`, () => {
    for (let game = 0; game < 40; game++) {
      const state = createGame({ names: names(count), target: 101 });
      for (let round = 0; round < 60; round++) {
        const before = [...state.scores];
        playRound(state);
        const { winner, points, reason, match } = state.over;
        if (reason === "out") assert.equal(state.hands[winner].length, 0);
        else assert.ok(state.hands.every((hand) => !canPlay(hand, state.chain)));
        if (winner === null) assert.deepEqual(state.scores, before);
        else {
          const others = state.hands.reduce((sum, hand, seat) => sum + (seat === winner ? 0 : handPips(hand)), 0);
          assert.equal(points, others);
          assert.equal(state.scores[winner], before[winner] + points);
        }
        if (match) break;
        nextRound(state);
        if (winner !== null) assert.equal(state.turn, winner, "الفائز يبدأ الجولة التالية");
      }
      assert.ok(state.over.match);
    }
  });
}

test("يرفض الأفعال غير القانونية", () => {
  const state = createGame({ names: names(2), target: 51 });
  const seat = state.turn;
  for (const action of [
    { k: "pass" },
    { k: "draw" },
    { k: "play" },
    { k: "play", tile: [9, 9] },
    { k: "constructor" },
    { k: "play", tile: state.hands[1 - seat][0] },
  ]) {
    assert.equal(act(state, seat, action), false, JSON.stringify(action));
  }
  assert.equal(state.chain.length, 0);
});

test("المنظر لا يكشف أحجار الآخرين", () => {
  const state = createGame({ names: names(3), target: 101 });
  const seen = view(state, 0);
  assert.deepEqual(seen.hand, state.hands[0]);
  assert.equal(seen.over, null);
  assert.ok(!JSON.stringify(seen).includes(JSON.stringify(state.hands[1])));
});

test("الأطراف المتاحة", () => {
  assert.deepEqual(sidesFor([1, 2], []), ["left"]);
  assert.deepEqual(sidesFor([1, 2], [[1, 5], [5, 2]]), ["left", "right"]);
  assert.deepEqual(sidesFor([3, 3], [[1, 5]]), []);
});

test("الروبوت أقوى من اللعب التلقائي", () => {
  let wins = 0;
  for (let game = 0; game < 120; game++) {
    const state = createGame({ names: names(2), target: 101 });
    for (;;) {
      playRound(state, [1]);
      if (state.over.match) break;
      nextRound(state);
    }
    if (state.over.winner === 0) wins++;
  }
  assert.ok(wins > 60, `فاز ${wins} من 120`);
});
