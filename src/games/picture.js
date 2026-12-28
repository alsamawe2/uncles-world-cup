/* من الصورة: شخصيات مشهورة محفوظة محليًا، أو صور يضيفها المستخدم وتبقى على جهازه */
import { FIGURE_CATEGORIES, figureName, loadFigures } from "../content/index.js";
import { createDeck } from "../core/deck.js";
import { $, delegate, esc, icon, onAction, picture } from "../core/dom.js";
import { shrinkToDataUrl } from "../core/image.js";
import { store } from "../core/storage.js";
import { t } from "../i18n/index.js";
import { chip, note, segmented } from "../ui/controls.js";
import { clearOffer, offerPoints } from "../ui/scoreboard.js";
import { stage, stageIntro } from "../ui/stage.js";

const PHOTOS_KEY = "picsV1";
const ALL = "all";

let root = null;
let figures = [];
let photos = store.get(PHOTOS_KEY, []); // [{ n: الاسم, d: رابط data: }]
let deck = null;
let pool = [];

const state = { mode: "world", category: ALL, card: null, shown: false, message: "", failed: false };

const nameOf = (card) => (card.names ? figureName(card) : card.n);
const sourceOf = (card) => card.src ?? card.d;

function newDeck() {
  pool =
    state.mode === "mine"
      ? photos
      : figures.filter((figure) => state.category === ALL || figure.category === state.category);
  deck = createDeck(pool.length);
}

function reset(message = "") {
  Object.assign(state, { card: null, shown: false, failed: false, message });
  clearOffer();
}

/** الصورة التالية تُحمَّل مسبقًا لتظهر فورًا. */
function preloadNext() {
  const card = pool[deck.peek()];
  if (card?.src) new Image().src = card.src;
}

function cardView() {
  const { card, shown, mode, message, failed } = state;
  if (!card) return stageIntro("pic", t(mode === "mine" && !photos.length ? "pic.addfirst" : "pic.intro"));
  const src = sourceOf(card);
  return stage({
    label: message || t("pic.tag"),
    body: failed
      ? `<p class="stage__hint">${esc(t("pic.fail"))}</p>`
      : card.src
        ? picture(src, "stage__photo")
        : `<img class="stage__photo" alt="" src="${esc(src)}">`,
    answer: shown ? esc(nameOf(card)) : "",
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
              ({ n, d }, i) =>
                `<li><img alt="" loading="lazy" decoding="async" width="44" height="44" src="${esc(d)}"><span>${esc(n)}</span>
          <button class="icon-btn icon-btn--sm" data-do="remove:${i}" aria-label="${esc(t("pic.del"))}: ${esc(n)}">${icon("trash")}</button></li>`,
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
      <button class="btn btn--primary" data-do="next"${pool.length ? "" : " disabled"}>${esc(t("pic.new"))}</button>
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
      photos.push({ n: files.length === 1 && name ? name : fileTitle(file), d: await shrinkToDataUrl(file) });
      if (store.set(PHOTOS_KEY, photos)) added++;
      else photos.pop(); // امتلأت مساحة التخزين
    } catch {
      /* ملف تالف أو ليس صورة: يُحسب ضمن المتعذّر */
    }
  }
  newDeck();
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
    newDeck();
    reset();
    draw();
  },
  category(id) {
    state.category = id;
    newDeck();
    reset();
    draw();
  },
  next() {
    reset();
    state.card = pool[deck.next()] ?? null;
    preloadNext();
    draw();
  },
  reveal() {
    state.shown = true;
    offerPoints("pic.award", 1);
    draw();
  },
  remove(index) {
    photos = photos.filter((_, i) => i !== Number(index));
    store.set(PHOTOS_KEY, photos);
    newDeck();
    reset();
    draw();
  },
};

export default {
  hasScores: true,
  async render(el) {
    figures = await loadFigures();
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
      newDeck();
    }
    draw();
  },
};
