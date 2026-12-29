/* شاشة الطرنيب: المزايدة، اختيار الطرنيب، ثم اللمّات. نتيجة «نحن» و«هم» فوق الطاولة. */
import { cls, esc } from "../../core/dom.js";
import { range } from "../../core/random.js";
import { store } from "../../core/storage.js";
import { signed, t } from "../../i18n/index.js";
import { cardHand, playingCard, suitIcon } from "../../ui/cards.js";
import { onlineScreen } from "../../ui/lobby.js";
import { trickMarkup } from "../../ui/trick.js";
import { followSuit, sortForTricks, suitOf, SUITS, winningIndex } from "../cards.js";
import { tableGame } from "../table-game.js";
import { botMove } from "./bot.js";
import * as engine from "./engine.js";

const { MAX_BID, MIN_BID, teamOf } = engine;
const TARGET = { key: "tarTarget", label: "dom.target", fallback: 31 };
const TARGETS = [31, 41, 61];

/** نص فيه أيقونة شكل مكان {s}. */
const withSuit = (key, suit) => esc(t(key)).replace("{s}", suitIcon(suit));

function createView({ act, current }) {
  const myTeam = (view) => teamOf(Math.max(0, view.me));
  const isMine = (view) => view.turn === view.me && !view.over && !view.complete;
  const legal = (view) => (isMine(view) && view.phase === "play" ? followSuit(view.hand, view.trick) : []);

  function scoreInfo(view) {
    const us = myTeam(view);
    const bid = view.high
      ? `<span>${esc(t("tar.high", { n: view.high.bid }))}${view.trump === null ? "" : suitIcon(view.trump)}</span>`
      : `<span>${esc(t("dom.to", { n: view.target }))}</span>`;
    return `<span class="score" data-team="0"><small>${esc(t("tar.us"))}</small><b>${signed(view.scores[us])}</b></span>
      <span class="score" data-team="1"><small>${esc(t("tar.them"))}</small><b>${signed(view.scores[1 - us])}</b></span>${bid}
      <span>${esc(t("tar.tricks", { a: view.tricks[us], b: view.tricks[1 - us] }))}</span>`;
  }

  function center(view) {
    if (view.phase === "play" || view.over) {
      const winner = view.complete ? view.trick[winningIndex(view.trick, view.trump)].seat : -1;
      return view.trick.length || view.trump === null
        ? trickMarkup(view, winner)
        : `<div class="trump">${suitIcon(view.trump)}</div>`;
    }
    const waiting = view.phase === "trump" && !isMine(view);
    const text =
      view.last?.kind === "redeal"
        ? t("tar.redeal")
        : waiting
          ? t("tar.picking", { n: view.names[view.turn] })
          : "";
    return `<p class="table__hint" dir="auto">${esc(text)}</p>`;
  }

  function tip(view) {
    if (view.over) return "";
    if (view.complete || !isMine(view)) return esc(t("dom.waitFor", { n: view.names[view.turn] ?? "" }));
    if (view.phase === "bid") return esc(t("tar.bid"));
    if (view.phase === "trump") return esc(t("tar.pick"));
    return legal(view).length < view.hand.length
      ? withSuit("tar.follow", suitOf(view.trick[0].card))
      : esc(t("tar.play"));
  }

  function actionButtons(view) {
    if (!isMine(view)) return "";
    if (view.phase === "bid") {
      const minimum = view.high ? view.high.bid + 1 : MIN_BID;
      const bids = range(MAX_BID - MIN_BID + 1).map((i) => MIN_BID + i);
      return `<div class="bids">${bids
        .map(
          (bid) =>
            `<button class="chip" data-do="bid:${bid}"${bid < minimum ? " disabled" : ""}>${bid}</button>`,
        )
        .join("")}<button class="btn" data-do="bid:0">${esc(t("tar.pass"))}</button></div>`;
    }
    if (view.phase !== "trump") return "";
    return `<div class="bids">${SUITS.map((suit) => `<button class="chip chip--suit" data-do="trump:${suit}" aria-label="${esc(t(`card.suit${suit}`))}">${suitIcon(suit)}</button>`).join("")}</div>`;
  }

  function badge(view, seat) {
    if (view.phase !== "play") {
      const bid = view.bids[seat];
      return bid === null ? "" : bid === 0 ? esc(t("tar.pass")) : bid;
    }
    return view.high?.seat === seat ? `${view.high.bid}${suitIcon(view.trump)}` : "";
  }

  function result({ over, names, scores, ...view }) {
    const us = myTeam(view);
    const outcome = t(over.made ? "tar.made" : "tar.failed", {
      n: names[over.seat],
      b: over.bid,
      w: over.tricks[teamOf(over.seat)],
    });
    const isFinal = over.match !== null;
    return {
      title: isFinal ? t("tar.won", { a: names[over.match], b: names[over.match + 2] }) : outcome,
      next: isFinal ? "dom.newMatch" : "dom.nextRound",
      body: `${isFinal ? `<p>${esc(outcome)}</p>` : ""}<div class="figures">
        <div><b>${signed(scores[us])}</b><small>${esc(t("tar.us"))}</small></div>
        <div><b>${signed(scores[1 - us])}</b><small>${esc(t("tar.them"))}</small></div></div>`,
    };
  }

  return {
    render(view) {
      const playable = legal(view);
      return {
        info: scoreInfo(view),
        center: center(view),
        tip: tip(view),
        actions: actionButtons(view),
        team: (seat) => (teamOf(seat) === myTeam(view) ? 0 : 1),
        badge: (seat) => badge(view, seat),
        hand: cardHand(sortForTricks(view.hand), (card) =>
          playingCard(card, {
            action: `card:${card}`,
            className: cls(playable.length && (playable.includes(card) ? "is-playable" : "is-blocked")),
          }),
        ),
        result: view.over && result(view),
        sound: { bid: "tile", trump: "tile", take: "tile" },
      };
    },
    actions: {
      bid: (bid) => act({ k: "bid", bid: Number(bid) }),
      trump: (suit) => act({ k: "trump", suit: Number(suit) }),
      card(id) {
        const card = Number(id);
        if (legal(current()).includes(card)) act({ k: "play", card });
      },
    },
  };
}

function resultOf({ over, me }) {
  const team = teamOf(me);
  const won = over.match === null ? (teamOf(over.seat) === team) === over.made : over.match === team;
  return { win: won, kaboot: over.tricks[team] === MAX_BID, final: true };
}

export default onlineScreen({
  id: "tar",
  min: 4,
  max: 4,
  fill: true,
  bots: { options: [3], initial: 3 },
  settings: () => [{ ...TARGET, options: TARGETS.map((value) => ({ value, label: String(value) })) }],
  play: tableGame({
    id: "tar",
    layout: "cross",
    turnMs: 30000,
    engine,
    botMove,
    matchOptions: () => ({ target: store.get(TARGET.key, TARGET.fallback) }),
    createView,
    resultOf,
  }),
});
