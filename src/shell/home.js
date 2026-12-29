/* الرئيسية: مرسومة مسبقًا في index.html بالعربية، ومن هنا نحدّث المستوى والغرف المفتوحة واللغة */
import { on } from "../core/bus.js";
import { $, art, delegate, esc, icon, onAction } from "../core/dom.js";
import { currentScreen, go, HOME } from "../core/router.js";
import { language, t } from "../i18n/index.js";
import { homeMarkup, levelBar } from "../ui/home.js";
import { currentLevel, openProgress } from "../ui/progress.js";
import { openRooms } from "./screens.js";

const root = $("[data-screen=home]");
const games = $("[data-games]", root);
const rooms = $("[data-rooms]", root);

/** غرفة تركها اللاعب مفتوحة: يعود إليها أو يغادرها. */
function drawRooms() {
  if (currentScreen() !== HOME) return;
  rooms.innerHTML = openRooms()
    .map(
      ({ id }) => `<div class="room-bar">${art(id)}<b>${esc(t("home.room", { g: t(`tab.${id}`) }))}</b>
        <button class="btn btn--primary btn--sm" data-go="${id}">${esc(t("home.return"))}</button>
        <button class="icon-btn icon-btn--sm" data-do="quit:${id}" aria-label="${esc(t("join.leave"))}">${icon("close")}</button></div>`,
    )
    .join("");
}

const drawLevel = () => ($(".level", root).outerHTML = levelBar(currentLevel(), t));

export function startHome(prerenderedLanguage) {
  if (language() === prerenderedLanguage) drawLevel();
  else drawGames();
  delegate(root, "click", "[data-go]", (button) => go(button.dataset.go));
  delegate(root, "click", "[data-level]", openProgress);
  onAction(rooms, {
    quit: (id) =>
      openRooms()
        .find((room) => room.id === id)
        ?.quit(),
  });
  on("stats", drawLevel);
  on("screen", drawRooms);
  on("room:change", drawRooms);
  on("lang", () => {
    drawGames();
    drawRooms();
  });
}

function drawGames() {
  games.innerHTML = homeMarkup({ t, language: language(), level: currentLevel() });
}
