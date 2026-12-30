/* من القائل + أكمل البيت (محتوى عربي): «1 ضد 1» أو جماعي على جهاز واحد */
import { decoys } from "../content/decoys.js";
import { loadPeople, loadQuotes, nameOf } from "../content/index.js";
import { createDeck } from "../core/deck.js";
import { esc, onAction } from "../core/dom.js";
import { shuffle } from "../core/random.js";
import { t } from "../i18n/index.js";
import { segmented } from "../ui/controls.js";
import { clearOffer, offerPoints } from "../ui/scoreboard.js";
import { stage, stageIntro, stageText } from "../ui/stage.js";
import { withDuel } from "./duel/index.js";

const MODES = ["who", "verse"];
const BOTH = "both";

let root = null;
let people = [];
let decks = null; // { who, verse } لكل واحد { cards, deck }، والبيت نفسه (line) قد يأتي في الاثنين

const state = { mode: "who", card: null, shown: false };

const credit = ({ who, note }) => [nameOf(who), note].filter(Boolean).join("، ");

function buildDecks({ quotes, verses }) {
  const who = [
    ...quotes,
    ...verses.map((line) => ({ ...line, line, text: `«${line.first}\n${line.second}»` })),
  ];
  const verse = verses.map((line) => ({ ...line, line, text: `«${line.first} …»` }));
  return {
    who: { cards: who, deck: createDeck(who.length, "saidV4") },
    verse: { cards: verse, deck: createDeck(verse.length, "verseV3") },
  };
}

/* ===== 1 ضد 1 ===== */

const packs = () => ({
  label: t("qz.cat"),
  fallback: BOTH,
  options: [
    { value: BOTH, label: t("quiz.all") },
    ...MODES.map((mode) => ({ value: mode, label: t(`said.${mode}`) })),
  ],
});

const duelCards = {
  who: (card) => ({
    text: card.text,
    options: [card.who, ...decoys(card.who, people, nameOf)].map(nameOf),
    note: card.note,
  }),
  verse: (card) => ({
    text: card.text,
    options: [
      card.second,
      ...shuffle(decks.verse.cards.filter(({ second }) => second !== card.second))
        .slice(0, 3)
        .map(({ second }) => second),
    ],
    note: credit(card),
  }),
};

function deal(count, pack) {
  const asked = new Set(); // بيت سُئل عن قائله لا يُسأل عن تكملته في المباراة نفسها
  const draw = (mode, n) => {
    const { cards, deck } = decks[mode];
    const drawn = deck.draw(n, (i) => !asked.has(cards[i].line)).map((i) => cards[i]);
    for (const { line } of drawn) if (line) asked.add(line);
    return drawn.map((card) => ({ label: t(`said.tag.${mode}`), ...duelCards[mode](card) }));
  };
  if (pack !== BOTH) return draw(pack, count);
  const who = draw("who", Math.ceil(count / 2));
  const verse = draw("verse", Math.floor(count / 2));
  return who.flatMap((card, i) => [card, verse[i]]).filter(Boolean);
}

/* ===== جماعي ===== */

function draw() {
  const { mode, card, shown } = state;
  root.querySelector("[data-view]").innerHTML = `
    ${segmented(
      "mode",
      MODES.map((id) => ({ id, label: t(`said.${id}`) })),
      mode,
    )}
    ${
      card
        ? stage({
            label: t(`said.tag.${mode}`),
            body: stageText(card.text),
            answer: shown ? esc(mode === "who" ? credit(card) : `«${card.second}» (${credit(card)})`) : "",
          })
        : stageIntro("said", t(`said.sub.${mode}`))
    }
    <div class="btn-row">
      ${card && !shown ? `<button class="btn btn--quiet" data-do="reveal">${esc(t(`said.show.${mode}`))}</button>` : ""}
      <button class="btn btn--primary" data-do="next">${esc(t(`said.new.${mode}`))}</button>
    </div>`;
}

const actions = {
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
};

export default withDuel({
  id: "said",
  seconds: 20,
  async load() {
    if (decks) return;
    people = [...(await loadPeople()).values()];
    decks = buildDecks(await loadQuotes());
  },
  packs,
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
  },
});
