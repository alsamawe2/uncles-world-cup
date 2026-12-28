/* موسيقى خلفية: مقطوعات بيانو هادئة (ملكية عامة/CC0) تُشغَّل بترتيب عشوائي + أصوات الأزرار */
import { A } from "./app.js";

const S = (A.Sfx = {
  cfg: Object.assign({ music: true, fx: true, vol: 0.35 }, A.store.get("sfx3", {})),
  save() {
    A.store.set("sfx3", S.cfg);
  },
});
/* قائمة التشغيل — راجع CREDITS.md */
const TRACKS = ["audio/satie-gymnopedie-1.webm", "audio/chopin-nocturne-op9-2.webm"];
let au = null,
  list = [],
  li = 0,
  fadeT = null,
  gapT = null,
  ducked = false,
  started = false;
const target = () => (S.cfg.music ? (0.06 + 0.5 * S.cfg.vol) * (ducked ? 0.25 : 1) : 0);
/* تدرّج ناعم لمستوى الصوت بدل القفز المفاجئ */
function fadeTo(v, ms, done) {
  clearInterval(fadeT);
  if (!au) {
    done && done();
    return;
  }
  const from = au.volume,
    steps = Math.max(1, Math.round(ms / 50));
  let i = 0;
  fadeT = setInterval(() => {
    i++;
    au.volume = Math.min(1, Math.max(0, from + ((v - from) * i) / steps));
    if (i >= steps) {
      clearInterval(fadeT);
      done && done();
    }
  }, 50);
}
function load() {
  if (!list.length || li >= list.length) {
    const last = list[list.length - 1];
    list = A.shuf(TRACKS.slice());
    li = 0;
    if (list.length > 1 && list[0] === last) list.push(list.shift()); // لا تتكرر المقطوعة نفسها مباشرة
  }
  au.src = list[li++];
  au.volume = 0;
  const p = au.play();
  if (p && p.catch)
    p.catch(() => {
      started = false;
    });
  fadeTo(target(), 2500);
}
function player() {
  if (au) return au;
  const a = document.createElement("audio");
  if (!a.canPlayType || !a.canPlayType('audio/webm; codecs="opus"')) return null;
  au = a;
  au.preload = "none";
  /* فاصل هادئ قصير بين المقطوعات */
  au.addEventListener("ended", () => {
    clearTimeout(gapT);
    gapT = setTimeout(() => {
      if (S.cfg.music && !document.hidden) load();
    }, 3500);
  });
  au.addEventListener("error", () => {
    clearTimeout(gapT);
    gapT = setTimeout(() => {
      if (S.cfg.music) load();
    }, 1000);
  });
  return au;
}
S.startMusic = function () {
  if (started || !S.cfg.music || !player()) return;
  started = true;
  load();
};
function stopMusic() {
  if (au && started) fadeTo(0, 800, () => au.pause());
  started = false;
  clearTimeout(gapT);
}
S.refresh = function () {
  if (S.cfg.music) {
    if (!started) S.startMusic();
    else fadeTo(target(), 400);
  } else stopMusic();
};
S.state = () =>
  au
    ? {
        src: au.currentSrc.split("/").pop(),
        paused: au.paused,
        vol: +au.volume.toFixed(2),
        t: +au.currentTime.toFixed(1),
      }
    : null;
S.duck = function (on) {
  ducked = !!on;
  if (au && started) fadeTo(target(), on ? 300 : 1200);
};

/* نقرة ناعمة للأزرار (WebAudio، بلا ملفات) */
let ac = null;
const AC = window.AudioContext || window.webkitAudioContext;
function ctx() {
  if (!AC) return null;
  if (!ac) ac = new AC();
  if (ac.state === "suspended") ac.resume();
  return ac;
}
S.click = function (kind) {
  if (!S.cfg.fx || !ctx()) return;
  const t = ac.currentTime,
    v = 0.04 + 0.12 * S.cfg.vol;
  const seq =
    kind === "tile"
      ? [
          [523, 0],
          [784, 0.07],
        ]
      : [[kind === "soft" ? 440 : 660, 0]];
  seq.forEach(([f, d]) => {
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(f, t + d);
    o.frequency.exponentialRampToValueAtTime(f * 0.82, t + d + 0.09);
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(v, t + d + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.14);
    o.connect(g);
    g.connect(ac.destination);
    o.start(t + d);
    o.stop(t + d + 0.16);
  });
};
/* أصوات الطاولة: ورقة، حجر، دورك، تفاعل، فوز (كلها مولّدة، بلا ملفات) */
S.play = function (kind) {
  if (!S.cfg.fx || !ctx() || document.hidden) return;
  const t = ac.currentTime + 0.01,
    v = 0.05 + 0.16 * S.cfg.vol;
  const tone = (f, d, len, g0, type) => {
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type || "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(g0, t + d + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + len);
    o.connect(g);
    g.connect(ac.destination);
    o.start(t + d);
    o.stop(t + d + len + 0.02);
  };
  if (kind === "card" || kind === "tile") {
    const n = Math.floor(ac.sampleRate * (kind === "card" ? 0.09 : 0.045)),
      b = ac.createBuffer(1, n, ac.sampleRate),
      x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    s.buffer = b;
    f.type = "bandpass";
    f.frequency.value = kind === "card" ? 2600 : 1100;
    f.Q.value = 0.8;
    g.gain.value = v * 3;
    s.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    s.start(t);
    if (kind === "tile") tone(190, 0, 0.08, v * 1.2, "triangle");
  } else if (kind === "turn") {
    tone(660, 0, 0.16, v);
    tone(880, 0.11, 0.2, v);
  } else if (kind === "pop") tone(520, 0, 0.1, v * 0.8);
  else if (kind === "win") [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.35, v, "triangle"));
};
/* المتصفح يمنع التشغيل التلقائي: تبدأ الموسيقى مع أول لمسة */
document.addEventListener(
  "pointerdown",
  (e) => {
    if (S.cfg.music && !started) S.startMusic();
    const b = e.target.closest && e.target.closest("button,summary,label.mrow input");
    if (!b || b.disabled) return;
    S.click(b.classList.contains("tile") ? "tile" : b.classList.contains("chip") ? "soft" : "");
  },
  true,
);
/* إيقاف مؤقت عند الخروج من التطبيق/التبويب واستئناف عند العودة */
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (au) au.pause();
    if (ac) ac.suspend();
  } else {
    if (au && started && S.cfg.music) {
      const p = au.play();
      p && p.catch && p.catch(() => {});
    }
    if (ac && S.cfg.fx) ac.resume();
  }
});
/* واجهة التحكم في لوحة الإعدادات */
A.initSfx = function () {
  const mu = document.getElementById("sndMusic"),
    fx = document.getElementById("sndFx"),
    vol = document.getElementById("sndVol");
  const sync = () => {
    if (mu) mu.checked = S.cfg.music;
    if (fx) fx.checked = S.cfg.fx;
    if (vol) vol.value = S.cfg.vol;
  };
  sync();
  if (mu)
    mu.onchange = () => {
      S.cfg.music = mu.checked;
      S.save();
      sync();
      S.refresh();
    };
  if (fx)
    fx.onchange = () => {
      S.cfg.fx = fx.checked;
      S.save();
      sync();
    };
  if (vol)
    vol.oninput = () => {
      S.cfg.vol = +vol.value;
      S.save();
      if (au && started) fadeTo(target(), 150);
    };
};
