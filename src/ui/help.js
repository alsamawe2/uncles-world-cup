/* «كيف نلعب»: خطوات مختصرة لكل لعبة من ملفات الترجمة help.<اللعبة>.1، .2 … */
import { esc } from "../core/dom.js";
import { gameById } from "../games/registry.js";
import { t } from "../i18n/index.js";
import { openSheet } from "./sheet.js";

const MAX_STEPS = 9;

function stepsOf(id) {
  const steps = gameById(id)?.duel ? stepsOf("duel") : [];
  for (let n = 1; n <= MAX_STEPS; n++) {
    const key = `help.${id}.${n}`;
    const text = t(key);
    if (text === key) break;
    steps.push(text);
  }
  return steps;
}

export const hasHelp = (id) => stepsOf(id).length > 0;

export function openHelp(id) {
  openSheet(
    `${t("help.h")}: ${t(`tab.${id}`)}`,
    `<ol class="steps">${stepsOf(id)
      .map((step) => `<li>${esc(step)}</li>`)
      .join("")}</ol>`,
  );
}
