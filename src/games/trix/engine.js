/* محرك التركس (نقي): 4 لاعبين وكل واحد لنفسه. صاحب المملكة يختار لعبة لم يلعبها من خمس:
   شيخ الكبة −75، كل بنت −25، كل ديناري −10، كل لمّة −15، والتركس +200/150/100/50 بحسب ترتيب الخلاص. */
import { range } from "../../core/random.js";
import {
  cardOf,
  dealFour,
  DIAMONDS,
  followSuit,
  HEARTS,
  JACK,
  KING,
  powerOf,
  QUEEN,
  removeCard,
  suitOf,
  SUITS,
  winningIndex,
} from "../cards.js";

export const CONTRACTS = { KING_OF_HEARTS: 0, QUEENS: 1, DIAMONDS: 2, TRICKS: 3, TRIX: 4 };
export const CONTRACT_LIST = Object.values(CONTRACTS);
export const KING_OF_HEARTS = cardOf(HEARTS, KING);
const SEVEN_OF_HEARTS = cardOf(HEARTS, 7);
const SEATS = 4;
const TRICK_POINTS = 15;
const TRIX_PRIZES = [200, 150, 100, 50];
const TRICK_PAUSE_MS = 1300;
const PASS_PAUSE_MS = 950;

/** عقوبة الورقة في اللعبة الحالية. */
export function penaltyOf(contract, card) {
  if (contract === CONTRACTS.KING_OF_HEARTS) return card === KING_OF_HEARTS ? 75 : 0;
  if (contract === CONTRACTS.QUEENS) return powerOf(card) === QUEEN ? 25 : 0;
  if (contract === CONTRACTS.DIAMONDS) return suitOf(card) === DIAMONDS ? 10 : 0;
  return 0;
}

/* مجموع عقوبات كل لعبة: إذا طلعت كلها تنتهي الجولة مبكرًا */
const TOTAL_PENALTY = {
  [CONTRACTS.KING_OF_HEARTS]: 75,
  [CONTRACTS.QUEENS]: 100,
  [CONTRACTS.DIAMONDS]: 130,
  [CONTRACTS.TRICKS]: 195,
};

const nextSeat = (seat) => (seat + 1) % SEATS;

const record = (state, kind, seat, details) => {
  state.last = { kind, seat, ...details };
  state.seq++;
};

function deal(state) {
  state.hands = dealFour();
  /* سبعة الكبة تبدأ أول مملكة */
  state.king ??= state.hands.findIndex((hand) => hand.includes(SEVEN_OF_HEARTS));
  state.turn = state.king;
  state.contract = null;
  state.phase = "pick"; // pick ← play
  state.trick = [];
  state.complete = false;
  state.rows = SUITS.map(() => null); // التركس: لكل شكل [الأدنى، الأعلى] من الورق النازل
  state.finished = [];
  state.points = range(SEATS).map(() => 0);
  state.over = null;
  state.played = [];
  state.round++;
  record(state, "start", state.turn);
}

function resetMatch(state) {
  state.scores = range(SEATS).map(() => 0);
  state.used = range(SEATS).map(() => []); // ألعاب كل ملك التي لُعبت
  state.king = null;
  state.round = 0;
}

/** perKing: كم لعبة يختار كل ملك (5 = المباراة الكاملة، 20 جولة). */
export function createGame({ names, perKing }) {
  const state = { names, perKing, seq: 0 };
  resetMatch(state);
  deal(state);
  return state;
}

export function nextRound(state) {
  if (state.over.match) resetMatch(state);
  deal(state);
}

export function legalCards({ hands, contract, trick, rows }, seat) {
  const hand = hands[seat];
  if (contract === CONTRACTS.TRIX) {
    /* الولد يفتح الشكل، وبعده الأقرب صعودًا أو نزولًا */
    return hand.filter((card) => {
      const row = rows[suitOf(card)];
      const power = powerOf(card);
      return row ? power === row[0] - 1 || power === row[1] + 1 : power === JACK;
    });
  }
  if (!trick.length && contract === CONTRACTS.KING_OF_HEARTS) {
    const others = hand.filter((card) => suitOf(card) !== HEARTS);
    return others.length ? others : hand; // ممنوع البدء بالكبة
  }
  return followSuit(hand, trick);
}

function finish(state) {
  state.points.forEach((points, seat) => (state.scores[seat] += points));
  if (state.used[state.king].length >= state.perKing) state.king = nextSeat(state.king);
  const match = state.used.every((contracts) => contracts.length >= state.perKing);
  state.over = { contract: state.contract, points: [...state.points], match };
}

/* الدور لأول لاعب بعده ما زال بيده ورق */
function advance(state) {
  do state.turn = nextSeat(state.turn);
  while (!state.hands[state.turn].length);
}

function playRow(state, seat, card) {
  const row = state.rows[suitOf(card)] ?? [JACK, JACK];
  const power = powerOf(card);
  state.rows[suitOf(card)] = [Math.min(row[0], power), Math.max(row[1], power)];
  if (!state.hands[seat].length) {
    state.points[seat] = TRIX_PRIZES[state.finished.length];
    state.finished.push(seat);
  }
  if (state.finished.length < SEATS - 1) return advance(state);
  const loser = state.hands.findIndex((hand) => hand.length);
  state.points[loser] = TRIX_PRIZES[SEATS - 1];
  state.finished.push(loser);
  finish(state);
}

function playTrick(state, seat, card) {
  const { trick, contract } = state;
  trick.push({ seat, card });
  if (trick.length < SEATS) {
    state.turn = nextSeat(seat);
    return;
  }
  state.turn = trick[winningIndex(trick)].seat;
  state.points[state.turn] -=
    contract === CONTRACTS.TRICKS
      ? TRICK_POINTS
      : trick.reduce((sum, played) => sum + penaltyOf(contract, played.card), 0);
  state.complete = true;
}

function collectTrick(state) {
  state.trick = [];
  state.complete = false;
  record(state, "take", state.turn);
  const taken = -state.points.reduce((sum, points) => sum + points, 0);
  if (!state.hands[0].length || taken === TOTAL_PENALTY[state.contract]) finish(state);
}

const isStuck = (state) =>
  !state.over &&
  state.phase === "play" &&
  state.contract === CONTRACTS.TRIX &&
  !legalCards(state, state.turn).length;

function passTurn(state) {
  record(state, "pass", state.turn);
  advance(state);
}

/** خطوات تلقائية تنتظر وقتها: جمع اللمّة، وتمرير من لا يملك ورقة تُلعب. */
export function automatic(state) {
  if (state.complete) return { delay: TRICK_PAUSE_MS, run: () => collectTrick(state) };
  if (isStuck(state)) return { delay: PASS_PAUSE_MS, run: () => passTurn(state) };
  return null;
}

const PHASES = {
  pick: {
    pick(state, seat, { contract }) {
      if (!CONTRACT_LIST.includes(contract) || state.used[seat].includes(contract)) return false;
      state.contract = contract;
      state.used[seat].push(contract);
      state.phase = "play";
      record(state, "pick", seat, { contract });
      return true;
    },
  },
  play: {
    play(state, seat, { card }) {
      if (!legalCards(state, seat).includes(card)) return false;
      removeCard(state.hands[seat], card);
      state.played.push(card);
      record(state, "play", seat, { card });
      if (state.contract === CONTRACTS.TRIX) playRow(state, seat, card);
      else playTrick(state, seat, card);
      return true;
    },
  },
};

export function act(state, seat, action) {
  if (state.over || state.complete || seat !== state.turn) return false;
  const allowed = PHASES[state.phase];
  return Object.hasOwn(allowed, action.k) ? allowed[action.k](state, seat, action) : false;
}

export const view = (state, seat) => ({
  hand: state.hands[seat] ?? [],
  counts: state.hands.map((hand) => hand.length),
  phase: state.phase,
  king: state.king,
  used: state.used,
  contract: state.contract,
  perKing: state.perKing,
  trick: state.trick,
  rows: state.rows,
  complete: state.complete,
  points: state.points,
  finished: state.finished,
  scores: state.scores,
  over: state.over,
});
