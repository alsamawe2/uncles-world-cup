/* الاتصال بالغرفة فوق المسارين: المباشر أولًا، والبديل المشفّر إن تعذّر أو تأخر.
   اللاعب يعود لمقعده تلقائيًا إن انقطع الإنترنت أو قُفلت الشاشة. */
import { PROTOCOL } from "../core/config.js";
import { keepAwake } from "../core/platform.js";
import { newCode } from "./codes.js";
import * as relay from "./transport/relay.js";
import * as direct from "./transport/webrtc.js";

const HEAD_START_MS = 3500; // ينطلق المسار البديل مع المباشر بعد هذه المهلة، والأسبق يفوز
const HOST_WAIT_MS = 5000;
const JOIN_MS = 16000;
const MAX_CODE_ATTEMPTS = 5;
const RETRY_MS = [1000, 2000, 3000, 5000, 5000, 8000, 8000, 10000, 10000, 10000];

/** يستدعي fn عند عودة الشبكة أو الرجوع إلى التطبيق. */
function onWake(fn) {
  const handler = () => {
    if (!document.hidden) fn();
  };
  addEventListener("online", handler);
  document.addEventListener("visibilitychange", handler);
  return () => {
    removeEventListener("online", handler);
    document.removeEventListener("visibilitychange", handler);
  };
}

/** المنظّم: يفتح الغرفة على المسارين برمز واحد. on = { open(code), link(link), error(reason) } */
export function openConnection(prefix, on) {
  const listeners = [];
  let code = newCode();
  let attempts = 0;
  let opened = false;
  let closed = false;
  let directDown = false;
  let relayState = "idle"; // idle | starting | ready | failed

  const stopWaking = onWake(() => listeners.forEach((listener) => listener.wake()));

  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(slowTimer);
    stopWaking();
    if (opened) keepAwake(false, "room");
    listeners.forEach((listener) => listener.close());
  };

  const settle = () => {
    if (opened || closed) return;
    if (!directDown || relayState === "ready") {
      opened = true;
      clearTimeout(slowTimer);
      keepAwake(true, "room"); // الشاشة تبقى مضاءة ما دامت الغرفة مفتوحة
      on.open(code);
    } else if (relayState === "failed") {
      close();
      on.error("network");
    }
  };

  const track = async (starting, onFailure) => {
    try {
      const listener = await starting;
      if (closed) listener.close();
      else listeners.push(listener);
    } catch {
      onFailure(); // تعذّر تحميل المكتبة
    }
  };

  function startRelay() {
    if (relayState !== "idle" || closed) return;
    relayState = "starting";
    const failed = () => {
      relayState = "failed";
      if (directDown) settle();
    };
    const ready = () => {
      relayState = "ready";
      if (directDown) settle();
    };
    track(relay.listen(prefix + code, { ready, link: on.link, error: failed }), failed);
  }

  function startDirect() {
    const failed = () => {
      directDown = true;
      startRelay();
      if (relayState !== "starting") settle();
    };
    track(
      direct.listen(prefix + code, {
        ready() {
          directDown = false;
          settle();
          startRelay();
        },
        link: on.link,
        taken() {
          /* البديل انطلق بالرمز نفسه: لا نغيّره، ونكتفي بالبديل */
          if (++attempts > MAX_CODE_ATTEMPTS || opened || relayState !== "idle") return failed();
          code = newCode();
          startDirect();
        },
        error: failed,
      }),
      failed,
    );
    return failed;
  }

  const slowTimer = setTimeout(startDirect(), HOST_WAIT_MS);
  return { close };
}

/** يفتح أول مسار ينجح. on = { open(link), fail(reason) } */
function openLink(id, relayFirst, on) {
  const transports = { direct, relay };
  const started = new Set();
  const handles = [];
  const reasons = [];
  let done = false;

  const finish = () => {
    done = true;
    clearTimeout(headStart);
    clearTimeout(deadline);
    handles.forEach((handle) => handle.cancel());
  };

  const start = (kind) => {
    if (done || started.has(kind)) return;
    started.add(kind);
    const fail = (reason) => {
      if (done) return;
      reasons.push(reason);
      start("relay");
      start("direct");
      if (reasons.length < started.size) return;
      finish();
      on.fail(reasons.includes("missing") ? "missing" : "network");
    };
    transports[kind]
      .dial(id, {
        open(link) {
          if (done) return link.close();
          finish();
          on.open(link);
        },
        fail,
      })
      .then(
        (handle) => (done ? handle.cancel() : handles.push(handle)),
        () => fail("network"),
      );
  };

  const headStart = setTimeout(() => {
    start("relay");
    start("direct");
  }, HEAD_START_MS);
  const deadline = setTimeout(() => {
    finish();
    on.fail(reasons.includes("missing") ? "missing" : "network");
  }, JOIN_MS);
  start(relayFirst ? "relay" : "direct");
  return { cancel: finish };
}

/**
 * اللاعب. hello() رسالة الانضمام (تُرسل مع كل عودة).
 * on = { joined(message), message(message), error(reason), closed(reason), retrying(active) }
 */
export function dialConnection(id, hello, on) {
  let link = null;
  let attempt = null;
  let joined = false;
  let ended = false;
  let retries = 0;
  let timer = 0;
  let relayFirst = false;

  const dropLink = () => {
    clearTimeout(timer);
    attempt?.cancel();
    attempt = null;
    if (!link) return;
    link.onClose = link.onMessage = () => {};
    link.close();
    link = null;
  };

  const end = () => {
    if (ended) return false;
    ended = true;
    stopWaking();
    dropLink();
    if (joined) {
      keepAwake(false, "room");
      on.retrying(false);
    }
    return true;
  };

  const lost = (reason) => {
    if (ended) return;
    if (!joined) {
      if (end()) on.error(reason);
      return;
    }
    dropLink();
    if (retries >= RETRY_MS.length) {
      if (end()) on.closed("network");
      return;
    }
    on.retrying(true);
    timer = setTimeout(connect, RETRY_MS[retries++]);
  };

  function receive(message) {
    if (!message || typeof message !== "object") return;
    if (message.t === "err") {
      if (end()) on.error(message.why);
    } else if (message.t === "bye") {
      if (end()) on.closed("bye");
    } else if (message.t === "ok") {
      clearTimeout(timer);
      if (message.v !== PROTOCOL) {
        if (end()) on.error("version");
        return;
      }
      retries = 0;
      if (joined) on.retrying(false);
      joined = true;
      keepAwake(true, "room");
      on.joined(message);
    } else if (joined) on.message(message);
  }

  function connect() {
    dropLink();
    attempt = openLink(id, relayFirst, {
      open(opened) {
        attempt = null;
        link = opened;
        relayFirst = link.kind === "relay"; // عند العودة نبدأ بالمسار الذي نجح
        link.onMessage = receive;
        link.onClose = () => lost("network");
        timer = setTimeout(() => lost("network"), JOIN_MS);
        link.send(hello());
      },
      fail: lost,
    });
  }

  const stopWaking = onWake(() => {
    if (ended || !joined || link || attempt) return;
    retries = 0;
    connect();
  });

  connect();
  return {
    send: (message, options) => link?.send(message, options),
    leave: end,
    kind: () => link?.kind,
  };
}
