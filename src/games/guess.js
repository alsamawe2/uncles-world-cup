/* خمّن الشخصية: «تلميحات» (عربي) و«20 سؤال» (كل اللغات) */
import { figureName, loadClues, loadFigures, loadSuggestedQuestions } from "../content/index.js";
import { createDeck } from "../core/deck.js";
import { $, esc, icon, onAction, picture } from "../core/dom.js";
import { pick } from "../core/random.js";
import { language, t } from "../i18n/index.js";
import { chip, note, segmented } from "../ui/controls.js";
import { clearOffer, offerPoints } from "../ui/scoreboard.js";
import { stage, stageIntro } from "../ui/stage.js";

const MAX_QUESTIONS = 20;
const THINKER_POINTS = 3;
const ANSWERS = { y: "common.yes", n: "common.no", x: "common.maybe" };

let root = null;
let content = null; // { characters, names, suggestions, photos }
let deck = null;

const state = {
  mode: "clue",
  character: null,
  hints: 0, // عدد التلميحات الظاهرة
  shown: false,
  secret: "", // شخصية «20 سؤال»
  peeking: false,
  finished: false,
  log: [],
  warning: "",
};

async function load() {
  const [figures, suggestions] = await Promise.all([loadFigures(), loadSuggestedQuestions()]);
  const clues = language() === "ar" ? await loadClues() : { characters: [], names: figures.map(figureName) };
  /* الصورة تظهر مع الاسم بأي لغة كُتب */
  const photos = new Map(
    figures.flatMap((figure) => Object.values(figure.names).map((n) => [n, figure.src])),
  );
  content = { ...clues, suggestions, photos };
}

const portrait = (name) => {
  const src = content.photos.get(name);
  return `${src ? picture(src, "portrait") : ""}<b>${esc(name)}</b>`;
};

/** النقاط أعلى كلما كان التخمين أبكر. */
const cluePoints = () => Math.max(1, state.character.hints.length + 1 - state.hints);
const questionPoints = (asked) => (asked <= 5 ? 5 : asked <= 10 ? 4 : asked <= 15 ? 3 : 2);

function clueView() {
  const { character, hints, shown } = state;
  if (!character) {
    return `${stageIntro("guess", t("guess.sub1"))}
      <button class="btn btn--primary btn--block" data-do="character">${esc(t("guess.new"))}</button>`;
  }
  return `${stage({
    label: t("guess.tag"),
    body: `<ol class="clues">${character.hints
      .slice(0, hints)
      .map((hint) => `<li>${esc(hint)}</li>`)
      .join("")}</ol>`,
    answer: shown ? portrait(character.name) : "",
  })}
    <div class="btn-row">
      ${!shown && hints < character.hints.length ? `<button class="btn btn--quiet" data-do="hint">${esc(t("guess.more"))}</button>` : ""}
      ${shown ? "" : `<button class="btn btn--quiet" data-do="reveal">${esc(t("guess.reveal"))}</button>`}
      <button class="btn btn--primary" data-do="character">${esc(t("guess.new"))}</button>
    </div>`;
}

const setupView = () => `<section class="panel">
    <p class="panel__text">${esc(t("guess.sub2"))}</p>
    <input class="input" name="secret" maxlength="40" autocomplete="off" placeholder="${esc(t("g20.name"))}" aria-label="${esc(t("g20.name"))}">
    ${note(state.warning, { error: true })}
    <div class="btn-row"><button class="btn btn--quiet" data-do="random">${esc(t("g20.rand"))}</button>
      <button class="btn btn--primary" data-do="start">${esc(t("g20.start"))}</button></div>
  </section>`;

function questionsView() {
  const { log, finished, peeking, secret } = state;
  const full = log.length >= MAX_QUESTIONS;
  return `${stage({
    label: full || finished ? t("g20.over") : t("g20.cnt", { a: log.length + 1 }),
    body:
      finished || peeking ? `<div class="stage__answer">${portrait(secret)}</div>` : icon("lock", "i--xl"),
  })}
    ${finished ? "" : `<button class="link-btn link-btn--center" data-do="peek">${esc(t(peeking ? "g20.unpeek" : "g20.peek"))}</button>`}
    ${
      full || finished
        ? ""
        : `<section class="panel">
        <div class="chips chips--scroll">${content.suggestions.map((text) => chip(`suggest:${text}`, text)).join("")}</div>
        <input class="input" name="question" maxlength="80" autocomplete="off" placeholder="${esc(t("g20.q"))}" aria-label="${esc(t("g20.q"))}">
        <div class="btn-row">${Object.entries(ANSWERS)
          .map(([id, key]) => `<button class="btn btn--quiet" data-do="answer:${id}">${esc(t(key))}</button>`)
          .join("")}</div>
      </section>`
    }
    <div class="btn-row">${
      finished
        ? `<button class="btn btn--primary" data-do="again">${esc(t("g20.again"))}</button>`
        : `<button class="btn btn--quiet" data-do="failed">${esc(t("g20.fail"))}</button><button class="btn btn--primary" data-do="guessed">${esc(t("g20.win"))}</button>`
    }</div>
    ${
      log.length
        ? `<ol class="panel qa-log" reversed>${[...log]
            .reverse()
            .map(
              ({ question, answer }) =>
                `<li><span>${esc(question)}</span><b data-answer="${answer}">${esc(t(ANSWERS[answer]))}</b></li>`,
            )
            .join("")}</ol>`
        : ""
    }`;
}

function draw() {
  const arabic = language() === "ar";
  const mode = arabic ? state.mode : "q20";
  $("[data-view]", root).innerHTML =
    (arabic
      ? segmented(
          "mode",
          [
            { id: "clue", label: t("guess.clue") },
            { id: "q20", label: t("guess.q20") },
          ],
          mode,
        )
      : "") + (mode === "clue" ? clueView() : state.secret ? questionsView() : setupView());
}

function finish(guessed) {
  state.finished = true;
  if (guessed) offerPoints("guess.who", questionPoints(state.log.length));
  else offerPoints("g20.thinker", THINKER_POINTS);
  draw();
}

const actions = {
  mode(id) {
    state.mode = id;
    clearOffer();
    draw();
  },
  character() {
    Object.assign(state, { character: content.characters[deck.next()], hints: 1, shown: false });
    clearOffer();
    draw();
  },
  hint() {
    state.hints++;
    draw();
  },
  reveal() {
    state.shown = true;
    offerPoints("guess.who", cluePoints());
    draw();
  },
  random() {
    $("[name=secret]", root).value = pick(content.names);
  },
  start() {
    const secret = $("[name=secret]", root).value.trim();
    Object.assign(state, {
      secret,
      log: [],
      peeking: false,
      finished: false,
      warning: secret ? "" : t("g20.warn"),
    });
    clearOffer();
    draw();
  },
  peek() {
    state.peeking = !state.peeking;
    draw();
  },
  suggest(text) {
    const input = $("[name=question]", root);
    input.value = text;
    input.focus();
  },
  answer(id) {
    const input = $("[name=question]", root);
    const question = input.value.trim();
    if (!question) return input.focus();
    state.log.push({ question, answer: id });
    draw();
  },
  guessed: () => finish(true),
  failed: () => finish(false),
  again() {
    Object.assign(state, { secret: "", log: [], finished: false });
    clearOffer();
    draw();
  },
};

export default {
  hasScores: true,
  async render(el) {
    await load();
    deck ??= content.characters.length ? createDeck(content.characters.length, "guessV2") : null;
    if (root !== el) {
      root = el;
      root.innerHTML = `<div data-view></div><div data-award></div>`;
      onAction(root, actions);
    }
    draw();
  },
  back() {
    if (!state.secret || (language() === "ar" && state.mode !== "q20")) return false;
    actions.again();
    return true;
  },
};
