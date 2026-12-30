import assert from "node:assert/strict";
import { test } from "node:test";
import { answer, CHOICES, createQuiz, skip, tick, view } from "../../src/games/quiz-room/engine.js";

const SECOND = 1000;
const person = (name) => ({ name, bot: false });
const robot = (name) => ({ name, bot: true });
const questions = (count) =>
  Array.from({ length: count }, (_, index) => ({ index, difficulty: (index % 3) + 1 }));
const start = (players, count = 3) =>
  createQuiz({ players, questions: questions(count), seconds: 15, botLevel: 1 }, 0);
const right = (state) => state.order.indexOf(0);

test("الأسرع يأخذ نقاطًا أكثر، والخطأ صفر", () => {
  const state = start([person("a"), person("b"), person("c")]);
  answer(state, 0, { choice: right(state), question: 0 }, 0);
  answer(state, 1, { choice: right(state), question: 0 }, 10 * SECOND);
  answer(state, 2, { choice: (right(state) + 1) % CHOICES, question: 0 }, 0);
  assert.equal(tick(state, 10 * SECOND), true);
  assert.equal(state.phase, "reveal");
  assert.deepEqual(state.scores, [200, 133, 0]);
});

test("جواب متأخر أو مكرر أو غير صالح لا يُحسب", () => {
  const state = start([person("a"), person("b")]);
  assert.equal(answer(state, 0, { choice: 9, question: 0 }, 0), false);
  assert.equal(answer(state, 0, { choice: 0, question: 1 }, 0), false);
  assert.equal(answer(state, 0, { choice: 0, question: 0 }, 0), true);
  assert.equal(answer(state, 0, { choice: 1, question: 0 }, 0), false);
  tick(state, 15 * SECOND);
  assert.equal(answer(state, 1, { choice: 0, question: 0 }, 15 * SECOND), false);
});

test("اختيارات الآخرين والجواب لا تُرسل قبل الكشف", () => {
  const state = start([person("a"), person("b")]);
  answer(state, 0, { choice: 2, question: 0 }, 0);
  const before = view(state, 1, 0);
  assert.deepEqual([before.choices, before.gains, before.mine], [null, null, null]);
  assert.deepEqual(before.answered, [true, false]);
  tick(state, 15 * SECOND);
  assert.deepEqual(view(state, 1, 0).choices, [2, null]);
});

test("المنقطع لا يؤخر البقية، والمسابقة تنتهي دائمًا", () => {
  const state = start([person("a"), person("b"), robot("r")], 10);
  answer(state, 0, { choice: 0, question: 0 }, 0);
  let now = 0;
  while (state.phase === "question") tick(state, (now += 200), (seat) => seat === 1);
  assert.ok(now < 15 * SECOND, "انتظر لاعبًا منقطعًا");
  while (state.phase !== "end") {
    tick(state, (now += 200));
    assert.ok(now < 300 * SECOND);
  }
  assert.equal(view(state, 0, now).number, 11);
  assert.ok(state.scores[2] > 0, "الروبوت لم يصب أي سؤال");
});

test("للسؤال أن يحدد نقاطه بغير صعوبته", () => {
  const state = createQuiz(
    {
      players: [person("a")],
      questions: [{ index: 0, difficulty: 3, worth: 100 }],
      seconds: 10,
      botLevel: 1,
    },
    0,
  );
  answer(state, 0, { choice: right(state), question: 0 }, 5 * SECOND);
  tick(state, 5 * SECOND);
  assert.deepEqual(state.scores, [150]);
});

test("لا ننتظر الروبوت بعد أن يجيب الناس، ولا يكسب من استعجاله", () => {
  for (let round = 0; round < 40; round++) {
    const state = start([person("a"), robot("r")], 1);
    answer(state, 0, { choice: 0, question: 0 }, 100);
    tick(state, 100);
    assert.equal(state.phase, "question", "الروبوت لا يجيب في اللحظة نفسها");
    let now = 100;
    while (state.phase === "question") tick(state, (now += 50));
    assert.ok(now <= 100 + 1.3 * SECOND, `انتظرنا ${now}`);
    assert.ok(state.gains[1] <= 100 + Math.ceil((100 * (15 - 1.8)) / 15), "نقاط سرعة لم يستحقها");
  }
});

test("الروبوت لا يستعجل ما دام أحد لم يجب", () => {
  for (let round = 0; round < 40; round++) {
    const state = start([person("a"), person("b"), robot("r")], 1);
    answer(state, 0, { choice: 0, question: 0 }, 0);
    tick(state, 1.7 * SECOND);
    assert.equal(state.answers[2], null);
  }
});

test("تجاوز عرض الجواب، ولا يتجاوز سؤالًا", () => {
  const state = start([person("a"), person("b")], 2);
  skip(state, 0);
  assert.equal(tick(state, 0), false);
  for (const seat of [0, 1]) answer(state, seat, { choice: 0, question: 0 }, 0);
  tick(state, 0);
  assert.equal(state.phase, "reveal");
  assert.equal(tick(state, 100), false);
  skip(state, 100);
  assert.equal(tick(state, 100), true);
  assert.deepEqual([state.phase, state.current], ["question", 1]);
});
