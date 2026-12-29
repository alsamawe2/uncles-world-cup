/* المسابقة (جهاز واحد): أسئلة موزّعة على التصنيفات بالتناوب، بلا تكرار حتى تنتهي الدورة.
   «مقدّم»: الجواب مخفي حتى يُكشف. «اختيارات ووقت»: 4 خيارات و20 ثانية. النقاط = درجة الصعوبة. */
import { loadQuiz } from "../content/index.js";
import { esc, onAction } from "../core/dom.js";
import { range, shuffle } from "../core/random.js";
import { store } from "../core/storage.js";
import { t } from "../i18n/index.js";
import { chip, segmented } from "../ui/controls.js";
import { clearOffer, offerPoints } from "../ui/scoreboard.js";
import { stage, stageIntro, stageText } from "../ui/stage.js";

const SECONDS = 20;
const ALL = -1;
const USED_KEY = "quizUsed";
const LEGACY_USED_KEY = "quizUsedV5"; // كان يحفظ نص السؤال العربي بدل رقمه

let root = null;
let bank = null;
let used = new Set(store.get(USED_KEY, []));
let order = [];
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
  questions.forEach((question, index) => seen.has(question.text) && used.add(index));
  store.set(USED_KEY, [...used]);
}

const remaining = (category) =>
  order.filter((i) => !used.has(i) && (category === ALL || bank.questions[i].category === category));

function pickNext() {
  if (state.category !== ALL) return remaining(state.category)[0];
  for (let n = 0; n < bank.categories.length; n++) {
    const [index] = remaining(turn++ % bank.categories.length);
    if (index !== undefined) return index;
  }
  return undefined;
}

const stopTimer = () => {
  clearTimeout(timer);
  timer = 0;
};

function next() {
  let message;
  let index = pickNext();
  if (index === undefined) {
    /* انتهت الدورة: نعيد أسئلة التصنيف المختار فقط */
    bank.questions.forEach((question, i) => {
      if (state.category === ALL || question.category === state.category) used.delete(i);
    });
    shuffle(order);
    index = pickNext();
    message = t("quiz.cycle");
  }
  const question = bank.questions[index];
  used.add(index);
  store.set(USED_KEY, [...used]);
  Object.assign(state, {
    current: index,
    options: shuffle([question.answer, ...question.wrong]),
    choice: null,
    answered: false,
    late: false,
  });
  stopTimer();
  if (state.mode === "opt") timer = setTimeout(() => finish(null, true), SECONDS * 1000);
  clearOffer(message);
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
      const mark = !state.answered
        ? ""
        : option === question.answer
          ? " is-right"
          : option === state.choice
            ? " is-wrong"
            : "";
      return `<button class="option${mark}" data-do="answer:${i}"${state.answered ? " disabled" : ""}>${esc(option)}</button>`;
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
  if (!bank) return;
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
    `<span>${esc(t("quiz.left", { n: remaining(state.category).length }))}</span>
    <button class="link-btn" data-do="reset">${esc(t("quiz.reset"))}</button>`;
}

function bind() {
  onAction(root, {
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
      used = new Set();
      store.set(USED_KEY, []);
      turn = 0;
      toIdle(t("quiz.resetmsg"));
    },
  });
}

export default {
  hasScores: true,
  async render(el) {
    if (root !== el) {
      root = el;
      root.innerHTML = `<div data-view></div><div data-award></div><div class="meta" data-meta></div>`;
      bind();
      await migrateUsed();
    }
    bank = await loadQuiz();
    order = shuffle(range(bank.questions.length));
    toIdle();
  },
  leave() {
    if (timer) toIdle(); // المؤقّت لا يكمل والشاشة مغلقة
  },
};
