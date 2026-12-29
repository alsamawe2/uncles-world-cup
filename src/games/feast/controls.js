/* التحكم بالمشي: السحب على الشاشة كعصا تحكم، أو الأسهم وWASD.
   نقرأ موضع المفتاح (code) لا حرفه، فيعمل مع لوحة المفاتيح العربية أيضًا. */

const DEAD_ZONE = 7;
const FULL_PULL = 34; // سحب بهذا القدر = السرعة الكاملة

const DIRECTIONS = {
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
};

const isTyping = (target) => target instanceof Element && target.matches("input, textarea, select");

export function createControls(canvas) {
  const pressed = new Set();
  const listening = new AbortController();
  const options = { signal: listening.signal };
  let stick = null; // { id, from, to } بإحداثيات CSS داخل اللوحة

  const pointOf = (event) => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  canvas.addEventListener(
    "pointerdown",
    (event) => {
      const point = pointOf(event);
      stick = { id: event.pointerId, from: point, to: point };
      canvas.setPointerCapture(event.pointerId);
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (event) => {
      if (stick?.id === event.pointerId) stick.to = pointOf(event);
    },
    options,
  );
  for (const type of ["pointerup", "pointercancel"]) {
    canvas.addEventListener(
      type,
      (event) => {
        if (stick?.id === event.pointerId) stick = null;
      },
      options,
    );
  }

  document.addEventListener(
    "keydown",
    (event) => {
      if (!(event.code in DIRECTIONS) || isTyping(event.target)) return;
      pressed.add(event.code);
      if (event.code.startsWith("Arrow")) event.preventDefault(); // لا تمرير للصفحة أثناء المشي
    },
    options,
  );
  document.addEventListener("keyup", (event) => pressed.delete(event.code), options);
  window.addEventListener("blur", () => pressed.clear(), options);

  return {
    stick: () => stick,
    /** متجه المشي المطلوب، طوله من 0 إلى 1. */
    direction() {
      if (stick) {
        const [dx, dy] = [stick.to.x - stick.from.x, stick.to.y - stick.from.y];
        const pull = Math.hypot(dx, dy);
        return pull > DEAD_ZONE
          ? { x: dx / Math.max(pull, FULL_PULL), y: dy / Math.max(pull, FULL_PULL) }
          : { x: 0, y: 0 };
      }
      let [x, y] = [0, 0];
      for (const code of pressed) {
        x += DIRECTIONS[code][0];
        y += DIRECTIONS[code][1];
      }
      const length = Math.max(1, Math.hypot(x, y));
      return { x: x / length, y: y / length };
    },
    dispose: () => listening.abort(),
  };
}
