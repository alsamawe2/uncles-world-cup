/* موبايل اللاعب في غرفة المافيا: بطاقته السرّية (مخفية حتى يلمسها)، واختياره حين يُنادى دوره ليلًا */
import { art, cls, esc, icon, onAction } from "../../core/dom.js";
import { vibrate } from "../../core/platform.js";
import { joinNames, t } from "../../i18n/index.js";
import { secretFace } from "../../ui/stage.js";
import { resultText, roleName, winnerCard } from "./director.js";
import { roleById, roleIcon } from "./roles.js";

const TONES = { m: "evil", c: "good", j: "solo" };
const PHASE_TEXT = { night: "join.night", morning: "n.morning", day: "join.day" };

/** وجه بطاقة الدور، تُستعمل أيضًا عند تمرير الجهاز. mates: بقية المافيا (لموبايل المافيا فقط). */
export function roleFace(id, mates = []) {
  const { team } = roleById(id);
  return secretFace({
    picture: icon(roleIcon(roleById(id).id), "i--xl"),
    title: roleName(roleById(id).id),
    subtitle: t(`mafia.team.${team}`),
    text: [t(`role.desc.${id}`), mates.length ? t("mafia.mates", { n: joinNames(mates) }) : ""]
      .filter(Boolean)
      .join(" "),
    tone: TONES[team],
  });
}

/**
 * @param {HTMLElement} root
 * @param {{pick: (targets: number[]) => void}} options
 */
export function createPlayerPanel(root, { pick }) {
  let state = null;
  let isOpen = false;

  const banner = () => {
    const text = !state.alive ? "join.dead" : state.act ? "join.turn" : PHASE_TEXT[state.phase];
    return text
      ? `<p class="${cls("phase", `phase--${state.alive ? state.phase : "dead"}`)}" role="status">${esc(t(text))}</p>`
      : "";
  };

  function actionPanel() {
    const { act } = state;
    if (!act) return "";
    const chosen = act.pick ?? [];
    const names = act.targets.filter(({ seat }) => chosen.includes(seat)).map(({ name }) => name);
    return `<section class="panel"><h3>${esc(t(`act.${act.kind}`))}</h3>
        <div class="chips">${act.targets
          .map(
            ({ seat, name, votes }) =>
              `<button class="chip" data-do="target:${seat}" aria-pressed="${chosen.includes(seat)}">${esc(name)}${
                votes ? `<b>${votes}</b>` : ""
              }</button>`,
          )
          .join("")}
        ${act.needed === 1 ? `<button class="chip" data-do="target:" aria-pressed="${act.pick !== null && !chosen.length}">${esc(t("act.skip"))}</button>` : ""}</div>
        ${act.pick ? `<p class="note" role="status">${esc(t("act.sent", { n: names.length ? joinNames(names) : t("act.skipped") }))}</p>` : ""}</section>`;
  }

  const card = () =>
    `<button class="secret secret--button" data-do="card" aria-expanded="${isOpen}">${
      isOpen
        ? `${roleFace(state.role, state.mates)}<small>${esc(t("join.tapHide"))}</small>`
        : `<span class="secret__card secret__card--back">${art("mafia", "art--xl")}<b>${esc(t("join.tap"))}</b></span>`
    }</button>`;

  function draw() {
    if (!state) return;
    root.innerHTML =
      state.phase === "end"
        ? `<div class="secret">${winnerCard(state.winner, state.winner === "jester" ? t("say.winJester", { n: state.ending }) : "")}</div>`
        : `${banner()}${actionPanel()}${state.result ? `<p class="result" role="status">${esc(resultText(state.result))}</p>` : ""}${card()}`;
  }

  onAction(root, {
    card() {
      isOpen = !isOpen;
      draw();
    },
    target(value) {
      const { act } = state;
      const seat = Number(value);
      if (value === "") act.pick = [];
      else if (act.pick?.includes(seat)) act.pick = act.pick.filter((other) => other !== seat);
      else act.pick = [...(act.pick ?? []), seat].slice(-act.needed);
      pick(act.pick);
      draw();
    },
  });

  return {
    update(next) {
      const previous = state;
      state = { mates: [], ...next };
      if (next.act && !previous?.act) vibrate([80, 40, 80]);
      else if (previous?.phase !== next.phase) vibrate(next.phase === "night" ? [60, 40, 60] : 40);
      if (next.phase === "dealt" && previous?.phase !== "dealt") isOpen = false;
      draw();
    },
    draw,
  };
}
