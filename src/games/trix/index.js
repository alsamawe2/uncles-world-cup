/* شاشة التركس: اختيار اللعبة لصاحب المملكة، ثم اللمّات أو صفوف التركس */
import { cls, esc, icon } from "../../core/dom.js";
import { range } from "../../core/random.js";
import { store } from "../../core/storage.js";
import { t } from "../../i18n/index.js";
import { cardHand, playingCard, suitIcon } from "../../ui/cards.js";
import { onlineScreen } from "../../ui/lobby.js";
import { trickMarkup } from "../../ui/trick.js";
import {
  ACE_HIGH,
  cardOf,
  CLUBS,
  DIAMONDS,
  HEARTS,
  sortForTricks,
  SPADES,
  suitOf,
  winningIndex,
} from "../cards.js";
import { tableGame } from "../table-game.js";
import { botMove } from "./bot.js";
import * as engine from "./engine.js";

const { CONTRACT_LIST, CONTRACTS, legalCards } = engine;
const LENGTH = { key: "trxLen", label: "trx.len", fallback: 2 };
const LENGTHS = [1, 2, 3, 5];
const FULL_LENGTH = 5;
const CONTRACT_ICONS = ["crown", "queen", "diamond", "cards", "arrow-up"];
const ROW_ORDER = [SPADES, HEARTS, CLUBS, DIAMONDS];

const contractName = (contract) => t(`trx.g${contract}`);
const signed = (points) => (points > 0 ? `+${points}` : String(points));

function createView({ act, current }) {
  const isMine = (view) => view.turn === view.me && !view.over && !view.complete;
  const legal = (view) =>
    isMine(view) && view.phase === "play"
      ? legalCards({ ...view, hands: { [view.me]: view.hand } }, view.me)
      : [];

  /* كل شكل صف بخانات ثابتة من 2 إلى الآص، يكبر من الولد للجهتين */
  function rows(view) {
    return `<div class="rows">${ROW_ORDER.map((suit) => {
      const row = view.rows[suit];
      if (!Array.isArray(row)) return `<div class="rows__suit"><span class="rows__empty">${suitIcon(suit)}</span></div>`;
      const low = Math.max(2, row[0]);
      const high = Math.min(ACE_HIGH, row[1]);
      return `<div class="rows__suit">${range(Math.max(0, high - low + 1))
        .map((i) => {
          const card = cardOf(suit, low + i);
          const isNew = view.last?.card === card ? " data-new" : "";
          return playingCard(card, { small: true, attributes: `style="--slot:${low + i - 2}"${isNew}` });
        })
        .join("")}</div>`;
    }).join("")}</div>`;
  }

  function center(view) {
    if (view.phase === "pick") {
      return `<p class="table__hint" dir="auto">${esc(isMine(view) ? "" : t("trx.picking", { n: view.names[view.turn] ?? "" }))}</p>`;
    }
    if (view.contract === CONTRACTS.TRIX) return rows(view);
    return trickMarkup(view, view.complete ? view.trick[winningIndex(view.trick)].seat : -1);
  }

  function tip(view) {
    if (view.over) return "";
    if (!isMine(view)) return esc(t("dom.waitFor", { n: view.names[view.turn] ?? "" }));
    if (view.phase === "pick") return esc(t("trx.pick"));
    const playable = legal(view);
    if (!playable.length) return esc(t("trx.noMove"));
    if (playable.length === view.hand.length || view.contract === CONTRACTS.TRIX) return esc(t("tar.play"));
    return view.trick.length
      ? esc(t("tar.follow")).replace("{s}", suitIcon(suitOf(view.trick[0].card)))
      : esc(t("trx.noHearts"));
  }

  const contractButtons = (view) =>
    `<div class="contracts">${CONTRACT_LIST.map(
      (contract) => `<button class="contract" data-do="pick:${contract}"${view.used[view.me].includes(contract) ? " disabled" : ""}>
        ${icon(CONTRACT_ICONS[contract])}<b>${esc(contractName(contract))}</b><small>${esc(t(`trx.i${contract}`))}</small></button>`,
    ).join("")}</div>`;

  function badge(view, seat) {
    if (view.phase === "pick" || view.over) return seat === view.king && !view.over ? icon("crown") : "";
    if (view.last?.kind === "pass" && view.last.seat === seat) return esc(t("tar.pass"));
    const place = view.finished.indexOf(seat);
    if (place >= 0) return `#${place + 1}`;
    return view.points[seat] ? `<bdi dir="ltr">${view.points[seat]}</bdi>` : "";
  }

  function result({ over, names, scores, me }) {
    const rowsByScore = names
      .map((name, seat) => ({ name, seat, points: over.points[seat], score: scores[seat] }))
      .sort((a, b) => b.score - a.score);
    return {
      title: over.match ? t("trx.won", { n: rowsByScore[0].name }) : t("trx.done", { g: contractName(over.contract) }),
      next: over.match ? "dom.newMatch" : "dom.nextRound",
      body: `<ul class="tally">${rowsByScore
        .map(
          ({ name, seat, points, score }) =>
            `<li${seat === me ? ' class="is-me"' : ""}><b dir="auto">${esc(name)}</b><span dir="ltr">${signed(points)}</span><strong dir="ltr">${score}</strong></li>`,
        )
        .join("")}</ul>`,
    };
  }

  return {
    render(view) {
      const playable = legal(view);
      const contract =
        view.contract === null
          ? ""
          : `<span>${icon(CONTRACT_ICONS[view.contract])}<b>${esc(contractName(view.contract))}</b> <small>${esc(t(`trx.i${view.contract}`))}</small></span>`;
      const deals = view.perKing * 4;
      return {
        info: `${contract}<span>${esc(t("trx.kingdom", { n: view.names[view.king] ?? "", a: view.round, b: deals }))}</span>`,
        center: center(view),
        tip: tip(view),
        actions: isMine(view) && view.phase === "pick" ? contractButtons(view) : "",
        score: (seat) => view.scores[seat],
        badge: (seat) => badge(view, seat),
        hand: cardHand(sortForTricks(view.hand), (card) =>
          playingCard(card, {
            action: `card:${card}`,
            className: cls(playable.length && (playable.includes(card) ? "is-playable" : "is-blocked")),
          }),
        ),
        result: view.over && result(view),
        sound: { pick: "tile", take: "tile", pass: "pop" },
      };
    },
    actions: {
      pick: (contract) => act({ k: "pick", contract: Number(contract) }),
      card(id) {
        const card = Number(id);
        if (legal(current()).includes(card)) act({ k: "play", card });
      },
    },
  };
}

export default onlineScreen({
  id: "trx",
  min: 4,
  max: 4,
  fill: true,
  bots: { options: [3], initial: 3 },
  settings: () => [
    {
      ...LENGTH,
      options: LENGTHS.map((value) => ({
        value,
        label: value === FULL_LENGTH ? t("trx.full") : t("trx.deals", { n: value * 4 }),
      })),
    },
  ],
  play: tableGame({
    id: "trx",
    layout: "cross",
    turnMs: 30000,
    engine,
    botMove,
    matchOptions: () => ({ perKing: store.get(LENGTH.key, LENGTH.fallback) }),
    createView,
    /* الخبرة للمباراة كلها، لا لكل جولة */
    resultOf: ({ over, me, scores }) => ({ win: scores[me] === Math.max(...scores), final: over.match }),
  }),
});
