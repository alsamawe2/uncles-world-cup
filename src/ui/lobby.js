/* شاشة الألعاب الأونلاين: ضد الروبوت، أو إنشاء غرفة، أو الانضمام برمز، ثم قائمة اللاعبين، ثم اللعب.
   كل لعبة تمرّر تعريفها إلى onlineScreen وتعيد شاشة بالواجهة المعتادة {render, enter, leave, back}. */
import { emit, on } from "../core/bus.js";
import { $, art, delegate, esc, icon, onAction, rerender } from "../core/dom.js";
import { isSignedIn, playerAvatar, playerName, rememberName } from "../core/identity.js";
import { randomHex } from "../core/random.js";
import { setParams } from "../core/router.js";
import { store } from "../core/storage.js";
import { BOT_LEVELS, botLevel, botNames, setBotLevel } from "../games/bots.js";
import { t } from "../i18n/index.js";
import { CODE_LENGTH, normalizeCode } from "../net/codes.js";
import { cleanText } from "../net/guard.js";
import { hostRoom, joinRoom, roomLink, soloRoom } from "../net/room.js";
import { avatar } from "./avatar.js";
import { note, segmented, selectField } from "./controls.js";
import { connectionBanner } from "./feedback.js";
import { canShare, copyText, share, showQr } from "./share.js";
import { confirmSheet } from "./sheet.js";
import { REACTIONS } from "./table.js";

const NAME_LENGTH = 20;
const REACTION_GAP_MS = 1250;

const ERRORS = {
  missing: "net.nocode",
  started: "net.started",
  full: "net.full",
  bye: "net.bye",
  version: "net.version",
  name: "net.needName",
};
const errorText = (reason) => (reason ? t(ERRORS[reason] ?? "net.net") : "");

/**
 * @param {object} game
 * @param {string} game.id
 * @param {number} game.min أقل عدد لاعبين
 * @param {number} game.max
 * @param {boolean=} game.fill الروبوت يكمل المقاعد الناقصة عند البدء
 * @param {{options: number[], initial: number}=} game.bots عدد الروبوتات في اللعب الفردي (بلا قيمة = لا روبوتات)
 * @param {number=} game.messagesPerSecond
 * @param {function=} game.settings ← [{key, label, options:[{value, label}], fallback}] خيارات المباراة
 * @param {object=} game.setup لوحة إضافية عند المنظّم في غرفة الانتظار:
 *   {render(room) ← HTML، problem(room) ← سبب يمنع البدء أو ""، actions، change(input) ← true إن تخص اللوحة}
 * @param {function} game.play (context) ← {start, action, playersChanged, message, react, redraw, stop, back?}
 */
export function onlineScreen(game) {
  let root = null;
  let phase = "idle"; // idle ← opening ← open ← playing
  let error = ""; // سبب آخر فشل
  let code = "";
  let room = null; // عند المنظّم
  let guest = null; // عند اللاعب المنضم
  let play = null;
  let players = [];
  let session = "";
  let isPlaying = false; // كما أعلن المنظّم: رسالة متأخرة بعد انتهاء اللعبة لا تعيد فتحها
  const lastReaction = new Map();

  const localPlayer = () => room.players.find((player) => player.local);
  const act = (action, options) => (room ? onAct(localPlayer(), action) : guest?.act(action, options));

  /* ===== الرسم ===== */

  const nameField =
    () => `<label class="field field--name">${avatar({ name: playerName(), url: playerAvatar() })}
      <input class="input" name="player" maxlength="${NAME_LENGTH}" autocomplete="nickname" placeholder="${esc(t("net.name"))}" aria-label="${esc(t("net.name"))}" value="${esc(playerName().slice(0, NAME_LENGTH))}"></label>`;

  const savedValue = ({ key, fallback }) => store.get(key, fallback);
  const settingFields = () =>
    (game.settings?.() ?? [])
      .map((setting) => selectField(setting.key, t(setting.label), setting.options, savedValue(setting)))
      .join("");
  const levelField = () =>
    `<div class="field field--stack"><span>${esc(t("net.lvl"))}</span>${segmented(
      "level",
      BOT_LEVELS.map((level) => ({ id: level, label: t(`net.lvl${level}`) })),
      botLevel(),
    )}</div>`;
  const botCount = () => store.get(`${game.id}Bots`, game.bots.initial);
  const botCountField = () =>
    game.bots.options.length < 2
      ? ""
      : `<div class="field field--stack"><span>${esc(t("net.soloBots"))}</span>${segmented(
          "bots",
          game.bots.options.map((count) => ({ id: count, label: String(count) })),
          botCount(),
        )}</div>`;

  const idleMarkup = () => `<section class="lobby">
      <header class="lobby__hero">${art(game.id, "art--xl")}<p>${esc(t(`${game.id}.sub`))}</p></header>
      ${note(errorText(error), { error: true })}
      ${
        game.bots
          ? `<div class="panel">${nameField()}
          <button class="btn btn--primary btn--block btn--lg" data-do="solo">${icon("bot")}${esc(t("net.solo"))}</button>
          <details class="more-options" data-keep="options"><summary>${esc(t("net.options"))}</summary>${botCountField()}${levelField()}${settingFields()}</details></div>`
          : ""
      }
      <div class="panel"><h2 class="panel__title">${esc(t("net.friends"))}</h2>${game.bots ? "" : nameField()}
        <button class="btn btn--block${game.bots ? "" : " btn--primary btn--lg"}" data-do="host">${icon("plus")}${esc(t("net.create"))}</button>
        <form class="inline-form" data-join><input class="input input--code" name="code" maxlength="${CODE_LENGTH + 2}" autocapitalize="characters" autocomplete="off" spellcheck="false" dir="ltr" placeholder="${esc(t("net.codeph"))}" aria-label="${esc(t("net.codeph"))}" value="${esc(code)}">
          <button class="btn">${esc(t("net.join"))}</button></form></div>
    </section>`;

  const openingMarkup = () => `<section class="lobby"><div class="panel panel--center">
      <i class="spinner"></i><p>${esc(t("net.opening"))}</p>
      <button class="btn btn--quiet" data-do="leave">${esc(t("common.cancel"))}</button></div></section>`;

  const shareRow = () => `<div class="share-row">
      <button data-do="copy">${icon("copy")}${esc(t("room.link"))}</button>
      ${canShare() ? `<button data-do="share">${icon("share")}${esc(t("room.share"))}</button>` : ""}
      <button data-do="qr">${icon("qr")}${esc(t("ui.qr"))}</button>
      ${isSignedIn() ? `<button data-do="invite">${icon("users")}${esc(t("acc.inviteBtn"))}</button>` : ""}
    </div>`;

  function playerRow(player, index) {
    const tag = index === 0 ? t("net.hostTag") : player.online ? "" : t("net.away");
    return `<li class="${player.online ? "" : "is-away"}">${avatar(player)}<b dir="auto">${esc(player.name)}</b>${tag ? `<small>${esc(tag)}</small>` : ""}
        ${room && index > 0 ? `<button class="icon-btn icon-btn--sm" data-do="kick:${player.id}" aria-label="${esc(t("room.kick"))}: ${esc(player.name)}">${icon("close")}</button>` : ""}</li>`;
  }

  const isFull = () => room.players.length >= game.max;
  const problem = () => game.setup?.problem(room) ?? "";
  const canStart = () => (game.fill || room.players.length >= game.min) && !problem();

  function openMarkup() {
    const controls = room
      ? `${game.bots ? `<button class="btn btn--quiet btn--block" data-do="add-bot"${isFull() ? " disabled" : ""}>${icon("plus")}${esc(t("net.addBot"))}</button>` : ""}
         </div>${game.setup?.render(room) ?? ""}
         ${game.bots || game.settings ? `<details class="panel more-options" data-keep="options"><summary>${esc(t("net.options"))}</summary>${game.bots ? levelField() : ""}${settingFields()}</details>` : ""}
         ${note(problem(), { error: true })}
         <button class="btn btn--primary btn--block btn--lg" data-do="start"${canStart() ? "" : " disabled"}>${esc(t("net.start"))}</button>`
      : `</div><p class="note"><i class="spinner"></i>${esc(t("net.wait"))}</p>`;
    return `<section class="lobby">
        <div class="panel panel--center room"><p>${esc(t("net.code"))}</p>
          <p class="room__code" dir="ltr">${esc(code)}</p>${shareRow()}</div>
        <div class="panel"><header class="panel__head"><h2>${esc(t("room.lobby", { n: players.length }))}</h2>
            <small>${esc(t("net.range", { a: game.min, b: game.max }))}</small></header>
          <ol class="roster">${players.map(playerRow).join("")}</ol>
        ${controls}
        <button class="link-btn link-btn--center" data-do="leave">${esc(t(room ? "room.close" : "join.leave"))}</button>
      </section>`;
  }

  function draw() {
    if (!root || play) return;
    const before = $("[name=player]", root);
    rerender(root, { idle: idleMarkup, opening: openingMarkup, open: openMarkup }[phase]());
    const field = $("[name=player]", root);
    if (field && before && before.value !== before.defaultValue) field.value = before.value; // اسم كُتب ولم يُحفظ بعد
  }

  /* ===== الانتقالات ===== */

  function setPhase(next) {
    phase = next;
    emit("room:change", { game: game.id });
  }

  function reset(reason = "") {
    stopPlaying();
    connectionBanner(false);
    room?.close();
    guest?.leave();
    room = guest = null;
    players = [];
    isPlaying = false;
    error = reason;
    setParams({ g: "", room: "" });
    setPhase("idle");
    draw();
  }

  function startPlaying() {
    root.innerHTML = '<div class="play"></div>';
    setPhase("playing");
    root.closest(".screen")?.classList.add("is-playing");
    play = game.play({
      root: root.firstElementChild,
      room,
      act,
      isSolo: Boolean(room?.isSolo),
      session,
      code: () => code,
      players: () => players,
      playerOf: (id) => players.find((player) => player.id === id) ?? {},
    });
  }

  function stopPlaying() {
    if (!play) return;
    play.stop();
    play = null;
    setPhase("open");
    root.closest(".screen")?.classList.remove("is-playing");
  }

  function backToLobby() {
    if (room.isSolo) return reset();
    stopPlaying();
    room.started = false;
    room.dropAbsent();
    announce();
  }

  /* ===== رسائل المنظّم (تمر من هنا عند المنظّم أيضًا، فالعرض واحد للكل) ===== */

  const publicPlayer = ({ id, name, avatar: url, bot, online }) => ({ id, name, url, bot, online });

  /** يخبر الكل بمن في الغرفة. */
  function announce() {
    room.broadcast(
      { t: "lobby", players: room.players.map(publicPlayer), playing: room.started, session },
      { keep: "lobby" },
    );
  }

  function receive(message) {
    if (message.t === "lobby") {
      players = Array.isArray(message.players) ? message.players.filter((player) => player?.name) : [];
      session = String(message.session ?? "");
      isPlaying = Boolean(message.playing);
      if (!isPlaying) stopPlaying();
      if (play) play.redraw();
      else draw();
    } else if (message.t === "react") {
      play?.react?.(message.id, message.index);
    } else if (isPlaying) {
      if (!play) startPlaying();
      play.message(message);
    }
  }

  /* ===== المنظّم ===== */

  function onAct(player, action) {
    if (!play) return;
    if (action.k === "lobby") {
      if (player.local) backToLobby();
    } else if (action.k === "react") {
      const { index } = action;
      const now = Date.now();
      if (!Number.isInteger(index) || index < 0 || index >= REACTIONS) return;
      if (now - (lastReaction.get(player.id) ?? 0) < REACTION_GAP_MS) return;
      lastReaction.set(player.id, now);
      room.broadcast({ t: "react", id: player.id, index });
    } else play.action(player, action);
  }

  function begin() {
    session = randomHex(4);
    startPlaying();
    announce();
    play.start();
  }

  function readName(required) {
    const name = cleanText($("[name=player]", root).value, NAME_LENGTH);
    if (name) rememberName(name);
    else if (required) {
      error = "name";
      draw();
      $("[name=player]", root).focus();
    }
    return name;
  }

  function host() {
    const name = readName(true);
    if (!name) return;
    phase = "opening";
    error = "";
    draw();
    room = hostRoom({
      game: game.id,
      maxPlayers: game.max,
      host: { name, avatar: playerAvatar() },
      messagesPerSecond: game.messagesPerSecond,
      on: {
        open(newCode) {
          code = newCode;
          setPhase("open");
          announce();
          emit("room:open", { game: game.id, code });
        },
        change() {
          if (phase === "opening") return;
          announce();
          play?.playersChanged();
        },
        error: reset,
        action: onAct,
        local: receive,
      },
    });
  }

  function join(newCode) {
    code = normalizeCode(newCode);
    const name = readName(true);
    if (!name) return;
    if (code.length < CODE_LENGTH) {
      error = "missing";
      return draw();
    }
    phase = "opening";
    error = "";
    draw();
    guest = joinRoom({
      game: game.id,
      code,
      name,
      avatar: playerAvatar(),
      on: {
        joined() {
          if (phase !== "opening") return;
          setParams({ g: game.id, room: code }); // تحديث الصفحة يعيده إلى مقعده
          setPhase("open");
          draw();
        },
        message: receive,
        error: reset,
        closed: reset,
        retrying: connectionBanner,
      },
    });
  }

  function solo() {
    const name = readName(false) || t("net.you");
    room = soloRoom({
      host: { name, avatar: playerAvatar() },
      bots: botNames(botCount(), [name]),
      on: { local: receive },
    });
    code = "";
    begin();
  }

  const roomUrl = () => roomLink(game.id, code);

  /* أزرار لوحة اللعبة الخاصة (أدوار المافيا مثلًا) تعيد الرسم بعد كل تغيير */
  const setupActions = Object.fromEntries(
    Object.entries(game.setup?.actions ?? {}).map(([name, run]) => [
      name,
      (...args) => {
        run(...args);
        draw();
      },
    ]),
  );

  const actions = {
    ...setupActions,
    solo,
    host,
    leave: () => reset(),
    bots(count) {
      store.set(`${game.id}Bots`, Number(count));
      draw();
    },
    level(level) {
      setBotLevel(Number(level));
      draw();
    },
    copy: () => copyText(roomUrl()),
    share: () => share({ title: t(`tab.${game.id}`), text: t("net.invite", { c: code }), url: roomUrl() }),
    qr: () => showQr(roomUrl(), code),
    async invite() {
      const { openInvite } = await import("../social/invites.js");
      openInvite(game.id, code);
    },
    kick: (id) => room.kick(Number(id)),
    "add-bot"() {
      const [name] = botNames(
        1,
        room.players.map((player) => player.name),
      );
      if (name && !isFull()) room.addBot(name);
    },
    start() {
      if (!canStart()) return;
      while (room.players.length < game.min) actions["add-bot"]();
      room.started = true;
      begin();
    },
  };

  function mount(element) {
    root = element;
    onAction(root, actions);
    delegate(root, "submit", "[data-join]", (form, event) => {
      event.preventDefault();
      join(form.elements.code.value);
    });
    delegate(root, "input", "[name=code]", (input) => (code = input.value));
    delegate(root, "change", "select, input", (input) => {
      if (play) return;
      const setting = game.settings?.().find(({ key }) => key === input.name);
      if (setting) store.set(setting.key, Number(input.value));
      else if (game.setup?.change(input)) draw();
    });
    on("account", draw); // الحساب يصل بعد فتح الشاشة: اسمه وصورته وزر دعوة الأصدقاء
  }

  return {
    render(element) {
      if (!root) mount(element);
      if (play) play.redraw();
      else draw();
    },
    /** الدخول من رابط أو دعوة {join: code}، أو من الحساب لفتح غرفة {host: true}. */
    enter({ join: joinCode, host: shouldHost } = {}) {
      if (joinCode) {
        if (phase !== "idle") reset();
        code = normalizeCode(joinCode);
        draw();
        if (playerName()) join(code);
        else $("[name=player]", root).focus();
      } else if (shouldHost) {
        if (phase === "open" && room) return emit("room:open", { game: game.id, code });
        if (phase !== "idle") reset();
        host();
      } else if (phase === "idle") draw(); // الاسم قد يكون تغيّر في لعبة أخرى أو في الحساب
    },
    /** زر الرجوع: يؤكد قبل مغادرة لعبة جارية أو إغلاق غرفة، ثم يعود لبداية الشاشة. */
    back() {
      if (phase === "idle") return false;
      if (play?.back?.()) return true;
      if (phase === "opening") reset();
      else setTimeout(askToLeave); // بعد أن يعيد الموجّه خطوة السجل
      return true;
    },
    /** "" بلا غرفة، وإلا دور هذا الجهاز: solo | host | guest. */
    isBusy: () => (phase === "idle" ? "" : room?.isSolo ? "solo" : room ? "host" : "guest"),
    quit: askToLeave,
  };

  async function askToLeave() {
    const [title, text] = room?.isSolo
      ? ["net.quit", "net.quitQ"]
      : room
        ? ["room.close", "net.closeQ"]
        : ["join.leave", "net.leaveQ"];
    if (await confirmSheet({ title: t(title), text: t(text), ok: t(title), danger: true })) reset();
  }
}
