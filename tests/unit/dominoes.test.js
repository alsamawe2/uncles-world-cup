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
import { layoutChain } from "../../src/games/dominoes/layout.js";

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
          const others = state.hands.reduce(
            (sum, hand, seat) => sum + (seat === winner ? 0 : handPips(hand)),
            0,
          );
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
  assert.deepEqual(
    sidesFor(
      [1, 2],
      [
        [1, 5],
        [5, 2],
      ],
    ),
    ["left", "right"],
  );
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

/* سلسلة صحيحة من عدد معين من الأحجار */
function chainOf(length) {
  const state = createGame({ names: names(2), target: 101 });
  while (state.chain.length < length) {
    if (state.over) nextRound(state);
    assert.ok(botMove(state, state.turn, false));
  }
  return state.chain.slice(0, length);
}

test("السلسلة مهما طالت تبقى داخل اللوح بلا تداخل", () => {
  for (const [width, height] of [
    [288, 150],
    [358, 260],
    [760, 300],
  ]) {
    for (const length of [1, 2, 7, 14, 20]) {
      const { unit, spots } = layoutChain(chainOf(length), width, height);
      assert.equal(spots.length, length);
      const cells = new Set();
      for (const { left, top, vertical } of spots) {
        const [w, h] = vertical ? [unit, 2 * unit] : [2 * unit, unit];
        assert.ok(left >= -0.5 && left + w <= width + 0.5, `خارج العرض ${width}: ${left}`);
        assert.ok(top >= -0.5 && top + h <= height + 0.5, `خارج الارتفاع ${height}: ${top}`);
        for (let x = 0.25; x < w / unit; x += 0.5) {
          for (let y = 0.25; y < h / unit; y += 0.5) {
            const cell = [Math.round((left / unit + x) * 100), Math.round((top / unit + y) * 100)].join();
            assert.ok(!cells.has(cell), "حجران فوق بعض");
            cells.add(cell);
          }
        }
      }
    }
  }
});
