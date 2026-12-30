/* مستوى الروبوت: اختيار واحد محفوظ لكل الألعاب. يطلق level:0..2 */
import { esc } from "../core/html.js";
import { BOT_LEVELS, botLevel } from "../games/bots.js";
import { t } from "../i18n/index.js";
import { segmented } from "./controls.js";

export const levelField = () =>
  `<div class="field field--stack"><span>${esc(t("net.lvl"))}</span>${segmented(
    "level",
    BOT_LEVELS.map((level) => ({ id: level, label: t(`net.lvl${level}`) })),
    botLevel(),
  )}</div>`;
