/* من الصورة: شخصيات مشهورة محفوظة محليًا، أو صور يضيفها المستخدم وتبقى على جهازه. «1 ضد 1» أو جماعي */
import { decoys } from "../content/decoys.js";
import { FIGURE_CATEGORIES, loadFigures, nameOf } from "../content/index.js";
import { createDeck } from "../core/deck.js";
import { $, delegate, esc, icon, onAction, picture } from "../core/dom.js";
import { shrinkToDataUrl } from "../core/image.js";
import { store } from "../core/storage.js";
import { t } from "../i18n/index.js";
import { chip, note, segmented } from "../ui/controls.js";
import { clearOffer, offerPoints } from "../ui/scoreboard.js";
import { stage, stageIntro } from "../ui/stage.js";
import { withDuel } from "./duel/index.js";

const PHOTOS_KEY = "picsV1";
const ALL = "all";
const MINE = "mine";
const DUEL_NAMES = 4; // خيارات السؤال في «1 ضد 1»، فتلزم أربعة أسماء مختلفة على الأقل

let root = null;
let figures = [];
let figureDeck = null;
let photos = []; // [{ name, src, tags }] من صور المستخدم
let photoDeck = null;

const state = { mode: "world", category: ALL, card: null, shown: false, message: "", failed: false };

/* على الجهاز [{ n: الاسم، d: رابط data: }] */
const stored = () => store.get(PHOTOS_KEY, []);
const labelOf = (card) => card.name ?? nameOf(card);

function readPhotos() {
  photos = stored().map(({ n, d }) => ({ name: n, src: d, tags: [] }));
  photoDeck = createDeck(photos.length);
}

const inCategory = (category) => (i) => category === ALL || figures[i].tags[0] === category;

/** مصدر الصور المختار: { cards, deck, accept }. */
const source = (category) =>
  category === MINE
    ? { cards: photos, deck: photoDeck, accept: () => true }
    : { cards: figures, deck: figureDeck, accept: inCategory(category) };
const current = () => source(state.mode === "mine" ? MINE : state.category);

/* ===== 1 ضد 1 ===== */

const packs = () => ({
  label: t("qz.cat"),
  fallback: ALL,
  options: [
    ...[ALL, ...FIGURE_CATEGORIES].map((id) => ({ value: id, label: t(`pic.cat.${id}`) })),
    ...(new Set(photos.map(labelOf)).size >= DUEL_NAMES ? [{ value: MINE, label: t("pic.mine") }] : []),
  ],
});

function deal(count, category) {
  const { cards, deck, accept } = source(category);
  return deck.draw(count, accept).map((i) => ({
    label: t("pic.tag"),
    photo: cards[i].src,
    options: [cards[i], ...decoys(cards[i], cards, labelOf)].map(labelOf),
  }));
}

/* ===== جماعي ===== */

function reset(message = "") {
  Object.assign(state, { card: null, shown: false, failed: false, message });
  clearOffer();
}

/** الصورة التالية تُحمَّل مسبقًا لتظهر فورًا. */
function preloadNext() {
  const { cards, deck, accept } = current();
  const card = cards[deck.peek(accept)];
  if (card) new Image().src = card.src;
}

function cardView() {
  const { card, shown, mode, message, failed } = state;
  if (!card) return stageIntro("pic", t(mode === "mine" && !photos.length ? "pic.addfirst" : "pic.intro"));
  return stage({
    label: message || t("pic.tag"),
    body: failed ? `<p class="stage__hint">${esc(t("pic.fail"))}</p>` : picture(card.src, "stage__photo"),
    answer: shown ? esc(labelOf(card)) : "",
  });
}

const uploadsView = () => `<section class="panel">
    <header class="panel__head"><h2>${esc(t("pic.addh"))}</h2></header>
    <p class="panel__text">${esc(t("pic.addsub"))}</p>
    <input class="input" name="name" maxlength="40" autocomplete="off" placeholder="${esc(t("pic.nameph"))}" aria-label="${esc(t("pic.nameph"))}">
    <label class="btn btn--quiet btn--block">${icon("image")}${esc(t("pic.choose"))}<input type="file" accept="image/*" multiple hidden></label>
    <div data-status></div>
    ${
      photos.length
        ? `<ul class="photo-list">${photos
            .map(
              ({ name, src }, i) =>
                `<li><img alt="" loading="lazy" decoding="async" width="44" height="44" src="${esc(src)}"><span>${esc(name)}</span>
          <button class="icon-btn icon-btn--sm" data-do="remove:${i}" aria-label="${esc(t("pic.del"))}: ${esc(name)}">${icon("trash")}</button></li>`,
            )
            .join("")}</ul>`
        : note(t("pic.none"))
    }
  </section>`;

function draw() {
  const { mode, category, card, shown } = state;
  $("[data-view]", root).innerHTML = `
    ${segmented(
      "mode",
      [
        { id: "world", label: t("pic.world") },
        { id: "mine", label: t("pic.mine") },
      ],
      mode,
    )}
    ${
      mode === "world"
        ? `<div class="chips chips--scroll">${[ALL, ...FIGURE_CATEGORIES]
            .map((id) => chip(`category:${id}`, t(`pic.cat.${id}`), id === category))
            .join("")}</div>`
        : ""
    }
    ${cardView()}
    <div class="btn-row">
      ${card && !shown ? `<button class="btn btn--quiet" data-do="reveal">${esc(t("pic.show"))}</button>` : ""}
      <button class="btn btn--primary" data-do="next"${mode === "mine" && !photos.length ? " disabled" : ""}>${esc(t("pic.new"))}</button>
    </div>`;
  $("[data-uploads]", root).innerHTML = mode === "mine" ? uploadsView() : "";
}

const fileTitle = (file) =>
  file.name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim()
    .slice(0, 40) || "?";

async function addPhotos(files, name) {
  if (!files.length) return;
  $("[data-status]", root).innerHTML = note(t("pic.proc"));
  let added = 0;
  for (const file of files) {
    try {
      const photo = {
        n: files.length === 1 && name ? name : fileTitle(file),
        d: await shrinkToDataUrl(file),
      };
      if (store.set(PHOTOS_KEY, [...stored(), photo])) added++; // وإلا امتلأت مساحة التخزين
    } catch {
      /* ملف تالف أو ليس صورة: يُحسب ضمن المتعذّر */
    }
  }
  readPhotos();
  reset();
  draw();
  const failed = files.length - added;
  $("[data-status]", root).innerHTML = note(
    t("pic.added", { n: added }) + (failed ? ` ${t("pic.addedBad", { b: failed })}` : ""),
    { error: failed > 0 },
  );
}

const actions = {
  mode(id) {
    state.mode = id;
    reset();
    draw();
  },
  category(id) {
    state.category = id;
    reset();
    draw();
  },
  next() {
    reset();
    const { cards, deck, accept } = current();
    state.card = cards[deck.next(accept)] ?? null;
    preloadNext();
    draw();
  },
  reveal() {
    state.shown = true;
    offerPoints("pic.award", 1);
    draw();
  },
  remove(index) {
    store.set(
      PHOTOS_KEY,
      stored().filter((_, i) => i !== Number(index)),
    );
    readPhotos();
    reset();
    draw();
  },
};

export default withDuel({
  id: "pic",
  seconds: 12,
  async load() {
    figures = await loadFigures();
    figureDeck ??= createDeck(figures.length, "picUsed");
    readPhotos();
  },
  packs,
  deal,
  group: {
    render(el) {
      if (root !== el) {
        root = el;
        root.innerHTML = `<div data-view></div><div data-award></div><div data-uploads></div>`;
        onAction(root, actions);
        delegate(root, "change", "input[type=file]", (input) =>
          addPhotos([...input.files], $("[name=name]", root).value.trim()),
        );
        root.addEventListener(
          "error",
          ({ target }) => {
            if (!target.matches?.(".stage__photo")) return;
            state.failed = true;
            draw();
          },
          true,
        );
      }
      draw();
    },
  },
});
