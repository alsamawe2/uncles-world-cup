/* الشاشة الرئيسية: الألعاب كأوراق لعب على الطاولة. دالة نقية لأن سكربت البناء يرسمها مسبقًا داخل
   index.html، فتظهر قبل تحميل أي جافاسكربت. */
import { art, esc, icon } from "../core/html.js";
import { GAMES } from "../games/registry.js";

const gameCard = (game, t) => `<button class="game-card" data-go="${game.id}">
    <span class="game-card__players" dir="ltr">${icon("person")}${game.players}</span>
    ${art(game.id)}<b>${esc(t(`tab.${game.id}`))}</b><span class="sr-only">${esc(t(`home.${game.id}`))}</span>
  </button>`;

const section = (group, title, hint, { t, language }) => {
  const games = GAMES.filter((game) => game.group === group && (!game.only || game.only === language));
  return `<h2 class="home__title">${esc(t(title))} <small>${esc(t(hint))}</small></h2>
    <div class="game-grid" data-count="${games.length}">${games.map((game) => gameCard(game, t)).join("")}</div>`;
};

export const levelBar = ({ level, xp, needed }, t) => `<button class="level" data-level>
    <b>${esc(t("st.lv", { n: level }))}</b>
    <span class="meter"><i style="width:${Math.round((xp / needed) * 100)}%"></i></span>
    <small dir="ltr">${xp} / ${needed}</small></button>`;

export const homeMarkup = (context) =>
  levelBar(context.level, context.t) +
  section("local", "home.local", "home.localS", context) +
  section("online", "home.net", "home.netS", context);
