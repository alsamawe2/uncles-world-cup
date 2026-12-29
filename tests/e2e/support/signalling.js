/* خادم تعارف PeerJS وهمي بالذاكرة: يمرّر عروض WebRTC بين الأجهزة، والاتصال نفسه حقيقي بين المتصفحات */
export class Signalling {
  #peers = new Map(); // المعرّف ← المقبس
  /** true: يمنع تبادل العناوين فيفشل الاتصال المباشر كما في شبكات الموبايل. */
  blocksDirect = false;
  isDown = false;

  attach(socket) {
    const id = new URL(socket.url()).searchParams.get("id");
    const send = (message) => socket.send(JSON.stringify(message));
    if (this.isDown) return socket.close({ code: 1011 });
    if (this.#peers.has(id)) {
      send({ type: "ID-TAKEN", payload: { msg: "ID is taken" } });
      return socket.close();
    }
    this.#peers.set(id, socket);
    socket.onMessage((text) => this.#forward(id, JSON.parse(text)));
    socket.onClose(() => this.#peers.delete(id));
    send({ type: "OPEN" });
  }

  #forward(src, { type, dst, payload }) {
    if (type === "HEARTBEAT") return;
    if (type === "CANDIDATE" && this.blocksDirect) return;
    const target = this.#peers.get(dst);
    if (target) target.send(JSON.stringify({ type, src, dst, payload }));
    else if (type === "OFFER")
      this.#peers.get(src).send(JSON.stringify({ type: "EXPIRE", src: dst, dst: src }));
  }

  /** يقطع اتصال الأجهزة بخادم التعارف (الاتصال بين اللاعبين يبقى). */
  dropAll() {
    for (const socket of this.#peers.values()) socket.close({ code: 1012 });
    this.#peers.clear();
  }

  get peerCount() {
    return this.#peers.size;
  }
}
