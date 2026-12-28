/* التركس (4 لاعبين، كل واحد لنفسه): ممالك، وصاحب المملكة يختار من خمس ألعاب:
   شيخ الكبة −75، البنات −25، الديناري −10، اللطوش −15، والتركس +200/150/100/50.
   المنظّم يملك الحالة ويرسل لكل لاعب منظره فقط. الورق 0..51، والآص أعلى ورقة. */
import { A } from "../core/app.js";

const { esc } = A,
  t = (k, v) => A.t(k, v);
A.addT({
  "tab.trx": ["التركس", "Trix", "Trix"],
  "home.trx": ["ممالك وخمس ألعاب بلعبة", "Kingdoms, five games in one", "Reinos, cinco juegos en uno"],
  "trx.sub": [
    "تركس: 4 لاعبين وكل واحد لنفسه. المقاعد الناقصة يلعبها الروبوت.",
    "Trix: 4 players, everyone for themselves. Bots fill empty seats.",
    "Trix: 4 jugadores, cada uno por su cuenta. Los bots llenan los asientos.",
  ],
  "trx.len": ["طول المباراة", "Match length", "Duración"],
  "trx.deals": ["{n} جولات", "{n} deals", "{n} rondas"],
  "trx.full": ["كاملة: 20 جولة", "Full: 20 deals", "Completa: 20 rondas"],
  "trx.g0": ["شيخ الكبة", "King of Hearts", "Rey de corazones"],
  "trx.g1": ["البنات", "Queens", "Reinas"],
  "trx.g2": ["الديناري", "Diamonds", "Diamantes"],
  "trx.g3": ["اللطوش", "Tricks", "Bazas"],
  "trx.g4": ["التركس", "Trix", "Trix"],
  "trx.i0": ["لا تاخذه: −75", "Avoid it: −75", "Evítalo: −75"],
  "trx.i1": ["كل بنت −25", "−25 each", "−25 cada una"],
  "trx.i2": ["كل ورقة −10", "−10 each", "−10 cada uno"],
  "trx.i3": ["كل لمّة −15", "−15 each", "−15 cada una"],
  "trx.i4": ["أول واحد يخلص +200", "First out +200", "El primero +200"],
  "trx.pick": ["مملكتك: اختر اللعبة", "Your kingdom: choose the game", "Tu reino: elige el juego"],
  "trx.picking": ["مملكة {n}: يختار اللعبة…", "{n}'s kingdom: choosing…", "Reino de {n}: eligiendo…"],
  "trx.kingdom": ["مملكة {n} · {a}/{b}", "{n}'s kingdom · {a}/{b}", "Reino de {n} · {a}/{b}"],
  "trx.noHearts": ["ما تگدر تبدي بالكبة هسه", "You can't lead hearts now", "No puedes salir con corazones"],
  "trx.noMove": ["ما عندك ورقة تنلعب: باص", "No playable card: pass", "Sin carta jugable: paso"],
  "trx.done": ["انتهت لعبة {g}", "{g}: deal over", "{g}: fin de la ronda"],
  "trx.won": ["{n} فاز بالمباراة!", "{n} wins the match!", "¡{n} gana la partida!"],
});
const suit = A.suitOf,
  rk = (c) => {
    const r = A.rankOf(c);
    return r === 1 ? 14 : r;
  },
  KH = 25,
  PRIZE = [200, 150, 100, 50];
const penal = (g, c) =>
  g === 0 ? (c === KH ? 75 : 0) : g === 1 ? (rk(c) === 12 ? 25 : 0) : g === 2 ? (suit(c) === 2 ? 10 : 0) : 0;
const TOTAL = [75, 100, 130, 195];
let L = null,
  S = null,
  V = null,
  TB = null,
  bt = 0,
  nt = 0,
  mark = "",
  xp = "";
const clock = A.TurnClock();
const top = (tr) => {
  let b = 0;
  tr.forEach((x, k) => {
    if (suit(x.c) === suit(tr[b].c) && rk(x.c) > rk(tr[b].c)) b = k;
  });
  return b;
};
/* الأوراق المسموحة. في التركس: الولد يفتح الشكل، وبعده الأقرب صعودًا أو نزولًا */
function legal(h, g, tr, board) {
  if (g === 4)
    return h.filter((c) => {
      const b = board[suit(c)],
        r = rk(c);
      return b ? r === b[0] - 1 || r === b[1] + 1 : r === 11;
    });
  if (tr.length) {
    const f = h.filter((c) => suit(c) === suit(tr[0].c));
    return f.length ? f : h;
  }
  if (g === 0) {
    const f = h.filter((c) => suit(c) !== 1);
    return f.length ? f : h;
  }
  return h;
}

/* ===== المنطق (المنظّم) ===== */
const say = (k, who, x) => {
  S.last = Object.assign({ k, who }, x);
  S.seq++;
};
function deal() {
  const d = A.shuf([...Array(52).keys()]);
  S.hands = [0, 1, 2, 3].map(() => d.splice(0, 13));
  if (S.king < 0) S.king = S.hands.findIndex((h) => h.includes(19)); // سبعة الكبة تبدأ أول مملكة
  S.turn = S.king;
  S.game = null;
  S.phase = "pick";
  S.trick = [];
  S.board = [null, null, null, null];
  S.show = false;
  S.over = null;
  S.pts = [0, 0, 0, 0];
  S.fin = [];
  S.gone = [];
  S.void = [{}, {}, {}, {}];
  S.round++;
  say("start", S.turn);
}
const fresh = () => {
  S.scores = [0, 0, 0, 0];
  S.king = -1;
  S.used = [[], [], [], []];
  S.round = 0;
};
function start(l) {
  const ps = l.h.players;
  S = { ids: ps.map((p) => p.id), names: ps.map((p) => p.name), per: A.store.get("trxLen", 2), seq: 0 };
  fresh();
  deal();
  push();
}
function act(p, a) {
  if (!S) return;
  const i = S.ids.indexOf(p.id);
  if (a.k === "next" && i === 0 && S.over) {
    if (S.over.match) fresh();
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
  if (i < 0 || S.over || S.show || i !== S.turn || a.k === "pass") return; // الباص تلقائي فقط
  if (move(i, a)) push();
}
const stuck = () => S.phase === "play" && S.game === 4 && !legal(S.hands[S.turn], 4, null, S.board).length;
const nextIn = () => {
  do S.turn = (S.turn + 1) % 4;
  while (!S.hands[S.turn].length);
};
function move(i, a) {
  const h = S.hands[i],
    g = S.game;
  if (S.phase === "pick") {
    if (a.k !== "pick" || ![0, 1, 2, 3, 4].includes(a.g) || S.used[i].includes(a.g)) return false;
    S.game = a.g;
    S.used[i].push(a.g);
    S.phase = "play";
    say("pick", i, { g: a.g, snd: "tile" });
    return true;
  }
  if (a.k === "pass") {
    if (!stuck()) return false;
    say("pass", i, { snd: "pop" });
    nextIn();
    return true;
  }
  if (a.k !== "play" || !h.includes(a.c) || !legal(h, g, S.trick, S.board).includes(a.c)) return false;
  h.splice(h.indexOf(a.c), 1);
  S.gone.push(a.c);
  say("play", i, { c: a.c });
  if (g === 4) {
    const s = suit(a.c),
      r = rk(a.c),
      b = S.board[s];
    S.board[s] = b ? [Math.min(b[0], r), Math.max(b[1], r)] : [r, r];
    if (!h.length) {
      S.pts[i] = PRIZE[S.fin.length];
      S.fin.push(i);
    }
    if (S.fin.length === 3) {
      const l = S.hands.findIndex((x) => x.length);
      S.pts[l] = PRIZE[3];
      S.fin.push(l);
      end();
      return true;
    }
    nextIn();
    return true;
  }
  if (S.trick.length && suit(a.c) !== suit(S.trick[0].c)) S.void[i][suit(S.trick[0].c)] = 1;
  S.trick.push({ i, c: a.c });
  if (S.trick.length < 4) {
    S.turn = (S.turn + 1) % 4;
    return true;
  }
  const w = S.trick[top(S.trick)].i;
  S.show = true;
  S.turn = w;
  S.pts[w] -= g === 3 ? 15 : S.trick.reduce((s, x) => s + penal(g, x.c), 0);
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
function collect() {
  S.trick = [];
  S.show = false;
  S.seq++;
  S.last = { k: "take", who: S.turn, snd: "tile" };
  /* تنتهي اللعبة مبكرًا إذا طلعت كل أوراق العقوبة */
  if (!S.hands[0].length || S.pts.reduce((a, b) => a + b, 0) === -TOTAL[S.game]) end();
}
function end() {
  S.pts.forEach((p, i) => (S.scores[i] += p));
  const k = S.king;
  if (S.used[k].length >= S.per) S.king = (k + 1) % 4;
  const m = S.used.every((u) => u.length >= S.per);
  S.over = { g: S.game, pts: S.pts.slice(), match: m };
}

/* ===== الروبوت (يرى يده والورق المكشوف فقط) ===== */
function pickGame(i) {
  const h = S.hands[i],
    by = [0, 1, 2, 3].map((s) => h.filter((c) => suit(c) === s).map(rk));
  const risk = by.map(
    (x) => x.reduce((s, r) => s + Math.max(0, r - 8), 0) / 6 - x.filter((r) => r < 6).length * 0.35,
  ); // لمّات متوقعة تقريبًا
  const tr = Math.max(
      0.5,
      risk.reduce((a, b) => a + Math.max(0, b), 0),
    ),
    low = (s) => by[s].filter((r) => r < 9).length,
    hi = (s) => by[s].filter((r) => r > 11).length;
  const v = [
    -(by[1].includes(13) ? 60 - low(1) * 11 : by[1].includes(14) ? 32 - low(1) * 6 : 10),
    -[0, 1, 2, 3].reduce(
      (s, k) => s + (by[k].includes(12) ? 22 - low(k) * 5 : hi(k) ? 12 - low(k) * 3 : 1),
      0,
    ),
    -(hi(2) * 26 + by[2].length * 3 - low(2) * 8 + 8),
    -tr * 15,
    by.reduce(
      (s, x) =>
        s +
        (x.includes(11) ? 22 : 0) +
        x.reduce(
          (q, r) => q + (r === 14 || r === 2 ? -13 : r === 13 || r === 3 ? -7 : r === 10 || r === 12 ? 7 : 0),
          0,
        ),
      125,
    ) - 125,
  ];
  /* مقارنة بمتوسط كل لعبة: نختار الأفضل نسبيًا لليد */
  const avg = [-19, -25, -32, -49, 0];
  return [0, 1, 2, 3, 4]
    .filter((g) => !S.used[i].includes(g))
    .sort((a, b) => v[b] - avg[b] - (v[a] - avg[a]))[0];
}
function botAct(i) {
  if (S.phase === "pick") return { k: "pick", g: pickGame(i) };
  if (stuck()) return { k: "pass" };
  return { k: "play", c: pickCard(i) };
}
function pickCard(i) {
  const h = S.hands[i],
    g = S.game,
    tr = S.trick,
    ok = legal(h, g, tr, S.board);
  if (g === 4) {
    /* نفتح ما يخدم يدنا، ونؤخر ما يخدم غيرنا */
    const val = (c) => {
      const r = rk(c),
        s = suit(c),
        far = h.filter((x) => suit(x) === s && x !== c && (r === 11 || (r < 11 ? rk(x) < r : rk(x) > r)));
      return (
        far.reduce((q, x) => q + 1 + Math.abs(rk(x) - 11) * 0.45, 0) -
        (r === 14 || r === 2 ? 0 : far.length ? 0 : 1.6)
      );
    };
    return ok.slice().sort((a, b) => val(b) - val(a))[0];
  }
  const danger = (c) =>
    penal(g, c) * 3 +
    (g === 0 && suit(c) === 1 && rk(c) === 14 && !S.gone.includes(KH) ? 60 : 0) +
    (g === 1 && rk(c) > 12 && !S.gone.includes(suit(c) * 13 + 11) ? 40 : 0) +
    (g === 2 && suit(c) === 2 ? rk(c) : 0) +
    rk(c);
  const left = (s) => 13 - S.gone.filter((c) => suit(c) === s).length - h.filter((c) => suit(c) === s).length;
  if (!tr.length) {
    /* البدء: أصغر ورقة بشكل لا يزال عند الآخرين منه */
    const cost = (c) => {
      const s = suit(c),
        above = [...Array(13).keys()].filter((b) => {
          const x = s * 13 + b;
          return rk(x) > rk(c) && !S.gone.includes(x) && !h.includes(x);
        }).length;
      return (
        (above ? 0 : left(s) ? 14 : 20) -
        above * 1.5 +
        rk(c) * 0.5 +
        penal(g, c) * 0.6 +
        (g === 2 && s === 2 ? 8 : 0) +
        (g === 1 && !S.gone.includes(s * 13 + 11) && rk(c) > 12 ? 12 : 0)
      );
    };
    return ok.slice().sort((a, b) => cost(a) - cost(b))[0];
  }
  const led = suit(tr[0].c),
    b = tr[top(tr)].c;
  if (suit(ok[0]) !== led) return ok.slice().sort((x, y) => danger(y) - danger(x))[0]; // فرصة للتخلص من الأخطر
  const under = ok.filter((c) => rk(c) < rk(b)),
    over = ok.filter((c) => rk(c) > rk(b));
  if (under.length) return under.sort((x, y) => penal(g, y) - penal(g, x) || rk(y) - rk(x))[0];
  const safe = over.filter((c) => !penal(g, c)),
    pool = safe.length ? safe : over;
  return pool.sort((x, y) => (tr.length === 3 ? rk(y) - rk(x) : rk(x) - rk(y)))[0];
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
function botPlay() {
  const i = S.turn;
  if (S.phase === "play" && !stuck() && A.botSlip())
    return move(i, { k: "play", c: A.pick(legal(S.hands[i], S.game, S.trick, S.board)) });
  return move(i, botAct(i));
}
function push() {
  if (!S || !L.h) return;
  clearTimeout(bt);
  const off = L.h.players.filter((q) => !q.on).map((q) => S.ids.indexOf(q.id)),
    live = !S.over && !S.show,
    st = live && stuck();
  if (st)
    bt = setTimeout(
      () => {
        if (S && !S.over && stuck() && move(S.turn, { k: "pass" })) push();
      },
      A.tarFast ? 0 : 950,
    );
  else if (live && isBot(S.turn))
    bt = setTimeout(
      () => {
        if (S && !S.over && !S.show && isBot(S.turn) && botPlay()) push();
      },
      600 + A.rnd(600),
    );
  if (live && !st && !L.solo && !isBot(S.turn))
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
        king: S.king,
        used: S.used,
        game: S.game,
        per: S.per,
        trick: S.trick,
        board: S.board,
        show: S.show,
        pts: S.pts,
        fin: S.fin,
        scores: S.scores,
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
const ICO = ["♚", "♛", "♦", "✋", "♞"].map((x) => x + "\uFE0E");
const sorted = (h) =>
  h.slice().sort((a, b) => [0, 1, 3, 2].indexOf(suit(a)) - [0, 1, 3, 2].indexOf(suit(b)) || rk(b) - rk(a));
const idOf = (s, r) => s * 13 + (r === 14 ? 0 : r - 1);
function boardHtml(v) {
  return `<div class="tboard">${[0, 1, 3, 2]
    .map((s) => {
      const b = v.board[s];
      if (!Array.isArray(b))
        return `<div class="tcol"><span class="kc sm empty${A.redSuit(s) ? " r" : ""}"><u>${A.SUIT[s]}</u></span></div>`;
      const lo = Math.max(2, +b[0]),
        hi = Math.min(14, +b[1]);
      let h = "";
      /* شاشة قصيرة: طرفا السلسلة والولد فقط (وهي ما يحتاجه اللاعب ليقرر) */
      for (let r = hi; r >= lo; r--) {
        if (innerHeight < 740 && r !== hi && r !== lo && r !== 11) continue;
        const c = idOf(s, r);
        h += `<span class="tc">${A.cardHtml(c, "sm" + (r === 11 ? " jj" : ""), v.last && v.last.c === c ? "data-new" : "")}</span>`;
      }
      return `<div class="tcol">${h}</div>`;
    })
    .join("")}</div>`;
}
function render() {
  const v = V;
  if (!v || !Array.isArray(v.names) || v.names.length !== 4) return;
  const me = v.me < 0 ? 0 : v.me,
    my = v.turn === v.me && !v.over && !v.show,
    g = v.game,
    ok = my && v.phase === "play" ? legal(v.hand, g, v.trick, v.board) : [];
  const P = ["b", "r", "t", "l"],
    pos = (i) => P[(i - me + 4) % 4],
    win = v.show ? v.trick[top(v.trick)].i : -1;
  const info = `<span>${g != null ? `<b>${ICO[g] || ""} ${esc(t("trx.g" + +g))}</b> <small>${esc(t("trx.i" + +g))}</small>` : ""}</span><span>${v.over ? "" : esc(t("trx.kingdom", { n: v.names[v.king], a: +v.round, b: v.per * 4 }))}</span>`;
  const center =
    v.phase === "pick"
      ? `<p class="tmsg" dir="auto">${esc(t(my ? "trx.pick" : "trx.picking", { n: v.names[v.turn] }))}</p>`
      : g === 4
        ? boardHtml(v)
        : `<div class="trick">${v.trick.map((x) => A.cardHtml(x.c, `c${pos(x.i)}${x.i === win ? " win" : ""}`, (!v.show && v.last && v.last.c === x.c) || (v.show && x === v.trick[3]) ? "data-new" : "")).join("")}</div>`;
  let bar = "";
  if (my && v.phase === "pick")
    bar = `<p class="ttip my">${esc(t("trx.pick"))}</p><div class="tgames">${[0, 1, 2, 3, 4].map((k) => `<button data-g="${k}"${v.used[v.me].includes(k) ? " disabled" : ""}><i class="${k === 0 || k === 2 ? "r" : ""}">${ICO[k]}</i><b>${esc(t("trx.g" + k))}</b><small>${esc(t("trx.i" + k))}</small></button>`).join("")}</div>`;
  else if (!v.over) {
    const led = v.trick.length ? suit(v.trick[0].c) : null;
    const tip = !my
      ? t("dom.waitFor", { n: v.names[v.turn] })
      : !ok.length
        ? t("trx.noMove")
        : led != null && ok.length < v.hand.length
          ? null
          : g === 0 && led == null && ok.length < v.hand.length
            ? t("trx.noHearts")
            : t("tar.play");
    bar = `<p class="ttip${my ? " my" : ""}">${tip === null ? esc(t("tar.follow", { s: "\u0001" })).replace("\u0001", `<span class="su${A.redSuit(led) ? " r" : ""}">${A.SUIT[led]}</span>`) : esc(tip)}</p>`;
  }
  let over = "";
  if (v.over) {
    const o = v.over,
      rows = v.names.map((n, i) => [n, +o.pts[i], +v.scores[i], i]).sort((a, b) => b[2] - a[2]);
    over = `<h2>${esc(o.match ? t("trx.won", { n: rows[0][0] }) : t("trx.done", { g: t("trx.g" + +o.g) }))}</h2>
        <table class="ksc">${rows.map(([n, p, s, i]) => `<tr${i === v.me ? ' class="me"' : ""}><td dir="auto">${esc(n)}</td><td dir="ltr">${p > 0 ? "+" : ""}${p}</td><td dir="ltr"><b>${s}</b></td></tr>`).join("")}</table>${o.match ? `<p class="xp">${esc(xp)}</p>` : ""}
        ${v.me === 0 ? `<div class="row"><button class="main" data-d="next">${esc(t(o.match ? "dom.newMatch" : "dom.nextRound"))}</button><button class="main alt" data-d="lobby">${esc(t("net.toLobby"))}</button></div>` : `<p class="note">${esc(t("net.waitHost"))}</p>`}`;
  }
  TB.draw(v, {
    info,
    center,
    bar,
    over,
    score: (i) => +v.scores[i],
    badge: (i) =>
      v.over || v.phase === "pick"
        ? ""
        : v.last && v.last.k === "pass" && v.last.who === i
          ? esc(t("tar.pass"))
          : v.fin.includes(i)
            ? "#" + (v.fin.indexOf(i) + 1)
            : v.pts[i]
              ? `<bdi dir="ltr">${+v.pts[i]}</bdi>`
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
  /* الخبرة للمباراة كلها، لا لكل جولة */
  const k = V.over && V.over.match ? V.round + ":" + V.seq : "",
    w = !!k && V.me >= 0 && V.scores[V.me] === Math.max(...V.scores),
    fin = k && k !== mark;
  if (fin && V.me >= 0) xp = A.Stats.add("trx", { win: w, solo: L.solo });
  mark = k || mark;
  render();
  if (fin && w) TB.win();
}
A.initTrix = function () {
  L = A.Lobby({
    id: "trx",
    box: "trx",
    min: 4,
    max: 4,
    fill: true,
    lvl: true,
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
      `<label class="mrow"><span>${esc(t("trx.len"))}</span><select id="trxLen">${[1, 2, 3, 5].map((x) => `<option value="${x}"${x === A.store.get("trxLen", 2) ? " selected" : ""}>${esc(x === 5 ? t("trx.full") : t("trx.deals", { n: x * 4 }))}</option>`).join("")}</select></label>`,
    soloOpts: true,
    optChange: (e) => {
      if (e.target.id === "trxLen") A.store.set("trxLen", +e.target.value);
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
    if (b.dataset.g != null) L.send({ k: "pick", g: +b.dataset.g });
    else if (b.dataset.d) L.send({ k: b.dataset.d });
  });
  A.backHooks.trx = () => L.back();
  A.trx = {
    state: () => S,
    legal,
    stuck,
    bot: () => botAct(S.turn),
    move: (a) => move(S.turn, a),
    collect,
    deal,
    push: () => push(),
    init: (n, per) => {
      S = { ids: [0, 1, 2, 3], names: n, per, seq: 0 };
      fresh();
      deal();
      return S;
    },
    drop: () => {
      clearAll();
      S = null;
    },
  }; // للاختبار
};
