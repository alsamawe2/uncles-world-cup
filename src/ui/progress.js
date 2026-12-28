/* المستوى والإحصائيات والإنجازات: على الجهاز، وتُحفظ بالحساب عند تسجيل الدخول */
import { emit, on } from "../core/bus.js";
import { esc, icon } from "../core/dom.js";
import { store } from "../core/storage.js";
import { gameById } from "../games/registry.js";
import { signed, t } from "../i18n/index.js";
import { toast } from "./feedback.js";
import { openSheet } from "./sheet.js";
import {
  ACHIEVEMENTS,
  applyRound,
  emptyStats,
  levelOf,
  mergeStats,
  normalizeStats,
  RANKED_GAMES,
  serializeStats,
  totals,
} from "./progress-rules.js";

const STORAGE_KEY = "stats";

export const readStats = () => normalizeStats(store.get(STORAGE_KEY, null));
export const currentLevel = () => levelOf(readStats().xp);

function save(stats) {
  store.set(STORAGE_KEY, serializeStats(stats));
  emit("stats", stats);
}

/** يدمج إحصائيات الحساب مع الجهاز (الأعلى من كل رقم). keepLocal=false إن كانت إحصائيات الجهاز لحساب آخر. */
export function mergeAccountStats(remote, keepLocal) {
  const merged = mergeStats(keepLocal ? readStats() : emptyStats(), normalizeStats(remote));
  save(merged);
  return merged;
}

/** نهاية جولة: {win, solo, kaboot}. يعيد الخبرة المكتسبة لعرضها في لوحة النهاية. */
export function recordRound(game, round) {
  const before = readStats();
  const { stats, gained, unlocked } = applyRound(before, game, round);
  save(stats);
  emit("round", { game, ...round });
  for (const id of unlocked) toast(t("st.got", { n: t(`st.b.${id}`) }), { icon: ACHIEVEMENTS[id].icon });
  const level = levelOf(stats.xp).level;
  if (level > levelOf(before.xp).level) toast(t("st.up", { n: level }), { icon: "arrow-up" });
  return gained;
}

/** سطر الخبرة بلوحة نهاية الجولة. */
export const xpLine = (gained) => (gained ? `<p class="table__xp">${signed(`+${gained} XP`)}</p>` : "");

const figure = (value, label) => `<div><b>${esc(value)}</b><small>${esc(label)}</small></div>`;

export function openProgress() {
  const stats = readStats();
  const { level, xp, needed } = levelOf(stats.xp);
  const { plays, wins } = totals(stats);
  const badges = Object.entries(ACHIEVEMENTS);
  openSheet(
    t("st.h"),
    `<div class="level-head"><span class="level-head__number">${level}</span>
       <div><b>${esc(t("st.lv", { n: level }))}</b><span class="meter"><i style="width:${Math.round((xp / needed) * 100)}%"></i></span>
       <small>${esc(t("st.next", { a: xp, b: needed }))}</small></div></div>
     ${
       plays
         ? `<div class="figures">${figure(plays, t("st.plays"))}${figure(wins, t("st.wins"))}${figure(`${Math.round((wins / plays) * 100)}%`, t("st.rate"))}${figure(stats.best, t("st.streak"))}</div>
       <div class="group">${RANKED_GAMES.filter((id) => stats.games[id] && gameById(id))
         .map(
           (id) =>
             `<div class="field"><span>${esc(t(`tab.${id}`))}</span><b dir="ltr">${stats.games[id][1]} / ${stats.games[id][0]}</b></div>`,
         )
         .join("")}</div>`
         : `<p class="note">${esc(t("st.none"))}</p>`
     }
     <h3 class="sheet__subtitle">${esc(t("st.badges"))} <small dir="ltr">${stats.badges.length} / ${badges.length}</small></h3>
     <ul class="badges">${badges
       .map(([id, badge]) => {
         const earned = stats.badges.includes(id);
         return `<li${earned ? "" : ' class="is-locked"'}>${icon(earned ? badge.icon : "lock")}<small>${esc(t(`st.b.${id}`))}</small></li>`;
       })
       .join("")}</ul>`,
  );
}

on("lang", () => emit("stats", readStats()));
