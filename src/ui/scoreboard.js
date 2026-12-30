/* لوحة اللاعبين والنقاط لألعاب الجهاز الواحد، مع سؤال «من أجاب؟».
   لوحة واحدة تنتقل بين الشاشات، فتبقى الأسماء والنقاط نفسها في كل الألعاب. */
import { esc, icon, onAction } from "../core/dom.js";
import { on } from "../core/bus.js";
import { store } from "../core/storage.js";
import { t } from "../i18n/index.js";
import { chip } from "./controls.js";

const STORAGE_KEY = "players";
const NAME_LENGTH = 24;

let players = store
  .get(STORAGE_KEY, [])
  .filter((player) => typeof player?.n === "string")
  .map((player) => ({ n: player.n.slice(0, NAME_LENGTH), s: Number(player.s) || 0 }));
let offer = null; // { titleKey, points }: سؤال مفتوح عمّن يستحق النقطة

const panel = document.createElement("section");
panel.className = "panel players";
const award = document.createElement("div");
award.className = "award";
award.setAttribute("aria-live", "polite");

const save = () => store.set(STORAGE_KEY, players);

function drawPlayers() {
  const ranked = players.map((player, index) => ({ ...player, index })).sort((a, b) => b.s - a.s);
  panel.innerHTML = `<header class="panel__head"><h2>${esc(t("players.h"))}</h2>
      ${players.some((player) => player.s > 0) ? `<button class="btn btn--quiet btn--sm" data-do="zero">${esc(t("players.zero"))}</button>` : ""}</header>
    ${
      ranked.length
        ? `<ol class="players__list">${ranked
            .map(
              ({ n, s, index }, rank) =>
                `<li><span class="players__rank">${s > 0 ? rank + 1 : ""}</span><span class="players__name">${esc(n)}</span><b>${s}</b>
           <button class="icon-btn icon-btn--sm" data-do="remove:${index}" aria-label="${esc(t("players.del"))}: ${esc(n)}">${icon("close")}</button></li>`,
            )
            .join("")}</ol>`
        : `<p class="note">${esc(t("players.empty"))}</p>`
    }
    <form class="inline-form"><input class="input" name="player" maxlength="${NAME_LENGTH}" autocomplete="off" placeholder="${esc(t("players.ph"))}" aria-label="${esc(t("players.ph"))}">
      <button class="btn btn--primary">${esc(t("players.add"))}</button></form>`;
}

function drawAward(message = "") {
  award.innerHTML =
    offer && players.length
      ? `<p class="award__title">${esc(t(offer.titleKey, { p: offer.points }))}</p>
         <div class="chips chips--center">${players.map((player, i) => chip(`award:${i}`, player.n)).join("")}${chip("award:none", t("award.none"))}</div>`
      : message
        ? `<p class="award__note">${esc(message)}</p>`
        : "";
}

/** يضع لوحة اللاعبين في نهاية الشاشة الجماعية، وسؤال النقطة في مكانه المخصّص داخلها. */
export function attachScoreboard(root) {
  root.querySelector("[data-award]").append(award);
  root.append(panel);
}

/** يفتح سؤال «من أجاب؟» بعد كشف الجواب. */
export function offerPoints(titleKey, points = 1) {
  offer = { titleKey, points };
  drawAward();
}

export function clearOffer(message) {
  offer = null;
  drawAward(message);
}

panel.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = panel.querySelector("input");
  const name = input.value.trim();
  if (!name) return;
  players.push({ n: name, s: 0 });
  save();
  drawPlayers();
  drawAward();
  panel.querySelector("input").focus();
});

onAction(panel, {
  remove(index) {
    players.splice(Number(index), 1);
    save();
    drawPlayers();
    drawAward();
  },
  zero() {
    players = players.map((player) => ({ ...player, s: 0 }));
    save();
    drawPlayers();
  },
});

onAction(award, {
  award(who) {
    if (who === "none") return clearOffer(t("award.zero"));
    const player = players[Number(who)];
    const { points } = offer;
    player.s += points;
    save();
    drawPlayers();
    clearOffer(t("award.plus", { p: points, n: player.n }));
  },
});

on("lang", () => {
  drawPlayers();
  drawAward();
});
drawPlayers();
