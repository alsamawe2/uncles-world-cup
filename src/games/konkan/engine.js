/* محرك الكونكان (نقي): مجموعتان من الورق وجوكران، 14 ورقة لكل لاعب و15 للبادئ.
   أول نزول بمجموع 51 نقطة أو أكثر، ومن يأخذ الورقة المرمية يجب أن يستعملها في الدور نفسه.
   النقاط عقوبات: من يخلّص ورقه لا يُحسب عليه شيء. */
import { shuffle } from "../../core/random.js";
import { removeCard, shuffledDeck } from "../cards.js";
import { cardPoints, extendMeld, toMeld } from "./melds.js";

const DECK_SIZE = 106;
const HAND_SIZE = 14;
export const OPENING_POINTS = 51;
const NEVER_OPENED = 100;
const MAX_GROUPS = 8;

const record = (state, kind, seat, details) => {
  state.last = { kind, seat, ...details };
  state.seq++;
};

/* بداية دور: السحب أولًا، والعدّاد turnId يعيد ضبط ساعة الدور */
function beginTurn(state, seat, phase = "draw") {
  state.turn = seat;
  state.phase = phase;
  state.required = null; // الورقة المأخوذة من المرمي ويجب استعمالها
  state.laid = 0; // كم مجموعة نزلت أو رُكّبت هذا الدور
  state.turnId++;
}

function deal(state) {
  const deck = shuffledDeck(DECK_SIZE);
  state.hands = state.names.map(() => deck.splice(0, HAND_SIZE));
  state.dealer = (state.dealer + 1) % state.names.length;
  state.hands[state.dealer].push(deck.pop());
  state.deck = deck;
  state.pile = [];
  state.melds = [];
  state.nextMeldId = 1;
  state.opened = state.names.map(() => false);
  state.over = null;
  state.round++;
  beginTurn(state, state.dealer, "play");
  record(state, "start", state.turn);
}

export function createGame({ names }) {
  const state = { names, scores: names.map(() => 0), round: 0, seq: 0, turnId: 0, dealer: -1 };
  deal(state);
  return state;
}

export const nextRound = deal;

function finish(state, winner) {
  state.hands.forEach((hand, seat) => {
    if (seat === winner) return;
    state.scores[seat] += state.opened[seat]
      ? hand.reduce((sum, card) => sum + cardPoints(card), 0)
      : NEVER_OPENED;
  });
  state.over = { winner };
}

/* نفدت الكومة: يُخلط المرمي وتبقى آخر ورقة مكشوفة */
function refillDeck(state) {
  if (state.deck.length || !state.pile.length) return;
  const top = state.pile.pop();
  state.deck = shuffle(state.pile);
  state.pile = [top];
}

const owns = (hand, cards) =>
  Array.isArray(cards) &&
  cards.length > 0 &&
  new Set(cards).size === cards.length &&
  cards.every((card) => Number.isInteger(card) && hand.includes(card));

function afterLaying(state, seat, kind) {
  const hand = state.hands[seat];
  if (state.required !== null && !hand.includes(state.required)) state.required = null;
  record(state, kind, seat);
  if (!hand.length) finish(state, seat);
  return true;
}

function discard(state, seat, card) {
  const hand = state.hands[seat];
  removeCard(hand, card);
  state.pile.push(card);
  record(state, "discard", seat, { card });
  if (hand.length) beginTurn(state, (seat + 1) % state.names.length);
  else finish(state, seat);
}

const actions = {
  deck(state, seat) {
    if (state.phase !== "draw") return false;
    refillDeck(state);
    if (!state.deck.length) return false;
    state.hands[seat].push(state.deck.pop());
    state.phase = "play";
    record(state, "deck", seat);
    return true;
  },
  pile(state, seat) {
    if (state.phase !== "draw" || !state.pile.length) return false;
    const card = state.pile.pop();
    state.hands[seat].push(card);
    state.phase = "play";
    state.required = card;
    record(state, "pile", seat, { card });
    return true;
  },
  /* التراجع عن أخذ الورقة المرمية قبل أي نزول */
  untake(state, seat) {
    if (state.required === null || state.laid) return false;
    removeCard(state.hands[seat], state.required);
    state.pile.push(state.required);
    state.required = null;
    state.phase = "draw";
    record(state, "untake", seat);
    return true;
  },
  down(state, seat, { groups }) {
    const hand = state.hands[seat];
    if (state.phase !== "play" || !Array.isArray(groups) || groups.length > MAX_GROUPS) return false;
    if (!groups.every(Array.isArray) || !owns(hand, groups.flat())) return false;
    const melds = groups.map(toMeld);
    if (melds.includes(null)) return false;
    const total = melds.reduce((sum, meld) => sum + meld.value, 0);
    if (!state.opened[seat] && total < OPENING_POINTS) return false;
    groups.flat().forEach((card) => removeCard(hand, card));
    for (const { kind, cards } of melds)
      state.melds.push({ id: state.nextMeldId++, owner: seat, kind, cards });
    state.opened[seat] = true;
    state.laid += melds.length;
    return afterLaying(state, seat, "down");
  },
  add(state, seat, { meld: id, cards }) {
    const hand = state.hands[seat];
    const meld = state.melds.find((one) => one.id === id);
    if (state.phase !== "play" || !state.opened[seat] || !meld || !owns(hand, cards)) return false;
    const extended = extendMeld(meld, cards);
    if (!extended) return false;
    cards.forEach((card) => removeCard(hand, card));
    meld.cards = extended.cards;
    state.laid++;
    return afterLaying(state, seat, "add");
  },
  discard(state, seat, { card }) {
    if (state.phase !== "play" || !owns(state.hands[seat], [card]) || card === state.required) return false;
    discard(state, seat, card);
    return true;
  },
};

export function act(state, seat, action) {
  if (state.over || seat !== state.turn || !Object.hasOwn(actions, action.k)) return false;
  return actions[action.k](state, seat, action);
}

/** نفد الوقت أو انقطع اللاعب: يسحب من الكومة ويرمي الورقة نفسها. */
export function autoMove(state, seat) {
  if (state.required !== null && !state.laid) actions.untake(state, seat);
  if (state.phase === "draw") actions.deck(state, seat);
  discard(state, seat, state.hands[seat].at(-1));
  return true;
}

/** وقت الدور يشمل السحب والنزول والرمي معًا. */
export const clockKey = (state) => state.turnId;

export const view = (state, seat) => ({
  hand: state.hands[seat] ?? [],
  counts: state.hands.map((hand) => hand.length),
  melds: state.melds,
  top: state.pile.at(-1) ?? null,
  deck: state.deck.length,
  phase: state.phase,
  required: seat === state.turn ? state.required : null,
  laid: state.laid,
  opened: state.opened,
  scores: state.scores,
  over: state.over,
});
