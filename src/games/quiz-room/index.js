/* غرفة المسابقة: المنظّم يرسل رقم السؤال وترتيب الخيارات فقط، وكل جهاز يعرضه بلغته */
import { loadQuiz } from "../../content/index.js";
import { $, art, cls, esc, icon, onAction } from "../../core/dom.js";
import { pace, vibrate } from "../../core/platform.js";
import { shuffle } from "../../core/random.js";
import { store } from "../../core/storage.js";
import { chime } from "../../core/voice.js";
import { joinNames, language, signed, t } from "../../i18n/index.js";
import { onlineScreen } from "../../ui/lobby.js";
import { recordRound, xpLine } from "../../ui/progress.js";
import { botLevel } from "../bots.js";
import { answer, CHOICES, createQuiz, REVEAL_SECONDS, tick, view as viewOf } from "./engine.js";

const LETTERS = ["A", "B", "C", "D"];
const TICK_MS = 200;
const USED_KEY = "qzUsedV1";
const LAST_KEY = "lastRound";
const COUNT = { key: "qzCount", label: "qz.count", fallback: 10 };
const SECONDS = { key: "qzSeconds", label: "qz.secs", fallback: 15 };
const CATEGORY = { key: "qzCategory", label: "qz.cat", fallback: -1 };
const ALL = -1;

const asOptions = (values) => values.map((value) => ({ value, label: String(value) }));
const setting = ({ key, fallback }) => store.get(key, fallback);

let categories = []; // أسماء التصنيفات باللغة الحالية

/** أسئلة لم تُلعب بعد من التصنيف المختار، الأسهل أولًا. */
function drawQuestions(questions) {
  const category = setting(CATEGORY);
  const count = setting(COUNT);
  const pool = questions.flatMap((question, i) =>
    category === ALL || question.category === category ? [i] : [],
  );
  const used = new Set(store.get(USED_KEY, []));
  let fresh = shuffle(pool.filter((i) => !used.has(i)));
  if (fresh.length < count) {
    pool.forEach((i) => used.delete(i));
    fresh = [...fresh, ...shuffle(pool.filter((i) => !fresh.includes(i)))];
  }
  const chosen = fresh.slice(0, count);
  store.set(USED_KEY, [...used, ...chosen]);
  return chosen
    .map((index) => ({ index, difficulty: questions[index].difficulty }))
    .sort((a, b) => a.difficulty - b.difficulty);
}

/* ===== عند المنظّم ===== */
function hostQuiz(room) {
  const ids = room.players.map((player) => player.id);
  const seatOf = (player) => ids.indexOf(player.id);
  const absent = (seat) => !room.players.find((player) => player.id === ids[seat])?.online;
  let state = null;
  let timer = 0;
  let round = 0; // يميّز كل مسابقة عن سابقتها في الغرفة نفسها، فتُحسب خبرتها

  const push = () =>
    room.broadcast(
      (player) => ({ t: "view", me: seatOf(player), round, ...viewOf(state, seatOf(player), Date.now()) }),
      { keep: "view" },
    );

  async function start() {
    const { questions } = await loadQuiz(language());
    if (timer === null) return; // أُغلقت الغرفة أثناء التحميل
    round++;
    state = createQuiz(
      {
        players: room.players,
        questions: drawQuestions(questions),
        seconds: pace(setting(SECONDS)),
        revealSeconds: pace(REVEAL_SECONDS),
        botLevel: botLevel(),
      },
      Date.now(),
    );
    clearInterval(timer);
    timer = setInterval(() => {
      if (tick(state, Date.now(), absent)) push();
      if (state.phase === "end") clearInterval(timer);
    }, TICK_MS);
    push();
  }

  return {
    start,
    playersChanged: () => state && push(),
    action(player, action) {
      const seat = seatOf(player);
      if (!state || seat < 0) return;
      if (action.k === "again" && player.local && state.phase === "end") start();
      else if (action.k === "answer" && answer(state, seat, action, Date.now())) push();
    },
    stop() {
      clearInterval(timer);
      timer = null;
    },
  };
}

/* ===== العرض ===== */
function play({ root, room, act, isSolo, session, code }) {
  const host = room && hostQuiz(room);
  let view = null;
  let quiz = null;
  let quizLanguage = "";
  let deadline = 0;
  let gained = 0;

  async function content() {
    if (quizLanguage !== language()) {
      quizLanguage = language();
      quiz = await loadQuiz(quizLanguage);
    }
    return quiz;
  }

  const ranked = () =>
    view.names
      .map((name, seat) => ({ name, seat, score: view.scores[seat] }))
      .sort((a, b) => b.score - a.score);

  const board = () =>
    `<ol class="players__list ranking">${ranked()
      .map(
        (
          { name, seat, score },
          rank,
        ) => `<li${seat === view.me ? ' class="is-me"' : ""}><span class="players__rank">${rank + 1}</span>
        <span class="players__name"><bdi>${esc(name)}</bdi>${view.phase === "question" && view.answered[seat] ? icon("check") : ""}</span>
        ${view.gains?.[seat] ? `<em>${signed(view.gains[seat], "+")}</em>` : ""}<b>${score}</b></li>`,
      )
      .join("")}</ol>`;

  function endMarkup() {
    const top = Math.max(...view.scores);
    const winners = view.names.filter((_, seat) => view.scores[seat] === top);
    return `<div class="panel panel--center">${art("cup", "art--xl")}
        <h2>${esc(winners.length > 1 ? t("qz.tie") : t("qz.winner", { n: winners[0] }))}</h2>
        ${xpLine(gained)}${board()}
        ${
          room
            ? `<div class="btn-row"><button class="btn btn--quiet" data-do="lobby">${esc(t("net.toLobby"))}</button><button class="btn btn--primary" data-do="again">${esc(t("qz.again"))}</button></div>`
            : `<p class="note">${esc(t("net.waitHost"))}</p>`
        }</div>`;
  }

  function feedback() {
    if (view.phase !== "reveal") return view.mine === null ? "" : t("qz.sent");
    if (view.mine === null) return t("qz.miss");
    const gain = view.gains[view.me];
    return gain ? `${t("quiz.right")} ${t("qz.got", { n: gain })}` : t("quiz.wrong");
  }

  function optionMarkup(choice, texts) {
    const revealed = view.phase === "reveal";
    const original = view.order[choice];
    const pickers = revealed ? view.names.filter((_, seat) => view.choices[seat] === choice) : [];
    const state = revealed
      ? cls(original === 0 && "is-right", original !== 0 && view.mine === choice && "is-wrong")
      : "";
    return `<button class="${cls("option", state)}" data-do="answer:${choice}" aria-pressed="${view.mine === choice}"${revealed || view.mine !== null ? " disabled" : ""}>
        <b>${LETTERS[choice]}</b><span>${esc(texts[original])}${pickers.length ? `<small>${esc(joinNames(pickers))}</small>` : ""}</span></button>`;
  }

  function questionMarkup({ questions, categories: names }) {
    const question = questions[view.question];
    if (!question) return "";
    const texts = [question.answer, ...question.wrong];
    return `<div class="meta"><span>${esc(t("qz.prog", { a: view.number, b: view.count }))}</span><span>${esc(names[question.category])}</span></div>
      <div class="meter meter--time"><i></i></div>
      <section class="stage"><div class="stage__body"><p class="stage__text">${esc(question.text)}</p></div></section>
      <div class="options-grid">${Array.from({ length: CHOICES }, (_, choice) => optionMarkup(choice, texts)).join("")}</div>
      <p class="note" role="status">${esc(feedback())}</p>${board()}`;
  }

  function runMeter() {
    const bar = $(".meter--time i", root);
    if (!bar || view.phase !== "question") return;
    const left = Math.max(0, deadline - Date.now());
    bar.animate([{ width: `${(left / view.total) * 100}%` }, { width: "0%" }], {
      duration: left,
      fill: "forwards",
    });
  }

  async function redraw() {
    if (!view) return;
    const loaded = view.phase === "end" ? null : await content();
    root.innerHTML = loaded ? questionMarkup(loaded) : endMarkup();
    runMeter();
  }

  function settle() {
    const key = [code(), session, "qz", view.round].join();
    if (view.me < 0 || store.get(LAST_KEY, "") === key) return;
    store.set(LAST_KEY, key);
    const mine = view.scores[view.me];
    gained = recordRound("qz", { win: mine > 0 && mine === Math.max(...view.scores), solo: isSolo });
  }

  onAction(root, {
    answer(choice) {
      vibrate(15);
      act({ k: "answer", choice: Number(choice), question: view.number - 1 });
    },
    again: () => act({ k: "again" }),
    lobby: () => act({ k: "lobby" }),
  });

  return {
    start: () => host.start(),
    action: (player, action) => host.action(player, action),
    playersChanged: () => host.playersChanged(),
    message(message) {
      if (message.t !== "view" || !Array.isArray(message.names)) return;
      const previous = view?.phase;
      view = message;
      if (view.phase === "question") {
        gained = 0;
        deadline = Date.now() + view.left;
      }
      if (view.phase === "reveal" && previous === "question") chime(view.gains[view.me] ? "tick" : "alert");
      if (view.phase === "end" && previous !== "end") settle();
      redraw();
    },
    react() {},
    redraw,
    stop: () => host?.stop(),
  };
}

const screen = onlineScreen({
  id: "qz",
  min: 2,
  max: 12,
  bots: { options: [1, 2, 3, 4, 5], initial: 3 },
  settings: () => [
    { ...COUNT, options: asOptions([5, 10, 15, 20]) },
    { ...SECONDS, options: asOptions([10, 15, 20, 30]) },
    {
      ...CATEGORY,
      options: [
        { value: ALL, label: t("quiz.all") },
        ...categories.map((name, value) => ({ value, label: name })),
      ],
    },
  ],
  play,
});

export default {
  ...screen,
  async render(root) {
    ({ categories } = await loadQuiz(language()));
    screen.render(root);
  },
};
