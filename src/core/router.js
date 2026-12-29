/* التنقل بين الشاشات. كل شاشة لها رابط (#quiz) وخطوة واحدة في سجل المتصفح،
   فزر رجوع الجهاز يتراجع خطوة داخل اللعبة، ثم يعود للرئيسية، ثم يخرج من التطبيق. */
import { emit } from "./bus.js";

export const HOME = "home";

let current = HOME;
let leavingByButton = false;
let options = { has: () => false, show: () => {}, stepBack: () => false };
const interceptors = [];

export const currentScreen = () => current;

/** يسجّل دالة تُسأل أولًا عند الرجوع (النوافذ المفتوحة)، وتعيد true إن عالجته. */
export const interceptBack = (fn) => interceptors.push(fn);

const pathOnly = () => location.pathname + location.search;

/** يضيف معاملات للرابط أو يزيلها (القيمة الفارغة)، فتحديث الصفحة يعيد اللاعب إلى غرفته. */
export function setParams(changes) {
  const kept = [...new URLSearchParams(location.search)].filter(([name]) => !(name in changes));
  const added = Object.entries(changes).filter(([, value]) => value);
  const query = new URLSearchParams([...kept, ...added]).toString();
  history.replaceState(history.state, "", location.pathname + (query && `?${query}`) + location.hash);
}

function display(id, intent = {}) {
  const previous = current;
  current = id;
  options.show(id, previous, intent);
  emit("screen", id);
}

const fromHash = () => {
  const id = location.hash.slice(1);
  return options.has(id) ? id : HOME;
};

/** intent: ما يُطلب من الشاشة عند فتحها، مثل {join: "رمز الغرفة"}. */
export function go(id, intent) {
  if (id === current) {
    if (intent) display(id, intent);
    return;
  }
  if (id === HOME) return goHome();
  if (current === HOME) history.pushState({ screen: id }, "", `#${id}`);
  else history.replaceState(history.state, "", `#${id}`);
  display(id, intent);
}

/** زر البيت: يرجع بالسجل إن كانت هناك خطوة، فيبقى زر رجوع الجهاز متّسقًا معه. */
export function goHome() {
  if (current === HOME) return;
  if (history.state?.screen) {
    leavingByButton = true;
    history.back();
    return;
  }
  history.replaceState(null, "", pathOnly());
  display(HOME);
}

export function startRouter(config, first, intent) {
  options = config;
  addEventListener("popstate", () => {
    if (interceptors.some((fn) => fn())) return;
    const target = fromHash();
    const byButton = leavingByButton;
    leavingByButton = false;
    if (!byButton && current !== HOME && target === HOME && options.stepBack(current)) {
      history.pushState({ screen: current }, "", `#${current}`);
      return;
    }
    display(target);
  });
  /* رابط يفتح لعبة مباشرة: نضع الرئيسية قبلها، فالرجوع لا يُخرج من التطبيق وسط اللعب.
     عند تحديث الصفحة تكون الخطوتان محفوظتين من قبل. */
  if (first === HOME || history.state?.screen !== first) history.replaceState(null, "", pathOnly());
  if (first !== HOME && history.state?.screen !== first)
    history.pushState({ screen: first }, "", `#${first}`);
  display(first, intent);
}
