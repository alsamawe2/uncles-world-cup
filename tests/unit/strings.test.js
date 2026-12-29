/* نصوص الواجهة: اللغات الثلاث متطابقة المفاتيح والمتغيرات، ولا مفتاح مستعمل ناقص أو معرّف بلا استعمال */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const SRC = new URL("../../src/", import.meta.url);
const read = (path) => readFileSync(new URL(path, SRC), "utf8");
const strings = Object.fromEntries(
  ["ar", "en", "es"].map((lang) => [lang, JSON.parse(read(`i18n/${lang}.json`))]),
);
const keys = Object.keys(strings.ar);

const code = readdirSync(SRC, { recursive: true })
  .filter((path) => /\.(js|html)$/.test(path))
  .map(read)
  .join("\n");

const literals = new Set([...code.matchAll(/"([\w.-]+)"/g)].map((match) => match[1]));
/* القوالب: `help.${id}.${n}` في أي مكان، و`${id}.sub` داخل t() فقط */
const HOLE = /\$\{(?:[^{}]|\{[^{}]*\})*\}/g;
const patterns = [...code.matchAll(/(\bt\()?`((?:[\w.-]|\$\{(?:[^{}]|\{[^{}]*\})*\})+)`/g)]
  .filter(([, called, template]) => template.includes("${") && (/^\w+\./.test(template) || called))
  .map(([, , template]) => template.replaceAll(".", "\\.").replaceAll(HOLE, "[\\w-]+"))
  .map((pattern) => new RegExp(`^${pattern}$`));

const textsOf = (entry) => (typeof entry === "string" ? [entry] : Object.values(entry));
const variablesOf = (entry) => new Set(textsOf(entry).flatMap((text) => text.match(/\{\w+\}/g) ?? []));

test("اللغات الثلاث لها المفاتيح نفسها", () => {
  for (const lang of ["en", "es"])
    assert.deepEqual(Object.keys(strings[lang]).sort(), [...keys].sort(), lang);
});

test("متغيرات كل نص نفسها بكل اللغات", () => {
  for (const key of keys) {
    for (const lang of ["en", "es"]) {
      assert.deepEqual(
        [...variablesOf(strings[lang][key])].sort(),
        [...variablesOf(strings.ar[key])].sort(),
        `${lang} ${key}`,
      );
    }
  }
});

test("صيغ الجمع هي ما تحتاجه كل لغة", () => {
  for (const [lang, entries] of Object.entries(strings)) {
    const categories = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
    for (const [key, entry] of Object.entries(entries)) {
      if (typeof entry === "string") continue;
      assert.ok(entry.other, `${lang} ${key}: other`);
      for (const form of Object.keys(entry)) assert.ok(categories.includes(form), `${lang} ${key}: ${form}`);
    }
  }
});

test("لا نص فارغًا أو بفراغات زائدة", () => {
  for (const [lang, entries] of Object.entries(strings)) {
    for (const [key, entry] of Object.entries(entries)) {
      for (const text of textsOf(entry)) {
        assert.ok(text.trim(), `${lang} ${key} فارغ`);
        if (key !== "and") assert.equal(text, text.trim(), `${lang} ${key}`);
      }
    }
  }
});

test("كل نص يطلبه الكود موجود", () => {
  const asked = [...code.matchAll(/\bt\("([^"]+)"/g)].map((match) => match[1]);
  /* مفتاح في جدول أو متغير: أي نص منقّط يبدأ باسم مجموعة معروفة */
  const groups = new Set(keys.map((key) => key.split(".")[0]));
  const listed = [...literals].filter(
    (text) => /^\w+\.[\w.-]+$/.test(text) && groups.has(text.split(".")[0]),
  );
  assert.deepEqual(
    [...new Set([...asked, ...listed])].filter((key) => !keys.includes(key)),
    [],
  );
  assert.deepEqual(
    patterns.filter((pattern) => !keys.some((key) => pattern.test(key))),
    [],
  );
});

test("كل نص موجود مستعمل", () => {
  const unused = keys.filter((key) => !literals.has(key) && !patterns.some((pattern) => pattern.test(key)));
  assert.deepEqual(unused, []);
});
