/* المحتوى ملفات نصية تُعدَّل باليد، فهذا الفحص يمسك السطر الناقص والترجمة المنزاحة قبل أن تظهر في اللعب */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { FIGURE_CATEGORIES, parseFigures, parsePeople } from "../../src/content/index.js";

const LANGS = ["ar", "en", "es"];
const FIGURES = "public/img/figs";

const read = (path) => readFileSync(`src/content/${path}.txt`, "utf8");
const lines = (path) => read(path).trimEnd().split("\n");
const rows = (path) => lines(path).map((line) => line.split("|"));
const inAll = (name, parse) => Object.fromEntries(LANGS.map((lang) => [lang, parse(`${lang}/${name}`)]));

test("كل الملفات نص نظيف", () => {
  for (const file of readdirSync("src/content", { recursive: true })) {
    if (!file.endsWith(".txt")) continue;
    const text = readFileSync(`src/content/${file}`, "utf8");
    assert.ok(text.endsWith("\n") && !text.includes("\r"), file);
    text
      .trimEnd()
      .split("\n")
      .forEach((line, i) => {
        const at = `${file}:${i + 1} ${line}`;
        assert.ok(line.trim(), at);
        assert.doesNotMatch(line, /&\w+;|<|>| {2}| \||\| |^ | $/, at);
      });
  }
});

test("الأسئلة: سبعة حقول، وأربعة خيارات مختلفة، ولا سؤال مكرر", () => {
  const total = lines("ar/questions").length;
  for (const lang of LANGS) {
    const questions = rows(`${lang}/questions`);
    assert.equal(questions.length, total, lang);
    questions.forEach((row, i) => {
      const at = `${lang}:${i + 1} ${row.join("|")}`;
      assert.equal(row.length, 7, at);
      assert.equal(new Set(row.slice(3).map((option) => option.toLowerCase())).size, 4, at);
    });
    const texts = questions.map(([, , text]) => text);
    assert.deepEqual(
      texts.filter((text, i) => texts.indexOf(text) !== i),
      [],
      lang,
    );
  }
});

test("السطر نفسه هو السؤال نفسه في اللغات الثلاث", () => {
  const { ar, en, es } = inAll("questions", rows);
  const count = lines("ar/categories").length;
  ar.forEach(([category, difficulty], i) => {
    assert.ok(Number(category) < count && /^[123]$/.test(difficulty), `ar:${i + 1}`);
    for (const other of [en, es]) assert.deepEqual(other[i].slice(0, 2), [category, difficulty], `${i + 1}`);
    /* جواب رقمي هنا رقمي هناك: علامة على سطر منزاح */
    const numeric = [ar, en, es].map((list) => /^[\d.]+$/.test(list[i][3]));
    assert.ok(numeric.every((value) => value === numeric[0]) || i === 123, `${i + 1}`);
  });
});

test("الأسئلة مصاغة كأسئلة", () => {
  for (const [i, [, , text]] of rows("es/questions").entries()) {
    assert.match(text, /¿[^?]+\?|…$/, `es:${i + 1} ${text}`);
    assert.doesNotMatch(text, /\b[da]e? el [a-zñ]/, `es:${i + 1} ${text}`); // del و al
  }
  for (const lang of ["ar", "en"]) {
    rows(`${lang}/questions`).forEach(([, , text], i) =>
      assert.match(text, /[?؟]$|…$|[?؟”»)]$/, `${lang}:${i + 1} ${text}`),
    );
  }
});

test("التصنيفات والمواضيع والأسئلة المقترحة متساوية بين اللغات", () => {
  for (const name of ["categories", "topics", "q20"]) {
    const counts = Object.values(inAll(name, lines)).map((list) => list.length);
    assert.ok(
      counts.every((count) => count === counts[0]),
      `${name}: ${counts}`,
    );
  }
  for (const lang of LANGS)
    for (const [name, ...items] of rows(`${lang}/topics`)) {
      assert.ok(items.length >= 8, `${lang}: ${name}`);
      assert.equal(new Set(items).size, items.length, `${lang}: ${name}`);
    }
});

const figures = parseFigures(read("figures"));
const everyone = new Map([...figures, ...parsePeople(read("people"))].map((entry) => [entry.key, entry]));

test("لكل شخصية صورة وأسماء ومصوّر وترخيص، ولا صورة بلا صاحب", () => {
  for (const { key, names, license, author } of figures) {
    assert.ok(existsSync(`${FIGURES}/${key}.webp`), key);
    assert.ok(names.ar && names.en && names.es, key);
    assert.match(license, /^(Public domain|PD|CC|GFDL|Copyrighted free use)/, key);
    assert.doesNotMatch(author, /^[^\p{L}\p{N}]|:$|https?:/u, `${key}: ${author}`);
  }
  assert.equal(new Set(figures.map(({ key }) => key)).size, figures.length);
  assert.equal(readdirSync(FIGURES).length, figures.length);
});

test("الشخصيات: معرّف واحد لكل منها، وتصنيف معروف، ولا وسم مكتوب خطأ", () => {
  assert.equal(everyone.size, lines("figures").length + lines("people").length);
  const counts = new Map();
  for (const { key, tags, names } of everyone.values()) {
    assert.ok(names.ar && names.en && names.es, key);
    assert.equal(new Set(tags).size, tags.length, `${key}: ${tags}`);
    for (const tag of tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  for (const { key, tags } of figures) assert.ok(FIGURE_CATEGORIES.includes(tags[0]), `${key}: ${tags[0]}`);
  for (const [tag, count] of counts) assert.ok(count >= 4, `${tag} (${count}): وسم بلا من يشاركه`);
  for (const category of FIGURE_CATEGORIES) {
    const size = figures.filter(({ tags }) => tags[0] === category).length;
    assert.ok(size >= 10, `${category}: ${size} لا تكفي مباراة`);
  }
});

test("التلميحات: الشخصية نفسها في السطر نفسه، وأربعة لكل منها، والاسم ليس فيها", () => {
  const clues = inAll("clues", rows);
  const keysOf = (list) => list.map(([key]) => key);
  assert.equal(new Set(keysOf(clues.ar)).size, clues.ar.length);
  for (const lang of LANGS) {
    assert.deepEqual(keysOf(clues[lang]), keysOf(clues.ar), lang);
    for (const [key, ...hints] of clues[lang]) {
      assert.ok(everyone.has(key), key);
      assert.equal(new Set(hints).size, 4, `${lang} ${key}`);
      const said = hints.join(" ").toLowerCase();
      for (const word of everyone
        .get(key)
        .names[lang].toLowerCase()
        .split(/[\s-]+/)) {
        const alone = new RegExp(`(?<![\\p{L}])${RegExp.escape(word)}(?![\\p{L}])`, "u");
        if (word.length > 3) assert.doesNotMatch(said, alone, `${lang} ${key}`);
      }
    }
  }
});

test("الاقتباسات والأبيات: بين قوسين، ومن شطرين، ولكل منها صاحب معروف", () => {
  const quotes = rows("ar/quotes");
  const verses = rows("ar/verses");
  for (const [text, key, note] of [...quotes, ...verses]) {
    assert.ok(everyone.has(key), `${text}: ${key}`);
    assert.notEqual(note, "", text);
  }
  for (const [text] of quotes) assert.match(text, /^«.+»$/);
  for (const [line] of verses) assert.equal(line.split("*").filter(Boolean).length, 2, line);
  for (const list of [quotes, verses]) assert.equal(new Set(list.map(([text]) => text)).size, list.length);
  const endings = verses.map(([line]) => line.split("*")[1]);
  assert.equal(new Set(endings).size, endings.length, "عجز مكرر يعطي خيارين صحيحين");
});
