/* حلقة «ليلة العزيمة» عند المنظّم: تقدّم الزمن عشر مرات في الثانية وترسل لكل لاعب ما يراه.
   المنظر يُرسل عند تغيّره فقط، والمواقع تُرسل دائمًا وتُهمل القديمة منها إن ازدحم الاتصال. */
import { pace } from "../../core/platform.js";
import { act, createFeast, motion, tick, view } from "./engine.js";

const TICK_MS = 100;

/* ساعة اللعبة: هي ساعة الجهاز، إلا في الاختبار المحلي (?fast) فتمشي أسرع */
const clock = () => Date.now() / pace(1);

export function hostFeast(room, options) {
  const ids = room.players.map((player) => player.id);
  const seatOf = (player) => ids.indexOf(player.id);
  const lastSent = new Map();
  let state = null;
  let timer = 0;

  function push() {
    for (const player of room.players) {
      if (player.bot) continue;
      const seat = seatOf(player);
      const message = { t: "view", me: seat, ...view(state, seat) };
      const content = JSON.stringify(message);
      if (lastSent.get(player.id) !== content) {
        lastSent.set(player.id, content);
        room.send(player, message, { keep: "view" });
      }
      room.send(player, { t: "motion", ...motion(state, seat, clock()) }, { volatile: true });
    }
  }

  function start() {
    state = createFeast(
      room.players.map(({ name, bot }) => ({ name, bot })),
      options(),
      clock(),
    );
    clearInterval(timer);
    timer = setInterval(() => {
      tick(state, clock());
      push();
      if (state.phase === "end") clearInterval(timer);
    }, TICK_MS);
    push();
  }

  return {
    start,
    state: () => state,
    action(player, action) {
      if (!state) return;
      if (action.k === "again") {
        if (player.local && state.phase === "end") start();
        return;
      }
      act(state, seatOf(player), action, clock()); // يصل أثره للجميع مع النبضة التالية
    },
    playersChanged() {}, // المقاعد ثابتة طوال اللعبة، والمنقطع يقف مكانه حتى يعود
    stop: () => clearInterval(timer),
  };
}
