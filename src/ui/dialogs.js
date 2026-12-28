/* واجهة مشتركة: النوافذ، الرسائل، النسخ، رمز QR، شريط الاتصال وشريط التحديث */
import { A } from "../core/app.js";

const { $, esc } = A,
  t = (k, v) => A.t(k, v);
A.addT({
  "ui.close": ["إغلاق", "Close", "Cerrar"],
  "ui.reconn": [
    "انقطع الاتصال، نرجّعك للغرفة…",
    "Connection lost, reconnecting…",
    "Conexión perdida, reconectando…",
  ],
  "ui.upd": ["نسخة جديدة جاهزة", "A new version is ready", "Hay una versión nueva"],
  "ui.updGo": ["حدّث", "Update", "Actualizar"],
  "ui.qr": ["رمز QR", "QR code", "Código QR"],
  "ui.qrTip": [
    "صوّره بكاميرا الموبايل للانضمام · {c}",
    "Scan with a phone camera to join · {c}",
    "Escanéalo con la cámara para unirte · {c}",
  ],
  "set.h": ["الإعدادات", "Settings", "Ajustes"],
  "set.lang": ["اللغة", "Language", "Idioma"],
  "set.theme": ["المظهر", "Theme", "Tema"],
  "set.auto": ["تلقائي", "Auto", "Auto"],
  "set.light": ["فاتح", "Light", "Claro"],
  "set.dark": ["داكن", "Dark", "Oscuro"],
  "set.install": ["ثبّت اللعبة على جهازك", "Install the app", "Instalar la app"],
  "home.local": ["على جهاز واحد", "One device", "Un dispositivo"],
  "home.localS": ["مرّروا الموبايل بينكم", "pass the phone around", "pasen el móvil"],
  "home.net": ["كل واحد من جهازه", "Everyone on their phone", "Cada uno en su móvil"],
  "home.netS": ["برابط، أو وحدك ضد الروبوت", "by link, or solo vs bots", "por enlace, o solo contra bots"],
  "players.zero": ["تصفير النقاط", "Reset scores", "Reiniciar puntos"],
});

/* ===== نافذة سفلية =====
     كل نافذة خطوة في سجل المتصفح، فزر رجوع الجهاز يغلقها قبل أن يخرج من اللعبة */
let cur = null;
function shut() {
  const s = cur;
  if (!s) return false;
  cur = null;
  s.keep ? s.el.classList.add("hide") : s.el.remove();
  if (s.from && s.from.isConnected) s.from.focus({ preventScroll: true });
  s.then && s.then();
  return true;
}
A.sheetPop = shut; // يستدعيها معالج popstate
A.closeSheet = (then) => {
  if (!cur) {
    then && then();
    return;
  }
  cur.then = then;
  history.back();
};
function open(el, keep) {
  if (cur) {
    const o = cur;
    cur = null;
    o.keep ? o.el.classList.add("hide") : o.el.remove();
  } else
    try {
      history.pushState(Object.assign({}, history.state, { s: 1 }), "");
    } catch (e) {}
  cur = { el, keep, from: document.activeElement };
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.tabIndex = -1;
  el.classList.remove("hide");
  el.focus({ preventScroll: true });
  if (!el._b) {
    el._b = 1;
    el.addEventListener("click", (e) => {
      if (e.target === el || e.target.closest("[data-x]")) A.closeSheet();
    });
  }
  return el;
}
A.openSheet = (id) => open($(id), true);
A.sheet = (title, body) => {
  const el = document.createElement("div");
  el.className = "sheet";
  el.setAttribute("aria-label", title);
  el.innerHTML = `<div class="sheetbox"><div class="sheethead"><h2>${esc(title)}</h2><button class="icon" data-x aria-label="${esc(t("ui.close"))}">${A.ico("close")}</button></div>${body}</div>`;
  document.body.appendChild(el);
  return open(el, false);
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && cur) {
    A.closeSheet();
    return;
  }
  /* إبقاء التنقل بـ Tab داخل النافذة */
  if (e.key === "Tab" && cur) {
    const f = [...cur.el.querySelectorAll("button,input,select,a[href]")].filter(
      (x) => !x.disabled && x.offsetParent,
    );
    if (!f.length) return;
    const a = document.activeElement,
      last = f[f.length - 1];
    if (e.shiftKey && (a === f[0] || a === cur.el)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && a === last) {
      e.preventDefault();
      f[0].focus();
    }
    return;
  }
  /* أحجار الدومينو وورق الكونكان تعمل بلوحة المفاتيح أيضًا */
  if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches('span[role="button"]')) {
    e.preventDefault();
    e.target.click();
  }
});

/* رسالة قصيرة عائمة */
A.flash = (m) => {
  const d = document.createElement("div");
  d.className = "flash";
  d.setAttribute("role", "status");
  d.textContent = m;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 2600);
};
/* نسخ نص مع تأكيد على الزر نفسه */
A.copy = (txt, b) =>
  (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(
    () => {
      if (!b) return;
      const old = b.textContent;
      b.textContent = t("room.copied");
      setTimeout(() => {
        if (b.isConnected) b.textContent = old;
      }, 1500);
    },
    () => {
      prompt("", txt);
    },
  );

/* ===== رمز QR للانضمام للغرفة ===== */
A.qrBtn = (url, code) =>
  `<button class="main alt" data-qr="${esc(url)}" data-code="${esc(code)}">${esc(t("ui.qr"))}</button>`;
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-qr]");
  if (!b) return;
  A.script("js/vendor/qrcode.js")
    .then(() => {
      const q = window.qrcode(0, "M");
      q.addData(b.dataset.qr);
      q.make();
      const n = q.getModuleCount();
      let d = "";
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
      A.sheet(
        t("ui.qr"),
        `<div class="qrbox"><svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="${esc(t("ui.qr"))}"><path d="${d}" fill="#000"/></svg></div><p class="qrcode-cap">${esc(t("ui.qrTip", { c: b.dataset.code }))}</p>`,
      );
    })
    .catch(() => A.flash(t("net.lib")));
});

/* شريط «نعيد الاتصال» */
let ban = null;
A.netBanner = (on) => {
  if (!on) {
    if (ban) ban.remove();
    ban = null;
    return;
  }
  if (!ban) {
    ban = document.createElement("div");
    ban.className = "netban";
    ban.setAttribute("role", "status");
    document.body.appendChild(ban);
  }
  ban.textContent = t("ui.reconn");
};
/* شريط «نسخة جديدة» */
A.updateBar = (fn) => {
  if (document.querySelector(".updbar")) return;
  const d = document.createElement("div");
  d.className = "updbar";
  d.setAttribute("role", "status");
  d.innerHTML = `<span>${esc(t("ui.upd"))}</span><button class="main">${esc(t("ui.updGo"))}</button>`;
  d.querySelector("button").onclick = () => {
    d.remove();
    fn();
  };
  document.body.appendChild(d);
};
