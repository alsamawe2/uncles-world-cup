/* يجمع محرك لعبة طاولة مع رسمها داخل شاشة الغرفة: المنظّم يشغّل حلقة اللعب، والكل يعرض منظره.
   كل لعبة تعرّف: engine, botMove, settings(), createView(context). */
import { esc, onAction } from "../core/dom.js";
import { store } from "../core/storage.js";
import { t } from "../i18n/index.js";
import { recordRound } from "../ui/progress.js";
import { createTable } from "../ui/table.js";
import { hostTable } from "./table-host.js";

const LAST_ROUND_KEY = "lastRound"; // آخر جولة احتُسبت: إعادة فتح الصفحة لا تكرر نقاطها

/** لوحة نهاية الجولة: العنوان والمحتوى، ثم أزرار المنظّم. */
const resultPanel = ({ title, body, gained, next, isHost }) => `<h2>${esc(title)}</h2>${body}
    ${gained ? `<p class="table__xp">+${gained} XP</p>` : ""}
    ${
      isHost
        ? `<div class="btn-row"><button class="btn btn--quiet" data-do="lobby">${esc(t("net.toLobby"))}</button>
             <button class="btn btn--primary" data-do="next">${esc(t(next))}</button></div>`
        : `<p class="note">${esc(t("net.waitHost"))}</p>`
    }`;

/**
 * @param {object} game
 * @param {string} game.id
 * @param {"row"|"cross"} game.layout
 * @param {number} game.turnMs
 * @param {object} game.engine
 * @param {function} game.botMove
 * @param {function=} game.matchOptions خيارات المباراة المحفوظة عند المنظّم
 * @param {function} game.createView ({act, redraw, current}) ← {render(view), actions}
 * @param {function} game.resultOf (view) ← {win, kaboot?, final} أو null قبل النهاية
 */
export const tableGame = (game) => (context) => {
  const { root, room, act } = context;
  const table = createTable(root, {
    layout: game.layout,
    playerOf: context.playerOf,
    react: (index) => act({ k: "react", index }),
  });
  let view = null;
  let gained = 0;

  function redraw() {
    if (!view) return;
    const parts = screen.render(view);
    if (view.over) {
      parts.over = resultPanel({ ...parts.result, gained, isHost: Boolean(room) });
    }
    table.draw(view, parts);
  }

  const screen = game.createView({ act, redraw, current: () => view });
  onAction(root, {
    ...screen.actions,
    next: () => act({ k: "next" }),
    lobby: () => act({ k: "lobby" }),
  });

  /* نهاية جولة جديدة: تُحسب الخبرة مرة واحدة */
  function settle() {
    const result = view.over && game.resultOf(view);
    if (!result?.final || view.me < 0) return;
    const key = [context.code(), context.session, view.round, view.seq].join();
    if (store.get(LAST_ROUND_KEY, "") === key) return;
    store.set(LAST_ROUND_KEY, key);
    gained = recordRound(game.id, { win: result.win, kaboot: result.kaboot, solo: context.isSolo });
    if (result.win) setTimeout(() => table.celebrate(), 0);
  }

  const host =
    room &&
    hostTable({
      room,
      engine: game.engine,
      botMove: game.botMove,
      state: game.engine.createGame({ names: room.players.map((player) => player.name), ...game.matchOptions?.() }),
      turnMs: game.turnMs,
    });

  return {
    start: () => host.start(),
    action: (player, action) => host.action(player, action),
    playersChanged: () => host.playersChanged(),
    message(message) {
      if (message.t !== "view" || !Array.isArray(message.ids)) return;
      if (!message.over) gained = 0;
      view = message;
      settle();
      redraw();
    },
    react: (id, index) => table.say(id, index),
    redraw,
    stop: () => host?.stop(),
  };
};
