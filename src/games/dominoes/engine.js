/* محرك الدومينو 6-6 (نقي، بلا DOM أو شبكة). الحجر = [أ، ب]، والسلسلة تُقرأ من اليسار لليمين. */
import { shuffle } from "../../core/random.js";

const HAND_SIZE = 7;
const MAX_PIP = 6;

export const pips = ([a, b]) => a + b;
const isDouble = ([a, b]) => a === b;
const sameTile = (a, b) => a[0] === b[0] && a[1] === b[1];
export const handPips = (hand) => hand.reduce((sum, tile) => sum + pips(tile), 0);

export const chainEnds = (chain) => (chain.length ? [chain[0][0], chain.at(-1)[1]] : null);

/** الطرفان الممكنان للحجر: "left" و"right". أول حجر يوضع في اليسار. */
export function sidesFor(tile, chain) {
  if (!chain.length) return ["left"];
  const [left, right] = chainEnds(chain);
  return [...(tile.includes(left) ? ["left"] : []), ...(tile.includes(right) ? ["right"] : [])];
}

export const canPlay = (hand, chain) => hand.some((tile) => sidesFor(tile, chain).length > 0);

function fullSet() {
  const tiles = [];
  for (let a = 0; a <= MAX_PIP; a++) for (let b = a; b <= MAX_PIP; b++) tiles.push([a, b]);
  return tiles;
}

/** أول جولة: يبدأ صاحب أعلى دبل، وإلا صاحب أعلى حجر. */
function firstPlayer(hands) {
  let best = -1;
  let seat = 0;
  hands.forEach((hand, i) =>
    hand.forEach((tile) => {
      const value = (isDouble(tile) ? 100 : 0) + pips(tile);
      if (value > best) [best, seat] = [value, i];
    }),
  );
  return seat;
}

const record = (state, kind, seat, details) => {
  state.last = { kind, seat, ...details };
  state.seq++;
};

function deal(state) {
  const tiles = shuffle(fullSet());
  state.hands = state.names.map(() => tiles.splice(0, HAND_SIZE));
  state.stock = state.names.length === 4 ? [] : tiles; // أربعة لاعبين يأخذون كل الأحجار
  state.chain = [];
  state.passes = 0;
  state.over = null;
  state.round++;
  state.turn = state.winner ?? firstPlayer(state.hands);
  record(state, "start", state.turn);
}

export function createGame({ names, target }) {
  const state = { names, target, scores: names.map(() => 0), round: 0, seq: 0, winner: null };
  deal(state);
  return state;
}

export function nextRound(state) {
  if (state.over.match) {
    state.scores = state.scores.map(() => 0);
    state.winner = null;
    state.round = 0;
  }
  deal(state);
}

/* الفائز يأخذ مجموع نقاط أحجار الباقين. تعادل عند الانسداد = لا فائز. */
function finish(state, winner, reason) {
  const points =
    winner === null ? 0 : state.hands.reduce((sum, h, i) => sum + (i === winner ? 0 : handPips(h)), 0);
  if (winner !== null) {
    state.scores[winner] += points;
    state.winner = winner;
  }
  state.over = { winner, points, reason, match: winner !== null && state.scores[winner] >= state.target };
}

const advance = (state) => (state.turn = (state.turn + 1) % state.names.length);

function place(state, tile, side) {
  const { chain } = state;
  const [a, b] = tile;
  if (!chain.length) chain.push([a, b]);
  else if (side === "left") chain.unshift(b === chain[0][0] ? [a, b] : [b, a]);
  else chain.push(a === chain.at(-1)[1] ? [a, b] : [b, a]);
}

const actions = {
  play(state, seat, { tile, side }) {
    const hand = state.hands[seat];
    const index = Array.isArray(tile) ? hand.findIndex((own) => sameTile(own, tile)) : -1;
    if (index < 0) return false;
    const sides = sidesFor(hand[index], state.chain);
    const chosen = sides.includes(side) ? side : sides[0];
    if (!chosen) return false;
    const [played] = hand.splice(index, 1);
    place(state, played, chosen);
    state.passes = 0;
    record(state, "play", seat, { tile: played, side: chosen });
    if (hand.length) advance(state);
    else finish(state, seat, "out");
    return true;
  },
  draw(state, seat) {
    const hand = state.hands[seat];
    if (!state.stock.length || canPlay(hand, state.chain)) return false;
    hand.push(state.stock.pop());
    record(state, "draw", seat);
    return true;
  },
  pass(state, seat) {
    if (state.stock.length || canPlay(state.hands[seat], state.chain)) return false;
    record(state, "pass", seat);
    if (++state.passes < state.names.length) {
      advance(state);
      return true;
    }
    /* انسداد: يفوز صاحب أقل مجموع نقاط */
    const totals = state.hands.map(handPips);
    const lowest = Math.min(...totals);
    const tied = totals.filter((total) => total === lowest).length > 1;
    finish(state, tied ? null : totals.indexOf(lowest), "blocked");
    return true;
  },
};

/** ينفّذ فعل لاعب بعد التحقق منه، ويعيد false إن كان مرفوضًا. */
export function act(state, seat, action) {
  if (state.over || seat !== state.turn || !Object.hasOwn(actions, action.k)) return false;
  return actions[action.k](state, seat, action);
}

/** نفد الوقت أو انقطع اللاعب: أول حجر مناسب، وإلا سحب حتى يجد، وإلا تمرير. */
export function autoMove(state, seat) {
  const hand = state.hands[seat];
  const tile = hand.find((own) => sidesFor(own, state.chain).length);
  if (tile) return actions.play(state, seat, { tile });
  if (!state.stock.length) return actions.pass(state, seat);
  while (state.stock.length && !canPlay(hand, state.chain)) hand.push(state.stock.pop());
  record(state, "draw", seat);
  return true;
}

/** ما يراه لاعب واحد: أحجاره هو، وعدد أحجار غيره. */
export const view = (state, seat) => ({
  hand: state.hands[seat] ?? [],
  counts: state.hands.map((hand) => hand.length),
  chain: state.chain,
  stock: state.stock.length,
  scores: state.scores,
  target: state.target,
  over: state.over && { ...state.over, hands: state.hands },
});
