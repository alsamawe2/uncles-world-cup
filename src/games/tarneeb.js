/* الطرنيب (4 لاعبين، فريقان متقابلان): مزايدة 7–13، صاحب أعلى طلب يحدّد الطرنيب ويبدأ.
   المنظّم يملك الحالة ويرسل لكل لاعب منظره فقط. الورق 0..51، والآص أعلى ورقة. */
import { A } from "../core/app.js";

const { esc } = A,
  t = (k, v) => A.t(k, v);
A.addT({
  "tab.tar": ["الطرنيب", "Tarneeb", "Tarneeb"],
  "home.tar": ["شريكك قبالك، والطلب من 7", "Partners, bids from 7", "En parejas, desde 7"],
  "tar.sub": [
    "طرنيب بشراكة: 4 لاعبين، وكل اثنين متقابلين فريق. المقاعد الناقصة يلعبها الروبوت.",
    "Partnership Tarneeb: 4 players, the two facing each other are a team. Bots fill empty seats.",
    "Tarneeb por parejas: 4 jugadores, los que están enfrente son equipo. Los bots llenan los asientos.",
  ],
  "tar.us": ["نحن", "Us", "Nosotros"],
  "tar.them": ["هم", "Them", "Ellos"],
  "tar.bid": ["دورك: كم لمّة تطلب؟", "Your bid: how many tricks?", "Tu apuesta: ¿cuántas bazas?"],
  "tar.pass": ["باص", "Pass", "Paso"],
  "tar.pick": ["اختر الطرنيب", "Choose trump", "Elige el triunfo"],
  "tar.picking": ["{n} يختار الطرنيب…", "{n} is choosing trump…", "{n} elige el triunfo…"],
  "tar.play": ["دورك: العب ورقة", "Your turn: play a card", "Tu turno: juega una carta"],
  "tar.follow": ["دورك: لازم تلعب {s}", "Your turn: you must follow {s}", "Tu turno: debes seguir {s}"],
  "tar.high": ["الطلب: {n}", "Bid: {n}", "Apuesta: {n}"],
  "tar.tricks": ["اللمّات {a}–{b}", "Tricks {a}–{b}", "Bazas {a}–{b}"],
  "tar.made": [
    "{n} نجح بالطلب {b} وأخذ {w}",
    "{n}'s team made {b} with {w} tricks",
    "El equipo de {n} cumplió {b} con {w} bazas",
  ],
  "tar.failed": [
    "{n} طلب {b} وأخذ {w} فقط",
    "{n}'s team bid {b} but took {w}",
    "El equipo de {n} apostó {b} y logró {w}",
  ],
  "tar.redeal": ["الكل باص: توزيع جديد", "Everyone passed: new deal", "Todos pasaron: nuevo reparto"],
  "tar.won": ["فاز {a} و{b} بالمباراة!", "{a} & {b} win the match!", "¡{a} y {b} ganan la partida!"],
  "tar.last": ["آخر لمّة", "Last trick", "Última baza"],
});
const suit = A.suitOf,
  rk = (c) => {
    const r = A.rankOf(c);
    return r === 1 ? 14 : r;
  },
  SU = () => A.SUIT;
let L = null,
  S = null,
  V = null,
  TB = null,
  bt = 0,
  nt = 0,
  mark = "",
  xp = "";
const clock = A.TurnClock();
const legal = (h, led) => {
  if (led == null) return h;
  const f = h.filter((c) => suit(c) === led);
  return f.length ? f : h;
};
/* الفائز باللمّة حتى الآن (فهرس داخل trick) */
const best = (tr, tp) => {
  let b = 0;
  tr.forEach((x, k) => {
    const a = tr[b].c,
      c = x.c;
    if (suit(c) === suit(a) ? rk(c) > rk(a) : suit(c) === tp) b = k;
  });
  return b;
};

/* ===== المنطق (المنظّم) ===== */
function deal() {
  const d = A.shuf([...Array(52).keys()]);
  S.hands = [0, 1, 2, 3].map(() => d.splice(0, 13));
  S.dealer = (S.dealer + 1) % 4;
  S.turn = (S.dealer + 1) % 4;
  S.phase = "bid";
  S.bids = [null, null, null, null];
  S.high = null;
  S.trump = null;
  S.trick = [];
  S.prev = null;
  S.won = [0, 0];
  S.show = false;
  S.over = null;
  S.gone = [];
  S.void = [{}, {}, {}, {}];
  S.round++;
  say("start", S.turn);
}
const say = (k, who, x) => {
  S.last = Object.assign({ k, who }, x);
  S.seq++;
};
function start(l) {
  const ps = l.h.players;
  S = {
    ids: ps.map((p) => p.id),
    names: ps.map((p) => p.name),
    scores: [0, 0],
    target: A.store.get("tarTarget", 31),
    round: 0,
    dealer: A.rnd(4),
    seq: 0,
  };
  deal();
  push();
}
function act(p, a) {
  if (!S) return;
  const i = S.ids.indexOf(p.id);
  if (a.k === "next" && i === 0 && S.over) {
    if (S.over.match != null) {
      S.scores = [0, 0];
      S.round = 0;
    }
    deal();
    push();
    return;
  }
  if (a.k === "lobby" && i === 0) {
    clearAll();
    S = null;
    L.toLobby();
    return;
  }
  if (i < 0 || S.over || S.show || i !== S.turn) return;
  if (move(i, a)) push();
}
function move(i, a) {
  const h = S.hands[i];
  if (S.phase === "bid" && a.k === "bid") {
    const n = a.n;
    if (n !== 0 && !(Number.isInteger(n) && n >= 7 && n <= 13 && n > (S.high ? S.high.n : 6))) return false;
    S.bids[i] = n;
    if (n) S.high = { who: i, n };
    say("bid", i, { n, snd: "tile" });
    if (n !== 13 && S.bids.some((b) => b === null || (b > 0 && b < S.high.n))) {
      do S.turn = (S.turn + 1) % 4;
      while (S.bids[S.turn] === 0);
      return true;
    }
    if (!S.high) {
      deal();
      say("redeal", S.turn);
      return true;
    }
    S.turn = S.high.who;
    S.phase = "trump";
    return true;
  }
  if (S.phase === "trump" && a.k === "trump") {
    if (![0, 1, 2, 3].includes(a.s)) return false;
    S.trump = a.s;
    S.phase = "play";
    say("trump", i, { s: a.s, snd: "tile" });
    return true;
  }
  if (S.phase === "play" && a.k === "play") {
    const led = S.trick.length ? suit(S.trick[0].c) : null;
    if (!h.includes(a.c) || !legal(h, led).includes(a.c)) return false;
    h.splice(h.indexOf(a.c), 1);
    if (led != null && suit(a.c) !== led) S.void[i][led] = 1;
    S.trick.push({ i, c: a.c });
    S.gone.push(a.c);
    say("play", i, { c: a.c });
    if (S.trick.length < 4) {
      S.turn = (S.turn + 1) % 4;
      return true;
    }
    /* اكتملت اللمّة: تبقى ظاهرة لحظة ثم يبدأ الفائز */
    const w = S.trick[best(S.trick, S.trump)].i;
    S.show = true;
    S.turn = w;
    S.won[w % 2]++;
    clearTimeout(nt);
    nt = setTimeout(
      () => {
        if (S && S.show) {
          collect();
          push();
        }
      },
      A.tarFast ? 0 : 1300,
    );
    return true;
  }
  return false;
}
function collect() {
  S.prev = S.trick;
  S.trick = [];
  S.show = false;
  S.seq++;
  S.last = { k: "take", who: S.turn, snd: "tile" };
  if (S.hands[0].length) return;
  const tm = S.high.who % 2,
    ok = S.won[tm] >= S.high.n,
    o = 1 - tm;
  if (ok) S.scores[tm] += S.won[tm];
  else {
    S.scores[tm] -= S.high.n;
    S.scores[o] += S.won[o];
  }
  const m = S.scores.findIndex((x) => x >= S.target);
  S.over = { ok, who: S.high.who, bid: S.high.n, won: S.won.slice(), match: m < 0 ? null : m };
}

/* ===== الروبوت ===== */
/* تقدير اللمّات لو كان الشكل s هو الطرنيب */
function worth(h, s) {
  const by = [0, 1, 2, 3].map((x) => h.filter((c) => suit(c) === x).map(rk));
  let e = 0;
  const n = by[s].length;
  if (n < 3) return 0;
  if (by[s].includes(14)) e += 1;
  if (by[s].includes(13)) e += 0.9;
  if (by[s].includes(12)) e += n > 3 ? 0.8 : 0.5;
  if (by[s].includes(11) && n > 3) e += 0.4;
  e += Math.max(0, n - 3) * 0.85;
  by.forEach((x, k) => {
    if (k === s) return;
    if (x.includes(14)) e += 0.9;
    if (x.includes(13) && x.length > 1) e += 0.55;
    if (x.includes(12) && x.length > 2) e += 0.2;
    if (!x.length) e += 1;
    else if (x.length === 1) e += 0.45;
  });
  return e;
}
const bestSuit = (h) => [0, 1, 2, 3].map((s) => [worth(h, s), s]).sort((a, b) => b[0] - a[0])[0];
function botAct(i) {
  const h = S.hands[i];
  if (S.phase === "bid") {
    const est = Math.floor(bestSuit(h)[0] + 2.7),
      hi = S.high,
      need = hi ? hi.n + 1 : 7,
      mate = hi && hi.who % 2 === i % 2;
    return { k: "bid", n: need <= 13 && est >= need + (mate ? 1 : 0) ? need : 0 };
  }
  if (S.phase === "trump") return { k: "trump", s: bestSuit(h)[1] };
  return { k: "play", c: pickCard(i) };
}
/* تختار الورقة من يد الروبوت والورق المكشوف فقط (لا تنظر لأوراق غيره) */
function pickCard(i) {
  const h = S.hands[i],
    tp = S.trump,
    tr = S.trick,
    led = tr.length ? suit(tr[0].c) : null,
    L0 = legal(h, led);
  const cost = (c) => rk(c) + (suit(c) === tp ? 20 : 0),
    low = (a) => a.slice().sort((x, y) => cost(x) - cost(y))[0];
  const out = (c) => S.gone.includes(c) || h.includes(c);
  const boss = (c) => {
    for (let b = 0; b < 13; b++) {
      const x = suit(c) * 13 + b;
      if (rk(x) > rk(c) && !out(x)) return false;
    }
    return true;
  };
  const outT = [...Array(13).keys()].filter((b) => !out(tp * 13 + b)).length,
    mine = S.high.who % 2 === i % 2,
    foes = [(i + 1) % 4, (i + 3) % 4];
  if (!tr.length) {
    const T = h.filter((c) => suit(c) === tp),
      N = h.filter((c) => suit(c) !== tp);
    if (mine && T.length && outT && !foes.every((f) => S.void[f][tp])) {
      const m = T.filter(boss);
      if (m.length) return m.sort((a, b) => rk(b) - rk(a))[0];
      if (T.length >= 4) return low(T);
    }
    const m = N.filter((c) => boss(c) && !(outT && foes.some((f) => S.void[f][suit(c)] && !S.void[f][tp])));
    if (m.length) return m.sort((a, b) => rk(b) - rk(a))[0];
    if (!N.length) return low(T);
    const cnt = (c) => N.filter((x) => suit(x) === suit(c)).length;
    return N.slice().sort((a, b) => cnt(b) - cnt(a) || rk(a) - rk(b))[0];
  }
  const bi = best(tr, tp),
    bc = tr[bi].c,
    mate = tr[bi].i % 2 === i % 2,
    last = tr.length === 3;
  const beats = L0.filter((c) => best([...tr, { i, c }], tp) === tr.length);
  if (mate && (last || suit(bc) === tp || boss(bc))) return low(L0);
  if (!beats.length) return low(L0);
  if (last) return low(beats);
  if (suit(beats[0]) === led) {
    const m = beats.filter(boss);
    if (m.length) return m[0];
    return tr.length === 1 || mate ? low(L0) : beats.sort((a, b) => rk(b) - rk(a))[0];
  }
  return mate ? low(L0) : low(beats); // قطع بأصغر طرنيب
}
const isBot = (i) => {
  const p = L.h && L.h.players.find((q) => q.id === S.ids[i]);
  return !!(p && p.bot);
};
const clearAll = () => {
  clearTimeout(bt);
  clearTimeout(nt);
  clock.stop();
};
function push() {
  if (!S || !L.h) return;
  clearTimeout(bt);
  const off = L.h.players.filter((q) => !q.on).map((q) => S.ids.indexOf(q.id)),
    live = !S.over && !S.show;
  if (live && isBot(S.turn))
    bt = setTimeout(
      () => {
        if (
          S &&
          !S.over &&
          !S.show &&
          isBot(S.turn) &&
          move(
            S.turn,
            S.phase === "play" && A.botSlip()
              ? { k: "play", c: A.pick(legal(S.hands[S.turn], S.trick.length ? suit(S.trick[0].c) : null)) }
              : botAct(S.turn),
          )
        )
          push();
      },
      600 + A.rnd(600),
    );
  if (live && !L.solo && !isBot(S.turn))
    clock.set(
      [S.round, S.seq, S.turn, off.includes(S.turn)].join(),
      off.includes(S.turn) ? 8000 : 30000,
      () => {
        if (S && !S.over && !S.show && move(S.turn, botAct(S.turn))) push();
      },
    );
  else clock.stop();
  L.h.all((p) => {
    const i = S.ids.indexOf(p.id);
    return {
      t: "v",
      v: {
        ids: S.ids,
        me: i,
        names: S.names,
        hand: i >= 0 ? S.hands[i] : [],
        counts: S.hands.map((h) => h.length),
        phase: S.phase,
        turn: S.turn,
        dealer: S.dealer,
        bids: S.bids,
        high: S.high,
        trump: S.trump,
        trick: S.trick,
        prev: S.prev,
        show: S.show,
        won: S.won,
        scores: S.scores,
        target: S.target,
        round: S.round,
        last: S.last,
        seq: S.seq,
        off,
        left: clock.view(),
        over: S.over,
      },
    };
  });
}

/* ===== الرسم ===== */
const sIco = (s) => `<span class="su${A.redSuit(s) ? " r" : ""}">${SU()[s] || ""}</span>`;
const sorted = (h) =>
  h.slice().sort((a, b) => [0, 1, 3, 2].indexOf(suit(a)) - [0, 1, 3, 2].indexOf(suit(b)) || rk(b) - rk(a));
function render() {
  const v = V;
  if (!v || !Array.isArray(v.names) || v.names.length !== 4) return;
  const me = v.me < 0 ? 0 : v.me,
    us = me % 2,
    my = v.turn === v.me && !v.over && !v.show,
    led = v.trick.length ? suit(v.trick[0].c) : null,
    ok = my && v.phase === "play" ? legal(v.hand, led) : [];
  const P = ["b", "r", "t", "l"],
    pos = (i) => P[(i - me + 4) % 4],
    win = v.show ? v.trick[best(v.trick, v.trump)].i : -1;
  const info = `<span class="tscore"><b class="ta">${esc(t("tar.us"))} ${+v.scores[us]}</b><b class="tz">${esc(t("tar.them"))} ${+v.scores[1 - us]}</b><small>/ ${+v.target}</small></span>
      <span>${v.high ? `${esc(t("tar.high", { n: v.high.n }))} ${v.trump != null ? sIco(v.trump) : ""} · ` : ""}${esc(t("tar.tricks", { a: +v.won[us], b: +v.won[1 - us] }))}</span>`;
  const center =
    v.phase === "play" || v.over
      ? `<div class="trick">${v.trick.map((x) => A.cardHtml(x.c, `c${pos(x.i)}${x.i === win ? " win" : ""}`, (!v.show && v.last && v.last.c === x.c) || (v.show && x === v.trick[3]) ? "data-new" : "")).join("")}${v.trump != null && !v.trick.length ? `<div class="ttr">${sIco(v.trump)}</div>` : ""}</div>`
      : `<p class="tmsg" dir="auto">${esc(v.last && v.last.k === "redeal" ? t("tar.redeal") : v.phase === "trump" ? t(my ? "tar.pick" : "tar.picking", { n: v.names[v.turn] }) : v.high ? t("tar.high", { n: v.high.n }) : "")}</p>`;
  let bar = "";
  if (my && v.phase === "bid")
    bar = `<p class="ttip">${esc(t("tar.bid"))}</p><div class="tbids">${[7, 8, 9, 10, 11, 12, 13].map((n) => `<button class="chip" data-b="${n}"${v.high && n <= v.high.n ? " disabled" : ""}>${n}</button>`).join("")}<button class="main alt" data-b="0">${esc(t("tar.pass"))}</button></div>`;
  else if (my && v.phase === "trump")
    bar = `<p class="ttip">${esc(t("tar.pick"))}</p><div class="tbids">${[0, 1, 2, 3].map((s) => `<button class="chip big" data-s="${s}" aria-label="${["spades", "hearts", "diamonds", "clubs"][s]}">${sIco(s)}</button>`).join("")}</div>`;
  else if (!v.over)
    bar = `<p class="ttip${my ? " my" : ""}">${my ? (led != null && ok.length < v.hand.length ? esc(t("tar.follow", { s: "\u0001" })).replace("\u0001", sIco(led)) : esc(t("tar.play"))) : esc(t("dom.waitFor", { n: v.names[v.turn] }))}</p>`;
  let over = "";
  if (v.over) {
    const o = v.over,
      tm = o.who % 2,
      n = v.names[o.who];
    over = `<h2>${esc(o.match != null ? t("tar.won", { a: v.names[o.match], b: v.names[o.match + 2] }) : t(o.ok ? "tar.made" : "tar.failed", { n, b: o.bid, w: +o.won[tm] }))}</h2>
        ${o.match != null ? `<p>${esc(t(o.ok ? "tar.made" : "tar.failed", { n, b: o.bid, w: +o.won[tm] }))}</p>` : ""}
        <div class="tfin"><div><small>${esc(t("tar.us"))}</small><b>${+v.scores[us]}</b></div><div><small>${esc(t("tar.them"))}</small><b>${+v.scores[1 - us]}</b></div></div><p class="xp">${esc(xp)}</p>
        ${v.me === 0 ? `<div class="row"><button class="main" data-d="next">${esc(t(o.match != null ? "dom.newMatch" : "dom.nextRound"))}</button><button class="main alt" data-d="lobby">${esc(t("net.toLobby"))}</button></div>` : `<p class="note">${esc(t("net.waitHost"))}</p>`}`;
  }
  TB.draw(v, {
    info,
    center,
    bar,
    over,
    team: (i) => (i % 2 === us ? 0 : 1),
    badge: (i) =>
      v.phase === "bid" || v.phase === "trump"
        ? v.bids[i] === 0
          ? esc(t("tar.pass"))
          : v.bids[i]
            ? +v.bids[i]
            : ""
        : v.high && v.high.who === i
          ? `${+v.high.n} ${v.trump != null ? sIco(v.trump) : ""}`
          : "",
    hand: A.handHtml(sorted(v.hand), (c) =>
      A.cardHtml(
        c,
        my && v.phase === "play" ? (ok.includes(c) ? "ok" : "no") : "",
        `data-c="${c}" role="button" tabindex="0"`,
      ),
    ),
  });
}
function onMsg(m) {
  if (m.t === "em") {
    TB.say(m.id, m.e);
    return;
  }
  if (m.t !== "v") return;
  V = m.v;
  const k = V.over ? V.round + ":" + V.seq : "";
  let fin = false;
  if (k && k !== mark && V.me >= 0) {
    const o = V.over,
      tm = V.me % 2,
      w = o.match != null ? o.match === tm : (o.who % 2 === tm) === !!o.ok;
    xp = A.Stats.add("tar", { win: w, solo: L.solo, kaboot: o.won[tm] === 13 });
    fin = w;
  }
  mark = k || mark;
  render();
  if (k && fin) TB.win();
}
A.initTarneeb = function () {
  L = A.Lobby({
    lvl: true,
    id: "tar",
    box: "tar",
    min: 4,
    max: 4,
    fill: true,
    solo: [3],
    soloDef: 3,
    start,
    action: act,
    msg: onMsg,
    stop: () => {
      clearAll();
      S = null;
      V = null;
      mark = "";
      TB.reset();
    },
    change: () => push(),
    lang: () => render(),
    opts: () =>
      `<label class="mrow"><span>${esc(t("dom.target"))}</span><select id="tarT">${[31, 41, 61].map((x) => `<option${x === A.store.get("tarTarget", 31) ? " selected" : ""}>${x}</option>`).join("")}</select></label>`,
    soloOpts: true,
    optChange: (e) => {
      if (e.target.id === "tarT") A.store.set("tarTarget", +e.target.value);
    },
  });
  TB = A.Table(L);
  TB.redraw = render;
  L.play.addEventListener("click", (e) => {
    const v = V;
    if (!v) return;
    const c = e.target.closest(".khand .kc"),
      b = e.target.closest("button");
    if (c) {
      if (v.turn === v.me && v.phase === "play" && !v.show && c.classList.contains("ok"))
        L.send({ k: "play", c: +c.dataset.c });
      return;
    }
    if (!b || b.disabled) return;
    if (b.dataset.b != null) L.send({ k: "bid", n: +b.dataset.b });
    else if (b.dataset.s != null) L.send({ k: "trump", s: +b.dataset.s });
    else if (b.dataset.d) L.send({ k: b.dataset.d });
  });
  A.backHooks.tar = () => L.back();
  A.tar = {
    state: () => S,
    best,
    legal,
    bot: () => botAct(S.turn),
    move: (a) => move(S.turn, a),
    collect,
    deal,
    init: (n) => {
      S = { ids: [0, 1, 2, 3], names: n, scores: [0, 0], target: 31, round: 0, dealer: 0, seq: 0 };
      deal();
      return S;
    },
    drop: () => {
      clearAll();
      S = null;
    },
  }; // للاختبار
};
