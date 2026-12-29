/* رموز الغرف، والرمز السرّي لكل جهاز */
import { pick, randomHex } from "../core/random.js";
import { store } from "../core/storage.js";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // بلا I و O و 0 و 1 المتشابهة
export const CODE_LENGTH = 6;

export const newCode = () => Array.from({ length: CODE_LENGTH }, () => pick(ALPHABET)).join("");

export const normalizeCode = (text) =>
  String(text ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, CODE_LENGTH);

const TOKEN_KEY = "uwcTok";
let memoryToken = ""; // احتياط إن كان التخزين المحلي مغلقًا

/** يعيد اللاعب لمقعده بعد الانقطاع، ويمنع غيره من انتحاله. */
export function deviceToken() {
  const saved = store.get(TOKEN_KEY, "") || memoryToken;
  if (/^[0-9a-f]{32}$/.test(saved)) return saved;
  memoryToken = randomHex(16);
  store.set(TOKEN_KEY, memoryToken);
  return memoryToken;
}
