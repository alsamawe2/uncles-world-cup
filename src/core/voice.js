/* مذيع المافيا: نطق عبر المتصفح، وعبر إضافة TextToSpeech داخل تطبيق أندرويد
   (WebView لا يدعم speechSynthesis)، مع أجراس قصيرة لليل والنهار. */
import { on } from "./bus.js";
import { audioContext, tone } from "./audio-context.js";
import { plugin } from "./platform.js";
import { duckMusic } from "./sound.js";
import { store } from "./storage.js";
import { language } from "../i18n/index.js";

const STORAGE_KEY = "voiceCfg";
const SETTINGS_VERSION = 3; // v3: نبرة مقدّم برامج، رجولية واثقة بإيقاع طبيعي
const LOCALES = { ar: "ar-SA", en: "en-US", es: "es-ES" };

const speech = window.speechSynthesis;
const nativeSpeech = plugin("TextToSpeech");

const defaults = {
  v: SETTINGS_VERSION,
  on: true,
  voices: {},
  rate: 0.95,
  pitch: 0.8,
  wait: 10,
  reveal: true,
};
const saved = store.get(STORAGE_KEY, {});
export const voiceSettings = {
  ...defaults,
  ...saved,
  ...(saved.v === SETTINGS_VERSION ? {} : { v: SETTINGS_VERSION, pitch: 0.8, rate: 0.95, voices: {} }),
};

export const saveVoiceSettings = (changes = {}) => {
  Object.assign(voiceSettings, changes);
  store.set(STORAGE_KEY, voiceSettings);
};

export const voiceSupported = Boolean(nativeSpeech || (speech && "SpeechSynthesisUtterance" in window));
export const voiceEnabled = () => voiceSettings.on && voiceSupported;

/* ===== اختيار الصوت ===== */
let voices = [];
let onVoices = () => {};

export const availableVoices = () => voices;
export const watchVoices = (fn) => (onVoices = fn);

const speaks = (voice, lang) =>
  String(voice.lang ?? "")
    .toLowerCase()
    .replace("_", "-")
    .startsWith(lang);

async function loadVoices() {
  if (!voiceSupported) return;
  let all;
  if (nativeSpeech) {
    const result = await nativeSpeech.getSupportedVoices().catch(() => null);
    all = (result?.voices ?? []).map((voice, index) => ({
      index, // أندرويد يختار الصوت برقمه في القائمة
      name: voice.name,
      lang: voice.lang,
      voiceURI: voice.voiceURI || voice.name || String(index),
    }));
  } else {
    all = speech.getVoices();
  }
  voices = all.filter((voice) => speaks(voice, language()));
  onVoices();
}

/* أسماء الأصوات الرجالية المعروفة (ويندوز/أبل/جوجل) مقابل النسائية */
const MALE =
  /\b(male|naayf|hamed|maged|majed|tarik|tariq|ahmed|mehdi|david|daniel|alex|mark|guy|george|fred|arthur|jorge|diego|pablo|raul|enrique|juan|carlos|miguel)\b|-x-(ard|arc|ara|are|eed|eec|eeb|esd|esc)-/i;
const FEMALE =
  /\b(female|hoda|laila|zariyah|salma|mariam|amira|zira|samantha|karen|susan|hazel|helena|monica|paulina|lucia|elena|sabina|laura|paloma)\b/i;

function voiceScore(voice) {
  const id = `${voice.name} ${voice.voiceURI}`;
  return (MALE.test(id) ? 2 : 0) - (FEMALE.test(id) ? 3 : 0) + (/ar-IQ/i.test(voice.lang) ? 1 : 0);
}

export function chosenVoice() {
  const wanted = voiceSettings.voices[language()];
  return (
    voices.find((voice) => voice.voiceURI === wanted) ??
    [...voices].sort((a, b) => voiceScore(b) - voiceScore(a))[0] ??
    null
  );
}

/* ===== النطق ===== */
let finishCurrent = null;

function speakNative(text) {
  const voice = chosenVoice();
  return Promise.resolve(nativeSpeech.stop())
    .catch(() => {})
    .then(() =>
      nativeSpeech.speak({
        text,
        lang: LOCALES[language()],
        rate: voiceSettings.rate,
        pitch: voiceSettings.pitch,
        volume: 1,
        category: "ambient",
        ...(voice ? { voice: voice.index } : {}),
      }),
    );
}

function speakInBrowser(text) {
  return new Promise((resolve) => {
    const voice = chosenVoice();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voice?.lang ?? LOCALES[language()];
    if (voice) utterance.voice = voice;
    utterance.rate = voiceSettings.rate;
    utterance.pitch = voiceSettings.pitch;
    utterance.onend = utterance.onerror = resolve;
    speech.cancel();
    speech.speak(utterance);
  });
}

/** ينطق النص، وينتهي الوعد عند انتهاء النطق أو إيقافه. */
export function speak(text) {
  if (!voiceEnabled()) return Promise.resolve();
  const clean = String(text).replace(/[\u2066-\u2069]/g, ""); // علامات اتجاه النص لا تُنطق
  finishCurrent?.(false);
  duckMusic(true);
  return new Promise((resolve) => {
    /* بعض المحركات لا تُبلّغ عن الانتهاء: مهلة بحسب طول الجملة حتى لا يتعلّق الليل */
    const timeout = setTimeout(() => finish(), 3500 + (clean.length * 150) / voiceSettings.rate);
    const finish = (restoreMusic = true) => {
      if (finishCurrent !== finish) return;
      finishCurrent = null;
      clearTimeout(timeout);
      if (restoreMusic) duckMusic(false);
      resolve();
    };
    finishCurrent = finish;
    (nativeSpeech ? speakNative(clean) : speakInBrowser(clean)).then(
      () => finish(),
      () => finish(),
    );
  });
}

export function stopSpeaking() {
  if (nativeSpeech) Promise.resolve(nativeSpeech.stop()).catch(() => {});
  else speech?.cancel();
  if (finishCurrent) finishCurrent();
  else duckMusic(false);
}

/** إيقاف مؤقت واستئناف (المتصفح فقط؛ إضافة أندرويد لا تدعمه). */
export function pauseSpeaking(paused) {
  if (nativeSpeech || !speech) return;
  if (paused) speech.pause();
  else speech.resume();
}

/* ===== الأجراس ===== [التردد، البداية، المدة] */
const CHIMES = {
  night: [
    [392, 0, 0.35],
    [330, 0.3, 0.35],
    [262, 0.6, 0.6],
  ],
  day: [
    [262, 0, 0.3],
    [330, 0.25, 0.3],
    [392, 0.5, 0.3],
    [523, 0.75, 0.6],
  ],
  tick: [[880, 0, 0.08]],
  alert: [
    [220, 0, 0.25],
    [220, 0.3, 0.25],
    [165, 0.6, 0.5],
  ],
};

export function chime(kind) {
  const ac = voiceSettings.on && audioContext();
  if (!ac) return;
  for (const [frequency, at, length] of CHIMES[kind]) tone(ac, { frequency, at, length, volume: 0.25 });
}

loadVoices();
if (!nativeSpeech) speech?.addEventListener?.("voiceschanged", loadVoices);
on("lang", loadVoices);
