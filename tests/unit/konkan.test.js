import assert from "node:assert/strict";
import { test } from "node:test";
import { cardOf, CLUBS, DIAMONDS, HEARTS, SPADES } from "../../src/games/cards.js";
import { botMove } from "../../src/games/konkan/bot.js";
import { act, autoMove, createGame, nextRound, view } from "../../src/games/konkan/engine.js";
import { bestMelds, extendMeld, toMeld } from "../../src/games/konkan/melds.js";

const names = (count) => ["a", "b", "c", "d"].slice(0, count);
const JOKER = 104;
const ace = (suit) => suit * 13;
const total = (state) =>
  state.hands.flat().length +
  state.deck.length +
  state.pile.length +
  state.melds.flatMap((m) => m.cards).length;

test("التحقق من المجموعات", () => {
  const sevens = [cardOf(SPADES, 7), cardOf(HEARTS, 7), cardOf(CLUBS, 7)];
  assert.deepEqual([toMeld(sevens).kind, toMeld(sevens).value], ["set", 21]);
  assert.equal(toMeld([...sevens.slice(0, 2), JOKER]).value, 21);
  assert.equal(toMeld([sevens[0], sevens[0] + 52, sevens[1]]), null, "الشكل نفسه مرتين");
  assert.equal(toMeld([sevens[0], JOKER, JOKER + 1]), null, "ورقة حقيقية واحدة فقط");

  const run = [3, 4, 5].map((power) => cardOf(DIAMONDS, power));
  assert.deepEqual([toMeld(run).kind, toMeld(run).value], ["run", 12]);
  assert.equal(toMeld([ace(SPADES), cardOf(SPADES, 2), cardOf(SPADES, 3)]).value, 6, "الآص قبل 2 = 1");
  assert.equal(
    toMeld([cardOf(SPADES, 12), cardOf(SPADES, 13), ace(SPADES)]).value,
    31,
    "الآص بعد الشايب = 11",
  );
  assert.equal(toMeld([cardOf(SPADES, 13), ace(SPADES), cardOf(SPADES, 2)]), null, "لا دوران حول الآص");
  assert.equal(toMeld([cardOf(SPADES, 5), JOKER, cardOf(SPADES, 7)]).cards[1], JOKER, "الجوكر يسد الفراغ");
  assert.equal(toMeld([cardOf(SPADES, 5), cardOf(SPADES, 8), JOKER]), null);
  for (const bad of [null, [], [1, 2], [1, 1, 1]]) assert.equal(toMeld(bad), null);
});

test("التركيب على مجموعة نازلة", () => {
  const run = toMeld([3, 4, 5].map((power) => cardOf(DIAMONDS, power)));
  assert.equal(extendMeld(run, [cardOf(DIAMONDS, 6)]).cards.length, 4);
  assert.equal(extendMeld(run, [cardOf(HEARTS, 6)]), null);
});

test("البحث عن أفضل نزول", () => {
  const hand = [
    ...[10, 11, 12, 13].map((power) => cardOf(SPADES, power)),
    ...[SPADES, HEARTS, CLUBS].map((suit) => cardOf(suit, 4)),
    cardOf(DIAMONDS, 9),
  ];
  const best = bestMelds(hand);
  assert.equal(best.value, 52);
  assert.equal(best.count, 7);
  assert.equal(bestMelds(hand, cardOf(DIAMONDS, 9)).groups.length, 0);
});

for (const count of [2, 3, 4]) {
  test(`جولات كاملة بعدد ${count} لاعبين`, () => {
    let finished = 0;
    for (let game = 0; game < 25; game++) {
      const state = createGame({ names: names(count) });
      for (let step = 0; step < 4000 && !state.over; step++) {
        const seat = state.turn;
        assert.equal(act(state, (seat + 1) % count, { k: "deck" }), false);
        if (state.required !== null) {
          assert.equal(act(state, seat, { k: "discard", card: state.required }), false, "رمي المأخوذة ممنوع");
        }
        assert.ok(botMove(state, seat, false), "الروبوت حاول حركة مرفوضة");
        assert.equal(total(state), 106);
        assert.ok(state.melds.every((meld) => toMeld(meld.cards)?.kind === meld.kind));
      }
      if (!state.over) continue;
      finished++;
      const { winner } = state.over;
      assert.equal(state.hands[winner].length, 0);
      assert.equal(state.scores[winner], 0);
      state.opened.forEach((opened, seat) => {
        if (seat !== winner && !opened) assert.equal(state.scores[seat], 100);
      });
      nextRound(state);
      assert.equal(state.round, 2);
      assert.equal(state.hands[state.turn].length, 15);
    }
    assert.ok(finished >= 23, `انتهت ${finished} من 25`);
  });
}

test("يرفض النزول الأول بأقل من 51", () => {
  const state = createGame({ names: names(2) });
  const seat = state.turn;
  const low = [2, 3, 4].map((power) => cardOf(HEARTS, power));
  state.hands[seat] = [...low, cardOf(SPADES, 9)];
  assert.equal(act(state, seat, { k: "down", groups: [low] }), false);
  state.opened[seat] = true;
  assert.equal(act(state, seat, { k: "down", groups: [low] }), true);
  assert.equal(act(state, seat, { k: "add", meld: state.melds[0].id, cards: [cardOf(SPADES, 9)] }), false);
  assert.equal(act(state, seat, { k: "discard", card: cardOf(SPADES, 9) }), true);
  assert.equal(state.over.winner, seat);
});

test("اللعب التلقائي يرجّع المرمية التي لم تُستعمل", () => {
  const state = createGame({ names: names(2) });
  autoMove(state, state.turn);
  const seat = state.turn;
  assert.ok(act(state, seat, { k: "pile" }));
  autoMove(state, seat);
  assert.equal(state.turn, 1 - seat);
  assert.equal(state.hands[seat].length, 14);
  assert.equal(total(state), 106);
});

test("المنظر لا يكشف أوراق الآخرين ولا ورقتهم المطلوبة", () => {
  const state = createGame({ names: names(2) });
  autoMove(state, state.turn);
  act(state, state.turn, { k: "pile" });
  const other = view(state, 1 - state.turn);
  assert.equal(other.required, null);
  assert.deepEqual(other.hand, state.hands[1 - state.turn]);
  assert.equal("hands" in other, false);
});
