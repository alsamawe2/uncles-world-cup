/* الدومينو أونلاين (2–4 لاعبين) — المنظّم يملك الحالة ويرسل لكل لاعب منظره فقط */
import { A } from "../core/app.js";

const { $, esc } = A,
  t = (k, v) => A.t(k, v);
let L = null,
  S = null,
  V = null,
  sel = null,
  TB = null,
  mark = "",
  xp = "";
const clock = A.TurnClock();
const pip = (x) => x[0] + x[1];
const sum = (h) => h.reduce((a, x) => a + pip(x), 0);
const fits = (x, c) =>
  !c.length
    ? ["L"]
    : [...(x.includes(c[0][0]) ? ["L"] : []), ...(x.includes(c[c.length - 1][1]) ? ["R"] : [])];
const canPlay = (h, c) => h.some((x) => fits(x, c).length);

/* ===== المنطق (عند المنظّم) ===== */
function newRound() {
  const all = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) all.push([a, b]);
  A.shuf(all);
  S.hands = S.ids.map(() => all.splice(0, 7));
  S.stock = S.n === 4 ? [] : all;
  S.chain = [];
  S.passes = 0;
  S.over = null;
  S.round++;
  if (S.round === 1 || S.lastWin == null) {
    /* أول جولة: يبدأ صاحب أعلى دبل، وإلا صاحب أعلى حجر */
    let best = -1,
      who = 0;
    S.hands.forEach((h, i) =>
      h.forEach((x) => {
        const v = (x[0] === x[1] ? 100 : 0) + pip(x);
        if (v > best) {
          best = v;
          who = i;
        }
      }),
    );
    S.turn = who;
  } else S.turn = S.lastWin;
  S.last = { k: "start", who: S.turn };
  S.seq++;
}
function start(l) {
  const ps = l.h.players;
  S = {
    ids: ps.map((p) => p.id),
    names: ps.map((p) => p.name),
    n: ps.length,
    scores: ps.map(() => 0),
    target: A.store.get("domTarget", 101),
    round: 0,
    lastWin: null,
    seq: 0,
  };
  newRound();
  push();
}
function endRound(win, reason) {
  const pts = S.hands.reduce((a, h, i) => (i === win ? a : a + sum(h)), 0);
  if (win != null) {
    S.scores[win] += pts;
    S.lastWin = win;
  }
  S.over = { win, pts, reason, match: win != null && S.scores[win] >= S.target };
}
function next() {
  S.turn = (S.turn + 1) % S.n;
}
function act(p, a) {
  if (!S) return;
  const i = S.ids.indexOf(p.id);
  if (a.k === "next" && i === 0 && S.over) {
    if (S.over.match) {
      S.scores = S.scores.map(() => 0);
      S.lastWin = null;
      S.round = 0;
    }
    newRound();
    push();
    return;
  }
  if (a.k === "lobby" && i === 0) {
    S = null;
    L.toLobby();
    return;
  }
  if (i < 0 || S.over || i !== S.turn) return;
  move(i, a);
  push();
}
function move(i, a) {
  const h = S.hands[i],
    c = S.chain;
  if (a.k === "play") {
    const x = Array.isArray(a.t) && h.find((y) => y[0] === a.t[0] && y[1] === a.t[1]);
    if (!x) return;
    const f = fits(x, c),
      side = f.includes(a.side) ? a.side : f[0];
    if (!side) return;
    h.splice(h.indexOf(x), 1);
    if (!c.length) c.push([x[0], x[1]]);
    else if (side === "L") c.unshift(x[1] === c[0][0] ? [x[0], x[1]] : [x[1], x[0]]);
    else c.push(x[0] === c[c.length - 1][1] ? [x[0], x[1]] : [x[1], x[0]]);
    S.passes = 0;
    S.last = { k: "play", who: i, t: x, snd: "tile" };
    S.seq++;
    if (!h.length) {
      endRound(i, "out");
      return;
    }
    next();
  } else if (a.k === "draw") {
    if (canPlay(h, c) || !S.stock.length) return;
    h.push(S.stock.pop());
    S.last = { k: "draw", who: i, snd: "tile" };
    S.seq++;
  } else if (a.k === "pass") {
    if (canPlay(h, c) || S.stock.length) return;
    S.passes++;
    S.last = { k: "pass", who: i, snd: "pop" };
    S.seq++;
    if (S.passes >= S.n) {
      /* انسداد: يفوز صاحب أقل مجموع نقاط (تعادل = لا فائز) */
      const s = S.hands.map(sum),
        m = Math.min(...s),
        w = s.filter((v) => v === m).length === 1 ? s.indexOf(m) : null;
      endRound(w, "block");
      return;
    }
    next();
  }
}
/* عند نفاد وقت الدور أو انقطاع اللاعب: أول حجر مناسب، وإلا سحب، وإلا تمرير */
function autoMove(i) {
  const h = S.hands[i],
    x = h.find((y) => fits(y, S.chain).length);
  if (x) move(i, { k: "play", t: x, side: fits(x, S.chain)[0] });
  else if (S.stock.length) {
    while (S.stock.length && !canPlay(h, S.chain)) h.push(S.stock.pop());
    S.last = { k: "draw", who: i, snd: "tile" };
    S.seq++;
  } else move(i, { k: "pass" });
}
/* الروبوت: يلعب أثقل حجر مناسب (الدبل أولًا عند التساوي) ويختار الطرف الذي يُبقي له لعبًا، وإلا يسحب أو يمرّر */
let bt = 0;
const isBot = (i) => {
  const p = L.h && L.h.players.find((q) => q.id === S.ids[i]);
  return !!(p && p.bot);
};
function botMove(i) {
  const h = S.hands[i],
    c = S.chain;
  const opts = [];
  h.forEach((x) => fits(x, c).forEach((side) => opts.push({ x, side })));
  if (!opts.length) {
    move(i, S.stock.length ? { k: "draw" } : { k: "pass" });
    return;
  }
  const score = ({ x, side }) => {
    const rest = h.filter((y) => y !== x);
    let L2 = c.length ? c[0][0] : x[0],
      R2 = c.length ? c[c.length - 1][1] : x[1];
    if (c.length) {
      if (side === "L") L2 = x[1] === L2 ? x[0] : x[1];
      else R2 = x[0] === R2 ? x[1] : x[0];
    }
    const keep = rest.filter((y) => y.includes(L2) || y.includes(R2)).length;
    return pip(x) * 2 + (x[0] === x[1] ? 3 : 0) + keep * 2 + Math.random();
  };
  opts.sort((a, b) => score(b) - score(a));
  move(i, { k: "play", t: opts[0].x, side: opts[0].side });
}
function botTurn() {
  clearTimeout(bt);
  if (!S || S.over || !isBot(S.turn)) return;
  bt = setTimeout(
    () => {
      if (S && !S.over && isBot(S.turn)) {
        if (A.botSlip()) autoMove(S.turn);
        else botMove(S.turn);
        push();
      }
    },
    800 + A.rnd(700),
  );
}
function push() {
  if (!S || !L.h) return;
  botTurn();
  const off = L.h.players.filter((q) => !q.on).map((q) => S.ids.indexOf(q.id)),
    gone = off.includes(S.turn);
  if (S.over || L.solo || isBot(S.turn)) clock.stop();
  else
    clock.set([S.round, S.seq, S.turn, gone].join(), gone ? 8000 : 30000, () => {
      if (S && !S.over) {
        autoMove(S.turn);
        push();
      }
    });
  L.h.all((p) => {
    const i = S.ids.indexOf(p.id);
    return {
      t: "v",
      v: {
        ids: S.ids,
        seq: S.seq,
        left: clock.view(),
        me: i,
        names: S.names,
        counts: S.hands.map((h) => h.length),
        hand: i >= 0 ? S.hands[i] : [],
        chain: S.chain,
        stock: S.stock.length,
        turn: S.turn,
        scores: S.scores,
        target: S.target,
        last: S.last,
        round: S.round,
        off,
        over: S.over ? Object.assign({}, S.over, { hands: S.hands }) : null,
      },
    };
  });
}

/* ===== الرسم ===== */
const DOTS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const half = (v) =>
  `<i class="dh">${[...Array(9)].map((_, k) => `<b${(DOTS[v] || []).includes(k) ? ' class="on"' : ""}></b>`).join("")}</i>`;
const tile = (x, cls = "", attr = "") => `<span class="dt ${cls}" ${attr}>${half(x[0])}${half(x[1])}</span>`;
/* السلسلة تلتف على شكل ثعبان: k = ضلع الحجر، وتُصغَّر حتى تسع الطاولة */
function snake(c, W, H) {
  for (let k = 26; k >= 9; k--) {
    const out = [];
    let x = 0,
      y = 0,
      d = 1,
      turn = 0;
    const lim = Math.floor(W / k);
    c.forEach((t0) => {
      const dbl = t0[0] === t0[1],
        w = dbl ? 1 : 2;
      if (!turn && x + w > lim - 1) turn = 2;
      if (turn) {
        // حجران عموديان عند الطرف ينقلاننا للسطر التالي
        out.push({ t: t0, x: d > 0 ? x : lim - x - 1, y: turn === 2 ? y - 0.5 : y + 1.5, v: 1 });
        if (!--turn) {
          y += 3;
          d = -d;
          x = lim - x;
        }
        return;
      }
      out.push({
        t: d > 0 ? t0 : [t0[1], t0[0]],
        x: d > 0 ? x : lim - x - w,
        y: dbl ? y - 1 : y - 0.5,
        v: dbl ? 1 : 0,
      });
      x += w;
    });
    const X0 = Math.min(...out.map((o) => o.x)),
      X1 = Math.max(...out.map((o) => o.x + (o.v ? 1 : 2))),
      Y0 = Math.min(...out.map((o) => o.y)),
      Y1 = Math.max(...out.map((o) => o.y + (o.v ? 2 : 1)));
    if ((Y1 - Y0) * k <= H || k === 9)
      return { k, out, ox: (W - (X1 - X0) * k) / 2 - X0 * k, oy: (H - (Y1 - Y0) * k) / 2 - Y0 * k };
  }
}
function chainHtml(v, box, f) {
  const c = v.chain,
    W = box.clientWidth - 8,
    H = box.clientHeight - 8;
  if (!c.length) return `<p class="tmsg" dir="auto">${esc(t("dom.empty"))}</p>`;
  const s = snake(c, W, H),
    l = v.last && v.last.k === "play" ? v.last.t : null;
  return s.out
    .map((o, i) => {
      const side = i === 0 && f.includes("L") ? "L" : i === c.length - 1 && f.includes("R") ? "R" : "",
        nw =
          l &&
          (i === 0 || i === c.length - 1) &&
          c[i].includes(l[0]) &&
          c[i].includes(l[1]) &&
          (l[0] !== l[1] || c[i][0] === c[i][1]);
      return tile(
        o.t,
        (o.v ? "v " : "") + (side ? "end" : ""),
        `style="--k:${s.k}px;left:${s.ox + o.x * s.k + 4}px;top:${s.oy + o.y * s.k + 4}px"${side ? ` data-side="${side}" role="button" tabindex="0"` : ""}${nw ? " data-new" : ""}`,
      );
    })
    .join("");
}
function lastLine(v) {
  const l = v.last;
  if (!l) return "";
  const n = v.names[l.who];
  if (l.k === "play") return t("dom.played", { n, a: +l.t[0], b: +l.t[1] });
  if (l.k === "draw") return t("dom.drew", { n });
  if (l.k === "pass") return t("dom.passed", { n });
  return t("dom.starts", { n });
}
function render() {
  const v = V;
  if (!v || !Array.isArray(v.chain)) return;
  const my = v.turn === v.me && !v.over,
    c = v.chain,
    can = my && v.hand.some((x) => fits(x, c).length);
  if (sel && !v.hand.some((x) => x[0] === sel[0] && x[1] === sel[1])) sel = null;
  const f = my && sel && c.length ? fits(sel, c) : [],
    ends = c.length ? [+c[0][0], +c[c.length - 1][1]] : null;
  let over = "",
    bar = "";
  if (v.over) {
    const o = v.over,
      w = o.win;
    over = `<h2>${esc(w == null ? t("dom.blockTie") : o.match ? t("dom.matchWin", { n: v.names[w] }) : t("dom.roundWin", { n: v.names[w], p: o.pts }))}</h2>
        <p>${esc(t(o.reason === "block" ? "dom.blocked" : "dom.out"))}</p>
        <div class="dhands">${o.hands.map((hh, i) => `<div><b dir="auto">${esc(v.names[i])}</b> <small>${+v.scores[i]}</small> <span dir="ltr">${hh.map((x) => tile(x, "sm")).join("")}</span></div>`).join("")}</div><p class="xp">${esc(xp)}</p>
        ${v.me === 0 ? `<div class="row"><button class="main" data-d="next">${esc(t(o.match ? "dom.newMatch" : "dom.nextRound"))}</button><button class="main alt" data-d="lobby">${esc(t("net.toLobby"))}</button></div>` : `<p class="note">${esc(t("net.waitHost"))}</p>`}`;
  } else {
    bar = `<p class="ttip${my ? " my" : ""}">${esc(my ? t(f.length === 2 ? "dom.pickSide" : "dom.yourTurn") : lastLine(v) + " · " + t("dom.waitFor", { n: v.names[v.turn] }))}</p>
        ${f.length === 2 ? `<div class="row" dir="ltr"><button class="dend" data-side="L">◀ ${ends[0]}</button><button class="dend" data-side="R">${ends[1]} ▶</button></div>` : ""}
        ${my && !can ? `<div class="row">${v.stock ? `<button class="main" data-d="draw">${esc(t("dom.draw"))}</button>` : `<button class="main" data-d="pass">${esc(t("dom.pass"))}</button>`}</div>` : ""}`;
  }
  TB.draw(v, {
    info: `<span>${esc(t("dom.round", { n: v.round }))} · ${esc(t("dom.to", { n: v.target }))}</span>${v.names.length < 4 ? `<span class="kdeck">${esc(t("dom.stock", { n: v.stock }))}</span>` : ""}`,
    center: `<div class="dboard"></div>`,
    after: (x) => {
      const b = x.firstElementChild;
      b.innerHTML = chainHtml(v, b, f);
    },
    bar,
    over,
    score: (i) => +v.scores[i],
    hand: `<div class="dhand" dir="ltr">${v.hand
      .map((x) => {
        const ok = my && fits(x, c).length,
          on = sel && sel[0] === x[0] && sel[1] === x[1];
        return tile(
          x,
          "v " + (ok ? "ok" : my ? "no" : "") + (on ? " sel" : ""),
          `data-t="${+x[0]}-${+x[1]}" role="button" tabindex="0"`,
        );
      })
      .join("")}</div>`,
  });
  /* الشريط قد يغيّر ارتفاع الطاولة: نعيد حساب السلسلة على المقاس النهائي */
  const bx = L.play.querySelector(".dboard");
  if (bx && c.length && bx.clientHeight !== render.h) {
    render.h = bx.clientHeight;
    bx.innerHTML = chainHtml(v, bx, f);
  }
}
function click(e) {
  const v = V;
  if (!v) return;
  const tl = e.target.closest(".dhand .dt"),
    b = e.target.closest("button,[data-side]");
  if (tl) {
    if (v.turn !== v.me || v.over) return;
    const x = tl.dataset.t.split("-").map(Number),
      f = fits(x, v.chain);
    if (!f.length) return;
    if (f.length === 1 || !v.chain.length || v.chain[0][0] === v.chain[v.chain.length - 1][1]) {
      sel = null;
      L.send({ k: "play", t: x, side: f[0] });
      return;
    }
    sel = sel && sel[0] === x[0] && sel[1] === x[1] ? null : x;
    render();
    return;
  }
  if (!b) return;
  if (b.dataset.side && sel) {
    const x = sel;
    sel = null;
    L.send({ k: "play", t: x, side: b.dataset.side });
    return;
  }
  const d = b.dataset.d;
  if (d) L.send({ k: d });
}
function onMsg(m) {
  if (m.t === "em") {
    TB.say(m.id, m.e);
    return;
  }
  if (m.t !== "v") return;
  V = m.v;
  const k = V.over ? V.round + ":" + V.seq : "",
    w = !!k && V.over.win === V.me,
    fin = k && k !== mark;
  if (fin && V.me >= 0) xp = A.Stats.add("dom", { win: w, solo: L.solo });
  mark = k || mark;
  render();
  if (fin && w) TB.win();
}
A.initDomino = function () {
  L = A.Lobby({
    lvl: true,
    id: "dom",
    box: "dom",
    min: 2,
    max: 4,
    solo: [1, 2, 3],
    soloDef: 3,
    start: (l) => start(l),
    action: (p, a) => act(p, a),
    msg: onMsg,
    stop: () => {
      clearTimeout(bt);
      clock.stop();
      S = null;
      V = null;
      sel = null;
      mark = "";
      TB.reset();
    },
    change: () => push(),
    lang: () => render(),
    opts: () =>
      `<label class="mrow"><span>${esc(t("dom.target"))}</span><select id="domT">${[51, 101, 151, 201].map((x) => `<option${x === A.store.get("domTarget", 101) ? " selected" : ""}>${x}</option>`).join("")}</select></label>`,
    optChange: (e) => {
      if (e.target.id === "domT") A.store.set("domTarget", +e.target.value);
    },
  });
  TB = A.Table(L);
  TB.redraw = render;
  A.domSnake = snake;
  L.play.addEventListener("click", click);
  A.backHooks.dom = () => L.back();
};
