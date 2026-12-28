/* عناصر النماذج المشتركة. كلها دوال تعيد HTML، والتفاعل عبر onAction في الشاشة التي تستعملها. */
import { esc, icon } from "../core/html.js";
import { t } from "../i18n/index.js";

/** اختيار واحد من قليل: يطلق action:id. */
export const segmented = (action, options, selected) =>
  `<div class="segmented" role="group">${options
    .map(
      ({ id, label, icon: name }) =>
        `<button data-do="${action}:${id}" aria-pressed="${id === selected}">${name ? icon(name) : ""}<span>${esc(label)}</span></button>`,
    )
    .join("")}</div>`;

export const chip = (action, label, pressed) =>
  `<button class="chip" data-do="${esc(action)}"${pressed === undefined ? "" : ` aria-pressed="${pressed}"`}>${esc(label)}</button>`;

/** عدّاد − قيمة +: يطلق action:-1 و action:1. */
export const stepper = (action, value, label, { disabled = false } = {}) =>
  `<span class="stepper"><button data-do="${esc(action)}:-1" aria-label="${esc(t("ui.less"))}: ${esc(label)}"${disabled ? " disabled" : ""}>${icon("minus")}</button><output>${value}</output><button data-do="${esc(action)}:1" aria-label="${esc(t("ui.more"))}: ${esc(label)}"${disabled ? " disabled" : ""}>${icon("plus")}</button></span>`;

export const switchField = (name, label, checked, { disabled = false } = {}) =>
  `<label class="field"><span>${esc(label)}</span><input class="switch" type="checkbox" role="switch" name="${esc(name)}"${checked ? " checked" : ""}${disabled ? " disabled" : ""}></label>`;

export const selectField = (name, label, options, selected) =>
  `<label class="field"><span>${esc(label)}</span><select class="select" name="${esc(name)}">${options
    .map(
      ({ value, label: text }) =>
        `<option value="${esc(value)}"${String(value) === String(selected) ? " selected" : ""}>${esc(text)}</option>`,
    )
    .join("")}</select></label>`;

export const note = (text, { error = false } = {}) =>
  text ? `<p class="note${error ? " note--error" : ""}">${esc(text)}</p>` : "";
