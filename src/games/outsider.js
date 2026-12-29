/* برّه السالفة: الكل يعرف الموضوع إلا «برّه السالفة». يمرّ الجهاز على اللاعبين بالترتيب. */
import { loadTopics } from "../content/index.js";
import { esc, icon, onAction } from "../core/dom.js";
import { vibrate } from "../core/platform.js";
import { randomInt, range, shuffle } from "../core/random.js";
import { t } from "../i18n/index.js";
import { selectField, stepper, switchField } from "../ui/controls.js";
import { passBack, passFace, secretFace } from "../ui/stage.js";
import { namesField, readNames } from "../ui/names.js";

const MIN_PLAYERS = 3;
const MAX_PLAYERS = 40;
const RANDOM = "*";

let root = null;
let topics = [];

const setup = { players: 8, outsiders: 1, topic: RANDOM, hint: false };
let game = null; // { topic, item, cards: [{name, outsider}], index, open, revealed }

const topicName = () => topics[game.topic].name;
const topicItem = () => topics[game.topic].items[game.item];

const setupView = () => `<section class="panel">
    <p class="panel__text">${esc(t("salfa.sub"))}</p>
    <div class="group">
      <div class="field"><span>${esc(t("salfa.players"))}</span>${stepper("players", setup.players, t("salfa.players"))}</div>
      <div class="field"><span>${esc(t("salfa.outs"))}</span>${stepper("outsiders", setup.outsiders, t("salfa.outs"))}</div>
      ${selectField(
        "topic",
        t("salfa.cat"),
        [
          { value: RANDOM, label: t("salfa.random") },
          ...topics.map((topic, i) => ({ value: i, label: topic.name })),
        ],
        setup.topic,
      )}
      ${switchField("hint", t("salfa.hint"), setup.hint)}
    </div>
    ${namesField(t("salfa.names"))}
    <button class="btn btn--primary btn--block btn--lg" data-do="deal">${esc(t("salfa.deal"))}</button>
  </section>`;

const faceOf = ({ outsider }) =>
  outsider
    ? secretFace({
        tone: "evil",
        picture: icon("hidden", "i--xl"),
        title: t("salfa.you"),
        text: setup.hint ? t("salfa.catIs", { c: topicName() }) : t("salfa.guess"),
      })
    : secretFace({ picture: icon("key", "i--xl"), subtitle: t("salfa.topic"), title: topicItem() });

const doneView = () => `<section class="panel panel--center">
    ${icon("check", "i--xl")}<h2>${esc(t("salfa.done"))}</h2><p class="panel__text">${esc(t("salfa.start"))}</p>
    ${
      game.revealed
        ? `<div class="group"><div class="field"><span>${esc(t("salfa.topicC", { c: topicName() }))}</span><b>${esc(topicItem())}</b></div>
        ${game.cards
          .filter((card) => card.outsider)
          .map(
            (card) =>
              `<div class="field"><span>${esc(t("salfa.outLabel"))}</span><b>${esc(card.name)}</b></div>`,
          )
          .join("")}</div>`
        : ""
    }
    <div class="btn-row">
      ${game.revealed ? "" : `<button class="btn btn--quiet" data-do="showAll">${esc(t("salfa.revealAll"))}</button>`}
      <button class="btn btn--primary" data-do="again">${esc(t("salfa.again"))}</button>
    </div>
  </section>`;

function draw() {
  if (!game) {
    root.innerHTML = setupView();
    return;
  }
  const { cards, index, open } = game;
  const card = cards[index];
  const total = cards.length;
  root.innerHTML = !card
    ? doneView()
    : open
      ? passFace({ face: faceOf(card), index, total })
      : passBack({ name: card.name, index, total });
}

function deal() {
  const names = readNames();
  const topic =
    setup.topic === RANDOM || !topics[setup.topic] ? randomInt(topics.length) : Number(setup.topic);
  const outsiders = new Set(shuffle(range(setup.players)).slice(0, setup.outsiders));
  game = {
    topic,
    item: randomInt(topics[topic].items.length),
    cards: range(setup.players).map((i) => ({
      name: names[i] || t("player", { n: i + 1 }),
      outsider: outsiders.has(i),
    })),
    index: 0,
    open: false,
    revealed: false,
  };
  draw();
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export default {
  async render(el) {
    topics = await loadTopics();
    if (root !== el) {
      root = el;
      onAction(root, {
        players(step) {
          setup.players = clamp(setup.players + Number(step), MIN_PLAYERS, MAX_PLAYERS);
          setup.outsiders = clamp(setup.outsiders, 1, setup.players - 1);
          draw();
        },
        outsiders(step) {
          setup.outsiders = clamp(setup.outsiders + Number(step), 1, setup.players - 1);
          draw();
        },
        deal,
        reveal() {
          game.open = true;
          draw();
        },
        hide() {
          game.open = false;
          game.index++;
          vibrate(30);
          draw();
        },
        showAll(_, button) {
          if (button.dataset.sure) {
            game.revealed = true;
            draw();
            return;
          }
          button.dataset.sure = "1"; // لمسة ثانية للتأكيد حتى لا يُكشف السر بالخطأ
          button.textContent = t("common.confirm");
        },
        again: () => this.back(),
      });
      root.addEventListener("change", ({ target }) => {
        if (target.name === "topic") setup.topic = target.value;
        if (target.name === "hint") setup.hint = target.checked;
      });
    }
    /* قوائم المواضيع مختلفة الطول بين اللغات: رقم خارج القائمة يعيدنا للإعداد */
    if (game && !topics[game.topic]?.items[game.item]) game = null;
    draw();
  },
  back() {
    if (!game) return false;
    game = null;
    draw();
    return true;
  },
};
