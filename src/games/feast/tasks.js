/* الألعاب المصغّرة عند المحلات والمولّدة. كل لعبة دالة ترسم نفسها داخل box وتستدعي win أو miss،
   وتعيد دالة إيقاف إن كان لها مؤقّت. */
import { $, $$, art, delegate, esc, icon } from "../../core/dom.js";
import { randomInt, shuffle } from "../../core/random.js";
import { chime } from "../../core/voice.js";
import { t } from "../../i18n/index.js";
import { ITEMS } from "./map.js";

const WIN_DELAY_MS = 200;

const wideButton = (label) =>
  `<button class="btn btn--primary btn--block btn--lg task__button" type="button">${esc(label)}</button>`;

/** يكرر fn(الثواني منذ آخر إطار) في كل إطار حتى تُستدعى الدالة المعادة. */
function animate(fn) {
  let handle = 0;
  let last = performance.now();
  const frame = (now) => {
    handle = requestAnimationFrame(frame);
    fn((now - last) / 1000);
    last = now;
  };
  handle = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(handle);
}

/* الميزان: اضغط والإبرة داخل المنطقة */
function weigh(box, { win, miss }) {
  const zone = { start: 25 + randomInt(45), width: 18 };
  let time = 0;
  let needle = 0;
  box.innerHTML = `<div class="scale" dir="ltr"><u style="left:${zone.start}%;width:${zone.width}%"></u><i></i></div>${wideButton(t("azm.tap"))}`;
  $("button", box).addEventListener("click", () =>
    needle >= zone.start && needle <= zone.start + zone.width ? win() : miss(),
  );
  return animate((seconds) => {
    time += seconds;
    needle = 50 - 50 * Math.cos(time / 0.62);
    $(".scale i", box).style.left = `${needle}%`;
  });
}

/* الطازج: المس كل الطازج واترك الذابل */
function fresh(box, { win, miss }, item) {
  const pieces = shuffle(Array.from({ length: 12 }, (_, i) => i < 5));
  let left = pieces.filter(Boolean).length;
  box.innerHTML = `<div class="task__grid">${pieces
    .map(
      (good) =>
        `<button type="button" data-fresh="${good}"${good ? "" : ' class="is-wilted"'}>${art(item)}</button>`,
    )
    .join("")}</div>`;
  delegate(box, "click", "[data-fresh]", (button) => {
    if (button.dataset.fresh !== "true") return miss();
    button.disabled = true;
    if (!--left) win();
  });
}

/* الصبّ: اضغط مطولًا واترك عند الخط */
function pour(box, { win, miss }) {
  const line = 55 + randomInt(30);
  let level = 0;
  let isPouring = false;
  box.innerHTML = `<div class="cup"><i></i><u style="bottom:${line}%"></u></div>${wideButton(t("azm.hold"))}`;
  const button = $("button", box);
  const stopPouring = () => {
    if (!isPouring) return;
    isPouring = false;
    if (Math.abs(level - line) <= 8) return win();
    miss();
    level = 0;
  };
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    level = 0;
    isPouring = true;
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave"])
    button.addEventListener(type, stopPouring);
  button.addEventListener("keydown", (event) => {
    if (event.code === "Space" && !event.repeat) [level, isPouring] = [0, true];
  });
  button.addEventListener("keyup", (event) => event.code === "Space" && stopPouring());
  return animate((seconds) => {
    if (isPouring) level = Math.min(100, level + 45 * seconds);
    if (level >= 100) stopPouring();
    $(".cup i", box).style.height = `${level}%`;
  });
}

/* الطلبية: احفظ أربعة مكوّنات بترتيبها ثم أعدها */
function memo(box, { win, miss }) {
  const choices = shuffle([...ITEMS]).slice(0, 6);
  const order = shuffle([...choices]).slice(0, 4);
  let step = -1; // -1 أثناء العرض
  let timer = 0;
  box.innerHTML = `<div class="task__order"></div><div class="task__grid task__grid--six">${choices
    .map(
      (item) =>
        `<button type="button" data-item="${item}" aria-label="${esc(t(`azm.i.${item}`))}">${art(item)}</button>`,
    )
    .join("")}</div>`;
  const display = $(".task__order", box);
  const setEnabled = (on) => $$("[data-item]", box).forEach((button) => (button.disabled = !on));

  function play() {
    let shown = 0;
    step = -1;
    setEnabled(false);
    clearInterval(timer);
    display.innerHTML = art(order[0]);
    timer = setInterval(() => {
      if (++shown < order.length) {
        display.innerHTML = art(order[shown]);
        return;
      }
      clearInterval(timer);
      display.innerHTML = icon("help");
      step = 0;
      setEnabled(true);
    }, 700);
  }

  delegate(box, "click", "[data-item]", (button) => {
    if (step < 0) return;
    if (button.dataset.item !== order[step]) {
      miss();
      play();
      return;
    }
    step++;
    display.innerHTML = order
      .slice(0, step)
      .map((item) => art(item))
      .join("");
    if (step === order.length) win();
  });
  play();
  return () => clearInterval(timer);
}

/* المولّدة: لمسات سريعة حتى تشتغل */
function crank(box, { win }) {
  let power = 0;
  box.innerHTML = `<div class="meter meter--big"><i></i></div>${wideButton(t("azm.tap"))}`;
  $("button", box).addEventListener("click", () => {
    power += 9;
    if (power >= 100) win();
  });
  return animate((seconds) => {
    power = Math.max(0, power - 10 * seconds);
    $(".meter i", box).style.width = `${Math.min(100, power)}%`;
  });
}

const TASKS = { weigh, fresh, pour, memo, crank };

/**
 * يفتح لعبة مصغّرة داخل container.
 * @param {HTMLElement} container
 * @param {{type: string, item?: string, onDone: function}} task
 * @returns {function} إيقافها دون إكمال
 */
export function openTask(container, { type, item = "", onDone }) {
  let finished = false;
  let timer = 0;
  container.innerHTML = `<h2>${item ? art(item) : icon("bolt")}${esc(t(`azm.g.${type}`))}</h2>
    <p class="note">${esc(t(`azm.gh.${type}`))}</p>
    <div class="task"></div>
    <p class="note note--error" role="status" data-miss></p>
    <button class="btn btn--quiet btn--block" type="button" data-do="close-task">${esc(t("ui.close"))}</button>`;
  const stop = TASKS[type](
    $(".task", container),
    {
      win() {
        if (finished) return;
        finished = true;
        stop?.();
        chime("tick");
        timer = setTimeout(onDone, WIN_DELAY_MS);
      },
      miss: () => ($("[data-miss]", container).textContent = t("azm.again1")),
    },
    item,
  );
  return () => {
    finished = true;
    clearTimeout(timer);
    stop?.();
  };
}
