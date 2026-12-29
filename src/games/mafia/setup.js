/* إعداد المافيا المشترك بين الجهاز الواحد والغرفة: عدد كل دور، وإعدادات المذيع الصوتي */
import { esc, icon } from "../../core/dom.js";
import {
  availableVoices,
  chime,
  chosenVoice,
  saveVoiceSettings,
  speak,
  voiceSettings,
  voiceSupported,
} from "../../core/voice.js";
import { language, t } from "../../i18n/index.js";
import { note, selectField, stepper, switchField } from "../../ui/controls.js";
import { CITIZEN, roleIcon, ROLES, setupProblem, suggestedCounts, teamSizes } from "./roles.js";

let custom = null; // اختيارات المستخدم، أو null = التوزيع المقترح حسب عدد اللاعبين
let players = 0;

export const countsFor = (count) => custom ?? suggestedCounts(count);
export const problemFor = (count) => {
  const problem = setupProblem(countsFor(count), count);
  return problem ? t(problem) : "";
};

const roleLabel = ({ id }, count = 1) =>
  `<span class="role">${icon(roleIcon(id))}${esc(t(`role.${id}`))}${count > 1 ? ` <b>${count}</b>` : ""}</span>`;

/** ملخّص الأدوار، ويُفتح لتعديل أعدادها. playersField: سطر عدد اللاعبين في وضع الجهاز الواحد. */
export function rolesPanel(count, playersField = "") {
  players = count;
  const counts = countsFor(count);
  const { mafia, city, citizens } = teamSizes(counts, count);
  const chosen = [...ROLES.filter(({ id }) => counts[id]), CITIZEN];
  const countOf = ({ id }) => counts[id] ?? citizens;
  return `<div class="group">${playersField}
    <details class="roles more-options" data-keep="roles">
      <summary><span class="roles__title">${esc(t("mafia.roles"))}</span>
        <span class="roles__chosen">${chosen
          .filter((role) => countOf(role) > 0)
          .map((role) => `<span data-team="${role.team}">${roleLabel(role, countOf(role))}</span>`)
          .join("")}</span></summary>
      ${ROLES.map(
        (role) =>
          `<div class="field" data-team="${role.team}">${roleLabel(role)}${stepper(`role:${role.id}`, counts[role.id], t(`role.${role.id}`))}</div>`,
      ).join("")}
      <div class="field"><span>${esc(t("mafia.sum", { m: mafia, c: city }))}</span>
        ${custom ? `<button class="link-btn" data-do="suggest">${esc(t("mafia.suggest"))}</button>` : ""}</div>
    </details></div>`;
}

export const roleActions = {
  role(value) {
    const [id, step] = value.split(":");
    custom = { ...countsFor(players) };
    custom[id] = Math.max(0, custom[id] + Number(step));
  },
  suggest: () => (custom = null),
};

/* ===== المذيع الصوتي ===== */

const slider = (name, label, { min, max, step }) => `<label class="field"><span>${esc(label)}</span>
    <input class="range" type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${voiceSettings[name]}"></label>`;

function voiceFields() {
  if (!voiceSupported) return note(t("voice.unsupported"));
  const voices = availableVoices().map((voice) => ({ value: voice.voiceURI, label: voice.name }));
  return `<div class="group">
      ${switchField("on", t("voice.on"), voiceSettings.on)}
      ${voices.length ? selectField("voice", t("voice.sel"), voices, chosenVoice()?.voiceURI) : note(t("voice.none"))}
      ${slider("pitch", t("voice.pitch"), { min: 0.4, max: 1.2, step: 0.05 })}
      ${slider("rate", t("voice.rate"), { min: 0.6, max: 1.3, step: 0.05 })}
      ${slider("wait", t("voice.wait", { n: voiceSettings.wait }), { min: 4, max: 30, step: 1 })}
      ${switchField("reveal", t("voice.reveal"), voiceSettings.reveal)}
    </div>
    <button class="btn btn--quiet btn--block" data-do="try-voice">${icon("mic")}${esc(t("voice.test"))}</button>`;
}

export const voicePanel = () => `<details class="panel more-options" data-keep="voice">
    <summary>${esc(t("voice.h"))}</summary><div data-voice>${voiceFields()}</div></details>`;

export const voiceActions = {
  "try-voice"() {
    chime("night");
    speak(t("voice.testText"));
  },
};

/** يحفظ تغييرًا في لوحة المذيع. يعيد true إن كان الحقل منها. */
export function changeVoice(input) {
  if (!input.closest("[data-voice]")) return false;
  const { name } = input;
  if (name === "voice") saveVoiceSettings({ voices: { ...voiceSettings.voices, [language()]: input.value } });
  else saveVoiceSettings({ [name]: input.type === "checkbox" ? input.checked : Number(input.value) });
  if (name === "wait") input.previousElementSibling.textContent = t("voice.wait", { n: input.value });
  return true;
}
