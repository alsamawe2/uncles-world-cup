/* المذيع: يتكلم وينتظر خطوة خطوة. كل مرحلة (ليل، إعلان، نهاية) نص مستقل، وبدء نص جديد أو stop()
   يلغي السابق، فلا يتكلم مذيعان معًا. بلا نطق صوتي تبقى الجملة على الشاشة بوقت يكفي لقراءتها. */
import { sleep } from "../../core/dom.js";
import { pace } from "../../core/platform.js";
import { chime, pauseSpeaking, speak, stopSpeaking, voiceEnabled } from "../../core/voice.js";

const TICK_MS = 100;
const READING_SPEED = 14; // حرفًا في الثانية
const SPOKEN_SPEED = 28; // أقل وقت للجملة المنطوقة، فلا تمر خاطفة إن تعطّل محرك النطق
const MIN_READING = 2;
const MAX_HOLD_MS = 20000;

class Cancelled extends Error {}

/**
 * @param {{onText: (text: string) => void, onCountdown: (seconds: number) => void}} view
 */
export function createAnnouncer({ onText, onCountdown }) {
  let current = 0;
  let paused = false;
  let skipped = false;

  const ensure = (id) => {
    if (id !== current) throw new Cancelled();
  };

  async function wait(id, seconds, { countdown = false, until = () => false, hold = () => false } = {}) {
    let left = seconds * 1000;
    let canHold = MAX_HOLD_MS;
    let shown = 0;
    while (left > 0 && !skipped && !until()) {
      if (countdown && Math.ceil(left / 1000) !== shown) {
        shown = Math.ceil(left / 1000);
        onCountdown(shown);
        if (shown <= 3) chime("tick");
      }
      await sleep(pace(TICK_MS));
      ensure(id);
      if (paused) continue;
      if (canHold > 0 && hold()) canHold -= TICK_MS;
      else left -= TICK_MS;
    }
    skipped = false;
    onCountdown(0);
  }

  async function say(id, text) {
    ensure(id);
    onText(text);
    if (voiceEnabled()) await Promise.all([speak(text), wait(id, text.length / SPOKEN_SPEED)]);
    else await wait(id, Math.max(MIN_READING, text.length / READING_SPEED));
    ensure(id);
    skipped = false;
  }

  return {
    /** يشغّل النص script({say, wait}). إلغاؤه ليس خطأ، وأي خطأ آخر يُرمى للمستدعي. */
    async perform(script) {
      const id = ++current;
      paused = skipped = false;
      try {
        await script({
          say: (text) => say(id, text),
          wait: (seconds, options) => wait(id, seconds, options),
        });
      } catch (error) {
        if (!(error instanceof Cancelled)) throw error;
      }
    },
    skip() {
      skipped = true;
      stopSpeaking();
    },
    pause(on) {
      paused = on;
      pauseSpeaking(on);
    },
    isPaused: () => paused,
    stop() {
      current++;
      stopSpeaking();
    },
  };
}
