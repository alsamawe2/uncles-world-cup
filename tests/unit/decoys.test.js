/* الخيارات الخاطئة في «1 ضد 1»: ثلاثة، مختلفة، وقريبة من الجواب */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { decoys, distance } from "../../src/content/decoys.js";
import { parseFigures, parsePeople } from "../../src/content/index.js";

const read = (path) => readFileSync(`src/content/${path}.txt`, "utf8");
const figures = parseFigures(read("figures"));
const people = [...figures, ...parsePeople(read("people"))];
const isWoman = ({ tags }) => tags.includes("women");
const nameIn = (lang) => (entry) => entry.names[lang];

test("المسافة: الجنس أثقل من التصنيف، والتصنيف أثقل من التفاصيل", () => {
  const poet = ["lit", "arab", "poet"];
  const detail = distance(poet, ["lit", "arab"]);
  const category = distance(poet, ["sport", "arab", "poet"]);
  const woman = distance(poet, [...poet, "women"]);
  assert.equal(distance(poet, poet), 0);
  assert.ok(detail > 0 && category > detail && woman > category);
  assert.equal(distance(poet, ["lit"]), distance(["lit"], poet));
});

test("لكل شخصية ثلاثة خيارات مختلفة، والجنس واحد فلا يُعرف الجواب بالاستبعاد", () => {
  for (const [pool, lang] of [
    [people, "ar"],
    [people, "en"],
    [people, "es"],
    [figures, "ar"],
  ]) {
    for (const answer of pool) {
      const wrong = decoys(answer, pool, nameIn(lang));
      const names = new Set([answer, ...wrong].map(nameIn(lang)));
      assert.equal(names.size, 4, `${lang} ${answer.key}`);
      assert.ok(
        wrong.every((other) => isWoman(other) === isWoman(answer)),
        `${lang} ${answer.key}: ${wrong.map(({ key }) => key)}`,
      );
    }
  }
});

test("أسماء مكررة أو فارغة لا تدخل الخيارات", () => {
  const photo = (name) => ({ name, tags: [] });
  const pool = ["علي", "علي", "", "محمد", "حسن", "حسن", "سجاد"].map(photo);
  const wrong = decoys(pool[0], pool, ({ name }) => name);
  assert.deepEqual(wrong.map(({ name }) => name).sort(), ["حسن", "سجاد", "محمد"]);
});
