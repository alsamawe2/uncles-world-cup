/* سياق صوت واحد يتشاركه جرس المذيع ومؤثرات الأزرار والطاولة */
let context = null;

export function audioContext() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return null;
  context ??= new Context();
  if (context.state === "suspended" && !document.hidden) context.resume().catch(() => {});
  return context;
}

/** نغمة قصيرة بصعود سريع وهبوط ناعم. */
export function tone(ac, { frequency, at = 0, length, volume, type = "sine", glideTo = 0 }) {
  const oscillator = ac.createOscillator();
  const gain = ac.createGain();
  const start = ac.currentTime + at;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (glideTo) oscillator.frequency.exponentialRampToValueAtTime(glideTo, start + length * 0.65);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(ac.destination);
  oscillator.start(start);
  oscillator.stop(start + length + 0.03);
}

document.addEventListener("visibilitychange", () => {
  if (!context) return;
  if (document.hidden) context.suspend().catch(() => {});
  else context.resume().catch(() => {});
});
