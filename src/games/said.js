/* من القائل + أكمل البيت (محتوى عربي) */
import { loadQuotes } from "../content/index.js";
import { createDeck } from "../core/deck.js";
import { esc, onAction } from "../core/dom.js";
import { t } from "../i18n/index.js";
import { segmented } from "../ui/controls.js";
import { clearOffer, offerPoints } from "../ui/scoreboard.js";
import { stage, stageIntro, stageText } from "../ui/stage.js";

let root = null;
let decks = null; // { who, verse } لكل واحد { cards: [{question, answer}], deck }

const state = { mode: "who", card: null, shown: false };

function buildDecks({ quotes, verses }) {
  const who = [
    ...quotes.map(({ text, author }) => ({ question: text, answer: author })),
    ...verses.map(({ first, second, author }) => ({ question: `«${first} … ${second}»`, answer: author })),
  ];
  const verse = verses.map(({ first, second, author }) => ({
    question: `«${first} …»`,
    answer: `«${second}» (${author})`,
  }));
  return {
    who: { cards: who, deck: createDeck(who.length, "saidV3") },
    verse: { cards: verse, deck: createDeck(verse.length, "verseV2") },
  };
}

function draw() {
  const { mode, card, shown } = state;
  root.querySelector("[data-view]").innerHTML = `
    ${segmented(
      "mode",
      [
        { id: "who", label: t("said.who") },
        { id: "verse", label: t("said.verse") },
      ],
      mode,
    )}
    ${
      card
        ? stage({
            label: t(`said.tag.${mode}`),
            body: stageText(card.question),
            answer: shown ? esc(card.answer) : "",
          })
        : stageIntro("said", t(`said.sub.${mode}`))
    }
    <div class="btn-row">
      ${card && !shown ? `<button class="btn btn--quiet" data-do="reveal">${esc(t(`said.show.${mode}`))}</button>` : ""}
      <button class="btn btn--primary" data-do="next">${esc(t(`said.new.${mode}`))}</button>
    </div>`;
}

export default {
  hasScores: true,
  async render(el) {
    decks ??= buildDecks(await loadQuotes());
    if (root !== el) {
      root = el;
      root.innerHTML = `<div data-view></div><div data-award></div>`;
      onAction(root, {
        mode(id) {
          Object.assign(state, { mode: id, card: null, shown: false });
          clearOffer();
          draw();
        },
        next() {
          const { cards, deck } = decks[state.mode];
          Object.assign(state, { card: cards[deck.next()], shown: false });
          clearOffer();
          draw();
        },
        reveal() {
          state.shown = true;
          offerPoints(`said.award.${state.mode}`, 1);
          draw();
        },
      });
    }
    draw();
  },
};
