import assert from "node:assert/strict";
import { test } from "node:test";
import { createDeck } from "../../src/core/deck.js";
import { range } from "../../src/core/random.js";

const saved = new Map();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
    removeItem: (key) => saved.delete(key),
  },
});

const sorted = (list) => [...list].sort((a, b) => a - b);
const isEven = (i) => i % 2 === 0;

test("كل عنصر مرة واحدة قبل أن تبدأ دورة جديدة", () => {
  const deck = createDeck(20);
  assert.deepEqual(sorted(range(20).map(() => deck.next())), range(20));
  assert.equal(deck.left(), 0);
  assert.ok(range(20).includes(deck.next()));
  assert.equal(deck.left(), 19);
});

test("peek تعطي ما ستعطيه next", () => {
  const deck = createDeck(5);
  for (let i = 0; i < 5; i++) assert.equal(deck.peek(), deck.next());
});

test("سحب مباراة كاملة: عناصر مختلفة حتى عند نهاية الدورة", () => {
  for (let round = 0; round < 50; round++) {
    const deck = createDeck(10);
    const first = deck.draw(7);
    const second = deck.draw(7);
    assert.equal(new Set(second).size, 7);
    const rest = range(10).filter((i) => !first.includes(i));
    assert.ok(
      rest.every((i) => second.includes(i)),
      "ما لم يظهر بعد يأتي أولًا",
    );
    assert.equal(deck.left(), 3, "المسحوب كله محسوب على الدورة الجديدة");
  }
});

test("أقل من المطلوب: يعطي الموجود", () => {
  assert.deepEqual(sorted(createDeck(3).draw(10)), [0, 1, 2]);
  assert.deepEqual(
    createDeck(3).draw(10, () => false),
    [],
  );
  assert.equal(createDeck(0).next(), -1);
  assert.equal(createDeck(0).peek(), -1);
});

test("التصنيف له دورته، ولا يعيد ما في غيره", () => {
  const deck = createDeck(10);
  assert.deepEqual(sorted(deck.draw(5, isEven)), [0, 2, 4, 6, 8]);
  assert.ok(isEven(deck.next(isEven)));
  assert.equal(deck.left(isEven), 4);
  assert.equal(deck.left(), 9);
});

test("التقدّم محفوظ على الجهاز", () => {
  const seen = createDeck(10, "test").draw(6);
  const later = createDeck(10, "test");
  assert.equal(later.left(), 4);
  assert.ok(later.draw(4).every((i) => !seen.includes(i)));
  later.reset();
  assert.equal(createDeck(10, "test").left(), 10);
});
