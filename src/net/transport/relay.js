/* المسار البديل: حين تمنع الشبكة الاتصال المباشر (شائع في إنترنت الموبايل) تمر الرسائل مشفّرة
   عبر قنوات Supabase Realtime. البث لا يُخزَّن، ولكل لاعب قناة عشوائية ومفتاح خاص.

   التعارف: اللاعب يطرق «باب» الغرفة بمعرّف قناته ومفتاحه العام ← المنظّم يدخل القناة ويرد بمفتاحه. */
import { SUPABASE_KEY, SUPABASE_URL } from "../../core/config.js";
import { isLocalDev } from "../../core/platform.js";
import { randomHex } from "../../core/random.js";
import { createKeyPair, createSecureChannel } from "./crypto.js";

const PING_MS = 10000;
const SILENCE_MS = 26000; // بلا أي رسالة طوال هذه المدة = انقطع الطرف الثاني
const KNOCK_MS = 1500;
const KNOCKS = 4;
const VOLATILE_MS = 200; // مواقع اللاعبين: آخر قيمة فقط، 5 مرات في الثانية
const VOLATILE_PER_SEAT_MS = 40; // المنظّم يتباطأ مع كثرة المقاعد (حد الخطة المجانية 100 رسالة/ث للمشروع كله)

const doorTopic = (id) => `room:${id}`;
const seatTopic = (id, seat) => `room:${id}:${seat}`;

async function connect() {
  const { RealtimeClient } = await import("@supabase/realtime-js");
  /* للاختبار المحلي فقط: ?relay=ws://… يوجّه إلى خادم بث على الجهاز نفسه */
  const local = isLocalDev && new URLSearchParams(location.search).get("relay");
  return new RealtimeClient(local || `${SUPABASE_URL}/realtime/v1`, { params: { apikey: SUPABASE_KEY } });
}

const channelOf = (client, topic) =>
  client.channel(topic, { config: { broadcast: { self: false, ack: false } } });

const emit = (channel, event, payload) => channel.send({ type: "broadcast", event, payload });

/** قناة لاعب واحد بعد الاتفاق على المفتاح، بالواجهة المشتركة نفسها. */
function wrap(channel, secure, { dispose, volatileGap = () => VOLATILE_MS }) {
  let open = true;
  let lastHeard = Date.now();
  let lastVolatile = 0;
  let pendingVolatile = null;
  let volatileTimer = 0;
  /* التشفير غير متزامن: نحافظ على ترتيب الرسائل بسلسلة وعود لكل اتجاه */
  let outbox = Promise.resolve();
  let inbox = Promise.resolve();

  const transmit = (message) => {
    outbox = outbox.then(async () => {
      if (open) emit(channel, "m", await secure.seal(message));
    });
    return outbox;
  };

  const link = {
    kind: "relay",
    onMessage: () => {},
    onClose: () => {},
    isOpen: () => open,
    send(message, { volatile = false } = {}) {
      if (!open) return;
      if (!volatile) return void transmit(message);
      pendingVolatile = message;
      if (volatileTimer) return;
      const wait = Math.max(0, lastVolatile + volatileGap() - Date.now());
      volatileTimer = setTimeout(() => {
        volatileTimer = 0;
        lastVolatile = Date.now();
        transmit(pendingVolatile);
      }, wait);
    },
    close() {
      if (!open) return;
      transmit({ t: "$close" }).finally(() => shut(false));
    },
  };

  const shut = (notify = true) => {
    if (!open) return;
    open = false;
    clearInterval(pulse);
    clearTimeout(volatileTimer);
    dispose();
    if (notify) link.onClose();
  };

  const pulse = setInterval(() => {
    if (Date.now() - lastHeard > SILENCE_MS) shut();
    else transmit({ t: "$ping" });
  }, PING_MS);

  channel.on("broadcast", { event: "m" }, ({ payload }) => {
    inbox = inbox.then(async () => {
      try {
        const message = await secure.open(payload);
        lastHeard = Date.now();
        if (message.t === "$close") shut();
        else if (message.t !== "$ping" && open) link.onMessage(message);
      } catch {
        /* رسالة لا تخص هذا المفتاح أو معادة: تُهمل */
      }
    });
  });

  return link;
}

/** المنظّم: ينتظر عند باب الغرفة. on = { ready(), link(link), error() } */
export async function listen(id, on) {
  const client = await connect();
  const seats = new Set();
  let closed = false;
  let ready = false;

  async function welcome({ seat, key }) {
    if (closed || seats.has(seat) || !/^[0-9a-f]{32}$/.test(seat)) return;
    seats.add(seat);
    try {
      const own = await createKeyPair();
      const secure = await createSecureChannel(own, String(key), seatTopic(id, seat), true);
      const channel = channelOf(client, seatTopic(id, seat));
      const link = wrap(channel, secure, {
        volatileGap: () => Math.max(VOLATILE_MS, seats.size * VOLATILE_PER_SEAT_MS),
        dispose() {
          seats.delete(seat);
          client.removeChannel(channel);
        },
      });
      let greeted = false; // القناة تعيد الاشتراك بنفسها بعد كل انقطاع قصير
      channel.subscribe((status) => {
        if (status !== "SUBSCRIBED" || greeted) return;
        greeted = true;
        emit(channel, "welcome", { key: own.publicKey });
        on.link(link);
      });
    } catch {
      seats.delete(seat); // مفتاح غير صالح: طارق عابث
    }
  }

  const door = channelOf(client, doorTopic(id));
  door.on("broadcast", { event: "knock" }, ({ payload }) => welcome(payload ?? {}));
  door.subscribe((status) => {
    if (closed) return;
    if (status === "SUBSCRIBED" && !ready) {
      ready = true;
      on.ready();
    } else if (!ready && status !== "SUBSCRIBED") on.error();
  });

  return {
    wake: () => {}, // عميل Realtime يعيد الاتصال بنفسه
    close() {
      closed = true;
      setTimeout(() => client.disconnect(), 400); // مهلة لوصول رسائل الإغلاق
    },
  };
}

/** اللاعب: يطرق الباب وينتظر الرد. on = { open(link), fail(reason) } */
export async function dial(id, on) {
  const client = await connect();
  const own = await createKeyPair();
  const seat = randomHex(16);
  const topic = seatTopic(id, seat);
  const channel = channelOf(client, topic);
  const door = channelOf(client, doorTopic(id));
  let settled = false;
  let timer = 0;

  const fail = (reason) => {
    if (settled) return;
    settled = true;
    clearInterval(timer);
    client.disconnect();
    on.fail(reason);
  };

  channel.on("broadcast", { event: "welcome" }, async ({ payload }) => {
    if (settled) return;
    settled = true;
    clearInterval(timer);
    client.removeChannel(door);
    const secure = await createSecureChannel(own, String(payload.key), topic, false);
    on.open(wrap(channel, secure, { dispose: () => setTimeout(() => client.disconnect(), 200) }));
  });

  const knock = () => {
    let left = KNOCKS;
    const once = () => {
      if (left-- > 0) emit(door, "knock", { seat, key: own.publicKey });
      else fail("missing");
    };
    once();
    timer = setInterval(once, KNOCK_MS);
  };

  channel.subscribe((status) => {
    if (settled) return;
    if (status !== "SUBSCRIBED") return fail("network");
    door.subscribe((doorStatus) => {
      if (settled) return;
      if (doorStatus === "SUBSCRIBED") knock();
      else fail("network");
    });
  });
  return { cancel: () => fail("cancelled") };
}
