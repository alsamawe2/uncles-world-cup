import assert from "node:assert/strict";
import { test } from "node:test";
import { pick } from "../../src/core/random.js";
import { suitOf } from "../../src/games/cards.js";
import { botMove } from "../../src/games/tarneeb/bot.js";
import {
  act,
  automatic,
  createGame,
  legalCards,
  nextRound,
  teamOf,
  view,
} from "../../src/games/tarneeb/engine.js";

const names = ["a", "b", "c", "d"];

function checkRules(state) {
  const seat = state.turn;
  const next = (seat + 1) % 4;
  assert.equal(act(state, next, { k: "play", card: state.hands[next][0] }), false, "لعب في غير دوره");
  if (state.phase === "bid" && state.high) {
    assert.equal(act(state, seat, { k: "bid", bid: state.high.bid }), false, "طلب غير أعلى");
  }
  if (state.phase !== "play") return;
  assert.equal(act(state, seat, { k: "play", card: state.hands[next][0] }), false, "ورقة لاعب آخر");
  if (!state.trick.length) return;
  const led = suitOf(state.trick[0].card);
  const hand = state.hands[seat];
  const other = hand.find((card) => suitOf(card) !== led);
  if (other !== undefined && hand.some((card) => suitOf(card) === led)) {
    assert.equal(act(state, seat, { k: "play", card: other }), false, "ترك الشكل المطلوب");
  }
}

test("مباريات كاملة: القوانين والنقاط وقوة الروبوت", () => {
  let deals = 0;
  let made = 0;
  let botWins = 0;
  const MATCHES = 60;
  for (let match = 0; match < MATCHES; match++) {
    const state = createGame({ names, target: 31 });
    for (let step = 0; ; step++) {
      assert.ok(step < 9000, "المباراة لا تنتهي");
      if (state.over) {
        const { over, tricks } = state;
        deals++;
        assert.equal(tricks[0] + tricks[1], 13);
        assert.equal(over.made, tricks[teamOf(over.seat)] >= over.bid);
        if (over.made) made++;
        if (over.match !== null) {
          if (over.match === 0) botWins++;
          break;
        }
        nextRound(state);
        continue;
      }
      const pending = automatic(state);
      if (pending) {
        pending.run();
        continue;
      }
      checkRules(state);
      const seat = state.turn;
      /* الفريق الثاني يلعب ورقًا قانونيًا عشوائيًا */
      const moved =
        seat % 2 && state.phase === "play"
          ? act(state, seat, { k: "play", card: pick(legalCards(state, seat)) })
          : botMove(state, seat, false);
      assert.ok(moved, "حركة مرفوضة");
    }
  }
  assert.ok(botWins >= 50, `فاز الروبوت ${botWins} من ${MATCHES}`);
  assert.ok(made / deals > 0.4, `نجح ${made} من ${deals}`);
});

test("الكل باص = توزيع جديد", () => {
  const state = createGame({ names, target: 31 });
  const { round } = state;
  for (let i = 0; i < 4; i++) assert.ok(act(state, state.turn, { k: "bid", bid: 0 }));
  assert.equal(state.last.kind, "redeal");
  assert.equal(state.round, round + 1);
  assert.equal(state.phase, "bid");
});

test("طلب 13 ينهي المزايدة، والمنظر يخفي أوراق الآخرين", () => {
  const state = createGame({ names, target: 31 });
  const seat = state.turn;
  for (const bid of [6, 14, 7.5, "8", null]) assert.equal(act(state, seat, { k: "bid", bid }), false);
  assert.ok(act(state, seat, { k: "bid", bid: 13 }));
  assert.deepEqual([state.phase, state.turn], ["trump", seat]);
  assert.equal(act(state, seat, { k: "trump", suit: 4 }), false);
  assert.ok(act(state, seat, { k: "trump", suit: 2 }));
  const seen = view(state, (seat + 1) % 4);
  assert.deepEqual(seen.hand, state.hands[(seat + 1) % 4]);
  assert.ok(!("hands" in seen) && !("voids" in seen));
});
