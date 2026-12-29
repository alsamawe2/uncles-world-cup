/* أسماء اللاعبين المكتوبة تُحفظ وتُشارك بين «المافيا» و«برّه السالفة» */
import { delegate, esc } from "../core/dom.js";
import { store } from "../core/storage.js";

const STORAGE_KEY = "names";
const NAME_LENGTH = 24;

export const namesField = (placeholder) =>
  `<textarea class="input" data-names rows="4" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}">${esc(store.get(STORAGE_KEY, ""))}</textarea>`;

/** اسم لكل سطر، بترتيب الكتابة. */
export const readNames = () =>
  String(store.get(STORAGE_KEY, ""))
    .split("\n")
    .map((name) => name.trim().slice(0, NAME_LENGTH))
    .filter(Boolean);

delegate(document, "input", "[data-names]", (field) => store.set(STORAGE_KEY, field.value));
