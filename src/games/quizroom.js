/* غرفة المسابقة (1–12 لاعبًا): نفس السؤال على كل الأجهزة، وكل لاعب يجيب من جهازه.
   المنظّم يرسل رقم السؤال وترتيب الخيارات فقط، وكل جهاز يعرضه بلغته. النقاط = الصعوبة × 100 + مكافأة سرعة حتى 100. */
import { A } from "../core/app.js";

const { $, esc } = A,
  t = (k, v) => A.t(k, v);
A.addT({
  "tab.qz": ["غرفة المسابقة", "Quiz Room", "Sala de trivia"],
  "home.qz": ["كل واحد يجاوب من موبايله", "Everyone answers on their phone", "Cada uno responde en su móvil"],
  "qz.sub": [
    "نفس السؤال للكل، والأسرع يأخذ نقاطًا أكثر. وحدك ضد الروبوت أو برابط مع أصدقائك (حتى 12).",
    "Same question for everyone, faster answers score more. Solo vs bots or with friends via link (up to 12).",
    "La misma pregunta para todos; más rápido, más puntos. Solo contra bots o con amigos por enlace (hasta 12).",
  ],
  "qz.count": ["عدد الأسئلة", "Questions", "Preguntas"],
  "qz.secs": ["وقت السؤال (ث)", "Seconds per question", "Segundos por pregunta"],
  "qz.cat": ["التصنيف", "Category", "Categoría"],
  "qz.prog": ["السؤال {a} من {b}", "Question {a} of {b}", "Pregunta {a} de {b}"],
  "qz.got": ["+{n} نقطة", "+{n} points", "+{n} puntos"],
  "qz.miss": ["لم تجب", "No answer", "Sin respuesta"],
  "qz.sent": [
    "وصل جوابك. بانتظار البقية…",
    "Answer sent. Waiting for the others…",
    "Respuesta enviada. Esperando al resto…",
  ],
  "qz.winner": ["الفائز: {n}", "Winner: {n}", "Gana: {n}"],
  "qz.tie": ["تعادل على الصدارة!", "It's a tie at the top!", "¡Empate en cabeza!"],
  "qz.again": ["جولة جديدة", "New game", "Otra partida"],
  "qz.rules": ["{c} أسئلة · {s} ثانية · {k}", "{c} questions · {s}s · {k}", "{c} preguntas · {s}s · {k}"],
});
const DEF = { n: 10, s: 15, c: -1 },
  SHOW = 4500,
  LET = ["A", "B", "C", "D"];
const cfg = () => Object.assign({}, DEF, A.store.get("qzCfg", {}));
let L = null,
  S = null,
  V = null,
  tick = 0,
  raf = 0,
  endAt = 0;

/* ===== المنطق (المنظّم) ===== */
function pickQs(c) {
  const Q = A.content().questions,
    all = Q.map((_, i) => i).filter((i) => c.c < 0 || Q[i].c === c.c);
  let used = new Set(A.store.get("qzUsedV1", []));
  let p = A.shuf(all.filter((i) => !used.has(i)));
  if (p.length < c.n) {
    all.forEach((i) => used.delete(i));
    p = p.concat(A.shuf(all.filter((i) => !p.includes(i))));
  }
  p = p.slice(0, c.n);
  /* الأسهل أولًا والأصعب للنهاية */
  p.forEach((i) => used.add(i));
  A.store.set("qzUsedV1", [...used]);
  return p.sort((a, b) => Q[a].d - Q[b].d);
}
function start(l) {
  const ps = l.h.players,
    c = cfg();
  S = {
    ids: ps.map((p) => p.id),
    names: ps.map((p) => p.name),
    bot: ps.map((p) => !!p.bot),
    scores: ps.map(() => 0),
    right: ps.map(() => 0),
    qs: pickQs(c),
    k: -1,
    s: c.s,
  };
  clearInterval(tick);
  tick = setInterval(step, 200);
  A.Voice && A.Voice.keepAwake && A.Voice.keepAwake(true);
  ask();
}
function ask() {
  S.k++;
  if (S.k >= S.qs.length) {
    S.ph = "end";
    clearInterval(tick);
    tick = 0;
    push();
    return;
  }
  const now = Date.now(),
    d = A.content().questions[S.qs[S.k]].d;
  S.perm = A.shuf([0, 1, 2, 3]);
  S.ans = {};
  S.gain = null;
  S.ph = "q";
  S.until = now + S.s * 1000;
  /* الروبوت: يجيب بعد وقت عشوائي ونسبة صوابه تقل مع الصعوبة */
  S.plan = S.bot.map((b) =>
    b
      ? {
          at: now + 1800 + A.rnd(Math.max(1000, S.s * 1000 * 0.6)),
          ok: A.rnd(100) < [82, 60, 42][d - 1] + [-25, 0, 14][A.botLvl()],
        }
      : null,
  );
  push();
}
function reveal() {
  const d = A.content().questions[S.qs[S.k]].d;
  S.gain = S.ids.map((_, i) => {
    const a = S.ans[i];
    return a && S.perm[a.c] === 0 ? d * 100 + Math.round((100 * a.left) / (S.s * 1000)) : 0;
  });
  S.gain.forEach((g, i) => {
    S.scores[i] += g;
    if (g) S.right[i]++;
  });
  S.ph = "r";
  S.until = Date.now() + SHOW;
  push();
}
function step() {
  if (!S) return;
  const now = Date.now();
  if (S.ph === "r") {
    if (now >= S.until) ask();
    return;
  }
  if (S.ph !== "q") return;
  let ch = false;
  S.plan.forEach((b, i) => {
    if (b && !S.ans[i] && now >= b.at) {
      const r = S.perm.indexOf(0),
        w = [0, 1, 2, 3].filter((x) => x !== r);
      answer(i, b.ok ? r : A.pick(w));
      ch = true;
    }
  });
  const on = S.ids.map((id) => {
    const p = L.h.players.find((q) => q.id === id);
    return !!(p && p.on);
  });
  if (now >= S.until || S.ids.every((_, i) => S.ans[i] || !on[i])) reveal();
  else if (ch) push();
}
function answer(i, c) {
  S.ans[i] = { c, left: Math.max(0, S.until - Date.now()) };
}
function act(p, a) {
  if (!S) return;
  const i = S.ids.indexOf(p.id);
  if (a.k === "again" && i === 0 && S.ph === "end") {
    start(L);
    return;
  }
  if (a.k === "lobby" && i === 0) {
    stopHost();
    L.toLobby();
    return;
  }
  if (
    a.k === "ans" &&
    i >= 0 &&
    S.ph === "q" &&
    !S.ans[i] &&
    a.q === S.k &&
    Number.isInteger(a.c) &&
    a.c >= 0 &&
    a.c < 4
  ) {
    answer(i, a.c);
    push();
  }
}
function push() {
  if (!S || !L.h) return;
  const now = Date.now();
  L.h.all((p) => {
    const i = S.ids.indexOf(p.id),
      r = S.ph === "r";
    return {
      t: "v",
      v: {
        me: i,
        ph: S.ph,
        names: S.names,
        scores: S.scores,
        right: S.right,
        k: S.k,
        n: S.qs.length,
        q: S.ph === "end" ? null : S.qs[S.k],
        perm: S.perm,
        ms: Math.max(0, S.until - now),
        tot: S.s * 1000,
        done: S.ids.map((_, j) => !!S.ans[j]),
        mine: S.ans[i] ? S.ans[i].c : null,
        picks: r ? S.ids.map((_, j) => (S.ans[j] ? S.ans[j].c : null)) : null,
        gain: r ? S.gain : null,
      },
    };
  });
}
function stopHost() {
  clearInterval(tick);
  tick = 0;
  S = null;
}

/* ===== الرسم ===== */
function board(v) {
  const o = v.names.map((_, i) => i).sort((a, b) => v.scores[b] - v.scores[a]);
  return `<ol class="qzb">${o.map((i, r) => `<li class="${i === v.me ? "me" : ""}"><span class="rank">${r + 1}</span><span>${esc(v.names[i])}${v.ph === "q" && v.done[i] ? " ✓" : ""}</span>${v.gain && v.gain[i] ? `<i>+${v.gain[i]}</i>` : ""}<b>${v.scores[i]}</b></li>`).join("")}</ol>`;
}
function render() {
  const v = V,
    P = L.play;
  if (!v) return;
  if (v.ph === "end") {
    const top = Math.max(...v.scores),
      w = v.names.filter((_, i) => v.scores[i] === top);
    P.innerHTML = `<div class="pass"><div class="bigicon">${A.ico("trophy")}</div><h2>${esc(w.length > 1 ? t("qz.tie") : t("qz.winner", { n: w[0] }))}</h2></div>${board(v)}
        ${v.me === 0 ? `<div class="row"><button class="main" data-z="again">${esc(t("qz.again"))}</button><button class="main alt" data-z="lobby">${esc(t("net.toLobby"))}</button></div>` : `<p class="note">${esc(t("net.waitHost"))}</p>`}`;
    return;
  }
  const c = A.content(),
    x = c.questions[v.q];
  if (!x) return;
  const opt = [x.a, ...x.w],
    r = v.ph === "r";
  P.innerHTML = `<div class="meta"><span>${esc(t("qz.prog", { a: v.k + 1, b: v.n }))}</span><span>${esc(c.cats[x.c].n)} — ${esc(t("quiz.d" + x.d).split(" · ")[0])}</span></div>
      <div class="abar"><i id="qzBar"></i></div>
      <section class="card qzc" style="--c:${c.cats[x.c].c}"><div class="q">${esc(x.q)}</div></section>
      <div class="qopts">${v.perm
        .map((o, i) => {
          const who = r ? v.picks.map((p, j) => (p === i ? v.names[j] : null)).filter(Boolean) : [];
          return `<button class="qopt${r ? (o === 0 ? " ok" : v.mine === i ? " no" : "") : v.mine === i ? " sel" : ""}" data-c="${i}"${r || v.mine != null ? " disabled" : ""}><b>${LET[i]}</b><span>${esc(opt[o])}</span>${who.length ? `<small>${esc(who.join(A.lang === "ar" ? "، " : ", "))}</small>` : ""}</button>`;
        })
        .join("")}</div>
      <p class="note">${esc(r ? (v.mine == null ? t("qz.miss") : v.gain[v.me] ? t("quiz.right") + " " + t("qz.got", { n: v.gain[v.me] }) : t("quiz.wrong")) : v.mine != null ? t("qz.sent") : "")}</p>${board(v)}`;
  bar();
}
function bar() {
  cancelAnimationFrame(raf);
  const b = $("qzBar");
  if (!b || !V) return;
  if (V.ph !== "q") {
    b.style.width = "0";
    return;
  }
  b.style.width = Math.max(0, Math.min(100, ((endAt - Date.now()) / V.tot) * 100)) + "%";
  raf = requestAnimationFrame(bar);
}
A.initQuizRoom = function () {
  L = A.Lobby({
    lvl: true,
    id: "qz",
    box: "qz",
    min: 2,
    max: 12,
    solo: [1, 2, 3, 4, 5],
    soloDef: 3,
    start,
    action: act,
    msg: (m) => {
      if (m.t === "v" && m.v.ph === "end" && m.v.me >= 0 && (!V || V.ph !== "end"))
        setTimeout(
          A.flash,
          300,
          A.Stats.add("qz", {
            win: m.v.scores[m.v.me] > 0 && m.v.scores[m.v.me] === Math.max(...m.v.scores),
            solo: L.solo,
          }),
        );
      if (m.t !== "v") return;
      const was = V;
      V = m.v;
      endAt = Date.now() + V.ms;
      if (V.ph === "r" && (!was || was.ph !== "r") && V.gain && A.Voice && A.Voice.chime)
        A.Voice.chime(V.gain[V.me] ? "tick" : "alert");
      render();
    },
    stop: () => {
      stopHost();
      cancelAnimationFrame(raf);
      V = null;
      A.Voice && A.Voice.keepAwake && A.Voice.keepAwake(false);
    },
    change: () => push(),
    lang: () => render(),
    soloOpts: true,
    opts: () => {
      const c = cfg(),
        sel = (id, vals, cur, lab) =>
          `<label class="mrow"><span>${esc(t(lab))}</span><select data-c="${id}">${vals.map(([x, n]) => `<option value="${x}"${x === cur ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`,
        num = (a) => a.map((x) => [x, x]);
      return (
        sel("n", num([5, 10, 15, 20]), c.n, "qz.count") +
        sel("s", num([10, 15, 20, 30]), c.s, "qz.secs") +
        sel("c", [[-1, t("quiz.all")], ...A.content().cats.map((x, i) => [i, x.n])], c.c, "qz.cat")
      );
    },
    optChange: (e) => {
      const k = e.target.dataset.c;
      if (k) {
        const c = cfg();
        c[k] = +e.target.value;
        A.store.set("qzCfg", c);
      }
    },
  });
  L.play.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled || !V) return;
    if (b.dataset.c != null) L.send({ k: "ans", q: V.k, c: +b.dataset.c });
    else if (b.dataset.z) L.send({ k: b.dataset.z });
  });
  A.backHooks.qz = () => L.back();
  A.qzState = () => S; // للاختبار
};
