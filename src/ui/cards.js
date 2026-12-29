/* رسم ورق اللعب: زاوية (الرقم والشكل) ورسمة في الوسط. الشايب والبنت والولد رسوم من src/art. */
import { ACE_HIGH, isJoker, isRed, JACK, KING, powerOf, QUEEN, rankOf, suitOf } from "../games/cards.js";
import { art, cls, icon } from "../core/html.js";
import { addSprite } from "../core/sprites.js";
import { t } from "../i18n/index.js";
import symbols from "sprite:cards";

addSprite(symbols);

const SUIT_ICONS = ["spade", "heart", "diamond", "club"];
const LETTERS = { [JACK]: "J", [QUEEN]: "Q", [KING]: "K", [ACE_HIGH]: "A" };
const COURT = { [JACK]: "jack", [QUEEN]: "queen", [KING]: "king" };

export const suitIcon = (suit) => icon(SUIT_ICONS[suit], isRed(suit) ? "suit is-red" : "suit");

const rankLabel = (card) => LETTERS[powerOf(card)] ?? String(rankOf(card));

/** اسم الورقة لقارئ الشاشة: «K كبة». */
export const cardName = (card) =>
  isJoker(card) ? t("card.joker") : `${rankLabel(card)} ${t(`card.suit${suitOf(card)}`)}`;

/**
 * ورقة واحدة. مع action تصبح زرًا يطلق data-do.
 * @param {number} card
 * @param {{action?: string, className?: string, attributes?: string, small?: boolean}=} options
 */
export function playingCard(card, { action = "", className = "", attributes = "", small = false } = {}) {
  if (!Number.isInteger(card)) return "";
  const joker = isJoker(card);
  const suit = joker ? 0 : suitOf(card);
  const court = joker ? "wild" : COURT[powerOf(card)];
  const classes = cls(
    "playing-card",
    small && "playing-card--sm",
    !joker && isRed(suit) && "is-red",
    court && "is-court",
    className,
  );
  const face = `<span class="playing-card__index">${joker ? icon("star") : `<b>${rankLabel(card)}</b>${icon(SUIT_ICONS[suit])}`}</span>
    ${court ? art(court, "playing-card__art") : icon(SUIT_ICONS[suit], "playing-card__art")}`;
  return action
    ? `<button class="${classes}" data-do="${action}" aria-label="${cardName(card)}" ${attributes}>${face}</button>`
    : `<span class="${classes}" ${attributes}>${face}</span>`;
}

export const cardBack = (className = "") =>
  `<span class="${cls("playing-card playing-card--back", className)}"></span>`;

const ONE_ROW = 9;

/** اليد: صف واحد أو صفان متراكبان، فتبقى كل ورقة قابلة للمس على شاشة الموبايل. */
export function cardHand(cards, render) {
  const perRow = cards.length > ONE_ROW ? Math.ceil(cards.length / 2) : cards.length || 1;
  const rows = [];
  for (let i = 0; i < cards.length; i += perRow) rows.push(cards.slice(i, i + perRow));
  return `<div class="hand">${rows
    .map((row) => `<div class="hand__row" style="--count:${row.length}">${row.map(render).join("")}</div>`)
    .join("")}</div>`;
}
