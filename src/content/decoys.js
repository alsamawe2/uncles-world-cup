/* الخيارات الخاطئة: أقرب الشخصيات إلى الجواب، حتى لا يُعرف بالاستبعاد (شاعر بين شعراء، لا بين لاعبين) */
import { shuffle } from "../core/random.js";

const WOMEN = 20; // امرأة بين رجال تفضح الجواب، فهذا أثقل من كل الفروق مجتمعة
const CATEGORY = 4;
const DETAIL = 1;

const weightOf = (tag, tags) => (tag === "women" ? WOMEN : tag === tags[0] ? CATEGORY : DETAIL);

/** كم يختلف وصفان: مجموع أوزان الوسوم التي عند أحدهما فقط. */
export const distance = (a, b) =>
  [...a.filter((tag) => !b.includes(tag)), ...b.filter((tag) => !a.includes(tag))].reduce(
    (sum, tag) => sum + weightOf(tag, a.includes(tag) ? a : b),
    0,
  );

/**
 * أقرب count شخصيات إلى الجواب، وعشوائيًا بين المتساوين في القرب.
 * @param {{tags: string[]}} answer
 * @param {{tags: string[]}[]} pool
 * @param {(entry: object) => string} nameOf ما يظهر للاعب، فلا يتكرر اسم بين الخيارات
 */
export function decoys(answer, pool, nameOf, count = 3) {
  const taken = new Set([nameOf(answer)]);
  const near = shuffle(pool.filter((entry) => nameOf(entry)))
    .map((entry) => ({ entry, far: distance(answer.tags, entry.tags) }))
    .sort((a, b) => a.far - b.far);
  const chosen = [];
  for (const { entry } of near) {
    if (chosen.length === count) break;
    if (taken.has(nameOf(entry))) continue;
    taken.add(nameOf(entry));
    chosen.push(entry);
  }
  return chosen;
}
