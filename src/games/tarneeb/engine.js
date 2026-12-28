/* محرك الطرنيب (نقي): 4 لاعبين وكل اثنين متقابلين فريق (المقعد % 2).
   مزايدة 7–13، وصاحب أعلى طلب يختار الطرنيب ويبدأ. نجح = نقاط لمّاته، وفشل = يخسر طلبه ويأخذ الخصم لمّاته. */
import { randomInt, range } from "../../core/random.js";
import { dealFour, followSuit, removeCard, suitOf, SUITS, winningIndex } from "../cards.js";

export const MIN_BID = 7;
export const MAX_BID = 13;
const SEATS = 4;
const TRICK_PAUSE_MS = 1300; // اللمّة تبقى ظاهرة لحظة قبل أن تُجمع

export const teamOf = (seat) => seat % 2;
const nextSeat = (seat) => (seat + 1) % SEATS;

const record = (state, kind, seat, details) => {
  state.last = { kind, seat, ...details };
  state.seq++;
};

function deal(state, kind = "start") {
  state.hands = dealFour();
  state.dealer = nextSeat(state.dealer);
  state.turn = nextSeat(state.dealer);
  state.phase = "bid"; // bid ← trump ← play
  state.bids = range(SEATS).map(() => null); // null لم يطلب بعد، 0 باص
  state.high = null; // { seat, bid }
  state.trump = null;
  state.trick = [];
  state.complete = false; // اكتملت اللمّة وتنتظر الجمع
  state.tricks = [0, 0];
  state.over = null;
  state.played = []; // الورق المكشوف وما عُرف من نفاد الأشكال: يستعمله الروبوت
  state.voids = range(SEATS).map(() => new Set());
  state.round++;
  record(state, kind, state.turn);
}

export function createGame({ names, target }) {
  const state = { names, target, scores: [0, 0], round: 0, seq: 0, dealer: randomInt(SEATS) };
  deal(state);
  return state;
}

export function nextRound(state) {
  if (state.over.match !== null) {
    state.scores = [0, 0];
    state.round = 0;
  }
  deal(state);
}

function bid(state, seat, { bid: amount }) {
  const minimum = state.high ? state.high.bid + 1 : MIN_BID;
  const valid = amount === 0 || (Number.isInteger(amount) && amount >= minimum && amount <= MAX_BID);
  if (!valid) return false;
  state.bids[seat] = amount;
  if (amount) state.high = { seat, bid: amount };
  record(state, "bid", seat, { bid: amount });

  const undecided = state.bids.some((own) => own === null || (own > 0 && own < state.high?.bid));
  if (amount !== MAX_BID && undecided) {
    do state.turn = nextSeat(state.turn);
    while (state.bids[state.turn] === 0);
  } else if (state.high) {
    state.turn = state.high.seat;
    state.phase = "trump";
  } else deal(state, "redeal"); // الكل باص
  return true;
}

function chooseTrump(state, seat, { suit }) {
  if (!SUITS.includes(suit)) return false;
  state.trump = suit;
  state.phase = "play";
  record(state, "trump", seat, { suit });
  return true;
}

export const legalCards = (state, seat) => followSuit(state.hands[seat], state.trick);

function play(state, seat, { card }) {
  if (!legalCards(state, seat).includes(card)) return false;
  const { trick } = state;
  if (trick.length && suitOf(card) !== suitOf(trick[0].card)) state.voids[seat].add(suitOf(trick[0].card));
  removeCard(state.hands[seat], card);
  trick.push({ seat, card });
  state.played.push(card);
  record(state, "play", seat, { card });
  if (trick.length < SEATS) {
    state.turn = nextSeat(seat);
  } else {
    state.turn = trick[winningIndex(trick, state.trump)].seat;
    state.tricks[teamOf(state.turn)]++;
    state.complete = true;
  }
  return true;
}

function finish(state) {
  const { seat, bid: amount } = state.high;
  const team = teamOf(seat);
  const made = state.tricks[team] >= amount;
  if (made) state.scores[team] += state.tricks[team];
  else {
    state.scores[team] -= amount;
    state.scores[1 - team] += state.tricks[1 - team];
  }
  const champion = state.scores.findIndex((score) => score >= state.target);
  state.over = { made, seat, bid: amount, tricks: [...state.tricks], match: champion < 0 ? null : champion };
}

function collectTrick(state) {
  state.trick = [];
  state.complete = false;
  record(state, "take", state.turn);
  if (!state.hands[0].length) finish(state);
}

/** خطوة تلقائية تنتظر وقتها: جمع اللمّة المكتملة. */
export const automatic = (state) =>
  state.complete ? { delay: TRICK_PAUSE_MS, run: () => collectTrick(state) } : null;

const PHASES = { bid: { bid }, trump: { trump: chooseTrump }, play: { play } };

export function act(state, seat, action) {
  if (state.over || state.complete || seat !== state.turn) return false;
  const allowed = PHASES[state.phase];
  return Object.hasOwn(allowed, action.k) ? allowed[action.k](state, seat, action) : false;
}

export const view = (state, seat) => ({
  hand: state.hands[seat] ?? [],
  counts: state.hands.map((hand) => hand.length),
  phase: state.phase,
  dealer: state.dealer,
  bids: state.bids,
  high: state.high,
  trump: state.trump,
  trick: state.trick,
  complete: state.complete,
  tricks: state.tricks,
  scores: state.scores,
  target: state.target,
  over: state.over,
});
