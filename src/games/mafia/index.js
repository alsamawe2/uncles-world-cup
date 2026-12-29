/* المافيا: جهاز واحد يُمرَّر بين اللاعبين، أو غرفة يرى فيها كل لاعب بطاقته على موبايله.
   في الحالتين مدير الجولة (director.js) يقود الليل والنهار على جهاز المنظّم. */
import { on } from "../../core/bus.js";
import { $, $$, esc, onAction, rerender, show } from "../../core/dom.js";
import { vibrate } from "../../core/platform.js";
import { range } from "../../core/random.js";
import { store } from "../../core/storage.js";
import { watchVoices } from "../../core/voice.js";
import { t } from "../../i18n/index.js";
import { note, segmented, stepper, switchField } from "../../ui/controls.js";
import { onlineScreen } from "../../ui/lobby.js";
import { namesField, readNames } from "../../ui/names.js";
import { passBack, passFace } from "../../ui/stage.js";
import { createDirector } from "./director.js";
import { createPlayerPanel, roleFace } from "./player.js";
import { dealRoles } from "./roles.js";
import { createMatch } from "./rules.js";
import {
  changeVoice,
  countsFor,
  problemFor,
  roleActions,
  rolesPanel,
  voiceActions,
  voicePanel,
} from "./setup.js";

const MIN_PLAYERS = 3;
const MAX_PLAYERS = 40;
const HOST_PLAYS = "hostPlays";
const PICK_ON_PHONES = "pickOn";
const DEVICE_LEADS = "devLead";

/* ===== غرفة الأجهزة ===== */

const hostPlays = () => store.get(HOST_PLAYS, false);
const picksOnPhones = () => hostPlays() || store.get(PICK_ON_PHONES, true);
/* المنظّم أول لاعب في الغرفة، ولا يأخذ دورًا إن كان يدير فقط */
const seated = (room) => (hostPlays() ? room.players : room.players.slice(1));

const roomSetup = {
  render: (room) => `<section class="panel">${rolesPanel(seated(room).length)}
      <div class="group">${switchField(HOST_PLAYS, t("room.hostPlays"), hostPlays())}
        ${switchField(PICK_ON_PHONES, t("picks.opt"), picksOnPhones(), { disabled: hostPlays() })}</div>
    </section>${voicePanel()}`,
  problem: (room) =>
    seated(room).length < MIN_PLAYERS ? t("room.waiting") : problemFor(seated(room).length),
  actions: { ...roleActions, ...voiceActions },
  change(input) {
    if ([HOST_PLAYS, PICK_ON_PHONES].includes(input.name)) {
      store.set(input.name, input.checked);
      return true;
    }
    changeVoice(input);
    return false; // لوحة المذيع لا تغيّر بقية الشاشة
  },
};

function playInRoom({ root, room, act }) {
  root.innerHTML = "<div data-director></div><div data-card></div>";
  const panel = createPlayerPanel($("[data-card]", root), { pick: (targets) => act({ k: "pick", targets }) });
  let director = null;
  let ids = [];

  function start() {
    const members = seated(room);
    ids = members.map((player) => player.id);
    const match = createMatch(
      members.map((player) => player.name),
      dealRoles(countsFor(members.length), members.length),
    );
    /* لاعب انقطع ثم عاد يستلم آخر حالة، لأن الغرفة تحفظها له */
    const sync = () =>
      members.forEach((player, seat) =>
        room.send(player, { t: "card", ...director.viewOf(seat) }, { keep: "card" }),
      );
    director = createDirector($("[data-director]", root), {
      match,
      lead: picksOnPhones() ? "phones" : "manual",
      autoDawn: hostPlays(),
      showRoles: !hostPlays(),
      onChange: () => director && sync(),
      onExit: () => act({ k: "lobby" }),
    });
    sync();
  }

  return {
    start,
    action(player, action) {
      if (action.k === "pick") director?.pick(ids.indexOf(player.id), action.targets);
    },
    playersChanged() {},
    message: (message) => message.t === "card" && panel.update(message),
    redraw() {
      director?.draw();
      panel.draw();
    },
    back() {
      if (!director?.isRunning()) return false;
      director.stop();
      return true;
    },
    stop: () => director?.dispose(),
  };
}

const room = onlineScreen({ id: "mafia", min: MIN_PLAYERS, max: 30, setup: roomSetup, play: playInRoom });

/* ===== جهاز واحد ===== */

let root = null;
let mode = "local";
let players = 8;
let game = null; // { match, index, open, director }

const box = (name) => $(`[data-${name}]`, root);

function drawRoles() {
  rerender(
    box("roles"),
    `${rolesPanel(
      players,
      `<div class="field"><span>${esc(t("mafia.players"))}</span>${stepper("players", players, t("mafia.players"))}</div>`,
    )}${note(problemFor(players), { error: true })}`,
  );
  $("[data-do=deal]", root).disabled = Boolean(problemFor(players));
}

function drawSetup() {
  rerender(
    box("local"),
    `<section class="panel"><p class="panel__text">${esc(t("mafia.sub"))}</p>
      <div data-roles></div>
      ${namesField(t("mafia.names"))}
      <div class="group">${switchField(DEVICE_LEADS, t("dev.lead"), store.get(DEVICE_LEADS, true))}</div>
      <button class="btn btn--primary btn--block btn--lg" data-do="deal">${esc(t("mafia.deal"))}</button>
    </section>${voicePanel()}`,
  );
  drawRoles();
}

function drawLocal() {
  drawMode();
  if (!game) return drawSetup();
  const { match, index, open, director } = game;
  if (director) return director.draw();
  const card = match.players[index];
  const position = { index, total: match.players.length };
  box("local").innerHTML = open
    ? passFace({ face: roleFace(card.role), ...position })
    : passBack({ name: card.name, ...position });
}

function deal() {
  const names = readNames();
  /* الأدوار عشوائية، والبطاقات تُسلَّم بترتيب كتابة الأسماء */
  const match = createMatch(
    range(players).map((i) => names[i] || t("player", { n: i + 1 })),
    dealRoles(countsFor(players), players),
  );
  game = { match, index: 0, open: false, director: null };
  drawLocal();
}

function finishDealing() {
  const container = document.createElement("div");
  container.dataset.director = "";
  box("local").replaceChildren(container);
  const isLeader = store.get(DEVICE_LEADS, true);
  game.director = createDirector(container, {
    match: game.match,
    lead: isLeader ? "device" : "manual",
    autoDawn: isLeader,
    showRoles: false,
    onExit: endGame,
  });
}

function endGame() {
  game?.director?.dispose();
  game = null;
  drawLocal();
}

const localActions = {
  ...voiceActions,
  players(step) {
    players = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, players + Number(step)));
    drawRoles();
  },
  role(value) {
    roleActions.role(value);
    drawRoles();
  },
  suggest() {
    roleActions.suggest();
    drawRoles();
  },
  deal,
  reveal() {
    game.open = true;
    drawLocal();
  },
  hide() {
    game.open = false;
    game.index++;
    vibrate(30);
    if (game.index < game.match.players.length) drawLocal();
    else finishDealing();
  },
};

/* ===== الشاشة ===== */

function drawMode() {
  box("mode").innerHTML = segmented(
    "mode",
    [
      { id: "local", label: t("mode.local") },
      { id: "room", label: t("mode.room") },
    ],
    mode,
  );
  show(box("mode"), !game && !room.isBusy());
  show(box("local"), mode === "local");
  show(box("room"), mode === "room");
}

function setMode(next) {
  mode = next;
  drawMode();
}

function mount(element) {
  root = element;
  root.innerHTML = "<div data-mode></div><div data-local></div><div data-room></div>";
  onAction(box("mode"), { mode: setMode });
  onAction(box("local"), localActions);
  box("local").addEventListener("change", ({ target }) => {
    if (target.name === DEVICE_LEADS) store.set(DEVICE_LEADS, target.checked);
    else changeVoice(target);
  });
  box("local").addEventListener("input", ({ target }) => {
    if (target.name === "wait") changeVoice(target);
    const names = target.matches("[data-names]") ? readNames().length : 0;
    if (names >= MIN_PLAYERS) {
      players = Math.min(MAX_PLAYERS, names); // عدد اللاعبين يتبع الأسماء المكتوبة
      drawRoles();
    }
  });
  on("room:change", drawMode); // لا تبديل بين الوضعين وسط غرفة مفتوحة
  /* قائمة أصوات الجهاز تصل متأخرة */
  watchVoices(() =>
    $$("details[data-keep=voice]", root).forEach((el) => el.open || (el.outerHTML = voicePanel())),
  );
}

export default {
  render(element) {
    if (!root) mount(element);
    drawLocal();
    room.render(box("room"));
  },
  enter(intent) {
    if (!intent.join && !intent.host) return;
    setMode("room");
    room.enter(intent);
  },
  back() {
    if (mode === "room") return room.back();
    if (!game) return false;
    if (game.director?.isRunning()) game.director.stop();
    else endGame();
    return true;
  },
  isBusy: room.isBusy,
  quit: room.quit,
};
