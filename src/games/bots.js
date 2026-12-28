/* الروبوتات: أسماؤها ومستواها. السهل والمتوسط يخطئان أحيانًا، والصعب يلعب بأفضل ما عنده. */
import { store } from "../core/storage.js";
import { language } from "../i18n/index.js";

const NAMES = [
  ["أبو جاسم", "Abu Jasim"],
  ["أم علي", "Um Ali"],
  ["عمو فاضل", "Uncle Fadhil"],
  ["خالة زهرة", "Aunt Zahra"],
  ["أبو سمير", "Abu Samir"],
  ["حجي كاظم", "Haji Kadhim"],
  ["أم حيدر", "Um Haider"],
  ["عمو نوري", "Uncle Nouri"],
  ["خالة سعاد", "Aunt Suad"],
  ["أبو ليث", "Abu Laith"],
  ["عمو رزاق", "Uncle Razzaq"],
];

/** أسماء روبوتات غير مستعملة في الغرفة. */
export function botNames(count, taken = []) {
  const names = NAMES.map(([arabic, latin]) => (language() === "ar" ? arabic : latin));
  return names.filter((name) => !taken.includes(name)).slice(0, count);
}

export const BOT_LEVELS = [0, 1, 2];
const LEVEL_KEY = "botLvl";
const SLIP_CHANCE = [0.55, 0.18, 0];

export function botLevel() {
  const saved = store.get(LEVEL_KEY, 1);
  return BOT_LEVELS.includes(saved) ? saved : 1;
}

export const setBotLevel = (level) => store.set(LEVEL_KEY, level);

/** هل يلعب الروبوت هذه المرة بلا تفكير؟ */
export const botSlips = () => Math.random() < SLIP_CHANCE[botLevel()];
