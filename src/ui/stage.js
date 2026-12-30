/* «الورقة الكبيرة»: مساحة السؤال أو الصورة في ألعاب الجهاز الواحد، وورقة تمرير الجهاز السرية */
import { art, esc, icon } from "../core/html.js";
import { t } from "../i18n/index.js";

/** نقاط الصعوبة: ممتلئة بعدد الدرجة من أصل 3. */
const pips = (level) =>
  `<span class="pips" aria-hidden="true">${[1, 2, 3].map((n) => `<i${n <= level ? ' class="on"' : ""}></i>`).join("")}</span>`;

/**
 * @param {{label?: string, level?: number, body: string, answer?: string}} card body و answer بصيغة HTML
 */
export const stage = ({
  label = "",
  level = 0,
  body,
  answer = "",
}) => `<section class="stage" aria-live="polite">
    <header class="stage__head"><span>${esc(label)}</span>${level ? pips(level) : ""}</header>
    <div class="stage__body">${body}</div>
    ${answer ? `<div class="stage__answer">${answer}</div>` : ""}
  </section>`;

/** حالة البداية: رسمة اللعبة وسطر يوضح الخطوة الأولى. */
export const stageIntro = (game, text) =>
  stage({ body: `${art(game, "art--xl")}<p class="stage__hint">${esc(text)}</p>` });

export const stageText = (text) =>
  `<p class="stage__text${text.length > 110 ? " stage__text--long" : ""}">${esc(text)}</p>`;

/** ظهر الورقة قبل كشفها: اسم صاحب الدور فقط. */
export const passBack = ({ name, index, total }) => `<div class="secret">
    <p class="secret__count" dir="ltr">${index + 1} / ${total}</p>
    <div class="secret__card secret__card--back"><p>${esc(t("pass.to"))}</p><h2>${esc(name)}</h2></div>
    <button class="btn btn--primary btn--block btn--lg" data-do="reveal">${icon("eye")}${esc(t("pass.show"))}</button>
  </div>`;

/** وجه الورقة: tone يحدد لون الفريق (good | evil | solo). */
export const secretFace = ({ picture, title, subtitle = "", text = "", tone = "good" }) =>
  `<div class="secret__card secret__card--face" data-tone="${tone}">${picture}
    <h2>${esc(title)}</h2>${subtitle ? `<p class="secret__team">${esc(subtitle)}</p>` : ""}${text ? `<p>${esc(text)}</p>` : ""}</div>`;

export const passFace = ({ face, index, total }) => `<div class="secret">
    <p class="secret__count" dir="ltr">${index + 1} / ${total}</p>
    ${face}
    <button class="btn btn--primary btn--block btn--lg" data-do="hide">${esc(t(index + 1 < total ? "pass.next" : "pass.finish"))}</button>
  </div>`;

/** علامة صح على الخيار الصحيح بعد الكشف: اللون وحده لا يكفي من لا يميّز الأحمر من الأخضر. */
export const rightMark = () =>
  `<span class="option__mark" role="img" aria-label="${esc(t("quiz.right"))}">${icon("check")}</span>`;
