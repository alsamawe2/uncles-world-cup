/* هوية اللاعب الظاهرة في الغرف: من الحساب إن سجّل دخوله، وإلا آخر اسم كتبه.
   وحدة صغيرة منفصلة كي لا تحتاج الألعاب إلى تحميل كود الحساب. */
import { store } from "./storage.js";

const NAME_KEY = "joinName";
const SIGNED_IN_KEY = "sbOn";

const account = { name: "", avatar: "" };

export const setAccountIdentity = ({ name = "", avatar = "" } = {}) =>
  Object.assign(account, { name, avatar });

export const isSignedIn = () => Boolean(account.name);
export const playerName = () => store.get(NAME_KEY, "") || account.name;
export const playerAvatar = () => account.avatar;
export const rememberName = (name) => store.set(NAME_KEY, name);

/** هل سُجّل الدخول من هذا الجهاز سابقًا؟ إن لا، لا نحمّل كود الحساب أصلًا. */
export const wasSignedIn = () => Boolean(store.get(SIGNED_IN_KEY, 0));
export const rememberSignIn = (yes) => store.set(SIGNED_IN_KEY, yes ? 1 : 0);
