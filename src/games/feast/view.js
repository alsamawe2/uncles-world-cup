/* عرض «ليلة العزيمة» عند كل لاعب: الحارة، شريط الوقت والقدر، أزرار الأفعال، المجلس، والنتيجة.
   لاعب هذا الجهاز يتحرك فورًا دون انتظار المنظّم، والبقية تنعَّم حركتهم بين كل تحديثين. */
import { $, art, cls, esc, icon, onAction } from "../../core/dom.js";
import { vibrate } from "../../core/platform.js";
import { chime } from "../../core/voice.js";
import { joinNames, t } from "../../i18n/index.js";
import { xpLine } from "../../ui/progress.js";
import { createControls } from "./controls.js";
import { SIGHT, SIGHT_DARK } from "./engine.js";
import { GENERATOR, isNear, isWalkable, ITEMS, POT, SHOPS, WALK_SPEED } from "./map.js";
import { createScene, seatColor } from "./scene.js";
import { openTask } from "./tasks.js";

const SEND_MS = 100;
const NEWS_MS = { salted: 8000, powerCut: 3500, powerBack: 3500 };
const LOW_TIME = 30; // ثانية: يحمرّ العدّاد
const REACH = { generator: 75, pot: 105, shop: 65, potArea: 115 };

const clockText = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/* يكتب المحتوى فقط إن تغيّر: التحديث يصل عشر مرات في الثانية ولا يجوز أن يقطع لمسة أو كتابة */
const written = new WeakMap();
function write(el, html) {
  if (written.get(el) === html) return false;
  written.set(el, html);
  el.innerHTML = html;
  return true;
}

/**
 * @param {HTMLElement} root
 * @param {{act: function, isHost: boolean, onEnd: (win: boolean) => void}} options
 */
export function createFeastView(root, { act, isHost, onEnd }) {
  root.innerHTML = `<div class="feast">
      <header class="feast__bar"><b class="feast__time" dir="ltr"></b><span class="meter"><i></i></span><span class="feast__role"></span></header>
      <div class="feast__stage"><canvas></canvas>
        <div class="feast__needs"></div>
        <p class="feast__news hide" role="status"></p>
        <div class="feast__buttons">
          <button class="btn btn--primary btn--lg" data-do="main"></button>
          <button class="btn" data-do="bell"></button>
          <button class="btn btn--danger" data-do="salt"></button>
          <button class="btn" data-do="cut"></button>
        </div></div>
      <div class="feast__over panel hide"></div>
    </div>`;
  const el = root.firstElementChild;
  const part = (name) => $(`.feast__${name}`, el);
  const button = (name) => $(`[data-do=${name}]`, el);
  const canvas = $("canvas", el);
  const over = part("over");
  const scene = createScene(canvas, (place) => t(`azm.s.${place}`));
  const controls = createControls(canvas);

  let view = null;
  let motion = null;
  let lastMotionAt = 0;
  let sentPosition = "";
  let shownNews = 0;
  let hideNewsAt = 0;
  let choice = null; // اختيار التصويت قبل تأكيده
  let stopTask = null;
  let overlay = ""; // ما تعرضه اللوحة الآن: "" | task | meeting | outcome | end
  const own = { ...POT };
  const others = new Map(); // seat ← {from, to, at, span}

  const isIn = () => view.me >= 0 && view.present[view.me];
  const filled = () =>
    ITEMS.reduce((sum, item) => sum + view.got[item], 0) /
    ITEMS.reduce((sum, item) => sum + view.need[item], 0);

  /* ===== الحركة ===== */

  const positionOf = ({ from, to, at, span }, now) => {
    const progress = Math.min(1, (now - at) / span);
    return { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress };
  };

  function receiveMotion(message) {
    if (!view || !Array.isArray(message.positions)) return;
    const now = performance.now();
    const span = Math.min(400, Math.max(60, now - lastMotionAt));
    lastMotionAt = now;
    message.positions.forEach((point, seat) => {
      if (!Array.isArray(point) || seat === view.me) {
        others.delete(seat);
        return;
      }
      const to = { x: point[0], y: point[1] };
      const previous = others.get(seat);
      const from = previous ? positionOf(previous, now) : to;
      others.set(seat, { from: isNear(from, to, 200) ? from : to, to, at: now, span });
    });
    if (motion === null && message.positions[view.me]) placeOwn(message.positions[view.me]);
    motion = message;
    drawBar();
  }

  const placeOwn = ([x, y]) => Object.assign(own, { x, y });

  function walk(seconds) {
    const { x, y } = controls.direction();
    if (!x && !y) return;
    const next = { x: own.x + x * WALK_SPEED * seconds, y: own.y + y * WALK_SPEED * seconds };
    if (isWalkable(next.x, next.y)) Object.assign(own, next);
    else if (isWalkable(next.x, own.y))
      own.x = next.x; // ينزلق بمحاذاة الجدار
    else if (isWalkable(own.x, next.y)) own.y = next.y;
  }

  const sendPosition = setInterval(() => {
    if (view?.phase !== "cook" || !isIn() || motion === null) return;
    const position = { x: Math.round(own.x), y: Math.round(own.y), stretch: view.stretch };
    const text = Object.values(position).join();
    if (text === sentPosition) return;
    sentPosition = text;
    act({ k: "move", ...position }, { volatile: true });
  }, SEND_MS);

  /* ===== الإطار ===== */

  let handle = 0;
  let lastFrame = performance.now();

  function frame(now) {
    handle = requestAnimationFrame(frame);
    const seconds = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (!view || motion === null) return;
    if (view.phase === "cook" && isIn() && !stopTask) walk(seconds);
    const walking = (moving) => (moving ? Math.abs(Math.sin(now / 90)) * 2.5 : 0);
    const people = [...others].map(([seat, track]) => ({
      seat,
      ...positionOf(track, now),
      bounce: walking(now - track.at < track.span && !isNear(track.from, track.to, 2)),
    }));
    if (isIn()) {
      const { x, y } = controls.direction();
      people.push({ seat: view.me, ...own, bounce: walking(x || y) });
    }
    scene.draw({
      time: now,
      focus: own,
      dark: view.dark,
      filled: filled(),
      wanted: isIn() && !view.hands[view.me] ? view.wanted : [],
      people: people.map((person) => ({
        ...person,
        name: view.names[person.seat],
        item: view.hands[person.seat],
        crasher: view.crashers.includes(person.seat),
      })),
      sight: !isIn() ? 0 : view.dark && !view.crasher ? SIGHT_DARK : SIGHT,
      stick: controls.stick(),
    });
    drawButtons();
    if (hideNewsAt && now > hideNewsAt) {
      hideNewsAt = 0;
      part("news").classList.add("hide");
    }
  }

  /* ===== الأزرار والشريط ===== */

  /** الفعل المتاح في مكان اللاعب الحالي، أو null. */
  function nearbyAction() {
    if (view.dark && isNear(own, GENERATOR.stand, REACH.generator)) return { kind: "fix" };
    if (view.hands[view.me]) return isNear(own, POT, REACH.pot) ? { kind: "drop" } : null;
    const item = view.wanted.find((wanted) => isNear(own, SHOPS[wanted].stand, REACH.shop));
    return item ? { kind: "take", item } : null;
  }

  function drawButtons() {
    const active = isIn() && view.phase === "cook";
    const atPot = isNear(own, POT, REACH.potArea);
    const action = active ? nearbyAction() : null;
    const main = button("main");
    main.classList.toggle("hide", !active);
    main.disabled = !action;
    const kind = action?.kind ?? (view.hands[view.me] ? "drop" : "take");
    const picture = action?.item
      ? art(action.item)
      : kind === "drop" && view.hands[view.me]
        ? art(view.hands[view.me])
        : "";
    const label = t(`azm.${kind}`);
    write(main, `${picture}${esc(label)}`);
    button("bell").classList.toggle("hide", !(active && atPot && view.bells > 0));
    write(button("bell"), `${icon("bell")}${esc(t("azm.bell"))}`);
    const salt = button("salt");
    const cut = button("cut");
    salt.classList.toggle("hide", !(active && view.crasher));
    cut.classList.toggle("hide", !(active && view.crasher));
    if (!view.crasher) return;
    const waiting = (seconds) => (seconds > 0 ? ` ${seconds}` : "");
    salt.disabled = motion.saltWait > 0 || !atPot || filled() === 0;
    cut.disabled = motion.darkWait > 0 || view.dark;
    write(salt, `${esc(t("azm.salt"))}${waiting(motion.saltWait)}`);
    write(cut, `${icon("bolt")}${esc(t("azm.dark"))}${waiting(motion.darkWait)}`);
  }

  function drawBar() {
    const time = part("time");
    const seconds = overlay === "meeting" ? motion.meetingLeft : motion.timeLeft;
    time.textContent = clockText(seconds);
    time.classList.toggle("is-low", seconds <= LOW_TIME);
    const countdown = $("[data-left]", over);
    if (countdown) countdown.textContent = motion.meetingLeft;
  }

  function drawStatus() {
    $(".feast__bar .meter i", el).style.width = `${Math.round(filled() * 100)}%`;
    part("role").textContent = isIn() ? t(view.crasher ? "azm.youBad" : "azm.youCook") : t("azm.home");
    part("role").classList.toggle("is-crasher", view.crasher);
    write(
      part("needs"),
      `<ul>${ITEMS.map(
        (
          item,
        ) => `<li class="${cls(view.got[item] >= view.need[item] && "is-done")}" aria-label="${esc(t(`azm.i.${item}`))}">
            ${art(item)}<b dir="ltr">${view.got[item]}/${view.need[item]}</b></li>`,
      ).join("")}</ul>${view.crasher && isIn() ? `<small>${esc(t("azm.badTip"))}</small>` : ""}`,
    );
  }

  const newsText = ({ kind, count, seats }) =>
    kind === "salted"
      ? t("azm.salted", { n: count, l: joinNames(seats.map((seat) => view.names[seat])) })
      : t(kind === "powerCut" ? "azm.power" : "azm.powerOk");

  function drawNews() {
    const { news } = view;
    if (!news || news.id === shownNews) return;
    shownNews = news.id;
    hideNewsAt = performance.now() + NEWS_MS[news.kind];
    part("news").textContent = newsText(news);
    part("news").classList.remove("hide");
    const isGood = news.kind === "powerBack";
    chime(isGood ? "tick" : "alert");
    if (!isGood) vibrate(60);
  }

  /* ===== اللوحة فوق الحارة: لعبة مصغّرة أو المجلس أو النتيجة ===== */

  function closeTask() {
    stopTask?.();
    stopTask = null;
    if (overlay === "task") setOverlay("");
  }

  function setOverlay(name) {
    overlay = name;
    over.classList.toggle("hide", !name);
    over.scrollTop = 0;
    if (!name) over.innerHTML = "";
  }

  const person = (seat) => `<b class="person" style="--tone:${seatColor(seat)}">${esc(view.names[seat])}</b>`;

  const trailList = () =>
    `<h3>${esc(t("azm.trail"))}</h3>${
      view.trails.length
        ? `<ol class="trails">${view.trails.map((trail) => `<li>${trail.map(person).join("")}</li>`).join("")}</ol>`
        : `<p class="note">${esc(t("azm.noTrail"))}</p>`
    }`;

  function openMeeting() {
    choice = null;
    setOverlay("meeting");
    over.innerHTML = `<header class="panel__head"><h2>${esc(t("azm.majlis"))}</h2><b class="feast__left" data-left></b></header>
      <p class="note">${esc(t("azm.called", { n: view.names[view.meeting.caller] }))}</p>
      ${trailList()}
      <div data-votes></div>
      <div class="chat" data-chat aria-live="polite"></div>
      ${
        isIn()
          ? `<form class="inline-form"><input class="input" name="chat" maxlength="80" autocomplete="off" placeholder="${esc(t("azm.chatPh"))}" aria-label="${esc(t("azm.chatPh"))}">
              <button class="btn">${esc(t("azm.send"))}</button></form>`
          : `<p class="note">${esc(t("azm.watch"))}</p>`
      }`;
  }

  function drawMeeting() {
    const { meeting } = view;
    const canVote = isIn() && meeting.mine === null;
    const picked = meeting.mine ?? choice;
    const option = (target, name, disabled, tone = "") =>
      `<button class="chip" data-do="pick:${target}" aria-pressed="${picked === target}"${tone}${disabled ? " disabled" : ""}>${esc(name)}${
        meeting.voted[target] ? icon("check") : ""
      }</button>`;
    write(
      $("[data-votes]", over),
      `<div class="chips">${view.names
        .map((name, seat) =>
          option(seat, name, !canVote || !view.present[seat], ` style="--tone:${seatColor(seat)}"`),
        )
        .join("")}${option("skip", t("azm.skip"), !canVote)}</div>
      ${canVote && choice !== null ? `<button class="btn btn--primary btn--block" data-do="vote">${esc(t("azm.confirm"))}</button>` : ""}`,
    );
    const chat = $("[data-chat]", over);
    const lines = meeting.chat.map(({ seat, line }) => {
      const text = typeof line === "string" ? line : t(line.key, { n: line.name });
      return `<p>${person(seat)} ${esc(text)}</p>`;
    });
    if (write(chat, lines.join(""))) chat.scrollTop = chat.scrollHeight;
  }

  const outcomeMarkup = ({ seat, wasCrasher, left }) => `<div class="panel--center">
      <h2>${esc(seat === null ? t("azm.nobody") : t(wasCrasher ? "azm.wasBad" : "azm.notBad", { n: view.names[seat] }))}</h2>
      <p>${esc(t("azm.left", { n: left }))}</p></div>`;

  const endMarkup = () => `<div class="panel--center">${art("azm", "art--xl")}
      <h2>${esc(t(view.end.winner === "cooks" ? "azm.cookWin" : "azm.badWin"))}</h2>
      <p>${esc(t(`azm.w.${view.end.reason}`))}</p>
      <p>${esc(t("azm.who", { n: joinNames(view.crashers.map((seat) => view.names[seat])) }))}</p>
      <div data-xp></div></div>${trailList()}
      ${
        isHost
          ? `<div class="btn-row"><button class="btn btn--quiet" data-do="lobby">${esc(t("net.toLobby"))}</button><button class="btn btn--primary" data-do="again">${esc(t("azm.again"))}</button></div>`
          : `<p class="note">${esc(t("net.waitHost"))}</p>`
      }`;

  function drawOverlay() {
    if (view.phase === "cook") {
      if (overlay !== "task") setOverlay("");
      return;
    }
    closeTask();
    if (view.phase === "meeting") {
      if (overlay !== "meeting") openMeeting();
      drawMeeting();
    } else if (overlay !== view.phase) {
      setOverlay(view.phase);
      over.innerHTML = view.phase === "outcome" ? outcomeMarkup(view.outcome) : endMarkup();
    }
  }

  onAction(el, {
    main() {
      const action = nearbyAction();
      if (!action || stopTask) return;
      if (action.kind === "drop") return act({ k: "drop" });
      const isFix = action.kind === "fix";
      setOverlay("task");
      stopTask = openTask(over, {
        type: isFix ? "crank" : SHOPS[action.item].task,
        item: action.item,
        onDone() {
          act(isFix ? { k: "fix" } : { k: "take", item: action.item });
          closeTask();
        },
      });
    },
    bell: () => act({ k: "bell" }),
    salt: () => act({ k: "salt" }),
    cut: () => act({ k: "cut" }),
    "close-task": closeTask,
    pick(target) {
      choice = target === "skip" ? target : Number(target);
      drawMeeting();
    },
    vote: () => act({ k: "vote", target: choice }),
    again: () => act({ k: "again" }),
    lobby: () => act({ k: "lobby" }),
  });

  el.addEventListener("submit", (event) => {
    event.preventDefault();
    const { chat } = event.target.elements;
    if (chat.value.trim()) act({ k: "chat", text: chat.value });
    chat.value = "";
  });

  handle = requestAnimationFrame(frame);

  return {
    receiveMotion,
    receiveView(message) {
      const previous = view;
      view = message;
      if (!previous) shownNews = view.news?.id ?? 0; // خبر قديم قبل دخولنا
      if (previous && previous.stretch !== view.stretch) motion = null; // عودة لأماكن البداية
      if (previous?.phase === "end" && view.phase === "cook") {
        shownNews = 0;
        motion = null;
      }
      if (previous && previous.phase !== view.phase) {
        if (view.phase === "meeting") {
          chime("alert");
          vibrate([80, 60, 80]);
        }
        if (view.phase === "end" && view.me >= 0) onEnd((view.end.winner === "crashers") === view.crasher);
      }
      drawStatus();
      drawNews();
      drawOverlay();
    },
    /** بعد تغيير اللغة. */
    redraw() {
      if (!view) return;
      scene.repaint();
      closeTask();
      setOverlay("");
      written.delete(part("needs"));
      drawStatus();
      drawOverlay();
    },
    showXp: (gained) => {
      const line = $("[data-xp]", over);
      if (line) line.innerHTML = xpLine(gained);
    },
    /** زر الرجوع يغلق اللعبة المصغّرة أولًا. */
    back() {
      if (!stopTask) return false;
      closeTask();
      return true;
    },
    position: () => own,
    dispose() {
      cancelAnimationFrame(handle);
      clearInterval(sendPosition);
      closeTask();
      controls.dispose();
      scene.dispose();
    },
  };
}
