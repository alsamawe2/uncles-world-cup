/* المسابقة: «1 ضد 1» بأربعة خيارات، أو جماعي على جهاز واحد:
   «مقدّم» يقرأ والجواب مخفي حتى يُكشف، و«اختيارات ووقت» 4 خيارات و20 ثانية. النقاط = درجة الصعوبة.
   الأسئلة موزّعة على التصنيفات بالتناوب، ولا يتكرر سؤال حتى تنتهي الدورة. */
import { loadQuiz } from "../content/index.js";
import { createDeck } from "../core/deck.js";
import { cls, esc, onAction } from "../core/dom.js";
import { shuffle } from "../core/random.js";
import { store } from "../core/storage.js";
import { t } from "../i18n/index.js";
import { chip, segmented } from "../ui/controls.js";
import { clearOffer, offerPoints } from "../ui/scoreboard.js";
import { rightMark, stage, stageIntro, stageText } from "../ui/stage.js";
import { withDuel } from "./duel/index.js";

const SECONDS = 20;
const ALL = -1;
const USED_KEY = "quizUsed";
const LEGACY_USED_KEY = "quizUsedV5"; // كان يحفظ نص السؤال العربي بدل رقمه

let root = null;
let bank = null;
let deck = null;
let turn = 0; // دور التصنيف التالي عند اختيار «الكل»
let timer = 0;

const state = {
  mode: store.get("quizMode", "host") === "opt" ? "opt" : "host",
  category: ALL,
  current: null, // رقم السؤال
  options: [],
  choice: null,
  answered: false,
  late: false,
};

async function migrateUsed() {
  const legacy = store.get(LEGACY_USED_KEY, null);
  if (!legacy) return;
  store.remove(LEGACY_USED_KEY);
  const { questions } = await loadQuiz("ar");
  const seen = new Set(legacy);
  const used = questions.flatMap((question, index) => (seen.has(question.text) ? [index] : []));
  store.set(USED_KEY, [...new Set([...store.get(USED_KEY, []), ...used])]);
}

const inCategory = (category) => (i) => category === ALL || bank.questions[i].category === category;

/** السؤال التالي، وعند «الكل» من تصنيف بعد تصنيف. */
function drawQuestion(category) {
  if (category !== ALL) return deck.next(inCategory(category));
  const count = bank.categories.length;
  for (let n = 0; n < count; n++) {
    const next = turn++ % count;
    if (deck.left(inCategory(next))) return deck.next(inCategory(next));
  }
  return deck.next();
}

/* ===== 1 ضد 1 ===== */

const packs = () => ({
  label: t("qz.cat"),
  fallback: ALL,
  options: [
    { value: ALL, label: t("quiz.all") },
    ...bank.categories.map((name, value) => ({ value, label: name })),
  ],
});

function deal(count, category) {
  const chosen = new Set();
  while (chosen.size < count) chosen.add(drawQuestion(category));
  return [...chosen]
    .map((i) => bank.questions[i])
    .sort((a, b) => a.difficulty - b.difficulty)
    .map((question) => ({
      label: bank.categories[question.category],
      level: question.difficulty,
      text: question.text,
      options: [question.answer, ...question.wrong],
      worth: question.difficulty * 100,
    }));
}

/* ===== جماعي ===== */

const stopTimer = () => {
  clearTimeout(timer);
  timer = 0;
};

function next() {
  const restarted = !deck.left(inCategory(state.category));
  const index = drawQuestion(state.category);
  const question = bank.questions[index];
  Object.assign(state, {
    current: index,
    options: shuffle([question.answer, ...question.wrong]),
    choice: null,
    answered: false,
    late: false,
  });
  stopTimer();
  if (state.mode === "opt") timer = setTimeout(() => finish(null, true), SECONDS * 1000);
  clearOffer(restarted ? t("quiz.cycle") : "");
  draw();
}

function finish(choice, late = false) {
  if (state.current === null || state.answered) return;
  stopTimer();
  Object.assign(state, { answered: true, choice, late });
  const question = bank.questions[state.current];
  if (state.mode === "host" || choice === question.answer) offerPoints("award.who", question.difficulty);
  draw();
}

function toIdle(message) {
  stopTimer();
  state.current = null;
  clearOffer(message);
  draw();
}

function optionButtons(question) {
  return `<div class="options">${state.options
    .map((option, i) => {
      const isRight = state.answered && option === question.answer;
      const isWrong = state.answered && !isRight && option === state.choice;
      return `<button class="${cls("option", isRight && "is-right", isWrong && "is-wrong")}" data-do="answer:${i}"${state.answered ? " disabled" : ""}>${esc(option)}${isRight ? rightMark() : ""}</button>`;
    })
    .join("")}</div>`;
}

function answerLine(question) {
  if (!state.answered) return "";
  if (state.mode === "host") return esc(question.answer);
  const verdict = state.late ? "quiz.time" : state.choice === question.answer ? "quiz.right" : "quiz.wrong";
  return esc(
    state.choice === question.answer
      ? t(verdict)
      : `${t(verdict)}. ${t("quiz.ansIs", { a: question.answer })}`,
  );
}

function questionCard() {
  if (state.current === null) return stageIntro("quiz", t("quiz.pick"));
  const question = bank.questions[state.current];
  const timed = state.mode === "opt" && !state.answered;
  return stage({
    label: `${bank.categories[question.category]} · ${t(`quiz.d${question.difficulty}`)}`,
    level: question.difficulty,
    body: `${timed ? `<div class="meter meter--time"><i style="animation-duration:${SECONDS}s"></i></div>` : ""}
      ${stageText(question.text)}${state.mode === "opt" ? optionButtons(question) : ""}`,
    answer: answerLine(question),
  });
}

function draw() {
  const waiting = state.current !== null && !state.answered;
  root.querySelector("[data-view]").innerHTML = `
    ${segmented(
      "mode",
      [
        { id: "host", label: t("quiz.m.host") },
        { id: "opt", label: t("quiz.m.opt") },
      ],
      state.mode,
    )}
    <div class="chips chips--scroll">${chip(`category:${ALL}`, t("quiz.all"), state.category === ALL)}${bank.categories
      .map((name, i) => chip(`category:${i}`, name, state.category === i))
      .join("")}</div>
    ${questionCard()}
    <div class="btn-row">
      ${waiting && state.mode === "host" ? `<button class="btn btn--quiet" data-do="reveal">${esc(t("quiz.reveal"))}</button>` : ""}
      <button class="btn btn--primary" data-do="next">${esc(t(state.current === null ? "quiz.new" : "quiz.next"))}</button>
    </div>`;
  root.querySelector("[data-meta]").innerHTML =
    `<span>${esc(t("quiz.left", { n: deck.left(inCategory(state.category)) }))}</span>
    <button class="link-btn" data-do="reset">${esc(t("quiz.reset"))}</button>`;
}

const actions = {
  mode(id) {
    state.mode = id;
    store.set("quizMode", id);
    toIdle();
  },
  category(id) {
    state.category = Number(id);
    draw();
  },
  answer: (i) => finish(state.options[Number(i)]),
  reveal: () => finish(null),
  next,
  reset() {
    deck.reset();
    turn = 0;
    toIdle(t("quiz.resetmsg"));
  },
};

export default withDuel({
  id: "quiz",
  seconds: 15,
  async load() {
    if (!deck) await migrateUsed();
    bank = await loadQuiz();
    deck ??= createDeck(bank.questions.length, USED_KEY);
  },
  packs,
  deal,
  group: {
    render(el) {
      if (root !== el) {
        root = el;
        root.innerHTML = `<div data-view></div><div data-award></div><div class="meta" data-meta></div>`;
        onAction(root, actions);
      }
      toIdle();
    },
    leave() {
      if (timer) toIdle(); // المؤقّت لا يكمل والشاشة مغلقة
    },
  },
});
