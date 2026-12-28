/* المسار الأول: اتصال مباشر بين الأجهزة (WebRTC). خادم PeerJS العام يعرّف الجهازين ببعضهما فقط. */
import { isLocalDev } from "../../core/platform.js";

const ICE_SERVERS = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
const MAX_RECONNECT_MS = 15000;

function peerOptions() {
  const options = { debug: 0, config: { iceServers: ICE_SERVERS } };
  /* للاختبار المحلي فقط: ?peerhost=&peerport= يوجّهان إلى خادم وسيط على الجهاز نفسه */
  const query = new URLSearchParams(isLocalDev ? location.search : "");
  if (query.get("peerhost")) {
    Object.assign(options, {
      host: query.get("peerhost"),
      port: Number(query.get("peerport")),
      path: "/",
      secure: false,
    });
  }
  return options;
}

/** يلفّ اتصال PeerJS بالواجهة المشتركة: { kind, isOpen, send, close, onMessage, onClose }. */
function wrap(connection) {
  let closed = false;
  const link = {
    kind: "direct",
    onMessage: () => {},
    onClose: () => {},
    isOpen: () => connection.open,
    send(message) {
      if (connection.open) connection.send(message);
    },
    close: () => connection.close(),
  };
  const closeOnce = () => {
    if (closed) return;
    closed = true;
    link.onClose();
  };
  connection.on("data", (message) => link.onMessage(message));
  connection.on("close", closeOnce);
  connection.on("error", closeOnce);
  return link;
}

/**
 * المنظّم: يحجز المعرّف وينتظر اللاعبين.
 * on = { ready(), link(link), taken(), error() }
 */
export async function listen(id, on) {
  const { Peer } = await import("peerjs");
  const peer = new Peer(id, peerOptions());
  let ready = false;
  let closed = false;
  let attempts = 0;
  let timer = 0;

  /* انقطاع خادم التعارف لا يؤثر على اللاعبين المتصلين: نعيد التسجيل بالرمز نفسه بمهل متزايدة */
  const reconnect = () => {
    clearTimeout(timer);
    if (closed || !ready) return;
    timer = setTimeout(
      () => {
        if (closed || peer.destroyed || !peer.disconnected) return;
        peer.reconnect();
        reconnect();
      },
      Math.min(MAX_RECONNECT_MS, 1500 * ++attempts),
    );
  };

  peer.on("open", () => {
    attempts = 0;
    clearTimeout(timer);
    if (ready) return;
    ready = true;
    on.ready();
  });
  peer.on("disconnected", reconnect);
  peer.on("connection", (connection) => {
    const link = wrap(connection);
    connection.on("open", () => on.link(link));
  });
  peer.on("error", (error) => {
    if (closed || ready) return; // بعد الفتح: أخطاء خادم التعارف لا تُغلق الغرفة
    if (error.type !== "unavailable-id") return on.error();
    peer.destroy();
    on.taken();
  });

  return {
    wake() {
      if (!ready || !peer.disconnected) return;
      attempts = 0;
      reconnect();
    },
    close() {
      closed = true;
      clearTimeout(timer);
      peer.destroy();
    },
  };
}

/**
 * اللاعب: يتصل بمعرّف المنظّم.
 * on = { open(link), fail(reason) } والسبب "missing" إن لم يكن المعرّف مسجّلًا، أو "network".
 */
export async function dial(id, on) {
  const { Peer } = await import("peerjs");
  const peer = new Peer(peerOptions());
  let settled = false;
  const fail = (reason) => {
    if (settled) return;
    settled = true;
    peer.destroy();
    on.fail(reason);
  };
  peer.on("error", (error) => fail(error.type === "peer-unavailable" ? "missing" : "network"));
  peer.on("open", () => {
    if (settled) return;
    const connection = peer.connect(id, { reliable: true });
    const link = wrap(connection);
    const close = link.close;
    link.close = () => {
      close();
      peer.destroy();
    };
    connection.on("open", () => {
      if (settled) return link.close();
      settled = true;
      on.open(link);
    });
    connection.on("close", () => fail("network"));
  });
  return { cancel: () => fail("cancelled") };
}
