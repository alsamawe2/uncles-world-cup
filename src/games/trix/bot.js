/* روبوت التركس: يختار اللعبة الأنسب ليده، ويلعب من يده والورق المكشوف فقط */
import { pick, range } from "../../core/random.js";
import {
  ACE_HIGH,
  cardOf,
  DIAMONDS,
  HEARTS,
  JACK,
  KING,
  powerOf,
  QUEEN,
  suitOf,
  SUITS,
  winningIndex,
} from "../cards.js";
import { act, CONTRACT_LIST, CONTRACTS, KING_OF_HEARTS, legalCards, penaltyOf } from "./engine.js";

const sum = (list) => list.reduce((total, value) => total + value, 0);
const minBy = (cards, score) => cards.reduce((best, card) => (score(card) < score(best) ? card : best));

/* النتيجة المتوقعة لكل لعبة بهذه اليد، ومتوسطها لأي يد: نختار الأفضل نسبيًا */
const AVERAGE = [-19, -25, -32, -49, 0];

function expectedPoints(hand) {
  const suits = SUITS.map((suit) => hand.filter((card) => suitOf(card) === suit).map(powerOf));
  const low = (suit) => suits[suit].filter((power) => power < 9).length;
  const high = (suit) => suits[suit].filter((power) => power > 11).length;
  const tricks = Math.max(
    0.5,
    sum(
      suits.map((cards) =>
        Math.max(0, sum(cards.map((p) => Math.max(0, p - 8))) / 6 - cards.filter((p) => p < 6).length * 0.35),
      ),
    ),
  );
  const hearts = suits[HEARTS];
  const kingRisk = hearts.includes(KING)
    ? 60 - low(HEARTS) * 11
    : hearts.includes(ACE_HIGH)
      ? 32 - low(HEARTS) * 6
      : 10;
  const queensRisk = sum(
    SUITS.map((suit) =>
      suits[suit].includes(QUEEN) ? 22 - low(suit) * 5 : high(suit) ? 12 - low(suit) * 3 : 1,
    ),
  );
  const diamondsRisk = high(DIAMONDS) * 26 + suits[DIAMONDS].length * 3 - low(DIAMONDS) * 8 + 8;
  const rowValue = (power) => {
    if (power === JACK) return 22;
    if (power === ACE_HIGH || power === 2) return -13;
    if (power === KING || power === 3) return -7;
    return power === 10 || power === QUEEN ? 7 : 0;
  };
  return [-kingRisk, -queensRisk, -diamondsRisk, -tricks * 15, sum(suits.flat().map(rowValue))];
}

function chooseContract(state, seat) {
  const expected = expectedPoints(state.hands[seat]);
  const gain = (contract) => expected[contract] - AVERAGE[contract];
  return CONTRACT_LIST.filter((contract) => !state.used[seat].includes(contract)).reduce((best, contract) =>
    gain(contract) > gain(best) ? contract : best,
  );
}

/* التركس: نفتح ما يخدم يدنا، ونؤخر ما يخدم غيرنا */
function chooseRowCard(hand, legal) {
  const value = (card) => {
    const power = powerOf(card);
    const beyond = hand.filter((other) => {
      if (other === card || suitOf(other) !== suitOf(card)) return false;
      return power === JACK || (power < JACK ? powerOf(other) < power : powerOf(other) > power);
    });
    if (beyond.length) return sum(beyond.map((other) => 1 + Math.abs(powerOf(other) - JACK) * 0.45));
    return power === ACE_HIGH || power === 2 ? 0 : -1.6;
  };
  return minBy(legal, (card) => -value(card));
}

function chooseCard(state, seat) {
  const hand = state.hands[seat];
  const { contract, trick, played } = state;
  const legal = legalCards(state, seat);
  if (contract === CONTRACTS.TRIX) return chooseRowCard(hand, legal);

  const seen = new Set([...played, ...hand]);
  const queenOut = (suit) => !played.includes(cardOf(suit, QUEEN));

  if (!trick.length) {
    /* البدء: أصغر ورقة بشكل ما زال عند الآخرين منه */
    const cost = (card) => {
      const suit = suitOf(card);
      const power = powerOf(card);
      const above = range(ACE_HIGH - power).filter((i) => !seen.has(cardOf(suit, power + i + 1))).length;
      const othersHaveSuit = range(13).some((rank) => !seen.has(suit * 13 + rank));
      return (
        (above ? 0 : othersHaveSuit ? 14 : 20) -
        above * 1.5 +
        power * 0.5 +
        penaltyOf(contract, card) * 0.6 +
        (contract === CONTRACTS.DIAMONDS && suit === DIAMONDS ? 8 : 0) +
        (contract === CONTRACTS.QUEENS && queenOut(suit) && power > QUEEN ? 12 : 0)
      );
    };
    return minBy(legal, cost);
  }

  if (suitOf(legal[0]) !== suitOf(trick[0].card)) {
    /* لا نملك الشكل: فرصة للتخلص من أخطر ورقة */
    const danger = (card) => {
      const suit = suitOf(card);
      const power = powerOf(card);
      let value = penaltyOf(contract, card) * 3 + power;
      if (contract === CONTRACTS.KING_OF_HEARTS && card === cardOf(HEARTS, ACE_HIGH)) {
        value += played.includes(KING_OF_HEARTS) ? 0 : 60;
      }
      if (contract === CONTRACTS.QUEENS && power > QUEEN && queenOut(suit)) value += 40;
      if (contract === CONTRACTS.DIAMONDS && suit === DIAMONDS) value += power;
      return value;
    };
    return minBy(legal, (card) => -danger(card));
  }

  const top = powerOf(trick[winningIndex(trick)].card);
  const under = legal.filter((card) => powerOf(card) < top);
  if (under.length) return minBy(under, (card) => -penaltyOf(contract, card) * 20 - powerOf(card));
  const harmless = legal.filter((card) => !penaltyOf(contract, card));
  const isLast = trick.length === 3; // سنأخذها حتمًا: نتخلص من الأعلى
  return minBy(harmless.length ? harmless : legal, (card) => (isLast ? -powerOf(card) : powerOf(card)));
}

export function botMove(state, seat, careless) {
  if (state.phase === "pick") return act(state, seat, { k: "pick", contract: chooseContract(state, seat) });
  return act(state, seat, {
    k: "play",
    card: careless ? pick(legalCards(state, seat)) : chooseCard(state, seat),
  });
}
