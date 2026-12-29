/* خادم Supabase Realtime وهمي بالذاكرة: قنوات البث وتغييرات الجداول، بقدر ما يستعمله التطبيق */

/** إطار البث الثنائي: النوع 3، ثم أطوال الحقول، ثم الحقول، ثم المحتوى JSON. */
function parseBroadcast(bytes) {
  const lengths = [...bytes.subarray(1, 6)];
  let offset = 7;
  const [joinRef, ref, topic, event] = lengths.map((length) => {
    offset += length;
    return bytes.toString("utf8", offset - length, offset);
  });
  const payload = JSON.parse(bytes.toString("utf8", offset));
  return { joinRef, ref, topic, event: "broadcast", payload: { type: "broadcast", event, payload } };
}

function parse(message) {
  if (typeof message !== "string") return parseBroadcast(Buffer.from(message));
  const [joinRef, ref, topic, event, payload] = JSON.parse(message);
  return { joinRef, ref, topic, event, payload };
}

const userOf = (token) => {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url")).sub;
  } catch {
    return null; // المفتاح العام: لاعب بلا حساب
  }
};

export class Realtime {
  #sockets = new Map(); // المقبس ← Map(الموضوع ← {joinRef, user, changes})
  /** كل رسائل البث كما مرّت، ليتأكد الاختبار أنها مشفّرة. */
  broadcasts = [];

  attach(socket) {
    const topics = new Map();
    this.#sockets.set(socket, topics);
    socket.onClose(() => this.#sockets.delete(socket));
    socket.onMessage((raw) => {
      const { joinRef, ref, topic, event, payload } = parse(raw);
      const reply = (response = {}) =>
        socket.send(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "ok", response }]));
      if (event === "heartbeat") reply();
      else if (event === "phx_leave") {
        topics.delete(topic);
        reply();
      } else if (event === "phx_join") {
        const changes = (payload.config.postgres_changes ?? []).map((change, id) => ({
          ...change,
          id: id + 1,
        }));
        topics.set(topic, { joinRef, changes, user: userOf(payload.access_token ?? "") });
        reply({ postgres_changes: changes });
      } else if (event === "broadcast" && topics.has(topic)) {
        this.broadcasts.push(payload);
        this.#publish(socket, topic, payload);
      }
    });
  }

  #publish(sender, topic, payload) {
    for (const [socket, topics] of this.#sockets) {
      if (socket !== sender && topics.has(topic)) {
        socket.send(JSON.stringify([null, null, topic, "broadcast", payload]));
      }
    }
  }

  /** تغيّر صف بجدول: يصل لمن يحق له رؤيته ويستمع له. */
  change(table, type, record, isVisibleTo) {
    const columns = Object.keys(record).map((name) => ({ name, type: "text" }));
    const data = {
      schema: "public",
      table,
      type,
      record,
      columns,
      commit_timestamp: new Date().toISOString(),
      errors: null,
    };
    for (const [socket, topics] of this.#sockets) {
      for (const [topic, { user, changes }] of topics) {
        const ids = changes
          .filter((change) => change.table === table && ["*", type].includes(change.event))
          .map(({ id }) => id);
        if (ids.length && isVisibleTo(user)) {
          socket.send(JSON.stringify([null, null, topic, "postgres_changes", { ids, data }]));
        }
      }
    }
  }
}
