import assert from "node:assert/strict";
import { test } from "node:test";
import { pick } from "../../src/core/random.js";
import { HEARTS, suitOf } from "../../src/games/cards.js";
import { botMove } from "../../src/games/trix/bot.js";
import {
  act,
  automatic,
  CONTRACTS,
  createGame,
  legalCards,
  nextRound,
  view,
} from "../../src/games/trix/engine.js";

const names = ["a", "b", "c", "d"];
const SUM = [-75, -100, -130, -195, 500];
const sum = (list) => list.reduce((total, value) => total + value, 0);

test("مباريات كاملة: القوانين ومجموع النقاط وقوة الروبوت", () => {
  const MATCHES = 80;
  let botWins = 0;
  let botPoints = 0;
  let randomPoints = 0;
  for (let match = 0; match < MATCHES; match++) {
    const state = createGame({ names, perKing: match % 2 ? 5 : 2 });
    for (let step = 0; ; step++) {
      assert.ok(step < 9000, "المباراة لا تنتهي");
      if (state.over) {
        assert.equal(sum(state.over.points), SUM[state.over.contract]);
        if (state.over.match) {
          assert.equal(state.round, state.perKing * 4);
          assert.ok(state.used.every((contracts) => new Set(contracts).size === state.perKing));
          const best = Math.max(...state.scores);
          if (state.scores[0] === best || state.scores[2] === best) botWins++;
          botPoints += state.scores[0] + state.scores[2];
          randomPoints += state.scores[1] + state.scores[3];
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
      const seat = state.turn;
      if (state.phase === "pick") {
        const [used] = state.used[seat];
        if (used !== undefined) assert.equal(act(state, seat, { k: "pick", contract: used }), false);
        assert.ok(botMove(state, seat, false));
        continue;
      }
      const legal = legalCards(state, seat);
      const illegal = state.hands[seat].find((card) => !legal.includes(card));
      if (illegal !== undefined) assert.equal(act(state, seat, { k: "play", card: illegal }), false);
      assert.equal(act(state, seat, { k: "pass" }), false, "الباص تلقائي فقط");
      const moved =
        seat % 2 ? act(state, seat, { k: "play", card: pick(legal) }) : botMove(state, seat, false);
      assert.ok(moved, "حركة مرفوضة");
    }
  }
  assert.ok(botWins >= 64, `فاز الروبوت ${botWins} من ${MATCHES}`);
  assert.ok(botPoints > randomPoints);
});

test("شيخ الكبة: ممنوع البدء بالكبة إن وُجد غيرها", () => {
  const state = createGame({ names, perKing: 2 });
  assert.ok(state.hands[state.king].includes(HEARTS * 13 + 6), "سبعة الكبة تحدد أول ملك");
  assert.ok(act(state, state.turn, { k: "pick", contract: CONTRACTS.KING_OF_HEARTS }));
  assert.ok(legalCards(state, state.turn).every((card) => suitOf(card) !== HEARTS));
});

test("المنظر يخفي أوراق الآخرين", () => {
  const state = createGame({ names, perKing: 1 });
  const seen = view(state, 2);
  assert.deepEqual(seen.hand, state.hands[2]);
  assert.ok(!("hands" in seen) && !("played" in seen));
});
