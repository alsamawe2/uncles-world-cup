/* الصوت: موسيقى بيانو هادئة بترتيب عشوائي، ونقرات الأزرار، ومؤثرات الطاولة (مولّدة بلا ملفات) */
import { audioContext, tone } from "./audio-context.js";
import { shuffle } from "./random.js";
import { store } from "./storage.js";

const STORAGE_KEY = "sfx3";
const TRACKS = ["audio/satie-gymnopedie-1.webm", "audio/chopin-nocturne-op9-2.webm"]; // الحقوق في CREDITS.md
const GAP_MS = 3500;

export const soundSettings = { music: true, fx: true, vol: 0.35, ...store.get(STORAGE_KEY, {}) };

let player = null;
let playlist = [];
let playing = false;
let ducked = false;
let fadeTimer = 0;
let gapTimer = 0;

const targetVolume = () =>
  soundSettings.music ? (0.06 + 0.5 * soundSettings.vol) * (ducked ? 0.25 : 1) : 0;

function fadeTo(volume, ms, done) {
  clearInterval(fadeTimer);
  if (!player) return;
  const from = player.volume;
  const steps = Math.max(1, Math.round(ms / 50));
  let step = 0;
  fadeTimer = setInterval(() => {
    step++;
    player.volume = Math.min(1, Math.max(0, from + ((volume - from) * step) / steps));
    if (step < steps) return;
    clearInterval(fadeTimer);
    done?.();
  }, 50);
}

function playNext() {
  if (!playlist.length) {
    const last = player.dataset.track;
    playlist = shuffle([...TRACKS]);
    if (playlist.length > 1 && playlist[0] === last) playlist.push(playlist.shift()); // لا تتكرر المقطوعة مباشرة
  }
  const track = playlist.shift();
  player.dataset.track = track;
  player.src = track;
  player.volume = 0;
  player.play().catch(() => (playing = false)); // المتصفح يمنع التشغيل قبل أول لمسة
  fadeTo(targetVolume(), 2500);
}

function createPlayer() {
  const audio = document.createElement("audio");
  if (!audio.canPlayType('audio/webm; codecs="opus"')) return null;
  audio.preload = "none";
  const continueAfter = (ms) => {
    clearTimeout(gapTimer);
    gapTimer = setTimeout(() => {
      if (playing && soundSettings.music && !document.hidden) playNext();
    }, ms);
  };
  audio.addEventListener("ended", () => continueAfter(GAP_MS));
  audio.addEventListener("error", () => continueAfter(1000));
  return audio;
}

function startMusic() {
  if (playing || !soundSettings.music) return;
  player ??= createPlayer();
  if (!player) return;
  playing = true;
  playNext();
}

function stopMusic() {
  if (playing) fadeTo(0, 800, () => player.pause());
  playing = false;
  clearTimeout(gapTimer);
}

/** يخفض الموسيقى أثناء كلام المذيع. */
export function duckMusic(on) {
  ducked = on;
  if (playing) fadeTo(targetVolume(), on ? 300 : 1200);
}

export function updateSound(changes) {
  Object.assign(soundSettings, changes);
  store.set(STORAGE_KEY, soundSettings);
  if (!soundSettings.music) stopMusic();
  else if (playing) fadeTo(targetVolume(), 200);
  else startMusic();
}

export const musicState = () =>
  player && { track: player.dataset.track, paused: player.paused, volume: player.volume };

/* ===== المؤثرات ===== */
const click = (kind) => {
  const ac = soundSettings.fx && audioContext();
  if (!ac) return;
  const volume = 0.04 + 0.12 * soundSettings.vol;
  const notes = kind === "card" ? [523, 784] : [kind === "soft" ? 440 : 660];
  notes.forEach((frequency, i) =>
    tone(ac, { frequency, at: i * 0.07, length: 0.14, volume, glideTo: frequency * 0.82 }),
  );
};

/** حفيف ورقة أو وقع حجر: ضجيج قصير مرشّح. */
function swish(ac, { length, frequency, volume }) {
  const size = Math.floor(ac.sampleRate * length);
  const buffer = ac.createBuffer(1, size, ac.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < size; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / size) ** 3;
  const source = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const gain = ac.createGain();
  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = 0.8;
  gain.gain.value = volume * 3;
  source.connect(filter).connect(gain).connect(ac.destination);
  source.start();
}

const EFFECTS = {
  card: (ac, volume) => swish(ac, { length: 0.09, frequency: 2600, volume }),
  tile: (ac, volume) => {
    swish(ac, { length: 0.045, frequency: 1100, volume });
    tone(ac, { frequency: 190, length: 0.08, volume: volume * 1.2, type: "triangle" });
  },
  turn: (ac, volume) => {
    tone(ac, { frequency: 660, length: 0.16, volume });
    tone(ac, { frequency: 880, at: 0.11, length: 0.2, volume });
  },
  pop: (ac, volume) => tone(ac, { frequency: 520, length: 0.1, volume: volume * 0.8 }),
  win: (ac, volume) =>
    [523, 659, 784, 1047].forEach((frequency, i) =>
      tone(ac, { frequency, at: i * 0.12, length: 0.35, volume, type: "triangle" }),
    ),
};

export function playEffect(name) {
  if (!soundSettings.fx || document.hidden) return;
  const ac = audioContext();
  if (ac) EFFECTS[name]?.(ac, 0.05 + 0.16 * soundSettings.vol);
}

/** المتصفح يمنع التشغيل التلقائي، فتبدأ الموسيقى مع أول لمسة. */
export function startSound() {
  document.addEventListener(
    "pointerdown",
    ({ target }) => {
      startMusic();
      const control = target instanceof Element && target.closest("button, summary, input[type=checkbox]");
      if (!control || control.disabled) return;
      click(control.matches(".game-card") ? "card" : control.matches(".chip") ? "soft" : "");
    },
    true,
  );
  document.addEventListener("visibilitychange", () => {
    if (!player) return;
    if (document.hidden) player.pause();
    else if (playing && soundSettings.music) player.play().catch(() => {});
  });
}
