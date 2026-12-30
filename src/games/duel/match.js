/* مباراة «1 ضد 1»: السؤال نفسه للاثنين، والحكم محرك المسابقة. ضد الروبوت جهة واحدة تملأ الشاشة،
   ومع صديق جهتان متقابلتان والموبايل بينهما. الساعة تتوقف ما دام أحد لا يرى السؤال. */
import { $, $$, cls, delegate, esc, icon, onAction, picture, rerender } from "../../core/dom.js";
import { pace, vibrate } from "../../core/platform.js";
import { range, shuffle } from "../../core/random.js";
import { chime } from "../../core/voice.js";
import { signed, t } from "../../i18n/index.js";
import { avatar } from "../../ui/avatar.js";
import { rightMark, stage, stageText } from "../../ui/stage.js";
import { botLevel } from "../bots.js";
import { answer, CHOICES, createQuiz, skip, tick, view } from "../quiz-room/engine.js";

const REVEAL_SECONDS = 4;
const STEP_MS = 100;
const MAX_STEP_MS = 1000; // نوم الجهاز لا يُحسب من وقت السؤال
const LOW_TIME = 0.25; // من هنا يحمرّ شريط الوقت
const DEFAULT_LEVEL = 2; // سؤال بلا درجة صعوبة: إصابة الروبوت متوسطة
const DEFAULT_WORTH = 100;

/** يكتب القسم إن تغيّر فقط، فلا تُحمَّل الصورة من جديد كل لحظة. */
function painter() {
  const painted = new WeakMap();
  return (el, html) => {
    if (painted.get(el) === html) return;
    painted.set(el, html);
    rerender(el, html);
  };
}

/**
 * @param {object} options
 * @param {HTMLElement} options.root
 * @param {object[]} options.cards أسئلة المباراة (شكلها في ./index.js)
 * @param {{name: string, url?: string, bot: boolean}[]} options.players صاحب الجهاز أولًا
 * @param {number} options.seconds وقت السؤال
 * @param {function} options.onEnd ({scores, right, count})
 */
export function startMatch({ root, cards, players, seconds, onEnd }) {
  const isFace = !players[1].bot;
  const speed = pace(1);
  const paint = painter();
  const marks = players.map(() => []); // صح أو خطأ في كل سؤال مضى
  const ready = new Set(); // وجهًا لوجه لا يظهر السؤال حتى يقول الاثنان «جاهز»
  let slots = []; // ترتيب الخيارات عند كل جهة: مختلف، فلا يُعرف الجواب من مكان إصبع الخصم
  let clock = 0;
  let last = 0;
  let timer = 0;
  let seen = "";

  const quiz = createQuiz(
    {
      players,
      questions: cards.map(({ level = DEFAULT_LEVEL, worth = DEFAULT_WORTH }, index) => ({
        index,
        difficulty: level,
        worth,
      })),
      seconds,
      revealSeconds: REVEAL_SECONDS,
      botLevel: botLevel(),
    },
    clock,
  );

  const isWaiting = () => isFace && ready.size < players.length;

  /* ===== الرسم ===== */

  const side = (seat) => `<section class="side" data-seat="${seat}" aria-label="${esc(players[seat].name)}">
      <div class="versus" data-part="versus"></div>
      <div class="side__card" data-part="card"></div>
      <div data-part="options"></div>
      ${isFace ? "" : '<div class="side__foot" data-part="foot"></div>'}</section>`;

  root.innerHTML = `<div class="${cls("duel", isFace && "duel--face")}">${isFace ? side(1) : ""}
      <div class="duel__time" aria-hidden="true"><i></i></div>${side(0)}</div>`;
  const el = root.firstElementChild;
  const time = $(".duel__time", el);
  const seatOf = (button) => Number(button.closest(".side").dataset.seat);

  const marksMarkup = (seat, count) =>
    range(count)
      .map(
        (i) =>
          `<i class="${cls(marks[seat][i] === true && "is-right", marks[seat][i] === false && "is-wrong")}"></i>`,
      )
      .join("");

  function playerMarkup(seat, now) {
    const gain = now.gains?.[seat];
    const isReady = isWaiting() ? ready.has(seat) : now.phase === "question" && now.answered[seat];
    return `<div class="${cls("versus__player", isReady && "is-ready")}">
        <span class="versus__photo">${avatar(players[seat])}${icon("check")}</span>
        <div><span class="versus__name"><bdi>${esc(players[seat].name)}</bdi></span>
          <span class="versus__score"><b>${now.scores[seat]}</b>${gain ? `<em>${signed(gain, "+")}</em>` : ""}</span>
          <span class="versus__marks" aria-hidden="true">${marksMarkup(seat, now.count)}</span></div></div>`;
  }

  const versusMarkup = (seat, now) =>
    `${playerMarkup(seat, now)}<span class="versus__count" dir="ltr">${now.number}/${now.count}</span>${playerMarkup(1 - seat, now)}`;

  /** التلميحات تظهر واحدًا بعد الآخر على طول الوقت، ومكان كل منها محجوز. */
  function hintsMarkup({ hints }, now) {
    const passed = 1 - now.left / now.total;
    const shown = now.phase === "question" ? Math.floor(passed * hints.length) + 1 : hints.length;
    return `<ol class="clues">${hints
      .map((hint, i) => `<li${i < shown ? "" : ' class="is-hidden"'}><span>${esc(hint)}</span></li>`)
      .join("")}</ol>`;
  }

  function cardMarkup(card, now) {
    const revealed = now.phase === "reveal";
    const photo = card.photo ?? (revealed ? card.portrait : "");
    return stage({
      label: card.label,
      level: card.level,
      body: photo
        ? picture(photo, "stage__photo")
        : card.hints
          ? hintsMarkup(card, now)
          : stageText(card.text),
      answer: revealed ? esc(card.note) : "",
    });
  }

  function optionsMarkup(seat, card, now) {
    const revealed = now.phase === "reveal";
    const locked = revealed || now.mine !== null;
    const buttons = slots[seat].map((choice) => {
      const original = now.order[choice];
      const pickers = players.filter((_, other) => now.choices?.[other] === choice);
      const isRight = revealed && original === 0;
      const mark = isRight ? "is-right" : revealed && now.mine === choice && "is-wrong";
      const isChosen = now.mine === choice && !isFace; // وجهًا لوجه لا يظهر قبل الكشف، فالخصم يراه
      return `<button class="${cls("option", mark)}" data-do="answer:${choice}" aria-pressed="${isChosen}"${locked ? " disabled" : ""}><span class="option__text">${esc(card.options[original])}</span>${isRight ? rightMark() : ""}${
        pickers.length
          ? `<span class="option__who">${pickers.map((player) => avatar(player)).join("")}</span>`
          : ""
      }</button>`;
    });
    return `<div class="${cls("options-grid", locked && !revealed && "is-locked")}">${buttons.join("")}</div>`;
  }

  function footMarkup(seat, now) {
    if (now.phase !== "reveal") return "";
    const gain = now.gains[seat];
    const verdict = gain
      ? `${t("quiz.right")} ${t("qz.got", { n: gain })}`
      : t(now.mine === null ? "quiz.time" : "quiz.wrong");
    return `<p role="status">${esc(verdict)}</p>
      <button class="btn btn--primary" data-do="skip">${esc(t("quiz.next"))}</button>`;
  }

  const readyMarkup = (seat) =>
    `<button class="btn btn--primary btn--block btn--lg" data-do="ready"${ready.has(seat) ? " disabled" : ""}>${esc(t("duel.ready"))}</button>`;

  function partsOf(seat) {
    const now = view(quiz, seat, clock);
    const card = cards[now.question];
    const versus = versusMarkup(seat, now);
    if (isWaiting()) {
      return { versus, card: stage({ body: stageText(t("duel.face")) }), options: readyMarkup(seat) };
    }
    return {
      versus,
      card: cardMarkup(card, now),
      options: optionsMarkup(seat, card, now),
      ...(isFace ? {} : { foot: footMarkup(seat, now) }),
    };
  }

  function draw() {
    for (const box of $$(".side", el)) {
      for (const [name, html] of Object.entries(partsOf(Number(box.dataset.seat)))) {
        paint($(`[data-part=${name}]`, box), html);
      }
    }
    const { phase, left, total } = view(quiz, 0, clock);
    const rest = phase === "question" ? left / total : 0;
    time.style.setProperty("--left", rest.toFixed(3));
    time.classList.toggle("is-low", rest < LOW_TIME);
  }

  /* ===== اللعب ===== */

  /** ما يحدث مرة واحدة عند كل سؤال جديد وكل كشف. */
  function follow() {
    const { phase, current, gains } = quiz;
    if (seen === phase + current) return;
    seen = phase + current;
    if (phase === "question") {
      slots = players.map(() => shuffle(range(CHOICES)));
      const soon = cards[current].portrait ?? cards[current + 1]?.photo;
      if (soon) new Image().src = soon;
    } else {
      gains.forEach((gain, seat) => marks[seat].push(gain > 0));
      chime((isFace ? gains : [gains[0]]).some(Boolean) ? "tick" : "alert");
    }
  }

  function step() {
    const now = performance.now();
    const passed = Math.min(now - last, MAX_STEP_MS);
    last = now;
    if (document.hidden || isWaiting() || $("dialog[open]")) return;
    clock += passed / speed;
    tick(quiz, clock);
    if (quiz.phase === "end") {
      const right = marks.map((list) => list.filter(Boolean).length);
      onEnd({ scores: quiz.scores, right, count: cards.length });
      return;
    }
    follow();
    draw();
  }

  const actions = {
    answer(choice, button) {
      if (!answer(quiz, seatOf(button), { choice: Number(choice), question: quiz.current }, clock)) return;
      vibrate(15);
      draw();
    },
    ready(_, button) {
      ready.add(seatOf(button));
      draw();
    },
    skip() {
      skip(quiz, clock);
      step();
    },
  };
  onAction(el, actions);
  /* وجهًا لوجه يُحسب الجواب عند نزول الإصبع: المتصفح لا يطلق click لإصبعين معًا */
  if (isFace) {
    delegate(el, "pointerdown", "[data-do^=answer]", (button) =>
      actions.answer(button.dataset.do.split(":")[1], button),
    );
  }
  el.addEventListener(
    "error",
    ({ target }) => {
      if (target.matches(".stage__photo"))
        target.outerHTML = `<p class="stage__hint">${esc(t("pic.fail"))}</p>`;
    },
    true,
  );

  const pause = () => clearInterval(timer);
  function resume() {
    pause();
    ready.clear();
    if (!el.isConnected) root.replaceChildren(el);
    draw();
    last = performance.now();
    timer = setInterval(step, STEP_MS);
  }

  follow();
  resume();
  return { pause, resume, scores: () => quiz.scores };
}
