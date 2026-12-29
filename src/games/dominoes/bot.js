/* روبوت الدومينو: يلعب أثقل حجر مناسب، ويفضّل الطرف الذي يُبقي له لعبًا في الدور القادم */
import { act, autoMove, chainEnds, pips, sidesFor } from "./engine.js";

/* طرفا السلسلة بعد وضع الحجر */
function endsAfter([a, b], side, ends) {
  if (!ends) return [a, b];
  const [left, right] = ends;
  return side === "left" ? [b === left ? a : b, right] : [left, a === right ? b : a];
}

function scoreOf(tile, side, hand, ends) {
  const [left, right] = endsAfter(tile, side, ends);
  const stillPlayable = hand.filter(
    (own) => own !== tile && (own.includes(left) || own.includes(right)),
  ).length;
  return pips(tile) * 2 + (tile[0] === tile[1] ? 3 : 0) + stillPlayable * 2 + Math.random();
}

export function botMove(state, seat, careless) {
  if (careless) return autoMove(state, seat);
  const hand = state.hands[seat];
  const ends = chainEnds(state.chain);
  const options = hand.flatMap((tile) =>
    sidesFor(tile, state.chain).map((side) => ({ tile, side, score: scoreOf(tile, side, hand, ends) })),
  );
  if (!options.length) return act(state, seat, { k: state.stock.length ? "draw" : "pass" });
  const { tile, side } = options.reduce((best, option) => (option.score > best.score ? option : best));
  return act(state, seat, { k: "play", tile, side });
}
