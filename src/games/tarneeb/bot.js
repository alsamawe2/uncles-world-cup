/* روبوت الطرنيب: يقدّر لمّاته قبل الطلب، ويلعب من يده والورق المكشوف فقط (لا ينظر لأوراق غيره) */
import { pick, range } from "../../core/random.js";
import { cardOf, powerOf, suitOf, SUITS, winningIndex } from "../cards.js";
import { act, legalCards, MAX_BID, MIN_BID, teamOf } from "./engine.js";

const PARTNER_TRICKS = 2.7; // ما يُتوقع من الشريك
const ACE = 14;
const KING = 13;
const QUEEN = 12;
const JACK = 11;

/* تقدير اللمّات لو كان هذا الشكل هو الطرنيب */
function expectedTricks(hand, trump) {
  const suits = SUITS.map((suit) => hand.filter((card) => suitOf(card) === suit).map(powerOf));
  const trumps = suits[trump];
  if (trumps.length < 3) return 0;
  let tricks = Math.max(0, trumps.length - 3) * 0.85;
  if (trumps.includes(ACE)) tricks += 1;
  if (trumps.includes(KING)) tricks += 0.9;
  if (trumps.includes(QUEEN)) tricks += trumps.length > 3 ? 0.8 : 0.5;
  if (trumps.includes(JACK) && trumps.length > 3) tricks += 0.4;
  suits.forEach((cards, suit) => {
    if (suit === trump) return;
    if (cards.includes(ACE)) tricks += 0.9;
    if (cards.includes(KING) && cards.length > 1) tricks += 0.55;
    if (cards.includes(QUEEN) && cards.length > 2) tricks += 0.2;
    if (cards.length < 2) tricks += cards.length ? 0.45 : 1;
  });
  return tricks;
}

function bestTrump(hand) {
  return SUITS.map((suit) => ({ suit, tricks: expectedTricks(hand, suit) })).reduce((best, option) =>
    option.tricks > best.tricks ? option : best,
  );
}

function chooseBid(state, seat) {
  const estimate = Math.floor(bestTrump(state.hands[seat]).tricks + PARTNER_TRICKS);
  const { high } = state;
  const needed = high ? high.bid + 1 : MIN_BID;
  const partnerLeads = high && teamOf(high.seat) === teamOf(seat);
  return needed <= MAX_BID && estimate >= needed + (partnerLeads ? 1 : 0) ? needed : 0;
}

const minBy = (cards, score) => cards.reduce((best, card) => (score(card) < score(best) ? card : best));

function chooseCard(state, seat) {
  const hand = state.hands[seat];
  const { trump, trick, voids } = state;
  const seen = new Set([...state.played, ...hand]);
  const isTrump = (card) => suitOf(card) === trump;
  const cheapest = (cards) => minBy(cards, (card) => powerOf(card) + (isTrump(card) ? 20 : 0));
  const strongest = (cards) => minBy(cards, (card) => -powerOf(card));
  /* أعلى ورقة باقية من شكلها */
  const isMaster = (card) =>
    range(ACE - powerOf(card)).every((above) => seen.has(cardOf(suitOf(card), powerOf(card) + above + 1)));
  const opponents = [(seat + 1) % 4, (seat + 3) % 4];
  const trumpsOut = range(13).some((rank) => !seen.has(trump * 13 + rank));

  if (!trick.length) {
    const trumps = hand.filter(isTrump);
    const others = hand.filter((card) => !isTrump(card));
    const ourBid = teamOf(state.high.seat) === teamOf(seat);
    /* فريق الطالب يسحب الطرنيب من الخصوم أولًا */
    if (ourBid && trumps.length && trumpsOut && !opponents.every((other) => voids[other].has(trump))) {
      const masters = trumps.filter(isMaster);
      if (masters.length) return strongest(masters);
      if (trumps.length >= 4) return cheapest(trumps);
    }
    const mayBeCut = (card) =>
      trumpsOut && opponents.some((other) => voids[other].has(suitOf(card)) && !voids[other].has(trump));
    const masters = others.filter((card) => isMaster(card) && !mayBeCut(card));
    if (masters.length) return strongest(masters);
    if (!others.length) return cheapest(trumps);
    const lengthOf = (card) => others.filter((other) => suitOf(other) === suitOf(card)).length;
    return minBy(others, (card) => powerOf(card) - lengthOf(card) * 20); // أصغر ورقة من أطول شكل
  }

  const legal = legalCards(state, seat);
  const winner = trick[winningIndex(trick, trump)];
  const partnerWins = teamOf(winner.seat) === teamOf(seat);
  const isLast = trick.length === 3;
  if (partnerWins && (isLast || isTrump(winner.card) || isMaster(winner.card))) return cheapest(legal);
  const winning = legal.filter((card) => winningIndex([...trick, { seat, card }], trump) === trick.length);
  if (!winning.length) return cheapest(legal);
  if (isLast) return cheapest(winning);
  if (suitOf(winning[0]) !== suitOf(trick[0].card)) return partnerWins ? cheapest(legal) : cheapest(winning); // قطع
  const master = winning.find(isMaster);
  if (master !== undefined) return master;
  return trick.length === 1 || partnerWins ? cheapest(legal) : strongest(winning);
}

export function botMove(state, seat, careless) {
  if (state.phase === "bid") return act(state, seat, { k: "bid", bid: chooseBid(state, seat) });
  if (state.phase === "trump")
    return act(state, seat, { k: "trump", suit: bestTrump(state.hands[seat]).suit });
  return act(state, seat, {
    k: "play",
    card: careless ? pick(legalCards(state, seat)) : chooseCard(state, seat),
  });
}
