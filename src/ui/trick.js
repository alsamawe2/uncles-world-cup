/* اللمّة في وسط الطاولة: ورقة كل لاعب جهة مقعده (الطرنيب والتركس) */
import { cls } from "../core/dom.js";
import { playingCard } from "./cards.js";

const PLACES = ["me", "right", "top", "left"];

/**
 * @param {{trick: {seat: number, card: number}[], me: number, last: object, complete: boolean}} view
 * @param {number} winner مقعد الفائز بعد اكتمال اللمّة، أو -1
 */
export const trickMarkup = ({ trick, me, last }, winner = -1) =>
  `<div class="trick">${trick
    .map(({ seat, card }) =>
      playingCard(card, {
        className: cls(seat === winner && "is-winner"),
        attributes: `data-place="${PLACES[(seat - Math.max(0, me) + 4) % 4]}"${last?.kind === "play" && last.card === card ? " data-new" : ""}`,
      }),
    )
    .join("")}</div>`;
