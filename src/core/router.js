/* التنقل بين الشاشات. كل شاشة لها رابط (#quiz) وخطوة واحدة في سجل المتصفح،
   فزر رجوع الجهاز يتراجع خطوة داخل اللعبة، ثم يعود للرئيسية، ثم يخرج من التطبيق. */

export const HOME = "home";

let current = HOME;
let leavingByButton = false;
let options = { has: () => false, show: () => {}, stepBack: () => false };
const interceptors = [];

export const currentScreen = () => current;

/** يسجّل دالة تُسأل أولًا عند الرجوع (النوافذ المفتوحة)، وتعيد true إن عالجته. */
export const interceptBack = (fn) => interceptors.push(fn);

const pathOnly = () => location.pathname + location.search;

function display(id) {
  const previous = current;
  current = id;
  options.show(id, previous);
}

const fromHash = () => {
  const id = location.hash.slice(1);
  return options.has(id) ? id : HOME;
};

export function go(id) {
  if (id === current) return;
  if (id === HOME) return goHome();
  if (current === HOME) history.pushState({ screen: id }, "", `#${id}`);
  else history.replaceState(history.state, "", `#${id}`);
  display(id);
}

/** زر البيت: يرجع بالسجل إن كانت هناك خطوة، فيبقى زر رجوع الجهاز متّسقًا معه. */
export function goHome() {
  if (history.state?.screen) {
    leavingByButton = true;
    history.back();
    return;
  }
  history.replaceState(null, "", pathOnly());
  display(HOME);
}

export function startRouter(config, first) {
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
  history.replaceState(null, "", pathOnly() + (first === HOME ? "" : `#${first}`));
  display(first);
}
