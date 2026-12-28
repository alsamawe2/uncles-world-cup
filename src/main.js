/* التشغيل: الشاشات + الإعدادات + التثبيت والتحديث */
import { A } from "./core/app.js";

/* منع تضمين الصفحة داخل إطار (clickjacking) */
if (window.top !== window.self) {
  document.documentElement.hidden = true;
  try {
    window.top.location = window.location.href;
  } catch (e) {}
  return;
}
const { $ } = A;
/* الألعاب: [المعرّف، الأيقونة، اللون] — لإضافة لعبة أضف سطرًا هنا وملفها في js/games */
const LOCAL = [
  ["quiz", "quiz", "#4b5fd6"],
  ["guess", "guess", "#0e7a7f"],
  ["said", "said", "#8a4fc0"],
  ["pic", "pic", "#b84f26"],
  ["salfa", "salfa", "#2f7f5a"],
  ["mafia", "mafia", "#a8404a"],
];
const ONLINE = [
  ["qz", "buzz", "#2a6f9e"],
  ["azm", "pot", "#a35a22"],
  ["dom", "domino", "#6a5a3a"],
  ["kon", "cards", "#2f7f45"],
  ["tar", "spade", "#7a3b6b"],
  ["trx", "crown", "#8a5a14"],
];
const ONLY = { said: "ar" };
const NET = ONLINE.map((g) => g[0]),
  TABS = [...LOCAL, ...ONLINE].map((g) => g[0]).concat("privacy", "acct");
/* زر/إيماءة الرجوع: كل لعبة تسجّل دالة تتراجع خطوة وتعيد true إن عالجتها */
A.backHooks = A.backHooks || {};
let cur = "home";
const tile = ([id, ic, c]) =>
  `<button class="tile" data-t="${id}"${ONLY[id] ? ` data-only="${ONLY[id]}"` : ""} style="--c:${c}"><svg class="i bg" aria-hidden="true"><use href="#i-${ic}"/></svg><span class="tic">${A.ico(ic)}</span><b data-i="tab.${id}"></b><small data-i="home.${id}"></small></button>`;
function layoutHome() {
  ["tiles", "tilesNet"].forEach((k) => {
    const v = [].filter.call($(k).children, (e) => !e.classList.contains("langhide"));
    v.forEach((e, i) => e.classList.toggle("wide", v.length % 2 === 1 && i === v.length - 1));
  });
}
const titleOf = (t) =>
  A.t(t === "home" ? "title" : t === "acct" ? "acc.h" : t === "privacy" ? "priv.h" : "tab." + t);
/* شاشة الخصوصية والحقوق داخل التطبيق (تعمل بلا إنترنت وبإيماءة الرجوع) */
function renderPrivacy() {
  const e = A.esc,
    t = A.t,
    F = A.figures || [];
  $("privacy").innerHTML = `<h1 class="ph">${e(t("priv.h"))}</h1><p>${e(t("priv.p1"))}</p>
      <h2>${e(t("priv.h2"))}</h2><p>${e(t("priv.p2"))}</p>
      <h2>${e(t("priv.h3"))}</h2><p>${e(t("priv.p3"))}</p>
      <h2>${e(t("priv.h5"))}</h2><p>${e(t("priv.p5"))}</p>
      <h2>${e(t("priv.h4"))}</h2><p>${e(t("priv.p4"))}</p><ul class="credits" id="credits"></ul><p>${e(t("priv.music"))}</p>
      <p dir="ltr" style="text-align:start">Yousef Mansour — kkbb.iraq@gmail.com</p>`;
  A.paged($("credits"), F, (f) => `<li>${e(A.figName(f))} — ${e(f.a || "Wikimedia")} (${e(f.l)})</li>`, 30);
}
function go(t, pop) {
  if (t === "said" && A.lang !== "ar") t = "quiz";
  const home = t === "home";
  if (!pop && !home && cur === "home") {
    try {
      history.pushState({ a: 1 }, "", "#" + t);
    } catch (e) {}
  } else {
    try {
      history.replaceState(null, "", location.pathname + location.search + (home ? "" : "#" + t));
    } catch (e) {}
  }
  if (cur === "quiz" && t !== "quiz" && A.quizLeave) A.quizLeave();
  cur = t;
  TABS.forEach((x) => A.show(x, x === t));
  A.show("home", home);
  A.show("homeBtn", !home);
  A.show("helpBtn", A.hasHelp(t));
  $("topTitle").textContent = titleOf(t);
  document.body.classList.toggle("is-home", home);
  A.show(
    "players",
    !(home || t === "salfa" || t === "mafia" || t === "privacy" || t === "acct" || NET.includes(t)),
  );
  if (t === "privacy") renderPrivacy();
  if (t === "acct") A.Social.show();
  if (home) layoutHome();
  else if (t !== "privacy" && t !== "acct" && !NET.includes(t)) A.Score.place(t);
  window.scrollTo({ top: 0 });
}
/* الوضع الليلي: تلقائي / فاتح / داكن */
function theme(m) {
  if (m) A.store.set("theme", m);
  else m = A.store.get("theme", "auto");
  document.documentElement.dataset.theme = m === "auto" ? "" : m;
  [].forEach.call($("themeSeg").children, (b) => b.setAttribute("aria-pressed", b.dataset.m === m));
}
$("tiles").innerHTML = LOCAL.map(tile).join("");
$("tilesNet").innerHTML = ONLINE.map(tile).join("");
A.Score.init();
A.initSfx();
A.applyI18n();
A.initQuiz();
A.initGuess();
A.initSaid();
A.initPic();
A.initSalfa();
A.initMafia();
A.initQuizRoom();
A.initFeast();
A.initDomino();
A.initKonkan();
A.initTarneeb();
A.initTrix();
A.Stats.badge();
A.go = (t) =>
  A.closeSheet(() => {
    if (t !== cur) go(t);
  });
A.Social.init();
$("acctBtn").onclick = () => go("acct");
$("home").onclick = (e) => {
  const b = e.target.closest(".tile");
  if (b) go(b.dataset.t);
};
$("privLink").onclick = (e) => {
  e.preventDefault();
  go("privacy");
};
let viaBtn = false;
/* زر الرأس «بيت»: إن وُجدت خطوة في السجل نرجع بها (فيبقى سجل الجهاز متّسقًا) وإلا ننتقل مباشرة */
$("homeBtn").onclick = () => {
  if (history.state && history.state.a) {
    viaBtn = true;
    history.back();
  } else go("home");
};
window.addEventListener("popstate", () => {
  if (A.sheetPop()) return; // رجوع الجهاز يغلق النافذة المفتوحة أولًا
  const h = location.hash.slice(1),
    t = TABS.includes(h) ? h : "home";
  if (viaBtn) {
    viaBtn = false;
    go(t, true);
    return;
  }
  /* إيماءة رجوع الجهاز داخل لعبة: تتراجع خطوة داخل اللعبة أولًا، ثم للرئيسية، ثم تخرج من التطبيق */
  if (cur !== "home" && t === "home") {
    const f = A.backHooks[cur];
    if (f && f()) {
      try {
        history.pushState({ a: 1 }, "", "#" + cur);
      } catch (e) {}
      return;
    }
  }
  go(t, true);
});
$("langSel").onchange = (e) => {
  A.setLang(e.target.value);
  go(cur);
};
$("themeSeg").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) theme(b.dataset.m);
};
$("setBtn").onclick = () => A.openSheet("settings");
$("helpBtn").onclick = () => A.help(cur);
theme();
const h = location.hash.slice(1);
/* رابط دعوة: ?g=dom&room=CODE (الألعاب الأونلاين) أو ?room=CODE (المافيا) */
const lg = new URLSearchParams(location.search).get("g");
const fl = NET.includes(lg) && A.lobbies[lg].fromLink;
const sq = new URLSearchParams(location.search);
go(
  fl && fl()
    ? lg
    : A.mafiaJoinFromLink()
      ? "mafia"
      : sq.get("clan") || sq.get("code") || A.Social.err
        ? "acct"
        : "home",
  true,
);
/* الأسماء المكتوبة للمافيا وبرّه السالفة تُحفظ وتُشارك بين اللعبتين */
const names = ["mnames", "fnames"].map($);
names.forEach((n) => {
  n.value = A.store.get("names", "");
  n.addEventListener("input", () => {
    A.store.set("names", n.value);
    names.forEach((o) => {
      if (o !== n) o.value = n.value;
    });
  });
});

/* تثبيت التطبيق من المتصفح */
let inst = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  inst = e;
  A.show("instBtn", true);
});
window.addEventListener("appinstalled", () => {
  inst = null;
  A.show("instBtn", false);
});
$("instBtn").onclick = () => {
  if (inst) {
    inst.prompt();
    inst = null;
    A.show("instBtn", false);
  }
};

/* ===== التحديث =====
     النسخة الجديدة تنزل بالخلفية. تُفعّل فورًا إن كنت في الرئيسية بلا غرفة مفتوحة، وإلا يظهر شريط ولا تنقطع اللعبة. */
if (!("serviceWorker" in navigator)) return;
const SW = navigator.serviceWorker;
if (A.native) {
  /* تطبيق أندرويد: الملفات داخل الـ APK أصلًا، والكاش القديم قد يعرض نسخة سابقة بعد التحديث */
  SW.getRegistrations()
    .then((r) => Promise.all(r.map((x) => x.unregister())))
    .then(() => window.caches && caches.keys())
    .then((k) => k && k.forEach((x) => caches.delete(x)))
    .catch(() => {});
  return;
}
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !new URLSearchParams(location.search).has("sw"))
  return; // التطوير المحلي بلا كاش
let asked = false,
  fresh = false;
const busy = () =>
  cur !== "home" ||
  A.RoomHost.code ||
  Object.values(A.lobbies || {}).some((l) => l.state !== "idle" && l.state !== "err");
const ready = (w) => {
  fresh = true;
  const run = () => {
    asked = true;
    w.postMessage("skip");
    /* إن بقي القديم مشغولًا ولم يتبدّل خلال ثانيتين: نلغيه ونفتح النسخة الجديدة مباشرة */
    setTimeout(() => {
      if (w.state === "installed")
        SW.getRegistration()
          .then((r) => r && r.unregister())
          .then(() => location.reload());
    }, 2000);
  };
  if (busy()) A.updateBar(run);
  else run();
};
SW.addEventListener("controllerchange", () => {
  if (asked) location.reload();
});
SW.register("sw.js", { updateViaCache: "none" })
  .then((r) => {
    if (r.waiting && SW.controller) ready(r.waiting);
    r.addEventListener("updatefound", () => {
      const w = r.installing;
      w &&
        w.addEventListener("statechange", () => {
          if (w.state === "installed" && SW.controller) ready(w);
        });
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) r.update().catch(() => {});
    });
  })
  .catch(() => {});
/* صور الشخصيات تُخزَّن بالخلفية للعب بلا إنترنت (إلا مع توفير البيانات).
     من الصفحة لا من الـ Service Worker: تنزيلها داخله كان يعلّق تفعيل النسخة الجديدة. */
SW.ready.then(() =>
  setTimeout(async () => {
    if (!SW.controller || (navigator.connection && navigator.connection.saveData)) return;
    try {
      for (const f of A.figures) {
        const u = A.figSrc(f);
        if (fresh) return;
        if (!(await caches.match(u))) await (await fetch(u)).arrayBuffer();
      }
    } catch (e) {}
  }, 4000),
);
