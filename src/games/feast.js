/* ليلة العزيمة (4–12 لاعبًا، أونلاين أو ضد الروبوت): حارة فيها محلات، وقدر كبير بالحوش.
   العمام يجمعون مكوّنات العزيمة ويحطّونها بالقدر قبل ما يخلص الوقت، وبينهم «طفيلي» يريد يخرّبها:
   يرشّ ملح بالقدر خلسةً أو يطفّي المولّدة. كل رشّة ملح تترك أثرًا: قائمة من مرّ على القدر قبلها.
   لا يوجد قتل: من يصوّت عليه المجلس يروح لبيته. المنظّم هو المرجع ويرسل لكل لاعب ما يراه فقط. */
import { A } from "../core/app.js";

const { $, esc } = A,
  t = (k, v) => A.t(k, v);
A.addT({
  "tab.azm": ["ليلة العزيمة", "Feast Night", "Noche de banquete"],
  "home.azm": [
    "اطبخوا العزيمة واكشفوا الطفيلي",
    "Cook the feast, catch the gate-crasher",
    "Cocinen y descubran al colado",
  ],
  "azm.sub": [
    "اجمعوا المكوّنات من محلات الحارة وحطّوها بالقدر قبل نهاية الوقت. بينكم طفيلي يرشّ الملح ويطفّي المولّدة. العب وحدك ضد الروبوتات أو برابط (4–12).",
    "Fetch ingredients from the neighbourhood shops and fill the pot before time runs out. A gate-crasher among you salts the pot and cuts the power. Play solo vs bots or via link (4–12).",
    "Traigan ingredientes de las tiendas y llenen la olla antes de que acabe el tiempo. Un colado sala la olla y corta la luz. Solo contra bots o por enlace (4–12).",
  ],
  "azm.youCook": ["أنت من أهل العزيمة", "You're a host", "Eres anfitrión"],
  "azm.youBad": ["أنت الطفيلي", "You're the gate-crasher", "Eres el colado"],
  "azm.home": ["بالبيت", "sent home", "en casa"],
  "azm.badTip": [
    "ارمِ الملح والناس حوالين القدر حتى يضيع الأثر",
    "Salt the pot while others are around to blur the trail",
    "Echa sal cuando haya gente cerca para confundir",
  ],
  "azm.take": ["خذ", "Take", "Tomar"],
  "azm.drop": ["حط بالقدر", "Add to pot", "A la olla"],
  "azm.fix": ["شغّل المولّدة", "Start generator", "Encender generador"],
  "azm.bell": ["اجمع المجلس", "Call the majlis", "Convocar"],
  "azm.salt": ["ملح", "Salt", "Sal"],
  "azm.dark": ["طفّي الكهرباء", "Cut power", "Cortar luz"],
  "azm.i.bread": ["خبز", "Bread", "Pan"],
  "azm.i.veg": ["خضرة", "Vegetables", "Verdura"],
  "azm.i.meat": ["لحم", "Meat", "Carne"],
  "azm.i.spice": ["بهارات", "Spices", "Especias"],
  "azm.i.dates": ["تمر", "Dates", "Dátiles"],
  "azm.i.water": ["ماي", "Water", "Agua"],
  "azm.i.fish": ["سمك", "Fish", "Pescado"],
  "azm.i.laban": ["لبن", "Yogurt", "Yogur"],
  "azm.s.bread": ["المخبز", "Bakery", "Panadería"],
  "azm.s.veg": ["سوق الخضرة", "Greengrocer", "Verdulería"],
  "azm.s.meat": ["القصّاب", "Butcher", "Carnicería"],
  "azm.s.spice": ["العطّار", "Spice shop", "Especiero"],
  "azm.s.dates": ["بستان النخل", "Palm grove", "Palmeral"],
  "azm.s.water": ["السقّا", "Water seller", "Aguador"],
  "azm.s.fish": ["المشرعة", "River landing", "Embarcadero"],
  "azm.s.laban": ["أم اللبن", "Dairy lady", "Lechera"],
  "azm.s.gen": ["المولّدة", "Generator", "Generador"],
  "azm.s.pot": ["القدر", "The pot", "La olla"],
  "azm.g.weigh": ["ثبّت الميزان", "Balance the scale", "Equilibra la balanza"],
  "azm.gh.weigh": [
    "اضغط لما تصير الإبرة بالمنطقة الخضراء",
    "Tap when the needle is in the green zone",
    "Toca cuando la aguja esté en la zona verde",
  ],
  "azm.g.fresh": ["نقِّ الطازج", "Pick the fresh ones", "Elige lo fresco"],
  "azm.gh.fresh": [
    "المس كل الطازج واترك الذابل",
    "Tap every fresh piece, leave the wilted ones",
    "Toca todo lo fresco y deja lo marchito",
  ],
  "azm.g.pour": ["صُبّ للخط", "Pour to the line", "Vierte hasta la línea"],
  "azm.gh.pour": [
    "اضغط مطولًا واترك عند الخط",
    "Hold, then release at the line",
    "Mantén y suelta en la línea",
  ],
  "azm.g.memo": ["احفظ الطلبية", "Remember the order", "Recuerda el pedido"],
  "azm.gh.memo": ["احفظ الترتيب ثم أعده", "Watch the order, then repeat it", "Mira el orden y repítelo"],
  "azm.g.crank": ["دوّر الهندل", "Turn the crank", "Gira la manivela"],
  "azm.gh.crank": [
    "المس بسرعة حتى تشتغل المولّدة",
    "Tap fast until the generator starts",
    "Toca rápido hasta que arranque",
  ],
  "azm.tap": ["اضغط", "Tap", "Toca"],
  "azm.hold": ["صُبّ", "Pour", "Vierte"],
  "azm.again1": ["مو مضبوط، أعد", "Not quite, try again", "Casi, otra vez"],
  "azm.close": ["إغلاق", "Close", "Cerrar"],
  "azm.salted": [
    "القدر صار مالح! راحت {n} من المكوّنات. آخر من مرّ عليه: {l}",
    "The pot was salted! {n} ingredients ruined. Last ones near it: {l}",
    "¡Salaron la olla! {n} ingredientes perdidos. Últimos cerca: {l}",
  ],
  "azm.power": [
    "انطفت الكهرباء! شغّلوا المولّدة",
    "Power's out! Restart the generator",
    "¡Se fue la luz! Enciendan el generador",
  ],
  "azm.powerOk": ["رجعت الكهرباء", "Power is back", "Volvió la luz"],
  "azm.majlis": ["المجلس", "Majlis", "Asamblea"],
  "azm.called": ["{n} جمع المجلس", "{n} called the majlis", "{n} convocó la asamblea"],
  "azm.trail": ["آثار الملح", "Salt trails", "Rastros de sal"],
  "azm.noTrail": ["لا يوجد أثر بعد", "No trails yet", "Sin rastros aún"],
  "azm.skip": ["ما نطرد أحد", "Send nobody", "A nadie"],
  "azm.confirm": ["أكّد", "Confirm", "Confirmar"],
  "azm.chatPh": ["اكتب رسالة…", "Type a message…", "Escribe un mensaje…"],
  "azm.send": ["إرسال", "Send", "Enviar"],
  "azm.watch": ["أنت بالبيت: تتفرّج فقط", "You were sent home: watch only", "Estás en casa: solo miras"],
  "azm.nobody": ["ما راح أحد لبيته", "Nobody was sent home", "Nadie se fue a casa"],
  "azm.wasBad": ["{n} كان الطفيلي!", "{n} was the gate-crasher!", "¡{n} era el colado!"],
  "azm.notBad": ["{n} كان من أهل العزيمة", "{n} was a host", "{n} era anfitrión"],
  "azm.left": ["الطفيليون الباقون: {n}", "Gate-crashers left: {n}", "Colados restantes: {n}"],
  "azm.cookWin": ["العزيمة نجحت!", "The feast is saved!", "¡El banquete se salvó!"],
  "azm.badWin": ["خربت العزيمة!", "The feast is ruined!", "¡Banquete arruinado!"],
  "azm.w.pot": ["القدر اكتمل قبل الوقت", "The pot was filled in time", "La olla se llenó a tiempo"],
  "azm.w.out": ["انكشف كل الطفيليين", "Every gate-crasher was caught", "Descubrieron a todos los colados"],
  "azm.w.time": [
    "خلص الوقت والقدر ناقص",
    "Time ran out with the pot unfinished",
    "Se acabó el tiempo sin llenar la olla",
  ],
  "azm.w.few": ["ما بقى أحد يطبخ", "Not enough hosts left to cook", "No quedan anfitriones para cocinar"],
  "azm.who": ["الطفيلي: {n}", "Gate-crasher: {n}", "Colado: {n}"],
  "azm.again": ["العب مرة ثانية", "Play again", "Jugar otra vez"],
  "azm.cBad": ["عدد الطفيليين", "Gate-crashers", "Colados"],
  "azm.cTime": ["وقت الطبخ (دقيقة)", "Cooking time (min)", "Tiempo de cocina (min)"],
  "azm.cPer": ["مكوّنات لكل لاعب", "Ingredients per player", "Ingredientes por jugador"],
  "azm.cMeet": ["وقت المجلس (ث)", "Majlis time (s)", "Tiempo de asamblea (s)"],
  "azm.b.list": [
    "{n} دائمًا يمّ القدر لما يملح",
    "{n} is near the pot every time it gets salty",
    "{n} siempre está cerca cuando se sala",
  ],
  "azm.b.no": [
    "كنت أجيب مكوّنات، ما شفت شي",
    "I was fetching stuff, saw nothing",
    "Estaba trayendo cosas, no vi nada",
  ],
  "azm.b.ask": ["منو كان يمّ القدر؟", "Who was near the pot?", "¿Quién estaba cerca de la olla?"],
  "azm.b.wait": [
    "خلونا نتأكد قبل ما نطرد",
    "Let's be sure before sending anyone home",
    "Asegurémonos antes de echar a alguien",
  ],
});

/* ===== الحارة (عدّلها هنا) ===== */
const W = 1500,
  H = 1100,
  M = 13,
  SPEED = 195,
  POT = [700, 540];
/* المحل: x,y,w,h ثم نقطة الوقوف ثم الرمز واللون واللعبة المصغّرة */
const SHOPS = {
  bread: [110, 80, 240, 140, 230, 252, "🍞", "#c98a4b", "weigh"],
  veg: [480, 60, 250, 130, 605, 222, "🍅", "#4f9a57", "fresh"],
  meat: [860, 80, 230, 140, 975, 252, "🥩", "#b4524a", "weigh"],
  spice: [70, 440, 190, 160, 292, 520, "🌶️", "#c4672b", "memo"],
  dates: [110, 830, 260, 190, 240, 798, "🌴", "#6f8f3a", "fresh"],
  water: [530, 900, 220, 130, 640, 868, "💧", "#3f86b5", "pour"],
  fish: [1290, 430, 210, 190, 1258, 525, "🐟", "#2d7f8f", "memo"],
  laban: [900, 860, 230, 150, 1015, 828, "🥛", "#8a7bb5", "pour"],
};
const GEN = [1100, 330, 90, 80, 1080, 440];
const HOUSES = [
  [440, 330, 120, 90],
  [830, 320, 110, 90],
  [420, 680, 120, 90],
  [900, 640, 120, 90],
];
const RIVER = [1310, 0, 190, 1100];
const ITEMS = Object.keys(SHOPS);
const SOLID = [
  ...ITEMS.map((k) => SHOPS[k].slice(0, 4)),
  GEN.slice(0, 4),
  ...HOUSES,
  RIVER,
  [POT[0] - 30, POT[1] - 26, 60, 52],
];
const walk = (x, y) =>
  x >= M &&
  y >= M &&
  x <= W - M &&
  y <= H - M &&
  !SOLID.some(([a, b, w, h]) => x > a - M && x < a + w + M && y > b - M && y < b + h + M);
const d2 = (a, b, c, d) => (a - c) * (a - c) + (b - d) * (b - d);
const inR = (p, x, y, r) => d2(p[0], p[1], x, y) < r * r;
const spawn = (i, n) => {
  const a = (i / n) * Math.PI * 2;
  return [POT[0] + Math.cos(a) * 120, POT[1] + Math.sin(a) * 85];
};
const COLS = [
  "#c0392b",
  "#2f5fd8",
  "#2f9e4f",
  "#d85aa6",
  "#e07b1f",
  "#c9a21a",
  "#7f8c8d",
  "#8a4cd8",
  "#7b4b2a",
  "#1fa3b5",
  "#6aa827",
  "#34495e",
];
const DEF = { bad: 1, min: 4, per: 8, meet: 60 },
  SEE = 360,
  SEE_DARK = 150,
  SALT_CD = 22,
  DARK_CD = 55,
  SALT_LAG = 5000;
const cfg = () => Object.assign({}, DEF, A.store.get("azmCfg", {}));

let L = null,
  S = null,
  V = null,
  me = { x: 0, y: 0 },
  loop = 0,
  tick = 0,
  keys = {},
  joy = null,
  lastSent = "",
  task = null,
  sel = null,
  toastAt = 0;

/* ===== المنطق (المنظّم) ===== */
function start(l) {
  const ps = l.h.players,
    n = ps.length,
    c = cfg();
  const bad = A.shuf([...Array(n).keys()]).slice(
    0,
    Math.max(1, Math.min(c.bad, Math.floor((n - 1) / 3) || 1)),
  );
  const total = c.per * n,
    need = {},
    got = {};
  ITEMS.forEach((k) => {
    need[k] = 0;
    got[k] = 0;
  });
  A.shuf(ITEMS.slice()).forEach((k, i) => {
    need[k] = Math.floor(total / 8) + (i < total % 8 ? 1 : 0);
  });
  S = {
    n,
    c,
    ids: ps.map((p) => p.id),
    names: ps.map((p) => p.name),
    bot: ps.map((p) => !!p.bot),
    bad,
    on: ps.map(() => true),
    pos: ps.map((_, i) => spawn(i, n)),
    hand: ps.map(() => null),
    need,
    got,
    left: c.min * 60,
    salt: ps.map(() => SALT_CD * 0.6),
    dk: ps.map(() => DARK_CD * 0.5),
    bell: ps.map(() => 1),
    dark: false,
    near: [],
    salts: [],
    trail: [],
    news: null,
    nid: 0,
    ph: "play",
    tp: 1,
    meet: null,
    out: null,
    end: null,
    chat: [],
    at: Date.now(),
    B: ps.map(() => ({ p: [], wait: 0, go: null, sus: {}, vote: 0, said: false, ring: 0 })),
  };
  clearInterval(tick);
  tick = setInterval(step, 100);
  A.Voice && A.Voice.keepAwake && A.Voice.keepAwake(true);
}
const isBad = (i) => S.bad.includes(i);
const cooks = () => S.on.filter((o, i) => o && !isBad(i)).length,
  bads = () => S.on.filter((o, i) => o && isBad(i)).length;
const missing = (k) => S.need[k] - S.got[k] - S.hand.filter((h, i) => h === k && S.on[i]).length;
const total = () => ITEMS.reduce((a, k) => a + S.need[k], 0),
  have = () => ITEMS.reduce((a, k) => a + S.got[k], 0);
const say = (k, v) => {
  S.news = { id: ++S.nid, k, v: v || {} };
};
function over() {
  if (S.ph === "end") return true;
  const e = !bads()
    ? ["cook", "out"]
    : have() >= total()
      ? ["cook", "pot"]
      : S.left <= 0
        ? ["bad", "time"]
        : cooks() <= bads()
          ? ["bad", "few"]
          : null;
  if (!e) return false;
  S.ph = "end";
  S.end = { w: e[0], why: e[1] };
  return true;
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
  if (i < 0 || !S.on[i]) return;
  if (S.ph === "meet") {
    if (a.k === "chat") {
      const m = String(a.m || "")
        .replace(/[\u0000-\u001f<>]/g, "")
        .slice(0, 80)
        .trim();
      if (m) talk(i, m);
    } else if (a.k === "vote" && S.meet.votes[i] === undefined) {
      const v = a.v === "skip" ? "skip" : Number.isInteger(a.v) && S.on[a.v] ? a.v : null;
      if (v !== null) castVote(i, v);
    }
    return;
  }
  if (S.ph !== "play") return;
  if (a.k === "mv") {
    const x = +a.x,
      y = +a.y;
    if (
      isFinite(x) &&
      isFinite(y) &&
      a.tp === S.tp &&
      walk(x, y) &&
      d2(x, y, S.pos[i][0], S.pos[i][1]) < 260 * 260
    )
      S.pos[i] = [x, y];
  } else if (a.k === "take") take(i, a.i);
  else if (a.k === "drop") drop(i);
  else if (a.k === "fix") {
    if (S.dark && inR(S.pos[i], GEN[4], GEN[5], 110)) fix();
  } else if (a.k === "salt") salt(i);
  else if (a.k === "dark") dark(i);
  else if (a.k === "bell" && S.bell[i] > 0 && inR(S.pos[i], ...POT, 150)) {
    S.bell[i]--;
    meeting(i);
  }
}
function take(i, k) {
  const s = SHOPS[k];
  if (!s || S.hand[i] || missing(k) <= 0 || !inR(S.pos[i], s[4], s[5], 110)) return false;
  S.hand[i] = k;
  return true;
}
function drop(i) {
  const k = S.hand[i];
  if (!k || !inR(S.pos[i], ...POT, 130)) return;
  S.hand[i] = null;
  if (S.got[k] < S.need[k]) S.got[k]++;
  over();
}
function salt(i) {
  if (!isBad(i) || S.salt[i] > 0 || !inR(S.pos[i], ...POT, 130) || have() < 1) return false;
  S.salt[i] = SALT_CD;
  const now = Date.now();
  /* الأثر: كل من كان قرب القدر آخر 8 ثوانٍ، وبضمنهم الفاعل */
  const who = new Set([i]);
  S.near.forEach(([at, j]) => {
    if (now - at < 8000 && S.on[j]) who.add(j);
  });
  S.salts.push({ at: now + SALT_LAG, who: A.shuf([...who]) });
  return true;
}
function dark(i) {
  if (!isBad(i) || S.dk[i] > 0 || S.dark) return false;
  S.dk[i] = DARK_CD;
  S.dark = true;
  say("azm.power");
  return true;
}
function fix() {
  S.dark = false;
  say("azm.powerOk");
}
function talk(i, m) {
  S.chat.push([i, m]);
  if (S.chat.length > 40) S.chat.shift();
}
function castVote(i, v) {
  S.meet.votes[i] = v;
  if (S.on.every((o, k) => !o || S.meet.votes[k] !== undefined))
    S.meet.until = Math.min(S.meet.until, Date.now() + 1200);
}
function meeting(by) {
  const now = Date.now();
  S.ph = "meet";
  S.meet = { by, votes: {}, until: now + S.c.meet * 1000 };
  S.chat = [];
  S.B.forEach((b) => {
    b.p = [];
    b.wait = 0;
    b.go = null;
    b.said = false;
    b.vote = now + 5000 + A.rnd(Math.max(3000, S.c.meet * 450));
  });
}
function step() {
  if (!S) return;
  const now = Date.now(),
    dt = Math.min(1, (now - S.at) / 1000);
  S.at = now;
  if (S.ph === "play") {
    S.left -= dt;
    S.salt = S.salt.map((c) => Math.max(0, c - dt));
    S.dk = S.dk.map((c) => Math.max(0, c - dt));
    S.pos.forEach((p, i) => {
      if (S.on[i] && inR(p, ...POT, 150)) S.near.push([now, i]);
    });
    S.near = S.near.filter((x) => now - x[0] < 8000);
    S.salts = S.salts.filter((s) => {
      if (now < s.at) return true;
      const ruin = Math.max(3, Math.round((S.n * 0.6) / S.bad.length)); // الضرر يتناسب مع عدد اللاعبين
      let n = 0;
      for (; n < ruin; n++) {
        const g = ITEMS.filter((k) => S.got[k] > 0);
        if (!g.length) break;
        S.got[A.pick(g)]--;
      }
      S.trail.push(s.who);
      say("azm.salted", { n, l: s.who.map((j) => S.names[j]).join("، ") });
      S.B.forEach((b, j) => {
        if (S.bot[j])
          s.who.forEach((w) => {
            if (w !== j) b.sus[w] = (b.sus[w] || 0) + 1 / s.who.length + 0.3;
          });
      });
      return false;
    });
    if (!over()) bots(now, dt);
  } else if (S.ph === "meet") {
    botsMeet(now);
    if (now >= S.meet.until) {
      const tl = {};
      Object.values(S.meet.votes).forEach((v) => {
        tl[v] = (tl[v] || 0) + 1;
      });
      const top = Math.max(0, ...Object.values(tl)),
        best = Object.keys(tl).filter((k) => tl[k] === top);
      const o = best.length === 1 && best[0] !== "skip" ? +best[0] : null;
      if (o != null) {
        S.on[o] = false;
        S.hand[o] = null;
      }
      S.out = { o, bad: o != null && isBad(o), left: bads(), until: now + 4500 };
      S.ph = "out";
    }
  } else if (S.ph === "out" && now >= S.out.until) {
    if (!over()) {
      S.ph = "play";
      S.tp++;
      S.near = [];
      S.salts = [];
      S.pos = S.pos.map((_, i) => spawn(i, S.n));
      S.salt = S.salt.map((c) => Math.max(c, 12));
      S.B.forEach((b) => {
        b.p = [];
        b.wait = 0;
        b.go = null;
        b.ring = 0;
      });
    }
  }
  push();
}
function push() {
  if (!S || !L.h) return;
  const now = Date.now(),
    end = S.ph === "end";
  L.h.all((p) => {
    const i = S.ids.indexOf(p.id),
      bad = i >= 0 && isBad(i),
      on = i >= 0 && S.on[i],
      R = on ? (S.dark && !bad ? SEE_DARK : SEE) + 40 : 1e5;
    return {
      t: "v",
      v: {
        me: i,
        ph: S.ph,
        names: S.names,
        on: S.on,
        tp: S.tp,
        left: Math.max(0, Math.ceil(S.left)),
        dark: S.dark,
        /* من خارج مدى الرؤية لا يُرسل موقعه أصلًا */
        pos: S.pos.map((q, j) =>
          j === i || (S.on[j] && (i < 0 || inR(q, S.pos[i][0], S.pos[i][1], R)))
            ? [Math.round(q[0]), Math.round(q[1])]
            : null,
        ),
        hand: S.hand.map((h, j) => (S.on[j] ? h : null)),
        need: S.need,
        got: S.got,
        free: ITEMS.filter((k) => missing(k) > 0),
        bad: bad || end ? S.bad : [],
        role: bad ? "bad" : "cook",
        salt: bad ? Math.ceil(S.salt[i]) : 0,
        dk: bad ? Math.ceil(S.dk[i]) : 0,
        bell: on ? S.bell[i] : 0,
        news: S.news,
        trail: S.trail.slice(-4),
        meet:
          S.ph === "meet"
            ? {
                by: S.meet.by,
                left: Math.max(0, Math.ceil((S.meet.until - now) / 1000)),
                voted: Object.keys(S.meet.votes).map(Number),
                mine: S.meet.votes[i] === undefined ? null : S.meet.votes[i],
              }
            : null,
        chat: S.ph === "meet" ? S.chat : null,
        out: S.ph === "out" ? { o: S.out.o, bad: S.out.bad, left: S.out.left } : null,
        end: S.end,
      },
    };
  });
}
function stopHost() {
  clearInterval(tick);
  tick = 0;
  S = null;
}

/* ===== الروبوتات ===== */
const GS = 20,
  GW = Math.ceil(W / GS),
  GH = Math.ceil(H / GS);
let GRID = null;
const grid = () =>
  GRID ||
  (GRID = Uint8Array.from({ length: GW * GH }, (_, k) =>
    walk((k % GW) * GS + GS / 2, ((k / GW) | 0) * GS + GS / 2) ? 1 : 0,
  ));
function cellOf(x, y) {
  const g = grid(),
    cx = Math.floor(x / GS),
    cy = Math.floor(y / GS);
  if (cx >= 0 && cy >= 0 && cx < GW && cy < GH && g[cy * GW + cx]) return cy * GW + cx;
  let best = -1,
    bd = 1e9;
  for (let k = 0; k < g.length; k++)
    if (g[k]) {
      const dx = (k % GW) - cx,
        dy = ((k / GW) | 0) - cy,
        d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
  return best;
}
const los = (a, b) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8);
  for (let k = 1; k < n; k++)
    if (!walk(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)) return false;
  return true;
};
function path(ax, ay, bx, by) {
  const g = grid(),
    s = cellOf(ax, ay),
    e = cellOf(bx, by);
  if (s < 0 || e < 0) return [];
  const prev = new Int32Array(g.length).fill(-1),
    q = [s];
  prev[s] = s;
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    if (c === e) break;
    const x = c % GW,
      y = (c / GW) | 0;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx,
        ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const n = ny * GW + nx;
      if (g[n] && prev[n] < 0) {
        prev[n] = c;
        q.push(n);
      }
    }
  }
  if (prev[e] < 0) return [];
  const pts = [];
  for (let c = e; c !== s; c = prev[c]) pts.push([(c % GW) * GS + GS / 2, ((c / GW) | 0) * GS + GS / 2]);
  pts.reverse();
  if (walk(bx, by)) pts.push([bx, by]);
  const out = [];
  let cur = [ax, ay],
    k = 0;
  while (k < pts.length) {
    let j = k;
    while (j + 1 < pts.length && los(cur, pts[j + 1])) j++;
    out.push(pts[j]);
    cur = pts[j];
    k = j + 1;
  }
  return out;
}
const potSpot = () => {
  const a = A.rnd(628) / 100;
  return [POT[0] + Math.cos(a) * 75, POT[1] + Math.sin(a) * 65];
};
function plan(i, b) {
  const bad = isBad(i),
    h = S.hand[i];
  if (S.dark && !bad) {
    /* الأقرب للمولّدة يصلّحها */
    let best = -1,
      bd = 1e9;
    S.pos.forEach((p, j) => {
      if (S.bot[j] && S.on[j] && !isBad(j)) {
        const d = d2(p[0], p[1], GEN[4], GEN[5]);
        if (d < bd) {
          bd = d;
          best = j;
        }
      }
    });
    if (best === i) return { k: "gen", at: [GEN[4], GEN[5]] };
  }
  if (h) return { k: "pot", at: potSpot() };
  const fr = ITEMS.filter((k) => missing(k) > 0);
  if (bad && S.salt[i] <= 0 && have() > 1 && A.rnd(2) === 0) return { k: "lurk", at: potSpot() };
  if (fr.length && A.rnd(100) < (bad ? 55 : 85)) {
    const k = A.pick(fr);
    return { k: "shop", i: k, at: [SHOPS[k][4], SHOPS[k][5]] };
  }
  if (!bad && susTop(i) && S.bell[i] > 0 && !b.ring && A.rnd(3) === 0) return { k: "bell", at: potSpot() };
  const s = SHOPS[A.pick(ITEMS)];
  return { k: "walk", at: [s[4], s[5]] };
}
/* المشتبه به: الأعلى شكًّا وبفارق واضح عن الثاني */
function susTop(i) {
  const e = Object.entries(S.B[i].sus)
    .filter(([k]) => S.on[k])
    .sort((a, b) => b[1] - a[1]);
  return e.length && e[0][1] >= 1.4 && e[0][1] - (e[1] ? e[1][1] : 0) >= 0.35 ? { i: +e[0][0] } : null;
}
function bots(now, dt) {
  for (let i = 0; i < S.n; i++) {
    const b = S.B[i],
      me = S.pos[i];
    if (!S.bot[i] || !S.on[i] || S.ph !== "play") continue;
    if (isBad(i)) {
      if (
        S.salt[i] <= 0 &&
        inR(me, ...POT, 120) &&
        (new Set(S.near.map((x) => x[1])).size >= 3 || A.rnd(60) === 0)
      )
        salt(i);
      if (S.dk[i] <= 0 && A.rnd(150) === 0) dark(i);
    }
    if (b.wait) {
      if (now < b.wait) continue;
      b.wait = 0;
      const g = b.go;
      b.go = null;
      if (g) {
        if (g.k === "shop") take(i, g.i);
        else if (g.k === "pot") {
          drop(i);
          if (S.ph !== "play") return;
        } else if (g.k === "gen") {
          if (S.dark) fix();
        } else if (g.k === "bell" && susTop(i) && S.bell[i] > 0) {
          S.bell[i]--;
          b.ring = 1;
          meeting(i);
          return;
        }
      }
    }
    if (!b.p.length) {
      b.go = plan(i, b);
      b.p = path(me[0], me[1], b.go.at[0], b.go.at[1]);
      if (!b.p.length) {
        b.wait = now + 300;
        continue;
      }
    }
    let mv = SPEED * 0.72 * dt;
    while (mv > 0 && b.p.length) {
      const [tx, ty] = b.p[0],
        dx = tx - me[0],
        dy = ty - me[1],
        d = Math.hypot(dx, dy);
      if (d <= mv) {
        me[0] = tx;
        me[1] = ty;
        mv -= d;
        b.p.shift();
      } else {
        me[0] += (dx / d) * mv;
        me[1] += (dy / d) * mv;
        mv = 0;
      }
    }
    if (!b.p.length) {
      const k = b.go && b.go.k;
      b.wait =
        now +
        (k === "shop"
          ? 3500 + A.rnd(3500)
          : k === "gen"
            ? 3000
            : k === "lurk"
              ? 2500 + A.rnd(3000)
              : k === "walk"
                ? 1000 + A.rnd(2500)
                : 500 + A.rnd(900));
    }
  }
}
function botsMeet(now) {
  S.B.forEach((b, i) => {
    if (!S.bot[i] || !S.on[i] || S.meet.votes[i] !== undefined) return;
    const bad = isBad(i),
      top = susTop(i);
    if (!b.said && now > b.vote - 3000) {
      b.said = true;
      const o = S.on.map((_, k) => k).filter((k) => S.on[k] && k !== i && !isBad(k));
      if (!bad && top) talk(i, { k: "azm.b.list", n: S.names[top.i] });
      else if (bad && S.trail.length && A.rnd(2) === 0 && o.length)
        talk(i, { k: "azm.b.list", n: S.names[A.pick(o)] });
      else talk(i, { k: A.pick(["azm.b.no", "azm.b.ask", "azm.b.wait"]) });
    }
    if (now < b.vote) return;
    let v = "skip";
    if (!bad) {
      if (top) v = top.i;
    } else {
      const tl = {};
      Object.values(S.meet.votes).forEach((x) => {
        if (x !== "skip" && !isBad(x)) tl[x] = (tl[x] || 0) + 1;
      });
      const k = Object.keys(tl).sort((a, c) => tl[c] - tl[a])[0];
      if (k != null) v = +k;
    }
    castVote(i, v);
  });
}

/* ===== الرسم ===== */
let cv = null,
  ctx = null,
  lastPh = "",
  lastNews = 0;
const set = (el, h) => {
  if (el && el._h !== h) {
    el._h = h;
    el.innerHTML = h;
  }
};
function build() {
  L.play.innerHTML = `<div class="azm"><div class="ztop"><b id="zTime"></b><div class="abar"><i id="zBar"></i></div><span id="zRole"></span></div>
      <div class="acv"><canvas id="zCv"></canvas><div class="atasks" id="zNeed"></div><div class="znews hide" id="zNews" role="status"></div>
        <div class="abtns"><button id="zMain" class="ab" disabled></button><button id="zBell" class="ab hide">${esc(t("azm.bell"))}</button><button id="zSalt" class="ab red hide"></button><button id="zDark" class="ab dark hide"></button></div></div>
      <div id="zOver" class="aover hide"></div></div>`;
  cv = $("zCv");
  ctx = cv.getContext("2d");
  size();
}
function size() {
  if (!cv || !document.body.contains(cv)) return;
  const r = cv.parentNode.getBoundingClientRect(),
    k = Math.min(2, window.devicePixelRatio || 1);
  if (!r.width) return;
  cv.width = r.width * k;
  cv.height = r.height * k;
  cv.style.width = r.width + "px";
  cv.style.height = r.height + "px";
}
const rr = (x, y, w, h, r) => {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
};
const txt = (s, x, y, f, c) => {
  ctx.font = f;
  ctx.fillStyle = c;
  ctx.textAlign = "center";
  ctx.fillText(s, x, y);
};
const F = "Tajawal,sans-serif";
/* العمّ: دشداشة ملوّنة وغطاء رأس وشارب — يختلف الغطاء حسب المقعد (شماغ، سدارة، عرقچين، أصلع) */
function uncle(x, y, i, label, item) {
  const c = COLS[i % 12],
    h = i % 4;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(0,0,0,.22)";
  ctx.beginPath();
  ctx.ellipse(0, 17, 15, 5, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(-7, -3);
  ctx.lineTo(7, -3);
  ctx.lineTo(14, 17);
  ctx.lineTo(-14, 17);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.55)";
  ctx.fillRect(-1, -2, 2, 13);
  ctx.fillStyle = "#e3b48c";
  ctx.beginPath();
  ctx.arc(0, -11, 9, 0, 7);
  ctx.fill();
  if (h === 0) {
    ctx.fillStyle = "#f4f1ea";
    ctx.beginPath();
    ctx.arc(0, -12, 11, Math.PI, 0);
    ctx.lineTo(12, 1);
    ctx.lineTo(7, -5);
    ctx.lineTo(7, -11);
    ctx.lineTo(-7, -11);
    ctx.lineTo(-7, -5);
    ctx.lineTo(-12, 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#1c1c1c";
    ctx.fillRect(-10, -19, 20, 3);
  } else if (h === 1) {
    ctx.fillStyle = "#2b2b33";
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.quadraticCurveTo(0, -30, 11, -14);
    ctx.closePath();
    ctx.fill();
  } else if (h === 2) {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(0, -13, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = c;
    ctx.fillRect(-9, -15, 18, 2);
  } else {
    ctx.fillStyle = "#5b4636";
    ctx.fillRect(-10, -13, 3, 6);
    ctx.fillRect(7, -13, 3, 6);
  }
  ctx.fillStyle = "#20160f";
  ctx.fillRect(-4.5, -12, 2.4, 2.4);
  ctx.fillRect(2.1, -12, 2.4, 2.4);
  ctx.fillStyle = h === 3 ? "#9a9a9a" : "#2a1c12";
  ctx.beginPath();
  ctx.ellipse(-3, -6, 4, 1.9, 0.25, 0, 7);
  ctx.ellipse(3, -6, 4, 1.9, -0.25, 0, 7);
  ctx.fill();
  if (item) {
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.beginPath();
    ctx.arc(15, 2, 10, 0, 7);
    ctx.fill();
    txt(SHOPS[item][6], 15, 7, "13px sans-serif", "#000");
  }
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,255,255,.85)";
  ctx.font = "700 12px " + F;
  ctx.textAlign = "center";
  ctx.strokeText(label, x, y - 32);
  txt(label, x, y - 32, "700 12px " + F, "#1b2442");
}
function map(v) {
  ctx.fillStyle = "#d9c39a";
  ctx.fillRect(0, 0, W, H);
  /* ممرّات الحارة */
  ctx.strokeStyle = "#cbb286";
  ctx.lineWidth = 46;
  ctx.lineCap = "round";
  ITEMS.forEach((k) => {
    const s = SHOPS[k];
    ctx.beginPath();
    ctx.moveTo(...POT);
    ctx.quadraticCurveTo(POT[0], s[5], s[4], s[5]);
    ctx.stroke();
  });
  ctx.fillStyle = "#e6d6b4";
  ctx.beginPath();
  ctx.ellipse(POT[0], POT[1], 170, 125, 0, 0, 7);
  ctx.fill();
  ctx.strokeStyle = "#b99a63";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#4f97a8";
  ctx.fillRect(...RIVER);
  ctx.strokeStyle = "rgba(255,255,255,.35)";
  ctx.lineWidth = 2;
  for (let y = 30; y < H; y += 70) {
    ctx.beginPath();
    ctx.moveTo(1345, y);
    ctx.quadraticCurveTo(1385, y - 12, 1425, y);
    ctx.stroke();
  }
  HOUSES.forEach(([x, y, w, h]) => {
    ctx.fillStyle = "#b98d5e";
    rr(x, y, w, h, 6);
    ctx.fill();
    ctx.fillStyle = "#a67a4c";
    ctx.fillRect(x + 8, y + 8, w - 16, h - 34);
    ctx.fillStyle = "#6b4a2c";
    ctx.fillRect(x + w / 2 - 10, y + h - 24, 20, 24);
    ctx.fillStyle = "#f3d98b";
    ctx.fillRect(x + 14, y + h - 20, 16, 12);
    ctx.fillRect(x + w - 30, y + h - 20, 16, 12);
  });
  ITEMS.forEach((k) => {
    const [x, y, w, h, sx, sy, em, c] = SHOPS[k];
    if (k === "dates") {
      ctx.fillStyle = "#8fae54";
      rr(x, y, w, h, 12);
      ctx.fill();
      for (let a = 0; a < 3; a++)
        for (let b = 0; b < 2; b++) txt("🌴", x + 50 + a * 80, y + 85 + b * 75, "44px sans-serif", "#000");
    } else {
      ctx.fillStyle = "#efe2c4";
      rr(x, y, w, h, 8);
      ctx.fill();
      ctx.fillStyle = c;
      rr(x, y, w, h * 0.55, 8);
      ctx.fill();
      const down = sy > y + h,
        ay = down ? y + h - 14 : y;
      for (let a = 0; a < w / 20; a++) {
        ctx.fillStyle = a % 2 ? "#fff" : c;
        ctx.fillRect(x + a * 20, ay, Math.min(20, w - a * 20), 14);
      }
      txt(em, x + w / 2, y + h * 0.42, "34px sans-serif", "#000");
    }
    txt(t("azm.s." + k), x + w / 2, y + h * 0.8, "700 17px " + F, "#3a2a18");
    const want = v.free.includes(k) && !v.hand[v.me] && v.on[v.me];
    ctx.strokeStyle = want ? "#e0a100" : "rgba(90,70,40,.35)";
    ctx.lineWidth = want ? 4 : 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 20, 0, 7);
    ctx.stroke();
  });
  const g = GEN;
  ctx.fillStyle = v.dark ? "#7a2f2f" : "#5c6773";
  rr(g[0], g[1], g[2], g[3], 6);
  ctx.fill();
  txt(v.dark ? "⚠️" : "⚡", g[0] + 45, g[1] + 44, "30px sans-serif", "#000");
  txt(t("azm.s.gen"), g[0] + 45, g[1] + 70, "700 14px " + F, "#fff");
  ctx.strokeStyle = v.dark ? "#ff5a3c" : "rgba(90,70,40,.35)";
  ctx.lineWidth = v.dark ? 4 : 2;
  ctx.beginPath();
  ctx.arc(g[4], g[5], 20, 0, 7);
  ctx.stroke();
  /* القدر: يمتلئ مع تقدّم الطبخ */
  const [px, py] = POT,
    pc = pct(v);
  ctx.fillStyle = "#e2762b";
  for (let a = -1; a < 2; a++) {
    ctx.beginPath();
    ctx.moveTo(px + a * 18 - 8, py + 30);
    ctx.quadraticCurveTo(px + a * 18, py + 6, px + a * 18 + 8, py + 30);
    ctx.fill();
  }
  ctx.fillStyle = "#3b3f46";
  ctx.beginPath();
  ctx.ellipse(px, py + 4, 36, 24, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#22252a";
  ctx.beginPath();
  ctx.ellipse(px, py - 8, 34, 14, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#c9772e";
  ctx.beginPath();
  ctx.ellipse(px, py - 8, 34 * Math.max(0.12, pc), 14 * Math.max(0.12, pc), 0, 0, 7);
  ctx.fill();
}
const pct = (v) => {
  let n = 0,
    g = 0;
  ITEMS.forEach((k) => {
    n += v.need[k];
    g += v.got[k];
  });
  return n ? g / n : 0;
};
function draw() {
  const v = V;
  if (!v || !ctx || !cv.width) return;
  const cw = cv.width,
    ch = cv.height,
    z = Math.max(cw, ch) / 800;
  const cx = Math.max(cw / 2 / z - 60, Math.min(W - cw / 2 / z + 60, me.x)),
    cy = Math.max(ch / 2 / z - 60, Math.min(H - ch / 2 / z + 60, me.y));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#b89a68";
  ctx.fillRect(0, 0, cw, ch);
  ctx.setTransform(z, 0, 0, z, cw / 2 - cx * z, ch / 2 - cy * z);
  map(v);
  v.pos
    .map((p, i) => (p && i !== v.me && v.on[i] ? [...lerp(i, p), i] : null))
    .filter(Boolean)
    .concat(v.me >= 0 && v.on[v.me] ? [[me.x, me.y, v.me]] : [])
    .sort((a, b) => a[1] - b[1])
    .forEach(([x, y, i]) =>
      uncle(x, y, i, v.names[i] + (v.role === "bad" && v.bad.includes(i) ? " 🧂" : ""), v.hand[i]),
    );
  if (v.me >= 0 && v.on[v.me]) {
    const R = v.dark && v.role !== "bad" ? SEE_DARK : SEE,
      sx = cw / 2 + (me.x - cx) * z,
      sy = ch / 2 + (me.y - cy) * z;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = ctx.createRadialGradient(sx, sy, R * z * 0.65, sx, sy, R * z);
    g.addColorStop(0, "rgba(16,20,45,0)");
    g.addColorStop(1, v.dark ? "rgba(8,10,26,.97)" : "rgba(16,20,45,.72)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cw, ch);
  }
  if (joy) {
    const k = cv.width / cv.clientWidth;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(joy.x0, joy.y0, 46 * k, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(joy.x, joy.y, 20 * k, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
let sm = {};
function lerp(i, p) {
  const s = sm[i] || (sm[i] = [p[0], p[1]]);
  s[0] += (p[0] - s[0]) * 0.3;
  s[1] += (p[1] - s[1]) * 0.3;
  if (d2(s[0], s[1], p[0], p[1]) > 200 * 200) {
    s[0] = p[0];
    s[1] = p[1];
  }
  return s;
}
function frame(ts) {
  loop = requestAnimationFrame(frame);
  const v = V;
  if (!v) return;
  const dt = Math.min(0.05, (ts - (frame.l || ts)) / 1000);
  frame.l = ts;
  if (v.ph === "play" && !task) {
    let dx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0),
      dy = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0);
    if (joy) {
      const k = cv.width / cv.clientWidth,
        jx = (joy.x - joy.x0) / k,
        jy = (joy.y - joy.y0) / k,
        m = Math.hypot(jx, jy);
      if (m > 7) {
        dx = jx / Math.max(m, 34);
        dy = jy / Math.max(m, 34);
      }
    }
    const m = Math.hypot(dx, dy);
    if (m > 1) {
      dx /= m;
      dy /= m;
    }
    if (m) {
      const nx = me.x + dx * SPEED * dt,
        ny = me.y + dy * SPEED * dt;
      if (walk(nx, ny)) {
        me.x = nx;
        me.y = ny;
      } else if (walk(nx, me.y)) me.x = nx;
      else if (walk(me.x, ny)) me.y = ny;
    }
  }
  draw();
}
/* ما الذي يستطيع اللاعب فعله الآن؟ */
function near() {
  const v = V,
    p = [me.x, me.y],
    r = {};
  if (v.me < 0 || !v.on[v.me]) return r;
  const h = v.hand[v.me];
  if (v.dark && inR(p, GEN[4], GEN[5], 75)) r.do = { k: "fix" };
  else if (h && inR(p, ...POT, 105)) r.do = { k: "drop" };
  else if (!h) {
    const s = ITEMS.find((k) => v.free.includes(k) && inR(p, SHOPS[k][4], SHOPS[k][5], 65));
    if (s) r.do = { k: "take", i: s };
  }
  r.pot = inR(p, ...POT, 115);
  return r;
}
const mmss = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
function hud() {
  const v = V;
  if (!v || !$("zBar")) return;
  const on = v.me >= 0 && v.on[v.me],
    bad = v.role === "bad",
    n = near();
  $("zBar").style.width = Math.round(pct(v) * 100) + "%";
  $("zTime").textContent = mmss(v.left);
  $("zTime").className = v.left <= 30 ? "low" : "";
  $("zRole").textContent = on ? t(bad ? "azm.youBad" : "azm.youCook") : t("azm.home");
  $("zRole").className = bad ? "imp" : "";
  set(
    $("zNeed"),
    ITEMS.map(
      (k) =>
        `<span class="${v.got[k] >= v.need[k] ? "done" : ""}">${SHOPS[k][6]} ${v.got[k]}/${v.need[k]}</span>`,
    ).join("") + (bad && on ? `<small>${esc(t("azm.badTip"))}</small>` : ""),
  );
  const mb = $("zMain"),
    d = n.do;
  mb.disabled = !d;
  mb.classList.toggle("hide", !on);
  mb.textContent = d
    ? d.k === "take"
      ? t("azm.take") + " " + SHOPS[d.i][6]
      : t("azm." + d.k)
    : v.hand[v.me]
      ? t("azm.drop")
      : t("azm.take");
  $("zBell").classList.toggle("hide", !(on && n.pot && v.bell > 0));
  $("zSalt").classList.toggle("hide", !(bad && on));
  $("zSalt").disabled = v.salt > 0 || !n.pot || pct(v) === 0;
  $("zSalt").textContent = "🧂 " + t("azm.salt") + (v.salt ? " " + v.salt : "");
  $("zDark").classList.toggle("hide", !(bad && on));
  $("zDark").disabled = v.dk > 0 || v.dark;
  $("zDark").textContent = t("azm.dark") + (v.dk ? " " + v.dk : "");
  const nw = $("zNews");
  if (v.news && v.news.id !== lastNews) {
    lastNews = v.news.id;
    toastAt = Date.now() + (v.news.k === "azm.salted" ? 8000 : 3500);
    nw.textContent = t(v.news.k, v.news.v);
    nw.classList.remove("hide");
    A.Voice && A.Voice.chime && A.Voice.chime(v.news.k === "azm.powerOk" ? "tick" : "alert");
    if (v.news.k !== "azm.powerOk" && navigator.vibrate) navigator.vibrate(60);
  }
  if (Date.now() > toastAt) nw.classList.add("hide");
}
const trails = (v) =>
  `<h3 class="lh">${esc(t("azm.trail"))}</h3>${v.trail.length ? `<ul class="ztrail">${v.trail.map((w) => `<li>🧂 ${w.map((i) => `<b style="--c:${COLS[i % 12]}">${esc(v.names[i])}</b>`).join("")}</li>`).join("")}</ul>` : `<p class="sub">${esc(t("azm.noTrail"))}</p>`}`;
function overlay() {
  const v = V,
    o = $("zOver");
  if (!o) return;
  if (v.ph === "play") {
    if (!task) {
      o.classList.add("hide");
      o.dataset.ph = "";
    }
    return;
  }
  endTask(true);
  o.classList.remove("hide");
  if (v.ph === "meet") {
    const m = v.meet,
      on = v.me >= 0 && v.on[v.me],
      vt = m.mine != null;
    if (o.dataset.ph !== "meet") {
      o.dataset.ph = "meet";
      o._h = null;
      o.innerHTML = `<h2 id="zH"></h2><p class="sub">${esc(t("azm.called", { n: v.names[m.by] }))}</p><div>${trails(v)}</div><div id="zV"></div><div class="achat" id="zC"></div>
          ${on ? `<div class="mrow"><input class="qin" id="zMsg" maxlength="80" placeholder="${esc(t("azm.chatPh"))}"><button class="main" data-z="send">${esc(t("azm.send"))}</button></div>` : `<p class="note">${esc(t("azm.watch"))}</p>`}`;
    }
    set($("zH"), esc(t("azm.majlis")) + " · " + m.left);
    set(
      $("zV"),
      `<div class="avote">${v.names.map((nm, i) => `<button class="chip${v.on[i] ? "" : " dead"}" data-v="${i}"${!on || vt || !v.on[i] ? " disabled" : ""} aria-pressed="${m.mine === i || sel === i}" style="--c:${COLS[i % 12]}">${esc(nm)}${m.voted.includes(i) ? " ✓" : ""}</button>`).join("")}
        <button class="chip" data-v="skip"${!on || vt ? " disabled" : ""} aria-pressed="${m.mine === "skip" || sel === "skip"}">${esc(t("azm.skip"))}</button></div>
        ${on && !vt && sel != null ? `<button class="main" data-z="vote" style="width:100%">${esc(t("azm.confirm"))}</button>` : ""}`,
    );
    const c = $("zC"),
      was = c._h;
    set(
      c,
      (v.chat || [])
        .map(
          ([i, x]) =>
            `<div><b style="color:${COLS[i % 12]}">${esc(v.names[i])}:</b> ${esc(typeof x === "string" ? x : t(x.k, x))}</div>`,
        )
        .join(""),
    );
    if (c._h !== was) c.scrollTop = c.scrollHeight;
    return;
  }
  o.dataset.ph = v.ph;
  if (v.ph === "out") {
    const e = v.out;
    set(
      o,
      `<div class="pass"><h2>${esc(e.o == null ? t("azm.nobody") : t(e.bad ? "azm.wasBad" : "azm.notBad", { n: v.names[e.o] }))}</h2><p>${esc(t("azm.left", { n: e.left }))}</p></div>`,
    );
  } else if (v.ph === "end")
    set(
      o,
      `<div class="pass"><h2>${esc(t(v.end.w === "cook" ? "azm.cookWin" : "azm.badWin"))}</h2><p>${esc(t("azm.w." + v.end.why))}</p><p>${esc(t("azm.who", { n: v.bad.map((i) => v.names[i]).join(A.lang === "ar" ? "، " : ", ") }))}</p></div>${trails(v)}
        ${v.me === 0 ? `<div class="row"><button class="main" data-z="again">${esc(t("azm.again"))}</button><button class="main alt" data-z="lobby">${esc(t("net.toLobby"))}</button></div>` : `<p class="note">${esc(t("net.waitHost"))}</p>`}`,
    );
}

/* ===== الألعاب المصغّرة عند المحلات ===== */
function endTask(keep) {
  if (!task) return;
  clearInterval(task.tm);
  const o = $("zOver");
  if (o && !keep) {
    o.classList.add("hide");
    o.dataset.ph = "";
  }
  task = null;
}
function openTask(type, em, done) {
  const o = $("zOver");
  endTask();
  task = { tm: 0 };
  o.classList.remove("hide");
  o._h = null;
  o.dataset.ph = "task";
  const T = task,
    ok = () => {
      if (task !== T) return;
      endTask();
      A.Voice && A.Voice.chime && A.Voice.chime("tick");
      done();
    };
  o.innerHTML = `<h2>${em} ${esc(t("azm.g." + type))}</h2><p class="sub">${esc(t("azm.gh." + type))}</p><div id="zG"></div><p class="note" id="zN"></p><button class="main alt" data-z="close" style="width:100%">${esc(t("azm.close"))}</button>`;
  const g = $("zG"),
    bad = () => {
      $("zN").textContent = t("azm.again1");
    };
  if (type === "weigh") {
    const lo = 25 + A.rnd(45),
      w = 18;
    let x = 0;
    const t0 = Date.now();
    g.innerHTML = `<div class="zscale" dir="ltr"><u style="left:${lo}%;width:${w}%"></u><i></i></div><button class="main" id="zB" style="width:100%">${esc(t("azm.tap"))}</button>`;
    const nd = g.querySelector("i");
    T.tm = setInterval(() => {
      x = 50 - 50 * Math.cos((Date.now() - t0) / 620);
      nd.style.left = x + "%";
    }, 30);
    $("zB").onclick = () => (x >= lo && x <= lo + w ? ok() : bad());
  } else if (type === "fresh") {
    const n = 5,
      a = A.shuf([...Array(12)].map((_, i) => i < n));
    let left = n;
    g.innerHTML = `<div class="zgrid">${a.map((f) => `<button data-f="${f ? 1 : 0}" class="${f ? "" : "wilt"}">${em}</button>`).join("")}</div>`;
    g.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      if (b.dataset.f === "1") {
        b.disabled = true;
        if (!--left) setTimeout(ok, 200);
      } else bad();
    };
  } else if (type === "pour") {
    const line = 55 + A.rnd(30);
    let v = 0;
    g.innerHTML = `<div class="zcup"><i></i><u style="bottom:${line}%"></u></div><button class="main" id="zB" style="width:100%;touch-action:none">${esc(t("azm.hold"))}</button>`;
    const f = g.querySelector("i"),
      b = $("zB");
    const stop = () => {
      if (!T.tm) return;
      clearInterval(T.tm);
      T.tm = 0;
      if (Math.abs(v - line) <= 8) ok();
      else {
        bad();
        v = 0;
        setTimeout(() => {
          if (!T.tm) f.style.height = "0";
        }, 350);
      }
    };
    b.onpointerdown = (e) => {
      e.preventDefault();
      if (T.tm) return;
      v = 0;
      T.tm = setInterval(() => {
        v = Math.min(100, v + 1.8);
        f.style.height = v + "%";
        if (v >= 100) stop();
      }, 40);
    };
    b.onpointerup = b.onpointercancel = b.onpointerleave = stop;
  } else if (type === "memo") {
    const all = ["🧅", "🧄", "🌶️", "🍋", "🌿", "🧂"],
      seq = A.shuf(all.slice()).slice(0, 4);
    let k = -1;
    g.innerHTML = `<div class="zbig" id="zBig"></div><div class="zgrid six">${all.map((x) => `<button data-e="${x}" disabled>${x}</button>`).join("")}</div>`;
    const play = () => {
      let i = 0;
      k = -1;
      g.querySelectorAll("button").forEach((b) => (b.disabled = true));
      clearInterval(T.tm);
      $("zBig").textContent = seq[0];
      T.tm = setInterval(() => {
        i++;
        if (i < seq.length) $("zBig").textContent = seq[i];
        else {
          clearInterval(T.tm);
          $("zBig").textContent = "؟";
          k = 0;
          g.querySelectorAll("button").forEach((b) => (b.disabled = false));
        }
      }, 700);
    };
    g.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b || k < 0) return;
      if (b.dataset.e === seq[k]) {
        k++;
        $("zBig").textContent = seq.slice(0, k).join(" ");
        if (k === seq.length) {
          k = -1;
          setTimeout(ok, 250);
        }
      } else {
        bad();
        play();
      }
    };
    play();
  } else {
    let v = 0;
    g.innerHTML = `<div class="abar big"><i></i></div><button class="main" id="zB" style="width:100%;padding:24px">⚙️ ${esc(t("azm.tap"))}</button>`;
    const b = g.querySelector("i");
    T.tm = setInterval(() => {
      v = Math.max(0, v - 1);
      b.style.width = v + "%";
    }, 100);
    $("zB").onclick = () => {
      v += 8;
      b.style.width = v + "%";
      if (v >= 100) ok();
    };
  }
}
function onView(v) {
  if (v.ph === "end" && v.me >= 0 && V && V.ph !== "end" && v.end)
    setTimeout(
      A.flash,
      300,
      A.Stats.add("azm", { win: (v.end.w === "bad") === (v.role === "bad"), solo: L.solo }),
    );
  const first = !V || V.tp !== v.tp;
  if (!V || !cv || !document.body.contains(cv)) {
    V = v;
    sm = {};
    lastNews = v.news ? v.news.id : 0;
    toastAt = 0;
    build();
  }
  V = v;
  if (first && v.me >= 0 && v.pos[v.me]) {
    me.x = v.pos[v.me][0];
    me.y = v.pos[v.me][1];
  }
  if (v.ph !== lastPh) {
    if (v.ph === "meet" || v.ph === "end") A.Voice && A.Voice.chime && A.Voice.chime("alert");
    if (v.ph === "meet" && navigator.vibrate) navigator.vibrate([80, 60, 80]);
    lastPh = v.ph;
    sel = null;
  }
  hud();
  overlay();
  if (!loop) loop = requestAnimationFrame(frame);
}
function click(e) {
  const b = e.target.closest("button");
  if (!b || b.disabled || !V) return;
  const z = b.dataset.z;
  if (b.id === "zMain") {
    const d = near().do;
    if (!d) return;
    if (d.k === "drop") L.send({ k: "drop" });
    else if (d.k === "fix") openTask("crank", "⚡", () => L.send({ k: "fix" }));
    else openTask(SHOPS[d.i][8], SHOPS[d.i][6], () => L.send({ k: "take", i: d.i }));
  } else if (b.id === "zBell") L.send({ k: "bell" });
  else if (b.id === "zSalt") L.send({ k: "salt" });
  else if (b.id === "zDark") L.send({ k: "dark" });
  else if (z === "close") endTask();
  else if (b.dataset.v != null) {
    sel = b.dataset.v === "skip" ? "skip" : +b.dataset.v;
    overlay();
  } else if (z === "vote" && sel != null) L.send({ k: "vote", v: sel });
  else if (z === "send") {
    const i = $("zMsg");
    if (i && i.value.trim()) {
      L.send({ k: "chat", m: i.value });
      i.value = "";
    }
  } else if (z === "again" || z === "lobby") L.send({ k: z });
}
function stopAll() {
  cancelAnimationFrame(loop);
  loop = 0;
  endTask(true);
  V = null;
  joy = null;
  lastPh = "";
  keys = {};
  A.Voice && A.Voice.keepAwake && A.Voice.keepAwake(false);
}
A.initFeast = function () {
  L = A.Lobby({
    id: "azm",
    box: "azm",
    min: 4,
    max: 12,
    solo: [3, 4, 5, 6, 7, 8, 9],
    soloDef: 5,
    soloOpts: true,
    start,
    action: act,
    msg: (m) => {
      if (m.t === "v") onView(m.v);
    },
    stop: () => {
      stopHost();
      stopAll();
    },
    lang: () => {
      if (V) {
        endTask();
        build();
        onView(V);
      }
    },
    opts: () => {
      const c = cfg(),
        s = (id, vals, cur, lab) =>
          `<label class="mrow"><span>${esc(t(lab))}</span><select data-c="${id}">${vals.map((x) => `<option${x === cur ? " selected" : ""}>${x}</option>`).join("")}</select></label>`;
      return (
        s("bad", [1, 2, 3], c.bad, "azm.cBad") +
        s("min", [3, 4, 5, 6, 8], c.min, "azm.cTime") +
        s("per", [4, 6, 8, 10], c.per, "azm.cPer") +
        s("meet", [30, 45, 60, 90], c.meet, "azm.cMeet")
      );
    },
    optChange: (e) => {
      const k = e.target.dataset.c;
      if (k) {
        const c = cfg();
        c[k] = +e.target.value;
        A.store.set("azmCfg", c);
      }
    },
  });
  const P = L.play;
  P.addEventListener("click", click);
  P.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.id === "zMsg") {
      const b = P.querySelector('[data-z="send"]');
      b && b.click();
    }
  });
  /* عصا التحكم باللمس */
  const pt = (e) => {
    const r = cv.getBoundingClientRect(),
      k = cv.width / r.width;
    return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
  };
  P.addEventListener("pointerdown", (e) => {
    if (e.target.id !== "zCv") return;
    const [x, y] = pt(e);
    joy = { id: e.pointerId, x0: x, y0: y, x, y };
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (er) {}
  });
  P.addEventListener("pointermove", (e) => {
    if (joy && e.pointerId === joy.id) {
      const [x, y] = pt(e);
      joy.x = x;
      joy.y = y;
    }
  });
  const up = (e) => {
    if (joy && e.pointerId === joy.id) joy = null;
  };
  P.addEventListener("pointerup", up);
  P.addEventListener("pointercancel", up);
  document.addEventListener("keydown", (e) => {
    if (V && V.ph === "play" && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
      keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true;
      if (e.key.startsWith("Arrow")) e.preventDefault();
    }
  });
  document.addEventListener("keyup", (e) => {
    keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false;
  });
  window.addEventListener("resize", size);
  setInterval(() => {
    if (!V || V.ph !== "play" || V.me < 0 || !V.on[V.me]) return;
    const s = Math.round(me.x) + "," + Math.round(me.y) + "," + V.tp;
    if (s !== lastSent) {
      lastSent = s;
      L.send({ k: "mv", x: me.x, y: me.y, tp: V.tp });
    }
  }, 100);
  A.backHooks.azm = () => {
    if (task) {
      endTask();
      return true;
    }
    return L.back();
  };
  /* للاختبار */
  A.azm = {
    state: () => S,
    view: () => V,
    me,
    SHOPS,
    POT,
    GEN,
    walk,
    path,
    task: () => task,
    stepAt: (now, dt) => {
      S.at = now - dt * 1000;
      step();
    },
  };
};
