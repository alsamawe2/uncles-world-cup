/* محتوى الألعاب: ملفات نصية بسيطة (سطر لكل عنصر، والحقول مفصولة بـ |)
   تُحمَّل عند فتح اللعبة التي تحتاجها، وبلغة الواجهة فقط. */
import { language } from "../i18n/index.js";

const rows = (text) =>
  text
    .trim()
    .split("\n")
    .map((line) => line.split("|"));

const cache = new Map();

/** يحمّل المحتوى مرة واحدة لكل مفتاح. */
function once(key, load) {
  if (!cache.has(key)) {
    const promise = load();
    promise.catch(() => cache.delete(key)); // فشل الشبكة لا يُحفظ، فتنجح المحاولة التالية
    cache.set(key, promise);
  }
  return cache.get(key);
}

const files = {
  questions: {
    ar: () => import("./ar/questions.txt"),
    en: () => import("./en/questions.txt"),
    es: () => import("./es/questions.txt"),
  },
  categories: {
    ar: () => import("./ar/categories.txt"),
    en: () => import("./en/categories.txt"),
    es: () => import("./es/categories.txt"),
  },
  topics: {
    ar: () => import("./ar/topics.txt"),
    en: () => import("./en/topics.txt"),
    es: () => import("./es/topics.txt"),
  },
  q20: {
    ar: () => import("./ar/q20.txt"),
    en: () => import("./en/q20.txt"),
    es: () => import("./es/q20.txt"),
  },
  clues: {
    ar: () => import("./ar/clues.txt"),
    en: () => import("./en/clues.txt"),
    es: () => import("./es/clues.txt"),
  },
};

const read = async (kind, lang) => (await files[kind][lang]()).default;

/** بنك الأسئلة: السطر نفسه هو السؤال نفسه في كل اللغات، فرقمه يصلح معرّفًا ثابتًا. */
export function loadQuiz(lang = language()) {
  return once(`quiz-${lang}`, async () => {
    const [questions, categories] = await Promise.all([read("questions", lang), read("categories", lang)]);
    return {
      categories: categories.trim().split("\n"),
      questions: rows(questions).map(([category, difficulty, text, answer, ...wrong]) => ({
        category: Number(category),
        difficulty: Number(difficulty),
        text,
        answer,
        wrong,
      })),
    };
  });
}

export function loadTopics(lang = language()) {
  return once(`topics-${lang}`, async () =>
    rows(await read("topics", lang)).map(([name, ...items]) => ({ name, items })),
  );
}

export function loadSuggestedQuestions(lang = language()) {
  return once(`q20-${lang}`, async () => (await read("q20", lang)).trim().split("\n"));
}

/* ===== الشخصيات ===== */

export const FIGURE_CATEGORIES = ["history", "science", "tech", "sport", "art", "cinema", "music", "lit"];

/* الوسوم من العام إلى الخاص، وأولها التصنيف. منها تُختار الخيارات المتقاربة (./decoys.js) */
const person = ([key, tags, ar, en, es]) => ({
  key,
  tags: tags.split(" "),
  names: { ar, en, es: es || en },
});

export const parsePeople = (text) => rows(text).map(person);

export const parseFigures = (text) =>
  rows(text).map((row) => {
    const [license, author] = row.slice(5);
    return {
      ...person(row),
      license,
      author: author || "Wikimedia",
      src: `img/figs/${row[0]}.webp`,
    };
  });

/** الشخصيات المصوّرة وحقوق صورها. */
export const loadFigures = () =>
  once("figures", async () => parseFigures((await import("./figures.txt")).default));

/** كل الشخصيات بمعرّفاتها: المصوّرة، ومن يُعرف باسمه فقط. */
export const loadPeople = () =>
  once("people", async () => {
    const [figures, others] = await Promise.all([loadFigures(), import("./people.txt")]);
    return new Map([...figures, ...parsePeople(others.default)].map((entry) => [entry.key, entry]));
  });

export const nameOf = (entry) => entry.names[language()];

/** شخصيات «خمّن»: [{who, hints}]، والتلميحات من الغامض إلى الواضح. */
export function loadClues(lang = language()) {
  return once(`clues-${lang}`, async () => {
    const [clues, people] = await Promise.all([read("clues", lang), loadPeople()]);
    return rows(clues).map(([key, ...hints]) => ({ who: people.get(key), hints }));
  });
}

/** اقتباسات وأبيات شعر (بالعربية فقط). note: ملاحظة على النسبة تظهر مع الجواب. */
export function loadQuotes() {
  return once("quotes", async () => {
    const [quotes, verses, people] = await Promise.all([
      import("./ar/quotes.txt"),
      import("./ar/verses.txt"),
      loadPeople(),
    ]);
    return {
      quotes: rows(quotes.default).map(([text, key, note]) => ({ text, who: people.get(key), note })),
      verses: rows(verses.default).map(([line, key, note]) => {
        const [first, second] = line.split("*");
        return { first, second, who: people.get(key), note };
      }),
    };
  });
}
