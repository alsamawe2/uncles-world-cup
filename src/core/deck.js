/* سحب بلا تكرار: كل عنصر يظهر مرة واحدة قبل أن تبدأ دورة جديدة، مع حفظ التقدّم على الجهاز.
   accept(i) يحصر السحب بعناصر بعينها (تصنيف مثلًا)، ودورتها تتجدد وحدها. */
import { range, shuffle } from "./random.js";
import { store } from "./storage.js";

const any = () => true;

export function createDeck(size, storageKey = "") {
  const used = new Set(storageKey ? store.get(storageKey, []).map(Number) : []);
  const order = shuffle(range(size));

  const fresh = (accept) => order.filter((i) => !used.has(i) && accept(i));
  const save = () => storageKey && store.set(storageKey, [...used]);

  const deck = {
    /** كم بقي في الدورة الحالية. */
    left: (accept = any) => fresh(accept).length,
    /** العنصر التالي دون سحبه (للتحميل المسبق). */
    peek: (accept = any) => fresh(accept)[0] ?? order.find(accept) ?? -1,
    next(accept = any) {
      if (!fresh(accept).length) {
        order.filter(accept).forEach((i) => used.delete(i));
        shuffle(order);
      }
      const [index = -1] = fresh(accept);
      if (index < 0) return index;
      used.add(index);
      save();
      return index;
    },
    /** count عناصر مختلفة، أو كل الموجود إن كان أقل. */
    draw(count, accept = any) {
      const total = Math.min(count, order.filter(accept).length);
      const chosen = new Set();
      while (chosen.size < total) chosen.add(deck.next(accept));
      chosen.forEach((i) => used.add(i)); // ما سُحب قبل بداية الدورة الجديدة يُحسب منها
      save();
      return [...chosen];
    },
    reset() {
      used.clear();
      save();
    },
  };
  return deck;
}
