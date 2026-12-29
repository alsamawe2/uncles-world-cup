/* روبوت الكونكان: ينزل متى بلغ 51، يركّب على النازل، ويرمي أقل ورقة فائدة. لا ينظر إلا لأوراقه والمكشوف. */
import { isJoker, rankOf, suitOf } from "../cards.js";
import { act, autoMove, OPENING_POINTS } from "./engine.js";
import { bestMelds, cardPoints, extendMeld } from "./melds.js";

const meldFor = (melds, card) => melds.find((meld) => extendMeld(meld, [card]));

/* فائدة الورقة: قربها من أوراق بالرقم نفسه أو الشكل نفسه */
function usefulness(card, hand) {
  if (isJoker(card)) return Infinity;
  let value = -cardPoints(card) / 12;
  for (const other of hand) {
    if (other === card || isJoker(other)) continue;
    const distance = Math.abs(rankOf(card) - rankOf(other));
    const sameSuit = suitOf(card) === suitOf(other);
    if (distance === 0 && !sameSuit) value += 3;
    else if (sameSuit && distance === 1) value += 3;
    else if (sameSuit && distance === 2) value += 1.5;
  }
  return value;
}

export const leastUseful = (hand) =>
  hand.reduce((worst, card) => (usefulness(card, hand) < usefulness(worst, hand) ? card : worst), hand[0]);

/** أفضل نزول مسموح الآن، أو null. */
export function suggestMelds(hand, opened, required) {
  const best = bestMelds(hand, required);
  return best.groups.length && (opened || best.value >= OPENING_POINTS) ? best.groups : null;
}

function draw(state, seat) {
  const top = state.pile.at(-1);
  if (top !== undefined) {
    const hand = [...state.hands[seat], top];
    const opened = state.opened[seat];
    if (suggestMelds(hand, opened, top) || (opened && meldFor(state.melds, top))) {
      return act(state, seat, { k: "pile" });
    }
  }
  return act(state, seat, { k: "deck" }) || autoMove(state, seat); // لا أوراق في الكومة
}

/** خطوة واحدة من الدور (سحب، أو نزول، أو تركيب، أو رمي)، فتظهر حركاته للاعبين واحدة واحدة. */
export function botMove(state, seat, careless) {
  if (state.phase === "draw") return careless ? autoMove(state, seat) : draw(state, seat);
  const hand = state.hands[seat];
  const opened = state.opened[seat];
  const { required } = state;
  const requiredFits = required !== null && opened && meldFor(state.melds, required);

  const groups = suggestMelds(hand, opened, requiredFits ? null : required);
  if (groups) return act(state, seat, { k: "down", groups });
  if (opened) {
    const card = requiredFits ? required : hand.find((own) => meldFor(state.melds, own));
    if (card !== undefined)
      return act(state, seat, { k: "add", meld: meldFor(state.melds, card).id, cards: [card] });
  }
  if (required !== null) return state.laid ? autoMove(state, seat) : act(state, seat, { k: "untake" });
  return act(state, seat, { k: "discard", card: leastUseful(hand) });
}
