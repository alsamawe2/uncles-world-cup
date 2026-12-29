/* شاشة الدومينو: السلسلة على اللوح، والأحجار الممكنة باليد مميّزة */
import { cls, esc, icon } from "../../core/dom.js";
import { store } from "../../core/storage.js";
import { t } from "../../i18n/index.js";
import { onlineScreen } from "../../ui/lobby.js";
import { tableGame } from "../table-game.js";
import { botMove } from "./bot.js";
import * as engine from "./engine.js";
import { layoutChain } from "./layout.js";

const { canPlay, chainEnds, sidesFor } = engine;
const TARGET = { key: "domTarget", label: "dom.target", fallback: 101 };
const TARGETS = [51, 101, 151, 201];
const BOARD_PADDING = 8;

const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];

const tileMarkup = ([a, b], { className = "", attributes = "", action = "" } = {}) => {
  const halves = `<i data-pips="${a}"></i><i data-pips="${b}"></i>`;
  const classes = cls("domino", className);
  return action
    ? `<button class="${classes}" data-do="${action}" aria-label="${a}|${b}" ${attributes}>${halves}</button>`
    : `<span class="${classes}" ${attributes}>${halves}</span>`;
};

/* هل هذا الحجر هو آخر ما لُعب؟ (لحركة الدخول) */
const isLastPlayed = (last, chain, index) =>
  last?.kind === "play" && index === (last.side === "left" ? 0 : chain.length - 1);

function createView({ act, redraw, current }) {
  let selected = null; // حجر يناسب الطرفين وينتظر اختيار الطرف

  const isMine = (view) => view.turn === view.me && !view.over;
  const openSides = (view) =>
    isMine(view) && selected && view.chain.length ? sidesFor(selected, view.chain) : [];

  function drawChain(view, center) {
    const { chain, last } = view;
    if (!chain.length) return;
    const sides = openSides(view);
    const width = center.clientWidth - BOARD_PADDING * 2;
    const height = center.clientHeight - BOARD_PADDING * 2;
    const { unit, spots } = layoutChain(chain, width, height);
    center.innerHTML = `<div class="chain" style="--unit:${unit}px">${spots
      .map(({ tile, left, top, vertical }, i) => {
        const side =
          i === 0 && sides.includes("left")
            ? "left"
            : i === chain.length - 1 && sides.includes("right")
              ? "right"
              : "";
        return tileMarkup(tile, {
          className: cls(vertical && "is-vertical", side && "is-target"),
          action: side && `side:${side}`,
          attributes: `style="left:${left + BOARD_PADDING}px;top:${top + BOARD_PADDING}px"${isLastPlayed(last, chain, i) ? " data-new" : ""}`,
        });
      })
      .join("")}</div>`;
  }

  function lastMove({ last, names }) {
    const n = names[last?.seat];
    if (!last || n === undefined) return "";
    if (last.kind === "play") return t("dom.played", { n, a: last.tile[0], b: last.tile[1] });
    return t({ draw: "dom.drew", pass: "dom.passed" }[last.kind] ?? "dom.starts", { n });
  }

  function tip(view) {
    if (!isMine(view)) return `${lastMove(view)} · ${t("dom.waitFor", { n: view.names[view.turn] ?? "" })}`;
    if (openSides(view).length === 2) return t("dom.pickSide");
    return t(canPlay(view.hand, view.chain) ? "dom.yourTurn" : view.stock ? "dom.mustDraw" : "dom.mustPass");
  }

  function actionButtons(view) {
    if (!isMine(view)) return "";
    if (openSides(view).length === 2) {
      const [left, right] = chainEnds(view.chain);
      return `<div class="btn-row" dir="ltr"><button class="btn" data-do="side:left">${icon("arrow-left")}${left}</button><button class="btn" data-do="side:right">${right}${icon("arrow-right")}</button></div>`;
    }
    if (canPlay(view.hand, view.chain)) return "";
    return `<button class="btn btn--primary btn--block" data-do="${view.stock ? "draw" : "pass"}">${esc(t(view.stock ? "dom.draw" : "dom.pass"))}</button>`;
  }

  function result({ over, names, scores }) {
    const n = names[over.winner];
    const title =
      over.winner === null
        ? t("dom.blockTie")
        : over.match
          ? t("dom.matchWin", { n })
          : t("dom.roundWin", { n, p: over.points });
    return {
      title,
      next: over.match ? "dom.newMatch" : "dom.nextRound",
      body: `<p>${esc(t(over.reason === "blocked" ? "dom.blocked" : "dom.out"))}</p>
        <ul class="tally">${over.hands
          .map(
            (hand, seat) =>
              `<li><b dir="auto">${esc(names[seat])}</b><span class="tally__tiles" dir="ltr">${hand.map((tile) => tileMarkup(tile)).join("")}</span><strong>${scores[seat]}</strong></li>`,
          )
          .join("")}</ul>`,
    };
  }

  return {
    render(view) {
      if (selected && !view.hand.some((tile) => same(tile, selected))) selected = null;
      const mine = isMine(view);
      return {
        info: `<span>${esc(t("dom.round", { n: view.round }))}</span><span>${esc(t("dom.to", { n: view.target }))}</span>${
          view.names.length < 4 ? `<span data-deck>${esc(t("dom.stock", { n: view.stock }))}</span>` : ""
        }`,
        center: view.chain.length ? "" : `<p class="table__hint" dir="auto">${esc(t("dom.empty"))}</p>`,
        fit: (center) => drawChain(view, center),
        tip: esc(tip(view)),
        actions: actionButtons(view),
        score: (seat) => view.scores[seat],
        hand: `<div class="tiles">${view.hand
          .map((tile) => {
            const playable = mine && sidesFor(tile, view.chain).length > 0;
            return tileMarkup(tile, {
              action: `tile:${tile[0]}-${tile[1]}`,
              className: cls(
                "is-vertical",
                mine && (playable ? "is-playable" : "is-blocked"),
                same(tile, selected) && "is-selected",
              ),
            });
          })
          .join("")}</div>`,
        result: view.over && result(view),
        drawn: ["draw"],
        sound: { play: "tile", draw: "tile", pass: "pop" },
      };
    },
    actions: {
      tile(id) {
        const tile = id.split("-").map(Number);
        const view = current();
        if (!isMine(view)) return;
        const sides = sidesFor(tile, view.chain);
        const [left, right] = chainEnds(view.chain) ?? [];
        if (!sides.length) return;
        if (sides.length === 1 || left === right) {
          selected = null;
          act({ k: "play", tile, side: sides[0] });
          return;
        }
        selected = same(tile, selected) ? null : tile;
        redraw();
      },
      side(side) {
        if (!selected) return;
        const tile = selected;
        selected = null;
        act({ k: "play", tile, side });
      },
      draw: () => act({ k: "draw" }),
      pass: () => act({ k: "pass" }),
    },
  };
}

export default onlineScreen({
  id: "dom",
  min: 2,
  max: 4,
  bots: { options: [1, 2, 3], initial: 3 },
  settings: () => [{ ...TARGET, options: TARGETS.map((value) => ({ value, label: String(value) })) }],
  play: tableGame({
    id: "dom",
    layout: "row",
    turnMs: 30000,
    engine,
    botMove,
    matchOptions: () => ({ target: store.get(TARGET.key, TARGET.fallback) }),
    createView,
    resultOf: ({ over, me }) => ({ win: over.winner === me, final: true }),
  }),
});
