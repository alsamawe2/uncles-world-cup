/* غرفة لعب: المنظّم هو المرجع. يملك حالة اللعبة، ويتحقق من كل فعل، ويرسل لكل لاعب ما يحق له رؤيته فقط.
   رسائل اللاعب: {t:"join"} ثم {t:"a", a: فعل}. رسائل المنظّم: ok | err | bye | رسائل اللعبة. */
import { PROTOCOL } from "../core/config.js";
import { siteUrl } from "../core/platform.js";
import { isTrustedAvatar } from "../ui/avatar.js";
import { deviceToken, normalizeCode } from "./codes.js";
import { dialConnection, openConnection } from "./connection.js";
import { cleanText, rateLimiter, sanitize, uniqueName } from "./guard.js";

const NAME_LENGTH = 24;
const TOKEN_LENGTH = 64;
const CLOSE_DELAY_MS = 300; // مهلة لوصول رسالة الإغلاق

const prefixOf = (game) => `uwc-${game}-`;

export const roomLink = (game, code) => `${siteUrl()}?g=${game}&room=${code}#${game}`;

const isObject = (value) => value !== null && typeof value === "object";

const dismiss = (link, message = { t: "bye" }) => {
  link.send(message);
  setTimeout(() => link.close(), CLOSE_DELAY_MS);
};

/** لاعب جديد في الغرفة. kept: آخر رسالة من كل نوع تُعاد له إن انقطع وعاد. */
const createPlayer = (fields) => ({
  name: "",
  avatar: "",
  local: false,
  bot: false,
  online: true,
  link: null,
  token: "",
  kept: new Map(),
  ...fields,
});

/**
 * المنظّم يفتح غرفة.
 * @param {object} options
 * @param {string} options.game معرّف اللعبة
 * @param {number} options.maxPlayers
 * @param {{name: string, avatar?: string}=} options.host المنظّم كلاعب (المقعد 0) إن كان يلعب من هذا الجهاز
 * @param {number=} options.messagesPerSecond حد رسائل كل لاعب
 * @param {object} options.on { open(code), change(), error(reason), action(player, action), local(message) }
 */
export function hostRoom({ game, maxPlayers, host, messagesPerSecond = 15, on }) {
  const banned = new Set();
  let nextId = 0;

  const room = {
    code: "",
    started: false,
    isSolo: false,
    players: [],
    /** options.keep: اسم الخانة التي تُحفظ فيها الرسالة لإعادتها عند العودة. */
    send(player, message, options = {}) {
      if (!player || player.bot) return;
      if (player.local) return on.local(message);
      if (options.keep) player.kept.set(options.keep, message);
      if (player.online) player.link.send(message, options);
    },
    broadcast(message, options) {
      for (const player of room.players) {
        room.send(player, typeof message === "function" ? message(player) : message, options);
      }
    },
    addBot(name) {
      room.players.push(createPlayer({ id: nextId++, name, bot: true }));
      on.change();
    },
    kick(id) {
      const player = room.players.find((p) => p.id === id);
      if (!player || player.local) return;
      if (!player.bot) {
        banned.add(player.token);
        dismiss(player.link);
      }
      room.players = room.players.filter((p) => p !== player);
      on.change();
    },
    /** بعد انتهاء اللعبة: من غادر أثناءها يفقد مقعده. */
    dropAbsent() {
      room.players = room.players.filter((player) => player.local || player.bot || player.online);
      room.players.forEach((player) => player.kept.clear());
    },
    close() {
      room.players.forEach((player) => player.link && player.online && dismiss(player.link));
      room.players = [];
      connection.close();
    },
  };

  if (host) room.players.push(createPlayer({ id: nextId++, local: true, ...host }));

  /** يعيد اللاعب (جديدًا أو عائدًا لمقعده)، أو نصًا فيه سبب الرفض. */
  function admit(link, message) {
    const token = String(message.tok ?? "").slice(0, TOKEN_LENGTH);
    if (message.v !== PROTOCOL) return "version";
    if (banned.has(token)) return "bye";
    const returning = token && room.players.find((player) => player.token === token);
    if (returning) {
      if (returning.link !== link && returning.online) dismiss(returning.link);
      return Object.assign(returning, { link, online: true });
    }
    if (room.started) return "started";
    if (room.players.length >= maxPlayers) return "full";
    const name = uniqueName(
      cleanText(message.name, NAME_LENGTH) || "?",
      room.players.map((player) => player.name),
    );
    const avatar = isTrustedAvatar(message.av) ? message.av : "";
    const player = createPlayer({ id: nextId++, name, avatar, token, link });
    room.players.push(player);
    return player;
  }

  function accept(link) {
    const allowed = rateLimiter(messagesPerSecond);
    let player = null;
    link.onMessage = (raw) => {
      if (!allowed() || !isObject(raw)) return;
      const message = sanitize(raw);
      if (message.t === "a") {
        if (player?.link === link && isObject(message.a) && room.players.includes(player)) {
          on.action(player, message.a);
        }
        return;
      }
      if (message.t !== "join" || player) return;
      const result = admit(link, message);
      if (typeof result === "string") return dismiss(link, { t: "err", why: result });
      player = result;
      link.send({ t: "ok", v: PROTOCOL, id: player.id, name: player.name });
      player.kept.forEach((kept) => link.send(kept));
      on.change();
    };
    link.onClose = () => {
      if (!player || player.link !== link) return; // عاد باتصال أحدث
      player.online = false;
      if (!room.started) room.players = room.players.filter((p) => p !== player);
      on.change();
    };
  }

  const connection = openConnection(prefixOf(game), {
    open(code) {
      room.code = code;
      on.open(code);
    },
    error: on.error,
    link: accept,
  });
  return room;
}

/** «غرفة» محلية ضد الروبوت بلا إنترنت، بالواجهة نفسها. */
export function soloRoom({ host, bots, on }) {
  const players = [
    createPlayer({ id: 0, local: true, ...host }),
    ...bots.map((name, i) => createPlayer({ id: i + 1, name, bot: true })),
  ];
  const send = (player, message) => {
    if (player?.local) on.local(message);
  };
  return {
    code: "",
    started: true,
    isSolo: true,
    players,
    send,
    broadcast: (message) => send(players[0], typeof message === "function" ? message(players[0]) : message),
    addBot() {},
    kick() {},
    dropAbsent() {},
    close() {},
  };
}

/** اللاعب ينضم برمز. on = { joined(message), message(message), error(reason), closed(reason), retrying(active) } */
export function joinRoom({ game, code, name, avatar = "", on }) {
  const connection = dialConnection(
    prefixOf(game) + normalizeCode(code),
    () => ({ t: "join", v: PROTOCOL, name, tok: deviceToken(), av: avatar }),
    { ...on, message: (message) => on.message(sanitize(message)) },
  );
  return {
    act: (action, options) => connection.send({ t: "a", a: action }, options),
    leave: connection.leave,
    kind: connection.kind,
  };
}
