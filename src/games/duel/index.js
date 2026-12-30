/* بداية ألعاب الأسئلة على جهاز واحد: «1 ضد 1» (ضد الروبوت، أو وجهًا لوجه مع صديق) أو «جماعي».
   كل لعبة تمرّر أسئلتها وشاشتها الجماعية، وwithDuel يعيد شاشة بالواجهة المعتادة. */
import { $, art, delegate, esc, icon, onAction, rerender } from "../../core/dom.js";
import { playerAvatar, playerName } from "../../core/identity.js";
import { keepAwake } from "../../core/platform.js";
import { pick } from "../../core/random.js";
import { store } from "../../core/storage.js";
import { t } from "../../i18n/index.js";
import { avatar } from "../../ui/avatar.js";
import { levelField } from "../../ui/bot-level.js";
import { selectField } from "../../ui/controls.js";
import { recordRound, xpLine } from "../../ui/progress.js";
import { attachScoreboard } from "../../ui/scoreboard.js";
import { closeSheet, openSheet } from "../../ui/sheet.js";
import { botNames, setBotLevel } from "../bots.js";
import { startMatch } from "./match.js";

const QUESTIONS = 10;
const NAME_LENGTH = 16;
const NAMES_KEY = "duelNames";
const PLAYERS = ["duel.p1", "duel.p2"];

/**
 * @param {object} game
 * @param {string} game.id
 * @param {number} game.seconds وقت السؤال
 * @param {function} game.load يحمّل محتوى اللعبة بلغة الواجهة، قبل أول عرض وبعد كل تغيير للغة
 * @param {function} game.deal (count, pack) ← أسئلة المباراة، وكل سؤال:
 *   {text | photo | hints, options: [الصحيح، ثم ثلاثة خطأ], label, level?, worth?, note?, portrait?}
 * @param {function=} game.packs ← {label, fallback, options: [{value, label}]} مواضيع المباراة
 * @param {{render: function, leave?: function, back?: function}} game.group الشاشة الجماعية
 */
export function withDuel({ id, seconds, load, deal, packs, group }) {
  const packKey = `${id}Pack`;
  let root = null;
  let screen = "start"; // start | match | end | group
  let match = null; // الجارية، وتبقى متوقفة إن خرج منها اللاعب
  let players = [];
  let result = null; // { scores, right, gained }

  const duelBox = () => $("[data-duel]", root);
  const groupBox = () => $("[data-group]", root);

  function savedPack() {
    if (!packs) return undefined;
    const { options, fallback } = packs();
    const saved = store.get(packKey, fallback);
    return options.some(({ value }) => value === saved) ? saved : fallback;
  }

  /* ===== البداية ===== */

  const packField = () => {
    if (!packs) return "";
    const { label, options } = packs();
    return selectField("pack", label, options, savedPack());
  };

  /** مباراة متوقفة: ترجع إليها، أو تبدأ غيرها. */
  const pausedMarkup = () => {
    if (!match) return "";
    const [mine, other] = match.scores();
    return `<div class="room-bar"><b>${esc(t("duel.paused"))}: ${mine} – ${other}</b>
        <button class="btn btn--primary btn--sm" data-do="resume">${esc(t("duel.resume"))}</button></div>`;
  };

  const startMarkup = () => `<section class="lobby">
      <header class="lobby__hero">${art(id, "art--xl")}<p>${esc(t(`duel.about.${id}`))}</p></header>
      ${pausedMarkup()}
      <div class="panel"><h2 class="panel__title">${esc(t("duel.h"))}</h2>
        <p class="panel__text">${esc(t("duel.sub", { n: QUESTIONS }))}</p>
        <button class="btn btn--primary btn--block btn--lg" data-do="robot">${icon("bot")}${esc(t("duel.robot"))}</button>
        <button class="btn btn--block btn--lg" data-do="friend">${icon("user")}${esc(t("duel.friend"))}</button>
        <details class="more-options" data-keep="options"><summary>${esc(t("net.options"))}</summary>${levelField()}${packField()}</details></div>
      <div class="panel"><h2 class="panel__title">${esc(t("duel.group"))}</h2>
        <p class="panel__text">${esc(t("duel.groupSub"))}</p>
        <button class="btn btn--block btn--lg" data-do="group">${icon("users")}${esc(t("duel.groupGo"))}</button></div>
    </section>`;

  /* ===== النهاية ===== */

  function endMarkup() {
    const { scores, right, count, gained } = result;
    const [mine, other] = scores;
    const winner = mine > other ? 0 : 1;
    const title =
      mine === other
        ? t("duel.tie")
        : winner === 0 && players[1].bot
          ? t("duel.won")
          : t("qz.winner", { n: players[winner].name });
    return `<div class="panel panel--center">${art("cup", "art--xl")}
        <h2 class="duel-end__title">${esc(title)}</h2>${xpLine(gained)}
        <ol class="players__list ranking">${players
          .map(
            (
              player,
              seat,
            ) => `<li${seat === winner && mine !== other ? ' class="is-me"' : ""}>${avatar(player)}
            <span class="players__name"><bdi>${esc(player.name)}</bdi><small>${esc(t("duel.right", { a: right[seat], b: count }))}</small></span>
            <b>${scores[seat]}</b></li>`,
          )
          .join("")}</ol>
        <div class="btn-row"><button class="btn btn--quiet" data-do="start">${esc(t("home.return"))}</button>
          <button class="btn btn--primary" data-do="again">${esc(t("duel.again"))}</button></div></div>`;
  }

  /* ===== التنقل ===== */

  function show(next) {
    if (screen === "group" && next !== "group") group.leave?.();
    if (screen === "match" && next !== "match") match?.pause();
    screen = next;
    const isGroup = next === "group";
    duelBox().classList.toggle("hide", isGroup);
    groupBox().classList.toggle("hide", !isGroup);
    root.classList.toggle("is-playing", next === "match");
    keepAwake(next === "match", "duel");
    if (next === "start") rerender(duelBox(), startMarkup());
    if (next === "end") duelBox().innerHTML = endMarkup();
    if (isGroup) {
      if (!groupBox().hasChildNodes()) group.render(groupBox());
      attachScoreboard(groupBox());
    }
    if (!root.classList.contains("hide")) scrollTo(0, 0);
  }

  function dropMatch() {
    match?.pause();
    match = null;
  }

  function play(sides) {
    dropMatch();
    players = sides;
    show("match");
    match = startMatch({
      root: duelBox(),
      cards: deal(QUESTIONS, savedPack()),
      players,
      seconds,
      onEnd: finish,
    });
  }

  function finish({ scores, right, count }) {
    dropMatch();
    const [mine, other] = scores;
    const gained = players[1].bot ? recordRound(id, { win: mine > other, solo: true }) : 0;
    result = { scores, right, count, gained };
    show("end");
  }

  function askNames() {
    const saved = store.get(NAMES_KEY, []);
    const names = [saved[0] ?? playerName(), saved[1] ?? ""];
    const el = openSheet(
      t("duel.friend"),
      `<form class="duel-names">${PLAYERS.map((key, i) => {
        const label = esc(t(key));
        return `<input class="input" name="p${i}" maxlength="${NAME_LENGTH}" autocomplete="off" placeholder="${label}" aria-label="${label}" value="${esc(String(names[i]).slice(0, NAME_LENGTH))}">`;
      }).join("")}
       <button class="btn btn--primary btn--block btn--lg">${esc(t("net.start"))}</button></form>`,
    );
    $("form", el).addEventListener("submit", (event) => {
      event.preventDefault();
      const typed = PLAYERS.map((_, i) => event.target.elements[`p${i}`].value.trim());
      store.set(NAMES_KEY, typed);
      closeSheet(() => play(typed.map((name, i) => ({ name: name || t(PLAYERS[i]), bot: false }))));
    });
  }

  const actions = {
    robot() {
      const me = { name: playerName() || t("net.you"), url: playerAvatar(), bot: false };
      play([me, { name: pick(botNames(Infinity, [me.name])), bot: true }]);
    },
    friend: askNames,
    group: () => show("group"),
    start: () => show("start"),
    again: () => play(players),
    resume() {
      show("match");
      match.resume();
    },
    level(level) {
      setBotLevel(Number(level));
      show("start");
    },
  };

  function mount(element) {
    root = element;
    root.innerHTML = `<div data-duel></div><div data-group class="hide"></div>`;
    onAction(duelBox(), actions);
    delegate(duelBox(), "change", "[name=pack]", ({ value }) => {
      const chosen = packs().options.find((option) => String(option.value) === value);
      store.set(packKey, chosen.value);
    });
  }

  return {
    async render(element) {
      await load();
      if (!root) mount(element);
      dropMatch(); // أسئلتها باللغة السابقة
      if (groupBox().hasChildNodes()) group.render(groupBox());
      if (screen !== "group") show("start");
    },
    /** من الرئيسية تظهر البداية دائمًا، ومنها يكمل مباراته إن تركها. */
    enter: () => show("start"),
    leave() {
      match?.pause();
      keepAwake(false, "duel");
      group.leave?.();
    },
    /** الرجوع وسط المباراة يوقفها ولا يلغيها. */
    back() {
      if (screen === "start") return false;
      if (screen === "group" && group.back?.()) return true;
      show("start");
      return true;
    },
  };
}
