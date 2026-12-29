/* سحب بلا تكرار: كل عنصر يظهر مرة واحدة قبل أن تبدأ دورة جديدة، مع حفظ التقدّم على الجهاز */
import { range, shuffle } from "./random.js";
import { store } from "./storage.js";

export function createDeck(size, storageKey = "") {
  const used = new Set(storageKey ? store.get(storageKey, []).map(Number) : []);
  let order = shuffle(range(size));

  const available = () => order.filter((i) => !used.has(i));

  return {
    /** العنصر التالي دون سحبه (للتحميل المسبق). */
    peek: () => available()[0] ?? order[0] ?? -1,
    next() {
      if (!size) return -1;
      let [index] = available();
      if (index === undefined) {
        used.clear();
        order = shuffle(range(size));
        [index] = order;
      }
      used.add(index);
      if (storageKey) store.set(storageKey, [...used]);
      return index;
    },
  };
}
