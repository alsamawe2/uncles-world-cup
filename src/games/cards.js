/* نموذج ورق اللعب (نقي): 0..51 لكل مجموعة. الشكل = العدد ÷ 13 بترتيب ♠ ♥ ♦ ♣، والرقم = الباقي + 1.
   الكونكان يستعمل مجموعتين (0..103) وجوكرين (104 و105). */
import { range, shuffle } from "../core/random.js";

export const SPADES = 0;
export const HEARTS = 1;
export const DIAMONDS = 2;
export const CLUBS = 3;
export const SUITS = [SPADES, HEARTS, DIAMONDS, CLUBS];

export const JACK = 11;
export const QUEEN = 12;
export const KING = 13;
export const ACE_HIGH = 14;

const FIRST_JOKER = 104;

export const isJoker = (card) => card >= FIRST_JOKER;
export const suitOf = (card) => Math.floor((card % 52) / 13);
/** 1 للآص حتى 13 للشايب. */
export const rankOf = (card) => (card % 13) + 1;
/** قوة الورقة في ألعاب اللمّات: الآص هو الأعلى (14). */
export const powerOf = (card) => (card % 13 === 0 ? ACE_HIGH : rankOf(card));
export const cardOf = (suit, power) => suit * 13 + (power === ACE_HIGH ? 0 : power - 1);
export const isRed = (suit) => suit === HEARTS || suit === DIAMONDS;

export const shuffledDeck = (size) => shuffle(range(size));

/** توزيع ورق كامل بالتساوي على أربعة لاعبين. */
export function dealFour() {
  const deck = shuffledDeck(52);
  return range(4).map(() => deck.splice(0, 13));
}

/** ينزع ورقة من اليد (في المكان نفسه). */
export const removeCard = (hand, card) => hand.splice(hand.indexOf(card), 1);

/* ===== ألعاب اللمّات (الطرنيب والتركس) ===== */

/** الأوراق المسموحة: اتباع الشكل المطلوب إن وُجد باليد. */
export function followSuit(hand, trick) {
  if (!trick.length) return hand;
  const same = hand.filter((card) => suitOf(card) === suitOf(trick[0].card));
  return same.length ? same : hand;
}

/** ترتيب الورقة الفائزة باللمّة حتى الآن. trick = [{seat, card}]، وtrump = null بلا طرنيب. */
export function winningIndex(trick, trump = null) {
  let best = 0;
  trick.forEach(({ card }, i) => {
    const top = trick[best].card;
    const beats =
      suitOf(card) === suitOf(top) ? powerOf(card) > powerOf(top) : trump !== null && suitOf(card) === trump;
    if (beats) best = i;
  });
  return best;
}

/* عرض اليد: الأسود والأحمر بالتناوب، والأعلى أولًا */
const DISPLAY_ORDER = [SPADES, HEARTS, CLUBS, DIAMONDS];
export const sortForTricks = (hand) =>
  [...hand].sort(
    (a, b) => DISPLAY_ORDER.indexOf(suitOf(a)) - DISPLAY_ORDER.indexOf(suitOf(b)) || powerOf(b) - powerOf(a),
  );
