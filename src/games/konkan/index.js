/* شاشة الكونكان: الكومتان والمجموعات النازلة على الطاولة، وتجهيز النزول من اليد */
import { cls, esc, icon } from "../../core/dom.js";
import { t } from "../../i18n/index.js";
import { cardBack, cardHand, playingCard } from "../../ui/cards.js";
import { onlineScreen } from "../../ui/lobby.js";
import { isJoker, rankOf, suitOf } from "../cards.js";
import { tableGame } from "../table-game.js";
import { botMove, leastUseful, suggestMelds } from "./bot.js";
import * as engine from "./engine.js";
import { toMeld } from "./melds.js";

const LAST_MOVE = {
  start: "kon.starts",
  deck: "kon.fromDeck",
  pile: "kon.fromPile",
  down: "kon.wentDown",
  add: "kon.added",
  discard: "kon.threw",
};

const compare = {
  suit: (a, b) => suitOf(a) - suitOf(b) || rankOf(a) - rankOf(b) || a - b,
  rank: (a, b) => rankOf(a) - rankOf(b) || suitOf(a) - suitOf(b) || a - b,
};
const arrange = (hand, order) =>
  [...hand].sort((a, b) => isJoker(a) - isJoker(b) || (isJoker(a) ? a - b : compare[order](a, b)));

const button = (action, key, { primary = false, disabled = false } = {}) =>
  `<button class="btn${primary ? " btn--primary" : ""}" data-do="${action}"${disabled ? " disabled" : ""}>${esc(t(key))}</button>`;

function createView({ act, redraw, current }) {
  const selected = new Set();
  let staged = []; // مجموعات جاهزة للنزول
  let order = "suit";

  const isMine = (view) => view.turn === view.me && !view.over;
  const canBuild = (view) => isMine(view) && view.phase === "play";
  const free = () => [...selected].filter((card) => !staged.flat().includes(card));
  const clear = () => {
    selected.clear();
    staged = [];
  };

  function piles(view) {
    const drawing = isMine(view) && view.phase === "draw";
    const throwing = canBuild(view) && free().length === 1 && free()[0] !== view.required;
    const isNew = view.last?.kind === "discard" ? "data-new" : "";
    const action = drawing ? "pile" : throwing ? "discard" : "";
    const top =
      view.top === null
        ? `<${action ? `button data-do="${action}" aria-label="${esc(t("kon.throw"))}"` : "span"} class="playing-card playing-card--empty"></${action ? "button" : "span"}>`
        : playingCard(view.top, { action, className: cls(action && "is-playable"), attributes: isNew });
    return `<div class="piles"><button class="${cls("pile", drawing && "is-playable")}" data-deck data-do="deck" aria-label="${esc(t("kon.drawDeck"))}"${drawing ? "" : " disabled"}>${cardBack()}<b>${view.deck}</b></button>${top}</div>`;
  }

  function melds(view) {
    const addable = canBuild(view) && view.opened[view.me] && selected.size > 0;
    const owners = [...new Set(view.melds.map((meld) => meld.owner))];
    if (!owners.length) return `<p class="table__hint" dir="auto">${esc(t("kon.noMelds"))}</p>`;
    return owners
      .map((owner) => {
        const groups = view.melds
          .filter((meld) => meld.owner === owner)
          .map(({ id, cards }) => {
            const tag = addable ? "button" : "span";
            return `<${tag} class="${cls("meld", addable && "is-playable")}"${addable ? ` data-do="add:${id}"` : ""}>${cards.map((card) => playingCard(card, { small: true })).join("")}</${tag}>`;
          });
        return `<div class="melds__owner"><small dir="auto">${esc(view.names[owner])}</small>${groups.join("")}</div>`;
      })
      .join("");
  }

  function tip(view) {
    if (!isMine(view)) {
      const key = LAST_MOVE[view.last?.kind];
      const last = key ? `${t(key, { n: view.names[view.last.seat] ?? "" })} · ` : "";
      return last + t("dom.waitFor", { n: view.names[view.turn] ?? "" });
    }
    if (view.phase === "draw") return t("kon.drawTip");
    if (view.required !== null) return t("kon.mustUse");
    return t(view.opened[view.me] && free().length ? "kon.addTip" : "kon.playTip");
  }

  const stagedValue = () => staged.reduce((sum, group) => sum + (toMeld(group)?.value ?? 0), 0);

  function stagedRow(view) {
    if (!staged.length) return "";
    const total = view.opened[view.me]
      ? ""
      : `<small>${esc(t("kon.stageSum", { n: stagedValue(), m: engine.OPENING_POINTS }))}</small>`;
    return `<div class="staged">${staged
      .map((group, i) => {
        const meld = toMeld(group);
        return `<button class="${cls("meld", !meld && "is-invalid")}" dir="ltr" data-do="drop:${i}">${(meld?.cards ?? group).map((card) => playingCard(card, { small: true })).join("")}<b>${meld ? meld.value : icon("close")}</b></button>`;
      })
      .join("")}${total}</div>`;
  }

  function buttons(view) {
    const sort = button("sort", order === "suit" ? "kon.sortRank" : "kon.sortSuit");
    if (!isMine(view)) return `<div class="btn-row">${sort}</div>`;
    if (view.phase === "draw") {
      return `<div class="btn-row">${button("deck", "kon.drawDeck", { primary: true })}${view.top === null ? "" : button("pile", "kon.takePile")}${sort}</div>`;
    }
    const cards = free();
    const list = [];
    if (cards.length >= 3) list.push(button("group", "kon.group", { primary: !staged.length }));
    if (staged.length) {
      const ready = staged.every(toMeld) && (view.opened[view.me] || stagedValue() >= engine.OPENING_POINTS);
      list.push(
        button("down", "kon.down", { primary: true, disabled: !ready }),
        button("unstage", "kon.unstage"),
      );
    } else if (cards.length < 3) {
      const blocked = cards.length !== 1 || cards[0] === view.required;
      list.push(
        button("discard", "kon.throw", { primary: true, disabled: blocked }),
        button("hint", "kon.hint"),
      );
    }
    if (view.required !== null && !view.laid) list.push(button("untake", "kon.untake"));
    return `<div class="btn-row">${list.join("")}${sort}</div>`;
  }

  function result({ over, names, scores, me }) {
    const rows = names
      .map((name, seat) => ({ name, seat, score: scores[seat] }))
      .sort((a, b) => a.score - b.score);
    return {
      title: t("kon.won", { n: names[over.winner] }),
      next: "dom.nextRound",
      body: `<ul class="tally">${rows
        .map(
          ({ name, seat, score }) =>
            `<li${seat === me ? ' class="is-me"' : ""}><b dir="auto">${esc(name)}</b><strong>${score}</strong></li>`,
        )
        .join("")}</ul><p class="note">${esc(t("kon.scoreNote"))}</p>`,
    };
  }

  return {
    render(view) {
      for (const card of selected) if (!view.hand.includes(card)) selected.delete(card);
      staged = staged.filter((group) => group.every((card) => view.hand.includes(card)));
      const inStage = new Set(staged.flat());
      return {
        info: `<span>${esc(t("dom.round", { n: view.round }))}</span><span>${esc(t("kon.lowWins"))}</span>`,
        center: `<div class="konkan">${piles(view)}<div class="melds">${melds(view)}</div></div>`,
        tip: esc(tip(view)),
        actions: view.over ? "" : stagedRow(view) + buttons(view),
        score: (seat) => view.scores[seat],
        badge: (seat) => (view.opened[seat] ? icon("check") : ""),
        hand: cardHand(arrange(view.hand, order), (card) =>
          playingCard(card, {
            action: `card:${card}`,
            className: cls(
              selected.has(card) && "is-selected",
              inStage.has(card) && "is-staged",
              card === view.required && "is-required",
            ),
          }),
        ),
        result: view.over && result(view),
        drawn: ["deck", "pile"],
      };
    },
    actions: {
      card(id) {
        const card = Number(id);
        if (!selected.delete(card)) selected.add(card);
        redraw();
      },
      sort() {
        order = order === "suit" ? "rank" : "suit";
        redraw();
      },
      /* أفضل نزول ممكن، وإلا الورقة الأقل فائدة للرمي */
      hint() {
        const { hand, opened, me, required } = current();
        clear();
        const groups = suggestMelds(hand, opened[me], required);
        if (groups) staged = groups;
        else selected.add(leastUseful(hand));
        redraw();
      },
      group() {
        staged.push(free());
        selected.clear();
        redraw();
      },
      drop(index) {
        staged.splice(Number(index), 1);
        redraw();
      },
      unstage() {
        staged = [];
        redraw();
      },
      down() {
        const groups = staged;
        clear();
        act({ k: "down", groups });
      },
      add(id) {
        const cards = free();
        selected.clear();
        act({ k: "add", meld: Number(id), cards });
      },
      discard() {
        const [card] = free();
        selected.clear();
        act({ k: "discard", card });
      },
      deck: () => act({ k: "deck" }),
      pile: () => act({ k: "pile" }),
      untake: () => act({ k: "untake" }),
    },
  };
}

export default onlineScreen({
  id: "kon",
  min: 2,
  max: 4,
  bots: { options: [1, 2, 3], initial: 2 },
  play: tableGame({
    id: "kon",
    layout: "row",
    turnMs: 75000, // للدور كله: سحب ونزول ورمي
    engine,
    botMove,
    createView,
    resultOf: ({ over, me }) => ({ win: over.winner === me, final: true }),
  }),
});
