/* مجموعات الكونكان (نقي): التحقق من المجموعة وقيمتها، والبحث عن أفضل نزول من اليد */
import { isJoker, rankOf, suitOf, SUITS } from "../cards.js";

const JOKER_POINTS = 25;
const ACE = 1;
const ACE_HIGH = 14;
const KING = 13;

const rankPoints = (rank) => (rank === ACE ? 11 : Math.min(rank, 10));

/** عقوبة الورقة الباقية باليد. */
export const cardPoints = (card) => (isJoker(card) ? JOKER_POINTS : rankPoints(rankOf(card)));

/** ثلاثية أو رباعية: الرقم نفسه بأشكال مختلفة. */
function asSet(naturals, jokers) {
  const size = naturals.length + jokers.length;
  const rank = rankOf(naturals[0]);
  if (size > 4 || naturals.some((card) => rankOf(card) !== rank)) return null;
  if (new Set(naturals.map(suitOf)).size !== naturals.length) return null;
  return { kind: "set", cards: [...naturals, ...jokers], value: rankPoints(rank) * size };
}

/** سلسلة من الشكل نفسه. الآص قبل 2 أو بعد الشايب (aceHigh). الجوكر يسد الفراغ ثم يمتد للأعلى ثم للأسفل. */
function asRun(naturals, jokers, aceHigh) {
  if (naturals.some((card) => suitOf(card) !== suitOf(naturals[0]))) return null;
  const position = (card) => (aceHigh && rankOf(card) === ACE ? ACE_HIGH : rankOf(card));
  const byPosition = new Map(naturals.map((card) => [position(card), card]));
  if (byPosition.size !== naturals.length) return null;

  const size = naturals.length + jokers.length;
  const [low, high] = [Math.min(...byPosition.keys()), Math.max(...byPosition.keys())];
  const spare = size - (high - low + 1);
  if (spare < 0) return null;
  const above = Math.min(spare, (aceHigh ? ACE_HIGH : KING) - high);
  const start = low - (spare - above);
  if (start < 1) return null;

  const wild = [...jokers];
  const cards = [];
  let value = 0;
  for (let p = start; p < start + size; p++) {
    cards.push(byPosition.get(p) ?? wild.pop());
    value += p === ACE ? 1 : p === ACE_HIGH ? 11 : rankPoints(p);
  }
  return { kind: "run", cards, value };
}

/** يتحقق من مجموعة أوراق: {kind, cards مرتّبة, value} أو null. */
export function toMeld(cards) {
  if (!Array.isArray(cards) || cards.length < 3 || new Set(cards).size !== cards.length) return null;
  const naturals = cards.filter((card) => !isJoker(card));
  const jokers = cards.filter(isJoker);
  if (naturals.length < 2) return null;
  return asSet(naturals, jokers) ?? asRun(naturals, jokers, false) ?? asRun(naturals, jokers, true);
}

/** هل تُركّب الأوراق على مجموعة نازلة؟ يعيد المجموعة الجديدة أو null. */
export function extendMeld(meld, cards) {
  const extended = toMeld([...meld.cards, ...cards]);
  return extended?.kind === meld.kind ? extended : null;
}

/* كل المجموعات الممكنة من اليد (بجوكر واحد كحد أقصى في كل مجموعة) */
function possibleMelds(hand) {
  const [joker] = hand.filter(isJoker);
  const find = (suit, rank) =>
    hand.find((card) => !isJoker(card) && suitOf(card) === suit && rankOf(card) === rank);
  const melds = new Map();
  const add = (cards) => {
    const key = [...cards].sort((a, b) => a - b).join();
    const meld = melds.has(key) ? null : toMeld(cards);
    if (meld) melds.set(key, { cards, value: meld.value });
  };

  for (let rank = 1; rank <= KING; rank++) {
    const same = SUITS.map((suit) => find(suit, rank)).filter((card) => card !== undefined);
    if (same.length >= 3) add(same);
    if (same.length === 4) same.forEach((card) => add(same.filter((other) => other !== card)));
    if (same.length === 2 && joker !== undefined) add([...same, joker]);
  }

  for (const suit of SUITS) {
    for (let low = 1; low <= 12; low++) {
      const cards = [];
      let gaps = 0;
      const top = low === ACE ? KING : ACE_HIGH;
      for (let p = low; p <= top; p++) {
        const card = find(suit, p === ACE_HIGH ? ACE : p);
        if (card !== undefined) cards.push(card);
        else if (++gaps > (joker === undefined ? 0 : 1)) break;
        if (card !== undefined && p - low >= 2) add(gaps ? [...cards, joker] : [...cards]);
      }
    }
  }
  return [...melds.values()];
}

const SEARCH_DEPTH = 4;
const SEARCH_WIDTH = 7;
const EMPTY = { groups: [], value: 0, count: 0 };

const join = (meld, rest) => ({
  groups: [meld.cards, ...rest.groups],
  value: meld.value + rest.value,
  count: meld.cards.length + rest.count,
});
const better = (a, b) => a.value > b.value || (a.value === b.value && a.count > b.count);

/**
 * أفضل تقسيم لليد إلى مجموعات.
 * @param {number=} required ورقة يجب أن تدخل في النزول (المأخوذة من المرمي)
 * @returns {{groups: number[][], value: number, count: number}}
 */
export function bestMelds(hand, required) {
  const memo = new Map();
  const search = (cards, depth) => {
    if (!depth) return EMPTY;
    const key = `${depth}:${[...cards].sort((a, b) => a - b).join()}`;
    if (memo.has(key)) return memo.get(key);
    const best = possibleMelds(cards)
      .sort((a, b) => b.value - a.value)
      .slice(0, SEARCH_WIDTH)
      .map((meld) => join(meld, search(without(cards, meld.cards), depth - 1)))
      .reduce((top, option) => (better(option, top) ? option : top), EMPTY);
    memo.set(key, best);
    return best;
  };
  if (required === undefined || required === null) return search(hand, SEARCH_DEPTH);
  return possibleMelds(hand)
    .filter((meld) => meld.cards.includes(required))
    .map((meld) => join(meld, search(without(hand, meld.cards), SEARCH_DEPTH - 1)))
    .reduce((top, option) => (better(option, top) ? option : top), EMPTY);
}

export const without = (cards, removed) => cards.filter((card) => !removed.includes(card));
