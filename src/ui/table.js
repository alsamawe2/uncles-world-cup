/* طاولة اللعب المشتركة: مقاعد اللاعبين حول الطاولة، حلقة وقت الدور، حركة الورق، التفاعلات، ولوحة النهاية.
   layout "row": الخصوم في صف فوق اللوح (دومينو، كونكان). "cross": كل لاعب بمكانه حول الطاولة (طرنيب، تركس). */
import { $, cls, delegate, esc, icon, onAction, prefersCalm } from "../core/dom.js";
import { vibrate } from "../core/platform.js";
import { playEffect } from "../core/sound.js";
import { signed, t } from "../i18n/index.js";
import { avatar } from "./avatar.js";
import { cardBack } from "./cards.js";

const EMOJI = ["😂", "😮", "😎", "😡", "👏", "❤️", "🔥", "🤔"];
const PHRASES = 6;
export const REACTIONS = EMOJI.length + PHRASES;
const BUBBLE_MS = 2600;
const CONFETTI = ["#c2322f", "#fbfcfa", "#8fd6b4", "#5aa9c9", "#e58a7b"];

const reactionText = (index) => (index < EMOJI.length ? EMOJI[index] : t(`tb.r${index - EMOJI.length}`));

/* الدور يمشي إلى يمين اللاعب كما في لعب الورق عندنا */
const PLACES = { 2: ["me", "top"], 3: ["me", "right", "left"], 4: ["me", "right", "top", "left"] };

const center = (el) => {
  const box = el.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

/** حلقة الوقت المتبقي للدور. clock = [المتبقي، الكلي] بالملّي ثانية، أو null بلا وقت. */
function turnRing(clock) {
  const timed = Array.isArray(clock);
  const style = timed ? ` style="--total:${clock[1]}ms;--passed:${clock[0] - clock[1]}ms"` : "";
  return `<svg class="seat__ring${timed ? " is-timed" : ""}" viewBox="0 0 48 48" aria-hidden="true"${style}><circle cx="24" cy="24" r="22" pathLength="100"/></svg>`;
}

/**
 * @param {HTMLElement} root
 * @param {{layout: "row"|"cross", playerOf: (id: number) => object, react: (index: number) => void}} options
 */
export function createTable(root, { layout, playerOf, react }) {
  root.innerHTML = `<div class="table" data-layout="${layout}">
      <div class="table__info"></div>
      <div class="table__board" dir="ltr">
        <div class="table__seats"></div>
        <div class="table__center"></div>
        <div class="table__over panel hide" dir="auto" role="status"></div>
      </div>
      <div class="table__dock"><div class="table__me"></div><p class="table__tip" aria-live="polite"></p>
        <button class="icon-btn" data-do="reactions" aria-expanded="false">${icon("chat")}</button></div>
      <div class="reactions panel hide"></div>
      <div class="table__actions"></div>
      <div class="table__hand" dir="ltr"></div>
    </div>`;
  const el = root.firstElementChild;
  const part = (name) => $(`.table__${name}`, el);
  const reactions = $(".reactions", el);
  let ids = [];
  let me = 0;
  let lastSeq = null;
  let lastTurn = null;

  const placeOf = (seat) => PLACES[ids.length][(seat - me + ids.length) % ids.length];
  const photoOf = (seat) => $(`[data-seat="${seat}"] .seat__photo`, el);

  function seatMarkup(seat, view, { score, badge, team }) {
    const player = playerOf(ids[seat]);
    const name = view.names[seat];
    const isTurn = seat === view.turn;
    const mine = seat === view.me;
    const mark = badge?.(seat) ?? "";
    return `<div class="${cls("seat", isTurn && "is-turn", view.away.includes(seat) && "is-away")}" data-seat="${seat}" data-place="${placeOf(seat)}"${team ? ` data-team="${team(seat)}"` : ""}>
        <span class="seat__photo">${avatar({ ...player, name })}${isTurn ? turnRing(view.clock) : ""}${
          mine || !view.counts
            ? ""
            : `<em class="seat__count" title="${esc(t("tb.cards", { n: view.counts[seat] }))}">${view.counts[seat]}</em>`
        }</span>
        <span class="seat__text"><b class="seat__name" dir="auto">${esc(name)}</b>${score ? `<small>${signed(score(seat))}</small>` : ""}</span>
        ${mark === "" ? "" : `<span class="seat__badge">${mark}</span>`}
      </div>`;
  }

  /* الورقة الجديدة على الطاولة تطير من مقعد صاحبها */
  function flyFrom(seat, target) {
    const from = photoOf(seat);
    if (!from || prefersCalm()) return;
    const [start, end] = [center(from), center(target)];
    target.animate(
      [
        { translate: `${start.x - end.x}px ${start.y - end.y}px`, scale: 0.5, opacity: 0.4 },
        { translate: "0 0", scale: 1, opacity: 1 },
      ],
      { duration: 320, easing: "cubic-bezier(.2, .8, .3, 1)" },
    );
  }

  /* سحب ورقة لا يراها غير صاحبها: ظهر ورقة يطير من الكومة إلى مقعده */
  function flyToSeat(seat) {
    const to = photoOf(seat);
    const from = $("[data-deck]", el) ?? part("center");
    if (!to || prefersCalm()) return;
    const board = el.getBoundingClientRect();
    const [start, end] = [center(from), center(to)];
    const ghost = document.createElement("span");
    ghost.className = "ghost";
    ghost.innerHTML = cardBack("playing-card--sm");
    ghost.style.left = `${start.x - board.left}px`;
    ghost.style.top = `${start.y - board.top}px`;
    el.append(ghost);
    ghost.animate(
      [
        { translate: "0 0" },
        { translate: `${end.x - start.x}px ${end.y - start.y}px`, scale: 0.6, opacity: 0.3 },
      ],
      { duration: 380, easing: "ease-in-out" },
    ).onfinish = () => ghost.remove();
  }

  function animate(view, { drawn, sound }) {
    const { last } = view;
    const isNew = lastSeq !== null && view.seq !== lastSeq;
    if (isNew && last) {
      const target = $("[data-new]", el);
      if (target) flyFrom(last.seat, target);
      else if (drawn.includes(last.kind)) flyToSeat(last.seat);
      if (last.kind !== "start" && !view.over) playEffect(sound[last.kind] ?? "card");
    }
    const myTurn = view.turn >= 0 && view.turn === view.me;
    if (myTurn && lastTurn !== view.turn) {
      playEffect("turn");
      vibrate(40);
    }
    lastTurn = view.turn;
    lastSeq = view.seq;
  }

  function toggleReactions(open = reactions.classList.contains("hide")) {
    reactions.classList.toggle("hide", !open);
    $("[data-do=reactions]", el).setAttribute("aria-expanded", open);
    if (!open) return;
    const button = (index) => `<button data-do="react:${index}">${esc(reactionText(index))}</button>`;
    reactions.innerHTML = `<div class="reactions__emoji">${EMOJI.map((_, i) => button(i)).join("")}</div>
      <div class="reactions__phrases">${Array.from({ length: PHRASES }, (_, i) => button(i + EMOJI.length)).join("")}</div>`;
  }

  onAction(el, {
    reactions: () => toggleReactions(),
    react(index) {
      toggleReactions(false);
      react(Number(index));
    },
  });
  delegate(el, "click", ".table__board", () => toggleReactions(false));

  return {
    /**
     * يرسم المنظر الحالي.
     * @param {object} view ما أرسله المنظّم
     * @param {object} parts {info, center, tip, actions, hand, over, score(seat), badge(seat), team(seat), drawn, sound, fit(center)}
     */
    draw(view, parts) {
      ids = view.ids;
      me = Math.max(0, view.me);
      const focused = el.contains(document.activeElement) ? document.activeElement.dataset.do : undefined;
      $("[data-do=reactions]", el).setAttribute("aria-label", t("tb.react"));
      const seats = ids.map((_, i) => (me + 1 + i) % ids.length).filter((seat) => seat !== me);
      part("info").innerHTML = parts.info ?? "";
      part("seats").innerHTML = seats.map((seat) => seatMarkup(seat, view, parts)).join("");
      part("me").innerHTML = seatMarkup(me, view, parts);
      part("tip").innerHTML = parts.tip ?? "";
      part("actions").innerHTML = parts.actions ?? "";
      part("hand").innerHTML = parts.hand ?? "";
      part("center").innerHTML = parts.center ?? "";
      parts.fit?.(part("center"));
      part("over").innerHTML = parts.over ?? "";
      part("over").classList.toggle("hide", !parts.over);
      if (focused) $(`[data-do="${CSS.escape(focused)}"]`, el)?.focus({ preventScroll: true });
      animate(view, { drawn: parts.drawn ?? [], sound: parts.sound ?? {} });
    },
    say(id, index) {
      const seat = ids.indexOf(id);
      if (seat < 0 || !Number.isInteger(index) || index < 0 || index >= REACTIONS) return;
      const photo = photoOf(seat);
      const board = el.getBoundingClientRect();
      const at = center(photo);
      $(`.bubble[data-from="${seat}"]`, el)?.remove();
      const bubble = document.createElement("div");
      bubble.className = cls("bubble", index < EMOJI.length && "bubble--emoji");
      bubble.dataset.from = seat;
      bubble.dir = "auto";
      bubble.textContent = reactionText(index);
      bubble.style.top = `${at.y - board.top}px`;
      bubble.style.left = `${at.x - board.left}px`;
      bubble.dataset.side = at.x - board.left > board.width / 2 ? "left" : "right";
      el.append(bubble);
      setTimeout(() => bubble.remove(), BUBBLE_MS);
      playEffect("pop");
    },
    celebrate() {
      playEffect("win");
      if (prefersCalm()) return;
      const { width, height } = el.getBoundingClientRect();
      for (let i = 0; i < 36; i++) {
        const piece = document.createElement("i");
        piece.className = "confetti";
        piece.style.left = `${Math.random() * width}px`;
        piece.style.background = CONFETTI[i % CONFETTI.length];
        el.append(piece);
        piece.animate(
          [
            { transform: "translateY(-20px) rotate(0)" },
            {
              transform: `translate(${(Math.random() - 0.5) * 90}px, ${height + 20}px) rotate(${360 + Math.random() * 540}deg)`,
              opacity: 0.7,
            },
          ],
          {
            duration: 1500 + Math.random() * 1300,
            delay: Math.random() * 300,
            easing: "ease-in",
            fill: "backwards",
          },
        ).onfinish = () => piece.remove();
      }
    },
  };
}
