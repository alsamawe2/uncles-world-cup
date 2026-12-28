/* طاولة اللعب المشتركة (الدومينو، الكونكان، الطرنيب):
   مقاعد حول الطاولة، حلقة وقت الدور، حركة الورق، التفاعلات السريعة، ولوحة نهاية الجولة. */
import { A } from "../core/app.js";

const { esc } = A,
  t = (k, v) => A.t(k, v);
A.addT({
  "tb.react": ["تفاعل", "React", "Reaccionar"],
  "tb.r0": ["يلا بسرعة!", "Come on, hurry!", "¡Venga, rápido!"],
  "tb.r1": ["عاشت إيدك 👏", "Well played 👏", "¡Bien jugado! 👏"],
  "tb.r2": ["حظ حلو 🍀", "Lucky! 🍀", "¡Qué suerte! 🍀"],
  "tb.r3": ["شنو هاللعب! 😅", "What was that? 😅", "¿Qué fue eso? 😅"],
  "tb.r4": ["لا تستعجل ☕", "Take your time ☕", "Sin prisa ☕"],
  "tb.r5": ["جولة ثانية؟ 🔁", "One more round? 🔁", "¿Otra ronda? 🔁"],
  "tb.left": ["بقي {n} ث", "{n}s left", "{n} s"],
  "tb.cards": ["{n} بيده", "{n} in hand", "{n} en mano"],
});
const EMO = ["😂", "😮", "😎", "😡", "👏", "❤️", "🔥", "🤔"],
  PHR = 6;
A.reactCount = EMO.length + PHR;
const reactText = (i) => (i < EMO.length ? EMO[i] : t("tb.r" + (i - EMO.length)));

/* ===== الورق: 0..51 (الشكل = ÷13، الرقم = الباقي+1) ===== */
const SUIT = ["♠\uFE0E", "♥\uFE0E", "♦\uFE0E", "♣\uFE0E"],
  RANK = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"],
  FACE = { 11: "♞\uFE0E", 12: "♛\uFE0E", 13: "♚\uFE0E" };
A.SUIT = SUIT;
A.suitOf = (id) => Math.floor((id % 52) / 13);
A.rankOf = (id) => (id % 13) + 1;
A.redSuit = (s) => s === 1 || s === 2;
A.cardHtml = (id, cls = "", attr = "") => {
  if (!Number.isInteger(id)) return "";
  if (id >= 104) return `<span class="kc jk ${cls}" ${attr}><b>★</b><i>J</i><u>★</u></span>`;
  const s = A.suitOf(id),
    r = A.rankOf(id);
  return `<span class="kc${A.redSuit(s) ? " r" : ""}${r > 10 ? " fc" : ""} ${cls}" ${attr}><b>${RANK[r]}</b><i>${SUIT[s]}</i><u>${FACE[r] || SUIT[s]}</u></span>`;
};
/* اليد: صف أو صفان متراكبان بحيث تبقى كل ورقة قابلة للمس */
A.handHtml = (cards, one) => {
  const n = cards.length,
    rows = n > 9 ? 2 : 1,
    per = Math.ceil(n / rows);
  let h = "";
  for (let k = 0; k < rows; k++)
    h += `<div class="hrow">${cards
      .slice(k * per, (k + 1) * per)
      .map((c) => `<span class="hc">${one(c)}</span>`)
      .join("")}</div>`;
  return `<div class="khand" dir="ltr">${h}</div>`;
};

/* ===== ساعة الدور (عند المنظّم) =====
     تعيد الوقت المتبقي، وعند نفاده تُنفَّذ الحركة التلقائية. اللاعب المنقطع يُمهَل 8 ثوانٍ فقط. */
A.TurnClock = function () {
  let key = null,
    end = 0,
    tm = 0,
    total = 0;
  return {
    set(k, ms, fn) {
      if (k === key) return;
      clearTimeout(tm);
      key = k;
      total = ms;
      end = Date.now() + ms;
      tm =
        k && ms
          ? setTimeout(() => {
              key = null;
              fn();
            }, ms)
          : 0;
    },
    stop() {
      clearTimeout(tm);
      key = null;
      total = 0;
    },
    view: () => (key && total ? [Math.max(0, end - Date.now()), total] : null),
  };
};

/* ===== الطاولة ===== */
A.Table = function (L) {
  let el = null,
    seen = null,
    ids = [],
    me = 0,
    openR = false;
  const q = (s) => el.querySelector(s);
  function mount() {
    if (el && el.isConnected) return;
    seen = null;
    openR = false;
    L.play.innerHTML = `<div class="tb"><div class="tbinfo"></div>
        <div class="felt" dir="ltr"><div class="tseats"></div><div class="tcenter"></div><div class="tsay"></div>
          <button class="treact" aria-label="${esc(t("tb.react"))}">💬</button><div class="tpop hide"></div><div class="tover hide"></div></div>
        <div class="tbar"></div><div class="thand"></div></div>`;
    el = L.play.firstElementChild;
    el.addEventListener("click", (e) => {
      const r = e.target.closest("[data-r]");
      if (e.target.closest(".treact")) {
        openR = !openR;
        pop();
        return;
      }
      if (r) {
        openR = false;
        pop();
        L.send({ k: "em", e: +r.dataset.r });
        return;
      }
      if (openR && !e.target.closest(".tpop")) {
        openR = false;
        pop();
      }
    });
  }
  function pop() {
    const p = q(".tpop");
    p.classList.toggle("hide", !openR);
    if (openR)
      p.innerHTML = `<div>${EMO.map((x, i) => `<button data-r="${i}">${x}</button>`).join("")}</div><div class="ph2" dir="auto">${[...Array(PHR)].map((_, i) => `<button data-r="${i + EMO.length}">${esc(t("tb.r" + i))}</button>`).join("")}</div>`;
  }
  /* موقع المقعد بالنسبة لي: الدور يمشي لليمين كما في لعب الورق عندنا */
  const POS = { 2: ["b", "t"], 3: ["b", "r", "l"], 4: ["b", "r", "t", "l"] };
  const pos = (i) => (POS[ids.length] || POS[4])[(i - me + ids.length) % ids.length];
  const T = {
    /* v: {ids,me,names,turn,counts,off,left,over} · o: {info,center,bar,hand,badge(i),score(i),team(i),over,anim} */
    draw(v, o) {
      mount();
      ids = v.ids || v.names.map((_, i) => i);
      me = v.me < 0 ? 0 : v.me;
      q(".tbinfo").innerHTML = o.info || "";
      q(".tseats").innerHTML = v.names
        .map((n, i) => {
          const on = i === v.turn && !v.over,
            lf = on && Array.isArray(v.left) ? v.left : null,
            bot = L.isBot(i);
          const ring = on
            ? `<svg class="ring${lf ? " run" : ""}" viewBox="0 0 48 48"${lf ? ` style="--d:${+lf[1] / 1000 || 1}s;--e:-${(+lf[1] - +lf[0]) / 1000 || 0}s"` : ""}><circle cx="24" cy="24" r="22" pathLength="100"/></svg>`
            : "";
          return `<div class="tseat p${pos(i)}${on ? " on" : ""}${v.off && v.off.includes(i) ? " off" : ""}${o.team ? " tm" + o.team(i) : ""}" data-seat="${i}">
            <span class="tav">${bot ? `<span class="av avl bot">🤖</span>` : A.avatar(L.avOf(i), n)}${ring}${i !== v.me && v.counts ? `<em title="${esc(t("tb.cards", { n: +v.counts[i] }))}">${+v.counts[i]}</em>` : ""}</span>
            <b dir="auto">${esc(n)}</b>${o.score ? `<small>${esc(o.score(i))}</small>` : ""}${o.badge && o.badge(i) ? `<span class="tbdg">${o.badge(i)}</span>` : ""}</div>`;
        })
        .join("");
      const c = q(".tcenter");
      c.innerHTML = o.center || "";
      if (o.after) o.after(c);
      q(".tbar").innerHTML = o.bar || "";
      q(".thand").innerHTML = o.hand || "";
      const ov = q(".tover");
      ov.classList.toggle("hide", !o.over);
      if (o.over) ov.innerHTML = `<div class="tcard" dir="auto">${o.over}</div>`;
      /* حركة آخر لعبة: مرة واحدة لكل رقم تسلسلي */
      const l = v.last,
        fresh = v.seq !== seen;
      if (fresh && seen !== null && l) {
        const to = c.querySelector("[data-new]");
        if (to) fly(to, l.who);
        else if (l.k === "draw" || l.k === "deck" || l.k === "pile") ghost(l.who);
        if (l.k !== "start" && !v.over) A.Sfx.play(l.snd || "card");
      }
      if (fresh && v.turn === v.me && !v.over && T.lastTurn !== v.turn) {
        A.Sfx.play("turn");
        if (navigator.vibrate) navigator.vibrate(40);
      }
      T.lastTurn = v.over ? null : v.turn;
      seen = v.seq;
    },
    say(id, e) {
      if (!el || !el.isConnected || !Number.isInteger(e) || e < 0 || e >= A.reactCount) return;
      const i = ids.indexOf(id);
      if (i < 0) return;
      const d = document.createElement("div");
      d.className = "bub p" + pos(i) + (e < EMO.length ? " big" : "");
      d.dir = "auto";
      d.textContent = reactText(e);
      q(".tsay")
        .querySelectorAll(".p" + pos(i))
        .forEach((x) => x.remove());
      q(".tsay").appendChild(d);
      setTimeout(() => d.remove(), 2600);
      A.Sfx.play("pop");
    },
    win() {
      A.Sfx.play("win");
      confetti(q(".felt"));
    },
    reset() {
      el = null;
      seen = null;
      T.lastTurn = null;
    },
  };
  const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  const mid = (x) => {
    const r = x.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  function fly(to, who) {
    const s = q(`[data-seat="${+who}"] .tav`);
    if (!s || !to.animate || calm()) return;
    const [a, b] = mid(s),
      [c, d] = mid(to),
      base = getComputedStyle(to).transform,
      k = base === "none" ? "" : base;
    to.animate(
      [
        { transform: `translate(${a - c}px,${b - d}px) scale(.5) ${k}`, opacity: 0.4 },
        { transform: k || "none", opacity: 1 },
      ],
      { duration: 320, easing: "cubic-bezier(.2,.8,.3,1)" },
    );
  }
  function ghost(who) {
    const s = q(`[data-seat="${+who}"] .tav`),
      f = q(".kdeck") || q(".tcenter");
    if (!s || !f || !f.animate || calm()) return;
    const g = document.createElement("span");
    g.className = "kback ghost";
    q(".felt").appendChild(g);
    const o = q(".felt").getBoundingClientRect(),
      [a, b] = mid(f),
      [c, d] = mid(s);
    g.style.left = a - o.left - 14 + "px";
    g.style.top = b - o.top - 20 + "px";
    g.animate(
      [{ transform: "none" }, { transform: `translate(${c - a}px,${d - b}px) scale(.6)`, opacity: 0.3 }],
      { duration: 380, easing: "ease-in-out" },
    ).onfinish = () => g.remove();
  }
  function confetti(box) {
    if (!box || calm() || !box.animate) return;
    const w = box.clientWidth,
      h = box.clientHeight,
      col = ["#ffd84a", "#ff7a59", "#58c7f3", "#8fe388", "#c79bff"];
    for (let i = 0; i < 36; i++) {
      const s = document.createElement("i");
      s.className = "conf";
      s.style.cssText = `left:${Math.random() * w}px;background:${col[i % 5]}`;
      box.appendChild(s);
      s.animate(
        [
          { transform: "translateY(-20px) rotate(0)" },
          {
            transform: `translate(${(Math.random() - 0.5) * 90}px,${h + 20}px) rotate(${360 + Math.random() * 540}deg)`,
            opacity: 0.7,
          },
        ],
        {
          duration: 1500 + Math.random() * 1300,
          delay: Math.random() * 300,
          easing: "ease-in",
          fill: "backwards",
        },
      ).onfinish = () => s.remove();
    }
  }
  addEventListener("resize", () => {
    if (el && el.isConnected && T.redraw) T.redraw();
  });
  return T;
};
