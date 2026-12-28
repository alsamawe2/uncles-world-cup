/* المافيا: توزيع الأدوار (جهاز واحد أو غرفة أجهزة) + مذيع صوتي يدير الليل والنهار */
import { A } from "../core/app.js";

const { $, esc, shuf } = A,
  V = A.Voice,
  t = (k, v) => A.t(k, v);

/* ===== بيانات الأدوار — عدّلها هنا =====
     t: m = مافيا، c = مدينة | def: العدد الافتراضي | ic: رمز البطاقة
     wake: ترتيب الاستدعاء ليلًا (0 = لا يُستدعى) | grp: المجموعة التي تُستدعى معًا
     جمل الاستدعاء والنوم موجودة في js/i18n.js (say.wake.* / say.sleep.*) */
const ROLES = [
  { id: "mafia", t: "m", def: 1, wake: 1, grp: "m", ic: "mafia" },
  { id: "boss", t: "m", def: 1, wake: 1, grp: "m", ic: "boss" },
  { id: "joker", t: "m", def: 0, wake: 1, grp: "m", ic: "joker" },
  { id: "doctor", t: "c", def: 1, wake: 2, grp: "doctor", ic: "doctor" },
  { id: "sniper", t: "c", def: 0, wake: 3, grp: "sniper", ic: "sniper" },
  { id: "victim", t: "c", def: 0, wake: 4, grp: "victim", ic: "victim" },
  { id: "sheikh", t: "c", def: 1, wake: 5, grp: "sheikh", ic: "sheikh" },
  { id: "detective", t: "c", def: 0, wake: 6, grp: "detective", ic: "detective" },
  { id: "mayor", t: "c", def: 0, wake: 0, grp: "mayor", ic: "mayor" },
  { id: "jester", t: "j", def: 0, wake: 0, grp: "jester", ic: "jester" },
];
const BASE = { id: "good", t: "c", ic: "citizen" };
const ICON = Object.fromEntries([...ROLES, BASE].map((r) => [r.id, r.ic]));
A.roleIcon = (id) => A.ico(ICON[id] || "citizen");
const LOCAL = { local: true };
const st = {
  hostPlays: A.store.get("hostPlays", false),
  picks: {},
  cur: null,
  pickOn: A.store.get("pickOn", true),
  devLead: A.store.get("devLead", true),
  mode: "local",
  n: 8,
  cnt: ROLES.map((r) => r.def),
  deal: [],
  ix: 0,
  confirm: 0,
  run: 0,
  night: 0,
  paused: false,
  skip: false,
};
const CANCEL = {};
const ROLE_IDS = [...ROLES.map((r) => r.id), "good"],
  KINDS = ["kill", "save", "suspect", "check", "inspect"],
  PHASES = ["lobby", "dealt", "night", "morning", "day", "end"];
const H = A.RoomHost;
const rn = (id) => t("role." + id);

/* ---------- الإعداد ---------- */
function cfgRows() {
  const hostMode = st.mode === "host";
  if (hostMode) st.n = Math.max(1, H.players.length + (st.hostPlays ? 1 : 0));
  const sum = st.cnt.reduce((a, b) => a + b, 0),
    rest = st.n - sum;
  let m = 0;
  const step = (i, v, dis) =>
    `<span class="step"><button data-i="${i}" data-d="-1" aria-label="-"${dis ? " disabled" : ""}>−</button><b>${v}</b><button data-i="${i}" data-d="1" aria-label="+"${dis ? " disabled" : ""}>+</button></span>`;
  let h = `<div class="mrow"><span>${esc(t("mafia.players"))}</span>${step(-1, st.n, hostMode)}</div>`;
  ROLES.forEach((r, i) => {
    if (r.t === "m") m += st.cnt[i];
    h += `<div class="mrow ${r.t}"><span><i class="ri">${A.ico(r.ic)}</i>${esc(rn(r.id))}</span>${step(i, st.cnt[i])}</div>`;
  });
  h += `<div class="mrow c"><span><i class="ri">${A.ico(BASE.ic)}</i>${esc(t("mafia.good"))}</span><b>${Math.max(rest, 0)}</b></div>`;
  $("mset").innerHTML = h;
  const waiting = hostMode && !H.players.length;
  /* لا لعبة بلا مافيا، ولا لعبة تبدأ والمافيا مساوية للمدينة أو أكثر (فوز فوري) */
  const bad = waiting ? "" : m === 0 ? "mafia.noMafia" : m >= st.n - m ? "mafia.tooManyM" : "";
  $("msum").textContent = rest < 0 ? t("mafia.tooMany") : bad ? t(bad) : t("mafia.sum", { m, c: st.n - m });
  $("msum").classList.toggle("err", rest < 0 || !!bad);
  $("deal").disabled = rest < 0 || !!bad || waiting;
  $("deal").textContent = t(hostMode ? "mafia.dealRoom" : "mafia.deal");
}
function voiceRows() {
  const c = V.cfg;
  if (!V.supported) {
    $("mvoice").innerHTML = `<p class="note">${esc(t("voice.unsupported"))}</p>`;
    return;
  }
  const cur = V.pickVoice();
  const opts = V.voices
    .map(
      (v) =>
        `<option value="${esc(v.voiceURI)}"${cur && v.voiceURI === cur.voiceURI ? " selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`,
    )
    .join("");
  $("mvoice").innerHTML =
    `<label class="mrow"><span>${esc(t("voice.on"))}</span><input type="checkbox" id="vOn"${c.on ? " checked" : ""}></label>
      <label class="mrow"><span>${esc(t("voice.sel"))}</span><select id="vSel">${opts || `<option value="">${esc(t("voice.none"))}</option>`}</select></label>
      <label class="mrow"><span>${esc(t("voice.pitch"))}</span><input type="range" id="vPitch" min="0.4" max="1.2" step="0.05" value="${c.pitch}"></label>
      <label class="mrow"><span>${esc(t("voice.rate"))}</span><input type="range" id="vRate" min="0.6" max="1.3" step="0.05" value="${c.rate}"></label>
      <label class="mrow"><span id="vWaitL">${esc(t("voice.wait", { n: c.wait }))}</span><input type="range" id="vWait" min="4" max="30" step="1" value="${c.wait}"></label>
      <label class="mrow"><span>${esc(t("voice.reveal"))}</span><input type="checkbox" id="vRev"${c.reveal ? " checked" : ""}></label>
      <button class="main alt" id="vTest" style="width:100%">${esc(t("voice.test"))}</button>`;
}
V.onVoices = voiceRows;

/* ---------- التوزيع وتمرير البطاقات ---------- */
function dealCards() {
  const hostMode = st.mode === "host";
  const mem = hostMode ? [...H.players, ...(st.hostPlays ? [LOCAL] : [])] : null;
  const names = hostMode
      ? mem.map((p) => (p === LOCAL ? hostName() : p.name))
      : $("mnames")
          .value.split("\n")
          .map((x) => x.trim())
          .filter(Boolean),
    roles = [];
  ROLES.forEach((r, i) => {
    for (let k = 0; k < st.cnt[i]; k++) roles.push(r);
  });
  while (roles.length < st.n) roles.push(BASE);
  /* البطاقات (الأدوار) عشوائية، أما تسليمها فبترتيب الأسماء كما كُتبت: الأول ثم الثاني… */
  shuf(roles);
  const ord = [...Array(st.n).keys()];
  st.deal = ord.map((k, j) => ({
    n: names[k] || t("player", { n: k + 1 }),
    id: roles[j].id,
    t: roles[j].t,
    alive: true,
    ref: hostMode ? mem[k] : null,
  }));
  st.ix = 0;
  st.confirm = 0;
  st.night = 0;
  A.show("mcfg", false);
  A.show("mplay", true);
  if (hostMode) {
    H.started = true;
    if (st.hostPlays) {
      js.on = true;
      js.local = true;
      js.name = hostName();
      js.role = null;
      js.open = false;
      A.show("mjoin", true);
    }
    st.deal.forEach((p) => tx(p, { t: "deal", role: p.id, team: p.t }));
    sync("dealt");
    st.ix = st.deal.length;
  }
  card(false);
}
const roleCard = (id, tm) =>
  `<div class="role ${tm} flip"><div class="bigicon">${A.roleIcon(id)}</div><h2>${esc(rn(id))}</h2><p class="team">${esc(t("mafia.team." + tm))}</p><p class="desc">${esc(t("role.desc." + id))}</p></div>`;
function card(rev) {
  const box = $("mplay"),
    p = st.deal[st.ix];
  if (st.ix >= st.deal.length) {
    const host = st.mode === "host";
    box.innerHTML = `<div class="pass"><div class="bigicon">${A.ico("mafia")}</div><h2>${esc(t("mafia.dealt"))}</h2><p>${esc(t(host ? "room.note" : "mafia.keep"))}</p></div>
       <div class="row"><button class="main" id="mstart">${esc(t("mafia.moderate"))}</button></div>
       <div class="row" style="margin-top:10px">${host ? "" : `<button class="main alt" id="all">${esc(t("mafia.revealAll"))}</button>`}<button class="main alt" id="again">${esc(t("mafia.newDeal"))}</button></div>
       <div id="allbox">${host && !st.hostPlays ? rolesList() : ""}</div>`;
    return;
  }
  box.innerHTML = rev
    ? `${roleCard(p.id, p.t)}<button class="main" id="hid">${esc(t(st.ix + 1 < st.deal.length ? "pass.next" : "pass.finish"))}</button>`
    : `<div class="pass"><p>${esc(t("pass.to"))}</p><h2>${esc(p.n)}</h2><p>${esc(t("pass.of", { i: st.ix + 1, n: st.deal.length }))}</p></div><button class="main" id="go">${esc(t("pass.show"))}</button>`;
}
const rolesList = () =>
  `<ol class="mall">${st.deal.map((p) => `<li class="mrow ${p.t}"><span>${p.alive ? esc(p.n) : `<s>${esc(p.n)}</s>`}</span><b><i class="ri">${A.roleIcon(p.id)}</i>${esc(rn(p.id))}</b></li>`).join("")}</ol>`;

/* ---------- مزامنة أجهزة اللاعبين (وضع الغرفة) ---------- */
function sync(phase, winner) {
  st.phase = phase;
  if (st.mode !== "host") return;
  st.deal.forEach((p) => tx(p, { t: "state", phase, alive: p.alive, winner: winner || null }));
}

/* ---------- اختيار الهدف من أجهزة اللاعبين (وضع الغرفة) ---------- */
/* الجهاز يدير بنفسه: وضع الغرفة والمنظّم يلعب، أو جهاز واحد مع «الجهاز هو الليدر» */
const devOn = () => st.mode === "local" && st.devLead;
const auto = () => (st.mode === "host" && st.hostPlays) || devOn();
const actOn = () => devOn() || (st.mode === "host" && (st.pickOn || st.hostPlays));
const hostName = () => A.store.get("joinName", "") || t("room.hostName");
/* إرسال رسالة للاعب: جهاز بعيد عبر الغرفة، أو جهاز المنظّم نفسه إن كان يلعب */
const tx = (p, msg) => {
  if (!p) return;
  if (p.ref === LOCAL) Join.msg(msg);
  else if (p.ref) H.send(p.ref, msg);
};
/* جهاز واحد: الموقَظ يختار الهدف على نفس الجهاز ثم يؤكّد */
function renderDev() {
  const b = $("nPicks"),
    c = st.cur;
  if (!b || !c || !c.dev) return;
  if (c.res) {
    b.innerHTML = `<div class="pk"><span>${esc(c.res.r ? t("act.roleIs", { n: c.res.n, r: c.res.r }) : t(c.res.m ? "act.isMafia" : "act.notMafia", { n: c.res.n }))}</span></div><div class="row"><button class="main" id="dOk">${esc(t("dev.ok"))}</button></div>`;
    return;
  }
  const tg = st.deal
    .map((q, j) => ({ q, j }))
    .filter(({ q, j }) => q.alive && (c.kind === "save" || !c.actors.includes(j)));
  b.innerHTML = `<small>${esc(t("act." + c.kind))}</small><div class="chips wrap">${tg.map(({ q, j }) => `<button class="chip" data-dp="${j}" aria-pressed="${c.sel.includes(j)}">${esc(q.n)}</button>`).join("")}</div>
      <div class="row"><button class="main" id="dConf"${c.sel.length === c.max ? "" : " disabled"}>${esc(t("dev.conf"))}</button></div>`;
}
function devPick(j) {
  const c = st.cur;
  if (!c || !c.dev || c.res) return;
  const p = c.sel.indexOf(j);
  if (p >= 0) c.sel.splice(p, 1);
  else {
    if (c.sel.length >= c.max) c.sel.shift();
    c.sel.push(j);
  }
  renderDev();
}
function devConfirm() {
  const c = st.cur;
  if (!c || !c.dev || c.res || c.sel.length !== c.max) return;
  const P = (st.picks[c.kind] = st.picks[c.kind] || {}),
    a = c.actors[0];
  if (c.kind === "suspect") {
    P[a] = c.sel.slice();
  } else P[a] = c.sel[0];
  if (c.kind === "check" || c.kind === "inspect") {
    const q = st.deal[c.sel[0]];
    c.res = { n: q.n, m: q.t === "m", r: c.kind === "inspect" ? rn(q.id) : null };
    renderDev();
    return;
  }
  c.sel = [];
  c.res = null;
  st.skip = true;
  V.cancel();
  const b = $("nPicks");
  if (b) b.innerHTML = "";
}
function openAct(step) {
  st.cur = null;
  renderPicks();
  if (!actOn()) return;
  if (devOn()) {
    const ai = st.deal
      .map((p, i) => i)
      .filter(
        (i) =>
          st.deal[i].alive &&
          (step.grp === "m"
            ? st.deal[i].t === "m"
            : (ROLES.find((r) => r.id === st.deal[i].id) || {}).grp === step.grp),
      );
    if (!ai.length) return;
    st.cur = {
      kind: step.kind,
      actors: ai,
      dev: true,
      sel: [],
      max: step.kind === "suspect" ? 2 : 1,
      res: null,
    };
    st.picks[step.kind] = st.picks[step.kind] || {};
    renderDev();
    return;
  }
  const actors = st.deal
    .map((p, i) => ({ p, i }))
    .filter(
      ({ p }) =>
        p.alive &&
        p.ref &&
        (step.grp === "m" ? p.t === "m" : (ROLES.find((r) => r.id === p.id) || {}).grp === step.grp),
    );
  st.cur = { kind: step.kind, actors: actors.map((a) => a.i) };
  st.picks[step.kind] = st.picks[step.kind] || {};
  actors.forEach(({ p, i }) => {
    const targets = st.deal
      .map((q, j) => ({ i: j, n: q.n }))
      .filter((x) => st.deal[x.i].alive && (step.kind === "save" || x.i !== i));
    tx(p, { t: "act", kind: step.kind, targets, max: step.kind === "suspect" ? 2 : 1 });
  });
  renderPicks();
}
function closeAct() {
  if (st.cur && st.cur.dev) {
    const b = $("nPicks");
    if (b) b.innerHTML = "";
  }
  if (st.cur) st.cur.actors.forEach((i) => tx(st.deal[i], { t: "actEnd" }));
  st.cur = null;
}
function onPick(ref, m) {
  if (!st.cur) return;
  const i = st.deal.findIndex((p) => p.ref === ref);
  if (i < 0 || !st.cur.actors.includes(i)) return;
  if (st.cur.kind === "suspect") {
    const L = Array.isArray(m.targets)
      ? [...new Set(m.targets)]
          .filter((j) => Number.isInteger(j) && j !== i && st.deal[j] && st.deal[j].alive)
          .slice(0, 2)
      : [];
    st.picks.suspect[i] = L;
    renderPicks();
    return;
  }
  const tgt =
    m.target === null
      ? null
      : Number.isInteger(m.target) && st.deal[m.target] && st.deal[m.target].alive
        ? m.target
        : undefined;
  if (tgt === undefined) return;
  st.picks[st.cur.kind][i] = tgt;
  if ((st.cur.kind === "check" || st.cur.kind === "inspect") && tgt != null)
    tx(st.deal[i], {
      t: "result",
      target: st.deal[tgt].n,
      mafia: st.deal[tgt].t === "m",
      role: st.cur.kind === "inspect" ? st.deal[tgt].id : null,
    });
  renderPicks();
}
function renderPicks() {
  const b = $("nPicks");
  if (!b) return;
  if (st.hostPlays || devOn()) {
    if (!(st.cur && st.cur.dev)) b.innerHTML = "";
    return;
  }
  if (!st.cur) {
    b.innerHTML = "";
    return;
  }
  const P = st.picks[st.cur.kind] || {};
  b.innerHTML =
    `<small>${esc(t("picks.h"))}</small>` +
    st.cur.actors
      .map((i) => {
        const v = P[i];
        return `<div class="pk"><span>${esc(st.deal[i].n)}</span><b>${v === undefined || (Array.isArray(v) && !v.length) ? esc(t("picks.wait")) : Array.isArray(v) ? esc(v.map((j) => st.deal[j].n).join(sepr())) : v === null ? esc(t("act.skipped")) : esc(st.deal[v].n)}</b></div>`;
      })
      .join("");
}
const mafiaTie = () => {
  const votes = {};
  Object.values((st.picks && st.picks.kill) || {}).forEach((v) => {
    if (v != null) votes[v] = (votes[v] || 0) + 1;
  });
  const top = Math.max(0, ...Object.values(votes));
  return Object.keys(votes).filter((k) => votes[k] === top).length > 1;
};
/* النتيجة المقترحة من الاختيارات: ضحية المافيا (الأكثر أصواتًا) + قنص، مع إنقاذ الطبيب */
function suggestDead() {
  const out = new Set(),
    P = st.picks;
  const votes = {};
  Object.values(P.kill || {}).forEach((v) => {
    if (v != null) votes[v] = (votes[v] || 0) + 1;
  });
  const top = Math.max(0, ...Object.values(votes)),
    tied = Object.keys(votes).filter((k) => votes[k] === top);
  /* تعادل أصوات المافيا = لا قتل هذه الليلة، وتستمر الجولة */
  const kill = tied.length === 1 ? +tied[0] : null;
  const saves = new Set(Object.values(P.save || {}).filter((v) => v != null));
  if (kill != null && !saves.has(kill)) out.add(kill);
  /* القنّاص: يُقتل هدفه إلا إن أنقذه الطبيب */
  Object.values(P.shoot || {}).forEach((v) => {
    if (v != null && !saves.has(v)) out.add(v);
  });
  return out;
}

/* ---------- المذيع ---------- */
const alive = () => st.deal.filter((p) => p.alive);
const aliveM = () => alive().filter((p) => p.t === "m").length;
const sepr = () => (A.lang === "ar" ? "، " : ", ");
const names = (list) =>
  list.length < 2 ? list.join("") : list.slice(0, -1).join(sepr()) + t("and") + list[list.length - 1];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function ensure(my) {
  if (my !== st.run) throw CANCEL;
}
/* أي خطأ غير متوقع: لا تجميد صامت — إيقاف المذيع وعرض «متابعة / إيقاف» */
function fail(e, resume) {
  if (e === CANCEL) return;
  console.error(e);
  st.run++;
  V.cancel();
  closeAct();
  st.resume = resume;
  $("mplay").innerHTML =
    `<div class="pass"><div class="bigicon">${A.ico("mic")}</div><h2>${esc(t("n.err"))}</h2><p>${esc(t("n.errSub"))}</p></div>
      <div class="row"><button class="main" id="nResume">${esc(t("n.resumeGame"))}</button><button class="main alt" id="nStop">${esc(t("n.stop"))}</button></div>`;
}
function setView(title, sub) {
  const a = $("nTitle"),
    b = $("nSub");
  if (a && title != null) a.textContent = title;
  if (b && sub != null) b.textContent = sub;
}
async function say(text, my) {
  ensure(my);
  setView(null, text);
  if (V.cfg.on && V.supported) {
    await V.speak(text);
  } else await wait(Math.max(2, text.length / 14), my, true);
  ensure(my);
  st.skip = false;
}
async function wait(sec, my, quiet) {
  let left = sec;
  while (left > 0) {
    ensure(my);
    if (st.skip) {
      st.skip = false;
      break;
    }
    if (!st.paused) {
      left -= 0.1;
      const c = $("nClock");
      if (c && !quiet) {
        c.textContent = Math.ceil(left);
        if (left <= 3 && Math.abs(left - Math.round(left)) < 0.06 && left > 0.05) V.chime("tick");
      }
    }
    await A.sleep(100);
  }
  const c = $("nClock");
  if (c) c.textContent = "";
}
function nightSteps() {
  const present = (id) => st.deal.some((p) => p.id === id);
  const steps = [];
  const mm = ROLES.filter((r) => r.grp === "m" && present(r.id)).map((r) => t("who." + r.id));
  const KIND = {
    m: "kill",
    doctor: "save",
    sniper: "shoot",
    victim: "suspect",
    sheikh: "check",
    detective: "inspect",
  };
  if (mm.length)
    steps.push({
      grp: "m",
      kind: "kill",
      t: t("role.mafia"),
      wake: cap(t("say.wakeMafia", { who: names(mm) })),
      sleep: t("say.sleepMafia"),
    });
  ROLES.filter((r) => r.wake > 1 && present(r.id))
    .sort((a, b) => a.wake - b.wake)
    .forEach((r) =>
      steps.push({
        grp: r.grp,
        kind: KIND[r.grp],
        t: rn(r.id),
        wake: t("say.wake." + r.id),
        sleep: t("say.sleep." + r.id),
      }),
    );
  return steps;
}
async function runNight() {
  const my = ++st.run;
  st.night++;
  st.paused = false;
  st.skip = false;
  A.show("mcfg", false);
  sync("night");
  st.picks = {};
  st.cur = null;
  $("mplay").innerHTML =
    `<div class="pass nightbox"><p>${esc(t("n.night", { n: st.night }))}</p><h2 id="nTitle">${esc(t("n.sleepAll"))}</h2><p id="nSub"></p><div class="clk" id="nClock"></div></div>
      <div class="picks" id="nPicks"></div>
      <div class="row"><button class="main alt" id="nSkip">${esc(t("n.skip"))}</button><button class="main alt" id="nPause">${esc(t("n.pause"))}</button><button class="main alt" id="nStop">${esc(t("n.stop"))}</button></div>`;
  V.keepAwake(true);
  try {
    V.chime("night");
    await say(t("say.night"), my);
    await wait(2, my, true);
    for (const s of nightSteps()) {
      setView(s.t, "");
      V.chime("alert");
      openAct(s);
      await say(s.wake, my);
      await wait(V.cfg.wait, my);
      closeAct();
      await say(s.sleep, my);
      await wait(1.5, my, true);
    }
    V.chime("day");
    setView(t("n.morning"), "");
    sync("morning");
    await say(t("say.morning"), my);
    dawn();
  } catch (e) {
    fail(e, dawn);
  }
}
const sel = new Set();
const chip = (i, attr, pressed) =>
  `<button class="chip" data-${attr}="${i}"${pressed != null ? ` aria-pressed="${pressed}"` : ""}>${esc(st.deal[i].n)}</button>`;
const status = () =>
  `<div class="meta"><span>${esc(t("n.alive", { n: alive().length }))}</span><span>${esc(t("mafia.team.m"))} ${aliveM()} · ${esc(t("mafia.team.c"))} ${alive().length - aliveM()}</span></div>`;
function dayStart() {
  st.vote = null;
  V.speak(t("say.discuss"));
  dayView();
}
function nightNext(my) {
  say(t("say.dayEnd"), my)
    .then(() => runNight())
    .catch((e) => fail(e, () => runNight()));
}
function resolveDawn(idx) {
  const dead = idx.map((i) => st.deal[i]);
  dead.forEach((p) => (p.alive = false));
  announce(
    [
      ...(dead.length ? [t("say.died", { names: names(deathLines(dead)) })] : [t("say.nobody")]),
      ...(actOn() && suspectLine(dead) ? [suspectLine(dead)] : []),
    ],
    t(dead.length ? "say.news" : "say.goodMorning"),
    dayStart,
  );
}
function dawn() {
  sel.clear();
  if (auto()) {
    resolveDawn([...suggestDead()]);
    return;
  }
  let pre = false;
  if (actOn() && Object.keys(st.picks).length) {
    suggestDead().forEach((i) => sel.add(i));
    pre = true;
  }
  const tie = pre && mafiaTie();
  $("mplay").innerHTML =
    `<div class="pass"><div class="bigicon">${A.ico("sun")}</div><h2>${esc(t("n.morning"))}</h2><p>${esc(t("n.pickDead"))}</p>${pre ? `<p class="note">${esc(t(tie ? "picks.tie" : "picks.fill"))}</p>` : ""}</div>${status()}
      <div class="chips wrap" id="dChips">${alive()
        .map((p) => chip(st.deal.indexOf(p), "p", sel.has(st.deal.indexOf(p))))
        .join("")}</div>
      <div class="row"><button class="main" id="dGo">${esc(t("n.announce"))}</button></div>`;
}
const suspectLine = (dead) => {
  const S = (st.picks && st.picks.suspect) || {};
  for (const k of Object.keys(S)) {
    const v = st.deal[k],
      L = S[k];
    if (v && v.alive && !dead.includes(v) && L.length === 2)
      return t("say.suspects", { a: st.deal[L[0]].n, b: st.deal[L[1]].n });
  }
  return null;
};
const deathLines = (ps) => ps.map((p) => (V.cfg.reveal ? t("say.wasRole", { n: p.n, r: rn(p.id) }) : p.n));
function winner() {
  const m = aliveM(),
    c = alive().length - m;
  if (m === 0) return "city";
  if (m >= c) return "mafia";
  return "";
}
async function announce(lines, intro, next) {
  const my = ++st.run;
  sync("morning");
  $("mplay").innerHTML =
    `<div class="pass nightbox"><div class="bigicon">${A.ico("mic")}</div><h2 id="nTitle"></h2><p id="nSub"></p></div>`;
  try {
    await say(intro, my);
    for (const l of lines) await say(l, my);
    const w = winner();
    if (w) return end(w, my);
    next(my);
  } catch (e) {
    fail(e, () => {
      const w = winner(),
        m2 = ++st.run;
      if (w) end(w, m2);
      else next(m2);
    });
  }
}
async function end(w, my) {
  V.chime(w === "city" ? "day" : "alert");
  V.keepAwake(false);
  sync("end", w);
  const msg =
    w === "jester"
      ? t("say.winJester", { n: st.jesterN || "" })
      : t(w === "city" ? "say.winCity" : "say.winMafia");
  $("mplay").innerHTML =
    `<div class="role ${w === "city" ? "c" : w === "jester" ? "j" : "m"} flip"><div class="bigicon">${A.ico(w === "city" ? "trophy" : w === "jester" ? "jester" : "mafia")}</div><h2>${esc(t(w === "city" ? "n.winCity" : w === "jester" ? "n.winJester" : "n.winMafia"))}</h2><p>${esc(msg)}</p></div>${rolesList()}
      <div class="row"><button class="main" id="again">${esc(t("n.newGame"))}</button></div>`;
  try {
    await say(msg, my);
  } catch (e) {
    if (e !== CANCEL) throw e;
  }
}
/* التصويت: لمسة للاختيار ثم زر تأكيد — لا إقصاء بلمسة خاطئة */
/* العمدة: صوته بصوتين — تذكير للمنظّم عند التصويت */
const mayorNote = () => {
  const m = alive().find((p) => p.id === "mayor");
  return m ? `<p class="note">${esc(t("n.mayorNote"))}</p>` : "";
};
function dayView(noSync) {
  if (!noSync) sync("day");
  const v = st.vote;
  const ok =
    v == null
      ? ""
      : `<div class="row"><button class="main" id="vOk">${esc(v === "x" ? t("n.confirmTie") : t("n.confirmOut", { n: st.deal[v].n }))}</button></div>`;
  $("mplay").innerHTML =
    `<div class="pass"><div class="bigicon">${A.ico("chat")}</div><h2>${esc(t("n.discuss"))}</h2><p>${esc(t("n.pickOut"))}</p></div>${status()}
      ${mayorNote()}<div class="chips wrap" id="vChips">${alive()
        .map((p) => {
          const i = st.deal.indexOf(p);
          return chip(i, "v", v === i);
        })
        .join(
          "",
        )}<button class="chip" data-v="x" aria-pressed="${v === "x"}">${esc(t("n.tie"))}</button></div>${ok}`;
}
function stop() {
  st.run++;
  V.cancel();
  V.keepAwake(false);
  closeAct();
  st.ix = st.deal.length;
  card(false);
}
function resetAll() {
  st.run++;
  V.cancel();
  V.keepAwake(false);
  closeAct();
  st.picks = {};
  if (st.mode === "host") {
    H.started = false;
    H.players.forEach((p) => {
      p.last = {};
      H.send(p, { t: "state", phase: "lobby", alive: true });
    });
  }
  st.deal = [];
  st.ix = 0;
  js.local = false;
  js.on = false;
  js.role = null;
  js.phase = "wait";
  js.alive = true;
  js.winner = null;
  js.act = null;
  js.result = "";
  A.show("mjoin", false);
  A.show("mplay", false);
  A.show("mcfg", true);
  lobby();
  cfgRows();
}

/* ---------- لوبي المنظّم ---------- */
const lob = { state: "idle", err: "" };
function lobby() {
  const b = $("mlobby");
  if (!b) return;
  if (st.mode !== "host") {
    b.innerHTML = "";
    return;
  }
  if (lob.state === "idle" || lob.state === "err")
    b.innerHTML = `<p class="note">${esc(t("room.note"))}</p>${lob.state === "err" ? `<p class="note err">${esc(t("room.err"))}</p>` : ""}<button class="main" id="lcreate" style="width:100%">${esc(t("room.create"))}</button>`;
  else if (lob.state === "opening") b.innerHTML = `<p class="note">${esc(t("room.opening"))}</p>`;
  else
    b.innerHTML = `<div class="roomcode"><small>${esc(t("room.code"))}</small><b>${esc(H.code)}</b></div>
      <div class="row"><button class="main alt" id="lcopy">${esc(t("room.link"))}</button>${navigator.share ? `<button class="main alt" id="lshare">${esc(t("room.share"))}</button>` : ""}${A.qrBtn(H.link(), H.code)}<button class="main alt" id="lclose">${A.ico("close")} ${esc(t("room.close"))}</button>${A.Social ? A.Social.inviteBtn("mafia", H.code) : ""}</div>
      <label class="mrow"><span>${esc(t("room.hostPlays"))}</span><input type="checkbox" id="lplay"${st.hostPlays ? " checked" : ""}></label>
      <label class="mrow"><span>${esc(t("picks.opt"))}</span><input type="checkbox" id="lpick"${st.pickOn || st.hostPlays ? " checked" : ""}${st.hostPlays ? " disabled" : ""}></label>
      <h3 class="lh">${esc(t("room.lobby", { n: H.players.length }))}</h3>
      ${H.players.length ? `<ol class="mall">${H.players.map((p, i) => `<li class="mrow"><span>${esc(p.name)}</span><button class="chip" data-kick="${i}">${esc(t("room.kick"))}</button></li>`).join("")}</ol>` : `<p class="note">${esc(t("room.waiting"))}</p>`}`;
}
function openRoom() {
  lob.state = "opening";
  lobby();
  H.open({
    open: () => {
      lob.state = "open";
      lobby();
      cfgRows();
      A.Social && A.Social.roomOpen("mafia", H.code);
    },
    change: () => {
      if (lob.state === "open") {
        lobby();
        if (!H.started) cfgRows();
      }
    },
    error: (e) => {
      lob.state = "err";
      lobby();
    },
    pick: onPick,
  });
}
function setMode(m) {
  if (st.mode === "host" && m !== "host") {
    H.close();
    lob.state = "idle";
    js.local = false;
    js.on = false;
    js.role = null;
  }
  st.mode = m;
  A.pressOnly(
    $("mmodes"),
    [].find.call($("mmodes").children, (c) => c.dataset.m === m),
  );
  A.show("mcfg", m !== "join" && !st.deal.length);
  A.show("mplay", m !== "join" && st.deal.length > 0);
  A.show("mjoin", m === "join" || (m === "host" && js.local));
  A.show("mnamesBox", m === "local");
  A.show("mleadBox", m === "local");
  A.show("mlobby", m === "host");
  if (m !== "join" && !js.local) Join.leave();
  lobby();
  cfgRows();
}

/* ---------- جهاز اللاعب (الانضمام لغرفة) ---------- */
const jsend = (m) => (js.local ? onPick(LOCAL, m) : A.RoomJoin.send(m));
const js = {
  local: false,
  act: null,
  pick: undefined,
  result: "",
  code: "",
  name: "",
  on: false,
  role: null,
  team: null,
  phase: "wait",
  alive: true,
  winner: null,
  open: false,
  err: "",
};
const Join = {
  leave() {
    A.RoomJoin.leave();
    js.on = false;
    js.role = null;
    js.phase = "wait";
    js.alive = true;
    js.winner = null;
    js.open = false;
    js.err = "";
    Join.render();
  },
  render() {
    const b = $("jbox");
    if (!b) return;
    if (!js.on) {
      b.innerHTML = `<label class="mrow"><span>${esc(t("join.code"))}</span><input id="jcode" class="qin code" maxlength="6" autocapitalize="characters" autocomplete="off" value="${esc(js.code)}"></label>
          <label class="mrow"><span>${esc(t("join.name"))}</span><input id="jname" class="qin" maxlength="24" value="${esc(js.name)}"></label>
          ${js.err ? `<p class="note err">${esc(js.err)}</p>` : ""}
          <button class="main" id="jgo" style="width:100%">${esc(t("join.go"))}</button>`;
      return;
    }
    let body;
    if (js.phase === "end") {
      const w = js.winner;
      body = `<div class="role ${w === "city" ? "c" : w === "jester" ? "j" : "m"} flip"><div class="bigicon">${A.ico(w === "city" ? "trophy" : w === "jester" ? "jester" : "mafia")}</div><h2>${esc(t(w === "city" ? "n.winCity" : w === "jester" ? "n.winJester" : "n.winMafia"))}</h2></div>`;
    } else if (!js.role) {
      body = `<div class="pass"><div class="bigicon">${A.ico("mafia")}</div><p>${esc(t("join.wait"))}</p></div>`;
    } else {
      const ph = js.alive
        ? js.phase === "night"
          ? `<div class="phase night">${esc(t("join.night"))}</div>`
          : js.phase === "day"
            ? `<div class="phase day">${esc(t("join.day"))}</div>`
            : js.phase === "morning"
              ? `<div class="phase day">${esc(t("n.morning"))}</div>`
              : ""
        : `<div class="phase dead">${esc(t("join.dead"))}</div>`;
      const A2 = js.act && js.act.max === 2,
        sel2 = js.sel || [];
      const actPanel =
        js.alive && js.act
          ? `<div class="actbox"><h3>${esc(t("act." + js.act.kind))}</h3><div class="chips wrap" id="jtargets">${js.act.targets.map((x) => `<button class="chip" data-tg="${x.i}" aria-pressed="${A2 ? sel2.includes(x.i) : js.pick === x.i}">${esc(x.n)}</button>`).join("")}${A2 ? "" : `<button class="chip" data-tg="x" aria-pressed="${js.pick === null}">${esc(t("act.skip"))}</button>`}</div>${A2 ? (sel2.length ? `<p class="note">${esc(t("act.sent", { n: sel2.map((k) => (js.act.targets.find((x) => x.i === k) || {}).n).join(sepr()) }))}</p>` : "") : js.pick !== undefined ? `<p class="note">${esc(t("act.sent", { n: js.pick === null ? t("act.skipped") : (js.act.targets.find((x) => x.i === js.pick) || {}).n }))}</p>` : ""}</div>`
          : "";
      const res = js.alive && js.result ? `<div class="phase day">${esc(js.result)}</div>` : "";
      body = `${ph}${actPanel}${res}<button class="cardbtn ${js.open ? "" : "closed"}" id="jcard">${js.open ? roleCard(js.role, js.team) + `<small>${esc(t("join.tapHide"))}</small>` : `<div class="role back"><div class="bigicon">${A.ico("mafia")}</div><h2>${esc(t("join.tap"))}</h2></div>`}</button>`;
    }
    b.innerHTML = `${js.local ? "" : `<div class="meta"><span>${esc(t("join.in", { c: js.code, n: js.name }))}</span><button class="chip" id="jleave">${esc(t("join.leave"))}</button></div>`}${body}`;
  },
  msg(m) {
    if (m.t === "ok") {
      js.on = true;
      js.name = m.name;
      A.store.set("joinName", m.name);
      Join.render();
    } else if (m.t === "deal") {
      js.role = ROLE_IDS.includes(m.role) ? m.role : "good";
      js.team = m.team === "m" ? "m" : m.team === "j" ? "j" : "c";
      js.open = false;
      if (navigator.vibrate) navigator.vibrate(80);
      Join.render();
    } else if (m.t === "act") {
      if (!KINDS.includes(m.kind) || !Array.isArray(m.targets)) return;
      js.act = {
        kind: m.kind,
        targets: m.targets
          .slice(0, 40)
          .map((x) => ({ i: Math.trunc(+x.i) || 0, n: String(x.n).slice(0, 24) })),
        max: m.max === 2 ? 2 : 1,
      };
      js.pick = undefined;
      js.sel = [];
      js.result = "";
      if (navigator.vibrate) navigator.vibrate([80, 40, 80]);
      Join.render();
    } else if (m.t === "actEnd") {
      js.act = null;
      Join.render();
    } else if (m.t === "result") {
      const n = String(m.target).slice(0, 24);
      js.result =
        m.role && ROLE_IDS.includes(m.role)
          ? t("act.roleIs", { n, r: rn(m.role) })
          : t(m.mafia ? "act.isMafia" : "act.notMafia", { n });
      Join.render();
    } else if (m.t === "state") {
      if (m.phase !== "night") {
        js.act = null;
        js.result = "";
      }
      const was = js.phase;
      js.phase = PHASES.includes(m.phase) ? m.phase : "lobby";
      js.alive = !!m.alive;
      js.winner = ["city", "mafia", "jester"].includes(m.winner) ? m.winner : null;
      if (m.phase === "lobby") {
        js.role = null;
      }
      if (was !== m.phase && navigator.vibrate) navigator.vibrate(m.phase === "night" ? [60, 40, 60] : 40);
      Join.render();
    } else if (m.t === "bye") {
      Join.leave();
      js.err = t("join.lost");
      Join.render();
    }
  },
  go() {
    const code = A.roomNorm($("jcode").value),
      name = $("jname").value.trim();
    js.code = code;
    js.name = name;
    js.err = "";
    if (code.length < 6 || !name) {
      js.err = t("join.fail");
      Join.render();
      return;
    }
    $("jgo").disabled = true;
    $("jgo").textContent = t("join.connecting");
    A.RoomJoin.connect(code, name, {
      msg: Join.msg,
      error(why) {
        js.on = false;
        js.err =
          why === "started"
            ? t("join.started")
            : why === "full"
              ? t("join.full")
              : why === "nocode"
                ? t("join.fail")
                : why === "bye"
                  ? t("join.lost")
                  : t("room.err");
        A.RoomJoin.leave();
        Join.render();
      },
      close() {
        if (js.on) {
          js.on = false;
          js.err = t("join.lost");
          Join.render();
        }
      },
    });
  },
};

/* ---------- الأحداث ---------- */
A.initMafia = function () {
  cfgRows();
  voiceRows();
  Join.render();
  $("mmodes").onclick = (e) => {
    const b = e.target.closest(".chip");
    if (b) setMode(b.dataset.m);
  };
  $("mlobby").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.id === "lcreate") openRoom();
    else if (b.id === "lclose") {
      H.close();
      lob.state = "idle";
      lobby();
      cfgRows();
    } else if (b.id === "lcopy") {
      A.copy(H.link(), b);
    } else if (b.id === "lshare") navigator.share({ title: t("title"), url: H.link() }).catch(() => {});
    else if (b.dataset.kick !== undefined) H.kick(H.players[+b.dataset.kick]);
  };
  $("mlobby").onchange = (e) => {
    if (e.target.id === "lpick") {
      st.pickOn = e.target.checked;
      A.store.set("pickOn", st.pickOn);
    } else if (e.target.id === "lplay") {
      st.hostPlays = e.target.checked;
      A.store.set("hostPlays", st.hostPlays);
      lobby();
      cfgRows();
    }
  };
  $("mjoin").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.id === "jgo") Join.go();
    else if (b.id === "jleave") Join.leave();
    else if (b.id === "jcard") {
      js.open = !js.open;
      Join.render();
    } else if (b.dataset.tg !== undefined) {
      if (js.act && js.act.max === 2) {
        const k = +b.dataset.tg,
          s = js.sel || (js.sel = []),
          p = s.indexOf(k);
        if (p >= 0) s.splice(p, 1);
        else {
          if (s.length >= 2) s.shift();
          s.push(k);
        }
        jsend({ t: "pick", targets: s.slice() });
      } else {
        js.pick = b.dataset.tg === "x" ? null : +b.dataset.tg;
        jsend({ t: "pick", target: js.pick });
      }
      Join.render();
    }
  };
  $("mjoin").oninput = (e) => {
    if (e.target.id === "jcode") js.code = e.target.value.toUpperCase();
    if (e.target.id === "jname") js.name = e.target.value;
  };
  $("mset").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    const i = +b.dataset.i,
      d = +b.dataset.d;
    if (i < 0) st.n = Math.max(1, Math.min(40, st.n + d));
    else st.cnt[i] = Math.max(0, st.cnt[i] + d);
    cfgRows();
  };
  $("mvoice").onchange = (e) => {
    const x = e.target,
      c = V.cfg;
    if (x.id === "vOn") c.on = x.checked;
    else if (x.id === "vSel") c.voices[A.lang] = x.value;
    else if (x.id === "vRate") c.rate = +x.value;
    else if (x.id === "vPitch") c.pitch = +x.value;
    else if (x.id === "vWait") c.wait = +x.value;
    else if (x.id === "vRev") c.reveal = x.checked;
    V.save();
  };
  $("mvoice").oninput = (e) => {
    if (e.target.id === "vWait") $("vWaitL").textContent = t("voice.wait", { n: e.target.value });
  };
  $("mvoice").onclick = (e) => {
    if (e.target.closest("#vTest")) {
      V.chime("night");
      V.speak(t("voice.testText"));
    }
  };
  $("mlead").onchange = (e) => {
    st.devLead = e.target.checked;
    A.store.set("devLead", st.devLead);
  };
  $("mlead").checked = st.devLead;
  $("deal").onclick = dealCards;
  $("mplay").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const id = b.id;
    if (id === "go") card(true);
    else if (id === "hid") {
      st.ix++;
      card(false);
    } else if (id === "again") resetAll();
    else if (id === "mstart") {
      V.chime("night");
      runNight();
    } else if (id === "all") {
      if (st.confirm === 0) {
        st.confirm = 1;
        b.textContent = t("common.confirm");
      } else if (st.confirm === 1) {
        st.confirm = 2;
        b.textContent = t("mafia.hideRoles");
        $("allbox").innerHTML = rolesList();
      } else {
        st.confirm = 0;
        b.textContent = t("mafia.revealAll");
        $("allbox").innerHTML = "";
      }
    } else if (id === "nSkip") {
      st.skip = true;
      V.cancel();
    } else if (b.dataset.dp !== undefined) devPick(+b.dataset.dp);
    else if (id === "dConf") devConfirm();
    else if (id === "dOk") {
      st.skip = true;
      V.cancel();
      closeAct();
    } else if (id === "nPause") {
      st.paused = !st.paused;
      b.textContent = st.paused ? t("n.resume") : t("n.pause");
      if (V.supported && !V.native) st.paused ? speechSynthesis.pause() : speechSynthesis.resume();
    } else if (id === "nStop") stop();
    else if (id === "dGo") {
      resolveDawn([...sel]);
    } else if (b.dataset.p !== undefined) {
      const i = +b.dataset.p;
      sel.has(i) ? sel.delete(i) : sel.add(i);
      b.setAttribute("aria-pressed", sel.has(i));
    } else if (b.dataset.v !== undefined) {
      const v = b.dataset.v === "x" ? "x" : +b.dataset.v;
      st.vote = st.vote === v ? null : v;
      dayView(true);
    } else if (id === "vOk" && st.vote != null) {
      const v = st.vote;
      st.vote = null;
      /* تعادل = لا يخرج أحد وتستمر الجولة إلى الليل */
      if (v === "x") announce([t("say.tie")], t("say.voteDone"), nightNext);
      else {
        const p = st.deal[v];
        p.alive = false;
        /* المهرّج: إذا طردته المدينة بالتصويت يفوز وحده وتنتهي اللعبة */
        if (p.id === "jester") {
          st.jesterN = p.n;
          const my = ++st.run;
          say(t("say.outRole", { n: p.n, r: rn(p.id) }), my)
            .then(() => end("jester", my))
            .catch((e) => fail(e, () => end("jester", ++st.run)));
          return;
        }
        announce(
          [V.cfg.reveal ? t("say.outRole", { n: p.n, r: rn(p.id) }) : t("say.out", { n: p.n })],
          t("say.voteDone"),
          nightNext,
        );
      }
    } else if (id === "nResume" && st.resume) {
      const f = st.resume;
      st.resume = null;
      f();
    }
  };
  document.addEventListener("langchange", () => {
    V.refresh();
    cfgRows();
    voiceRows();
    lobby();
    Join.render();
  });
  // رابط دعوة: ?room=ABCD
  const qs = new URLSearchParams(location.search),
    q = qs.get("g") ? null : qs.get("room");
  if (q) {
    js.code = A.roomNorm(q).slice(0, 6);
    js.name = A.store.get("joinName", "");
    setMode("join");
    Join.render();
  }
};
/* رجوع خطوة: لعبة جارية ← ملخّص التوزيع ← الإعداد ← (الرئيسية) */
A.backHooks.mafia = () => {
  if (js.on && !js.local && st.mode === "join") {
    return false;
  }
  if (!st.deal.length) return false;
  if ($("mstart"))
    resetAll(); // شاشة ملخّص التوزيع ← الإعداد
  else if (st.ix < st.deal.length)
    resetAll(); // أثناء تمرير البطاقات
  else stop(); // أثناء إدارة الليل/النهار ← الملخّص
  return true;
};
/* من الحساب: فتح غرفة مافيا (ابدأ لعبة مع صديق/كلان) أو الانضمام برمز دعوة */
A.mafiaHostRoom = () => {
  if (st.deal.length && st.mode === "host" && lob.state === "open") {
    A.Social && A.Social.roomOpen("mafia", H.code);
    return;
  }
  if (st.mode !== "host") setMode("host");
  if (lob.state === "open") A.Social && A.Social.roomOpen("mafia", H.code);
  else if (lob.state !== "opening") openRoom();
};
A.mafiaJoinCode = (c) => {
  if (js.on && !js.local) A.RoomJoin.leave();
  js.on = false;
  js.code = A.roomNorm(c).slice(0, 6);
  const m = A.Social && A.Social.me;
  js.name = (m && m.name) || A.store.get("joinName", "");
  setMode("join");
  Join.render();
  if (js.name) Join.go();
};
A.mafiaJoinFromLink = () => {
  const q = new URLSearchParams(location.search);
  return !q.get("g") && !!q.get("room");
};
