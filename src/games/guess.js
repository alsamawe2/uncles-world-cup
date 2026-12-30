/* خمّن الشخصية: «1 ضد 1» بتلميحات متتابعة، أو جماعي على جهاز واحد: «تلميحات» و«20 سؤال» */
import { decoys } from "../content/decoys.js";
import { loadClues, loadPeople, loadSuggestedQuestions, nameOf } from "../content/index.js";
import { createDeck } from "../core/deck.js";
import { $, esc, icon, onAction, picture } from "../core/dom.js";
import { pick } from "../core/random.js";
import { t } from "../i18n/index.js";
import { chip, note, segmented } from "../ui/controls.js";
import { clearOffer, offerPoints } from "../ui/scoreboard.js";
import { stage, stageIntro } from "../ui/stage.js";
import { withDuel } from "./duel/index.js";

const MAX_QUESTIONS = 20;
const THINKER_POINTS = 3;
const ANSWERS = { y: "common.yes", n: "common.no", x: "common.maybe" };

let root = null;
let content = null; // { characters: [{who, hints}], people, suggestions, photos }
let deck = null;

const state = {
  mode: "clue",
  character: -1, // رقمها، فتبقى نفسها إن تغيّرت اللغة
  hints: 0, // عدد التلميحات الظاهرة
  shown: false,
  secret: "", // شخصية «20 سؤال»
  peeking: false,
  finished: false,
  log: [],
  warning: "",
};

async function load() {
  const [characters, people, suggestions] = await Promise.all([
    loadClues(),
    loadPeople(),
    loadSuggestedQuestions(),
  ]);
  const everyone = [...people.values()];
  /* الصورة تظهر مع الاسم بأي لغة كُتب */
  const photos = new Map(everyone.flatMap(({ names, src }) => Object.values(names).map((n) => [n, src])));
  content = { characters, people: everyone, suggestions, photos };
  deck ??= createDeck(characters.length, "guessV3");
}

/* ===== 1 ضد 1 ===== */

const deal = (count) =>
  deck.draw(count).map((i) => {
    const { who, hints } = content.characters[i];
    return {
      label: t("guess.tag"),
      hints,
      options: [who, ...decoys(who, content.people, nameOf)].map(nameOf),
      portrait: who.src,
    };
  });

/* ===== جماعي ===== */

const portrait = (name) => {
  const src = content.photos.get(name);
  return `${src ? picture(src, "portrait") : ""}<b>${esc(name)}</b>`;
};

/** النقاط أعلى كلما كان التخمين أبكر. */
const cluePoints = () => Math.max(1, content.characters[state.character].hints.length + 1 - state.hints);
const questionPoints = (asked) => (asked <= 5 ? 5 : asked <= 10 ? 4 : asked <= 15 ? 3 : 2);

function clueView() {
  const { hints, shown } = state;
  const character = content.characters[state.character];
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
    answer: shown ? portrait(nameOf(character.who)) : "",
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
  $("[data-view]", root).innerHTML = `${segmented(
    "mode",
    [
      { id: "clue", label: t("guess.clue") },
      { id: "q20", label: t("guess.q20") },
    ],
    state.mode,
  )}${state.mode === "clue" ? clueView() : state.secret ? questionsView() : setupView()}`;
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
    Object.assign(state, { character: deck.next(), hints: 1, shown: false });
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
    $("[name=secret]", root).value = nameOf(pick(content.characters).who);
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

export default withDuel({
  id: "guess",
  seconds: 24,
  load,
  deal,
  group: {
    render(el) {
      if (root !== el) {
        root = el;
        root.innerHTML = `<div data-view></div><div data-award></div>`;
        onAction(root, actions);
      }
      draw();
    },
    back() {
      if (state.mode !== "q20" || !state.secret) return false;
      actions.again();
      return true;
    },
  },
});
