/* ما يجب أن يصح في كل شاشة، بكل لغة ومقاس */
import { readFileSync } from "node:fs";

const KEYS = Object.keys(JSON.parse(readFileSync("src/i18n/ar.json", "utf8")));

export const SIZES = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

/** يفحص الشاشة الظاهرة: لا تمرير أفقي، لا مفاتيح ترجمة خام، لا أيقونة مفقودة، وأزرار تُلمس بسهولة. */
export const inspect = (page) =>
  page.evaluate(
    (keys) => {
      const isShown = (el) => el.checkVisibility();
      const problems = [];
      if (document.documentElement.scrollWidth > innerWidth) problems.push("horizontal scroll");
      const words = document.body.innerText.split(/\s+/);
      const raw = words.find((word) => keys.includes(word) || ["undefined", "null", "NaN"].includes(word));
      if (raw) problems.push(`raw text ${raw}`);
      for (const use of document.querySelectorAll("use")) {
        const id = use.getAttribute("href");
        if (!document.querySelector(id)) problems.push(`missing icon ${id}`);
      }
      for (const button of document.querySelectorAll("button:not(.link-btn), .select, .input")) {
        const { width, height } = button.getBoundingClientRect();
        if (isShown(button) && (height < 34 || width < 34))
          problems.push(`small target ${button.className} ${width}x${height}`);
      }
      for (const button of document.querySelectorAll("button")) {
        if (isShown(button) && !button.innerText.trim() && !button.ariaLabel)
          problems.push(`unnamed button ${button.outerHTML.slice(0, 80)}`);
      }
      return [...new Set(problems)];
    },
    KEYS.filter((key) => key.includes(".")),
  );
