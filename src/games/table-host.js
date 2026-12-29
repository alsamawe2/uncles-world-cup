/* حلقة اللعب عند المنظّم لألعاب الطاولة: يشغّل المحرك، والروبوتات، وساعة الدور، والخطوات التلقائية،
   ويرسل لكل لاعب منظره فقط. المحرك نفسه نقي ولا يعرف شيئًا عن الشبكة أو الوقت. */
import { pace } from "../core/platform.js";
import { botSlips } from "./bots.js";

const ABSENT_MS = 8000; // اللاعب المنقطع لا يعطّل البقية
const BOT_MIN_MS = 650;
const BOT_EXTRA_MS = 650;

/**
 * @param {object} context
 * @param {object} context.room الغرفة (net/room.js)
 * @param {object} context.engine {act, view, nextRound, autoMove?, automatic?, clockKey?}
 * @param {function} context.botMove (state, seat, careless)
 * @param {object} context.state حالة المباراة من engine.createGame
 * @param {number} context.turnMs وقت الدور في الغرف (لا وقت في اللعب ضد الروبوت)
 */
export function hostTable({ room, engine, botMove, state, turnMs }) {
  const ids = room.players.map((player) => player.id);
  const playerAt = (seat) => room.players.find((player) => player.id === ids[seat]);
  const isAbsent = (seat) => !playerAt(seat)?.online;

  let stepTimer = 0; // روبوت أو خطوة تلقائية
  let clockTimer = 0;
  let clock = null; // { key, until, total }

  function stopClock() {
    clearTimeout(clockTimer);
    clock = null;
  }

  /* الساعة تستمر ما دام الدور نفسه، ولا تبدأ من جديد مع كل حركة داخله */
  function runClock() {
    const absent = isAbsent(state.turn);
    const key = [state.round, engine.clockKey?.(state) ?? state.seq, state.turn, absent].join();
    if (clock?.key === key) return;
    clearTimeout(clockTimer);
    const total = pace(absent ? ABSENT_MS : turnMs);
    clock = { key, total, until: Date.now() + total };
    clockTimer = setTimeout(() => {
      clock = null;
      if (engine.autoMove) engine.autoMove(state, state.turn);
      else botMove(state, state.turn, false);
      advance();
    }, total);
  }

  function schedule() {
    clearTimeout(stepTimer);
    const pending = state.over ? null : engine.automatic?.(state);
    const player = playerAt(state.turn);
    if (pending) {
      stopClock();
      stepTimer = setTimeout(() => {
        pending.run();
        advance();
      }, pace(pending.delay));
    } else if (state.over || (room.isSolo && !player?.bot)) {
      stopClock();
    } else if (player?.bot) {
      stopClock();
      stepTimer = setTimeout(
        () => {
          botMove(state, state.turn, botSlips());
          advance();
        },
        pace(BOT_MIN_MS + Math.random() * BOT_EXTRA_MS),
      );
    } else runClock();
  }

  function advance() {
    schedule();
    const shared = {
      ids,
      names: state.names,
      turn: state.over ? -1 : state.turn,
      round: state.round,
      seq: state.seq,
      last: state.last,
      away: ids.flatMap((_, seat) => (isAbsent(seat) ? [seat] : [])),
      clock: clock && [Math.max(0, clock.until - Date.now()), clock.total],
    };
    room.broadcast(
      (player) => {
        const seat = ids.indexOf(player.id);
        return { t: "view", me: seat, ...shared, ...engine.view(state, seat) };
      },
      { keep: "view" },
    );
  }

  return {
    start: advance,
    playersChanged: advance,
    action(player, action) {
      const seat = ids.indexOf(player.id);
      if (seat < 0) return;
      if (action.k === "next") {
        if (!player.local || !state.over) return;
        engine.nextRound(state);
      } else if (!engine.act(state, seat, action)) return;
      advance();
    },
    stop() {
      clearTimeout(stepTimer);
      stopClock();
    },
  };
}
