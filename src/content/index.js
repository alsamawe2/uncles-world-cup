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

/** تلميحات الشخصيات وأسماء مقترحة (بالعربية فقط). */
export function loadClues() {
  return once("clues", async () => {
    const [clues, names] = await Promise.all([import("./ar/clues.txt"), import("./ar/names.txt")]);
    return {
      characters: rows(clues.default).map(([name, ...hints]) => ({ name, hints })),
      names: names.default.trim().split("\n"),
    };
  });
}

/** اقتباسات وأبيات شعر (بالعربية فقط). */
export function loadQuotes() {
  return once("quotes", async () => {
    const [quotes, verses] = await Promise.all([import("./ar/quotes.txt"), import("./ar/verses.txt")]);
    return {
      quotes: rows(quotes.default).map(([text, author]) => ({ text, author })),
      verses: rows(verses.default).map(([line, author]) => {
        const [first, second] = line.split("*").map((half) => half.trim());
        return { first, second, author };
      }),
    };
  });
}

export const FIGURE_CATEGORIES = [
  "history",
  "science",
  "tech",
  "sport",
  "art",
  "cinema",
  "music",
  "lit",
  "world",
];

/** الشخصيات المصوّرة وحقوق صورها. */
export function loadFigures() {
  return once("figures", async () => {
    const { default: text } = await import("./figures.txt");
    return rows(text).map(([key, category, ar, en, es, license, author]) => ({
      key,
      category,
      names: { ar, en, es: es || en },
      license,
      author: author || "Wikimedia",
      src: `img/figs/${key}.webp`,
    }));
  });
}

export const figureName = (figure) => figure.names[language()];
