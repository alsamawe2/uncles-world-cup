/* مدير الجولة: ليل ← إعلان الضحايا ← نقاش وتصويت ← ليل… حتى يفوز أحد.
   lead يحدد من يجمع اختيارات الليل:
   "manual" منظّم بشري يراقب الإشارات ويختار من مات · "device" الموقَظ يختار على هذا الجهاز ·
   "phones" كل لاعب يختار من موبايله. */
import { art, cls, esc, icon, onAction } from "../../core/dom.js";
import { keepAwake } from "../../core/platform.js";
import { chime, voiceSettings } from "../../core/voice.js";
import { joinNames, t } from "../../i18n/index.js";
import { note } from "../../ui/controls.js";
import { createAnnouncer } from "./announcer.js";
import { roleById, roleIcon } from "./roles.js";
import {
  actorsOf,
  announcedSuspects,
  hasPicks,
  isMafiaTied,
  livingMafia,
  livingSeats,
  nightSteps,
  nightVictims,
  pickOf,
  recordPick,
  startNight,
  targetsNeeded,
  targetsOf,
  voteOut,
  winnerOf,
} from "./rules.js";

const SETTLE_SECONDS = 2; // حتى يغمض الجميع عيونهم
const BETWEEN_ROLES = 1.5;
const NOBODY = "none"; // تعادل التصويت
const RESULT_KINDS = ["check", "inspect"]; // الشيخ والمحقّق يعرفان الجواب فورًا

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
export const roleName = (id) => t(`role.${id}`);

const WIN_TITLE = { city: "n.winCity", mafia: "n.winMafia", jester: "n.winJester" };
export const winnerCard = (winner, text = "") => `<div class="secret__card secret__card--face" data-tone="${
  { city: "good", mafia: "evil", jester: "solo" }[winner]
}">${winner === "city" ? art("cup", "art--xl") : icon(winner === "mafia" ? "mafia" : "jester", "i--xl")}
    <h2>${esc(t(WIN_TITLE[winner]))}</h2>${text ? `<p>${esc(text)}</p>` : ""}</div>`;

/**
 * @param {HTMLElement} root
 * @param {object} options
 * @param {object} options.match من rules.createMatch
 * @param {"manual"|"device"|"phones"} options.lead
 * @param {boolean} options.autoDawn الضحايا تُحسب من الاختيارات بلا مراجعة المنظّم
 * @param {boolean} options.showRoles هل يرى حامل هذا الجهاز أدوار الكل قبل البدء
 * @param {function} options.onChange تغيّر ما يراه اللاعبون (لتحديث موبايلاتهم)
 * @param {function} options.onExit لعبة جديدة
 */
export function createDirector(root, { match, lead, autoDawn, showRoles, onChange = () => {}, onExit }) {
  const state = {
    phase: "dealt", // dealt ← night ← morning ← (dawn) ← day ← … ← end
    title: "",
    text: "",
    step: null, // خطوة الليل الحالية {group, kind, roles, actors, done}
    selection: [], // اختيار الموقَظ على هذا الجهاز قبل تأكيده
    result: null,
    dead: new Set(),
    vote: null,
    winner: "",
    resume: null, // بعد خطأ غير متوقع: من أين نكمل
    revealAsked: 0,
  };
  const { players } = match;
  const nameOf = (seat) => players[seat].name;
  const namesOf = (seats) => joinNames(seats.map(nameOf));

  const announcer = createAnnouncer({
    onText(text) {
      state.text = text;
      draw();
    },
    onCountdown(seconds) {
      const el = root.querySelector("[data-countdown]");
      if (el) el.textContent = seconds || "";
    },
  });

  function setPhase(phase) {
    state.phase = phase;
    state.text = "";
    draw();
    onChange();
  }

  /* خطأ غير متوقع لا يجمّد اللعبة: يتوقف المذيع ويُعرض زر المتابعة */
  async function perform(script, resume) {
    try {
      await announcer.perform(script);
    } catch (error) {
      console.error(error);
      announcer.stop();
      state.step = null;
      state.resume = resume;
      draw();
    }
  }

  /* ===== الليل ===== */

  const wakeLine = ({ group, roles }) =>
    group === "mafia"
      ? t("say.wakeMafia", { who: capitalize(joinNames(roles.map((id) => t(`who.${id}`)))) })
      : t(`say.wake.${group}`);
  const sleepLine = ({ group }) => t(group === "mafia" ? "say.sleepMafia" : `say.sleep.${group}`);

  function openStep(step) {
    state.step = { ...step, actors: actorsOf(match, step.group), done: false };
    state.selection = [];
    state.result = null;
    state.title = roleName(step.group);
    state.text = "";
    draw();
    onChange();
  }

  function closeStep() {
    commitSelection(); // اختار ولم يضغط «تأكيد» قبل نهاية الوقت
    state.step = null;
    state.result = null;
    onChange();
  }

  /* صاحب الدور الميت يُنادى أيضًا، وبمدة مختلفة قليلًا كي لا يُعرف من طول الانتظار */
  const stepSeconds = ({ actors }) =>
    voiceSettings.wait * (lead !== "device" || actors.length ? 1 : 0.5 + Math.random() * 0.4);

  function runNight() {
    startNight(match);
    state.title = t("n.sleepAll");
    setPhase("night");
    return perform(async ({ say, wait }) => {
      chime("night");
      await say(t("say.night"));
      await wait(SETTLE_SECONDS);
      for (const step of nightSteps(match)) {
        openStep(step);
        const { step: opened } = state;
        chime("alert");
        await say(wakeLine(step));
        await wait(stepSeconds(opened), {
          countdown: true,
          until: () => opened.done,
          hold: () => state.result !== null, // يقرأ الجواب على مهله
        });
        closeStep();
        await say(sleepLine(step));
        await wait(BETWEEN_ROLES);
      }
      chime("day");
      state.title = t("n.morning");
      setPhase("morning");
      await say(t("say.morning"));
      dawn();
    }, dawn);
  }

  /* الاختيار على هذا الجهاز (lead = device) */
  const isPickedHere = () => lead === "device" && state.step?.actors.length > 0;

  function commitSelection() {
    const { step, selection } = state;
    if (!isPickedHere() || step.done || selection.length !== targetsNeeded(step.kind)) return;
    recordPick(match, step.kind, step.actors[0], selection);
    if (RESULT_KINDS.includes(step.kind)) state.result = resultOf(step.kind, selection[0]);
    else step.done = true;
  }

  function resultOf(kind, seat) {
    const { name, role, team } = players[seat];
    return { name, mafia: team === "m", role: kind === "inspect" ? role : "" };
  }

  /* ===== الصباح والتصويت ===== */

  function dawn() {
    const victims = hasPicks(match) ? nightVictims(match) : [];
    if (autoDawn) return announceVictims(victims);
    state.dead = new Set(victims);
    setPhase("dawn");
  }

  const withRole = (seat) =>
    voiceSettings.reveal
      ? t("say.wasRole", { n: nameOf(seat), r: roleName(players[seat].role) })
      : nameOf(seat);

  function announceVictims(victims) {
    const suspects = announcedSuspects(match, victims);
    victims.forEach((seat) => (players[seat].alive = false));
    const lines = victims.length
      ? [t("say.died", { names: joinNames(victims.map(withRole)) })]
      : [t("say.nobody")];
    if (suspects) lines.push(t("say.suspects", { a: nameOf(suspects[0]), b: nameOf(suspects[1]) }));
    announce([t(victims.length ? "say.news" : "say.goodMorning"), ...lines], winnerOf(match), startDay);
  }

  /** يقول الجمل ثم يكمل: النهاية إن فاز أحد، وإلا next. */
  function announce(lines, winner, next) {
    const finish = () => (winner ? end(winner) : next());
    state.title = "";
    setPhase("morning");
    return perform(async ({ say }) => {
      for (const line of lines) await say(line);
      finish();
    }, finish);
  }

  function startDay() {
    state.vote = null;
    setPhase("day");
    return perform(({ say }) => say(t("say.discuss")), startDay);
  }

  const nightfall = () =>
    perform(async ({ say }) => {
      await say(t("say.dayEnd"));
      runNight();
    }, runNight);

  function confirmVote() {
    const { vote } = state;
    if (vote === null) return;
    if (vote === NOBODY) return announce([t("say.voteDone"), t("say.tie")], "", nightfall);
    const winner = voteOut(match, vote);
    const revealed = voiceSettings.reveal || winner === "jester";
    const line = revealed
      ? t("say.outRole", { n: nameOf(vote), r: roleName(players[vote].role) })
      : t("say.out", { n: nameOf(vote) });
    announce([t("say.voteDone"), line], winner, nightfall);
  }

  function endingLine() {
    if (state.winner !== "jester") return t(state.winner === "city" ? "say.winCity" : "say.winMafia");
    const jester = players.find((player) => player.role === "jester" && !player.alive);
    return t("say.winJester", { n: jester?.name ?? "" });
  }

  function end(winner) {
    state.winner = winner;
    chime(winner === "city" ? "day" : "alert");
    keepAwake(false, "mafia");
    setPhase("end");
    return perform(
      ({ say }) => say(endingLine()),
      () => setPhase("end"),
    );
  }

  /* ===== العرض ===== */

  const rolesList = () =>
    `<ol class="group">${players
      .map(
        ({
          name,
          role,
          alive,
        }) => `<li class="${cls("field", !alive && "is-out")}"><span dir="auto">${esc(name)}</span>
        <b class="role" data-team="${roleById(role).team}">${icon(roleIcon(role))}${esc(roleName(role))}</b></li>`,
      )
      .join("")}</ol>`;

  const score = () => {
    const mafia = livingMafia(match);
    const alive = livingSeats(match).length;
    return `<div class="meta"><span>${esc(t("n.alive", { n: alive }))}</span>
      <span>${esc(t("mafia.sum", { m: mafia, c: alive - mafia }))}</span></div>`;
  };

  const seatChip = (action, seat, pressed) =>
    `<button class="chip" data-do="${action}:${seat}" aria-pressed="${pressed}">${esc(nameOf(seat))}</button>`;

  const dealtMarkup = () => `<section class="panel panel--center">
      ${art("mafia", "art--xl")}<h2>${esc(t("mafia.dealt"))}</h2>
      <p class="panel__text">${esc(t("mafia.keep"))}</p>
      ${showRoles || state.revealAsked > 1 ? rolesList() : ""}
      <button class="btn btn--primary btn--block btn--lg" data-do="begin">${icon("mic")}${esc(t("mafia.moderate"))}</button>
      <div class="btn-row">
        ${showRoles || lead === "phones" ? "" : `<button class="btn btn--quiet" data-do="reveal-all">${esc(t(["mafia.revealAll", "common.confirm", "mafia.hideRoles"][state.revealAsked]))}</button>`}
        <button class="btn btn--quiet" data-do="exit">${esc(t("mafia.newDeal"))}</button></div>
    </section>`;

  function devicePicks() {
    const { step, selection, result } = state;
    if (!isPickedHere() || step.done) return "";
    if (result) {
      return `<div class="panel panel--center"><p class="result">${esc(resultText(result))}</p>
        <button class="btn btn--primary btn--block" data-do="seen">${esc(t("dev.ok"))}</button></div>`;
    }
    const targets = livingSeats(match).filter((seat) => step.kind === "save" || !step.actors.includes(seat));
    const ready = selection.length === targetsNeeded(step.kind);
    return `<div class="panel"><h3>${esc(t(`act.${step.kind}`))}</h3>
      <div class="chips">${targets.map((seat) => seatChip("select", seat, selection.includes(seat))).join("")}</div>
      <button class="btn btn--primary btn--block" data-do="confirm-pick"${ready ? "" : " disabled"}>${esc(t("dev.conf"))}</button></div>`;
  }

  function phonePicks() {
    const { step } = state;
    if (lead !== "phones" || autoDawn || !step?.actors.length) return "";
    const pickText = (actor) => {
      const pick = pickOf(match, step.kind, actor);
      return pick === undefined ? t("picks.wait") : pick.length ? namesOf(pick) : t("act.skipped");
    };
    return `<div class="panel"><h3>${esc(t("picks.h"))}</h3><div class="group">${step.actors
      .map(
        (actor) =>
          `<div class="field"><span dir="auto">${esc(nameOf(actor))}</span><b>${esc(pickText(actor))}</b></div>`,
      )
      .join("")}</div></div>`;
  }

  const nightMarkup = () => `<section class="night">
      <p class="night__number">${esc(t("n.night", { n: match.night }))}</p>
      ${icon(state.step ? roleIcon(state.step.roles[0]) : "moon", "i--xl")}
      <h2>${esc(state.title)}</h2><p class="night__text">${esc(state.text)}</p>
      <b class="night__countdown" data-countdown dir="ltr"></b>
    </section>
    ${devicePicks()}${phonePicks()}
    <div class="btn-row"><button class="btn btn--quiet" data-do="skip">${esc(t("n.skip"))}</button>
      <button class="btn btn--quiet" data-do="pause">${esc(t(announcer.isPaused() ? "n.resume" : "n.pause"))}</button>
      <button class="btn btn--quiet" data-do="stop">${esc(t("n.stop"))}</button></div>`;

  const morningMarkup = () => `<section class="night night--morning">${icon("mic", "i--xl")}
      <h2>${esc(state.title || t("n.morning"))}</h2><p class="night__text">${esc(state.text)}</p></section>`;

  const dawnMarkup = () => `<section class="panel">
      <header class="panel__head"><h2>${esc(t("n.morning"))}</h2></header>${score()}
      <p class="panel__text">${esc(t("n.pickDead"))}</p>
      ${hasPicks(match) ? note(t(isMafiaTied(match) ? "picks.tie" : "picks.fill")) : ""}
      <div class="chips">${livingSeats(match)
        .map((seat) => seatChip("dead", seat, state.dead.has(seat)))
        .join("")}</div>
      <button class="btn btn--primary btn--block btn--lg" data-do="announce">${esc(t("n.announce"))}</button></section>`;

  function dayMarkup() {
    const { vote } = state;
    const hasMayor = livingSeats(match).some((seat) => players[seat].role === "mayor");
    const confirm =
      vote === NOBODY ? t("n.confirmTie") : vote === null ? "" : t("n.confirmOut", { n: nameOf(vote) });
    return `<section class="panel"><header class="panel__head"><h2>${esc(t("n.discuss"))}</h2></header>${score()}
      <p class="panel__text">${esc(t("n.pickOut"))}</p>${hasMayor ? note(t("n.mayorNote")) : ""}
      <div class="chips">${livingSeats(match)
        .map((seat) => seatChip("vote", seat, vote === seat))
        .join("")}
        <button class="chip" data-do="vote:${NOBODY}" aria-pressed="${vote === NOBODY}">${esc(t("n.tie"))}</button></div>
      ${confirm ? `<button class="btn btn--primary btn--block btn--lg" data-do="confirm-vote">${esc(confirm)}</button>` : ""}</section>`;
  }

  const endMarkup = () => `<div class="secret">${winnerCard(state.winner, endingLine())}</div>
      <section class="panel">${rolesList()}
      <button class="btn btn--primary btn--block" data-do="exit">${esc(t("n.newGame"))}</button></section>`;

  const failedMarkup =
    () => `<section class="panel panel--center">${icon("mic", "i--xl")}<h2>${esc(t("n.err"))}</h2>
      <p class="panel__text">${esc(t("n.errSub"))}</p>
      <div class="btn-row"><button class="btn btn--quiet" data-do="stop">${esc(t("n.stop"))}</button>
      <button class="btn btn--primary" data-do="resume">${esc(t("n.resumeGame"))}</button></div></section>`;

  function draw() {
    root.innerHTML = state.resume
      ? failedMarkup()
      : {
          dealt: dealtMarkup,
          night: nightMarkup,
          morning: morningMarkup,
          dawn: dawnMarkup,
          day: dayMarkup,
          end: endMarkup,
        }[state.phase]();
  }

  const toggleSelection = (seat) => {
    const { selection, step } = state;
    if (selection.includes(seat)) state.selection = selection.filter((other) => other !== seat);
    else state.selection = [...selection, seat].slice(-targetsNeeded(step.kind));
    draw();
  };

  onAction(root, {
    begin() {
      keepAwake(true, "mafia");
      runNight();
    },
    "reveal-all"() {
      state.revealAsked = (state.revealAsked + 1) % 3; // لمستان للكشف كي لا تنكشف الأدوار بالخطأ
      draw();
    },
    exit: onExit,
    skip: () => announcer.skip(),
    pause() {
      announcer.pause(!announcer.isPaused());
      draw();
    },
    stop: () => api.stop(),
    resume() {
      const { resume } = state;
      state.resume = null;
      resume();
    },
    select: (seat) => toggleSelection(Number(seat)),
    "confirm-pick"() {
      commitSelection();
      if (state.step.done) announcer.skip();
      draw();
    },
    seen() {
      state.step.done = true;
      announcer.skip();
      draw();
    },
    dead(seat) {
      if (!state.dead.delete(Number(seat))) state.dead.add(Number(seat));
      draw();
    },
    announce: () => announceVictims([...state.dead]),
    vote(target) {
      const chosen = target === NOBODY ? NOBODY : Number(target);
      state.vote = state.vote === chosen ? null : chosen;
      draw();
    },
    "confirm-vote": confirmVote,
  });

  const api = {
    draw,
    /** العودة لملخّص التوزيع (إنهاء الجولة الجارية). */
    stop() {
      announcer.stop();
      keepAwake(false, "mafia");
      Object.assign(state, { step: null, resume: null, winner: "", revealAsked: 0 });
      setPhase("dealt");
    },
    dispose() {
      announcer.stop();
      keepAwake(false, "mafia");
    },
    isRunning: () => state.phase !== "dealt",
    /** اختيار وصل من موبايل لاعب. */
    pick(seat, targets) {
      const { step } = state;
      if (lead !== "phones" || !step?.actors.includes(seat)) return;
      /* الشيخ والمحقّق: أول اختيار نهائي، وإلا كشف الدور عن الجميع بالتجربة */
      if (RESULT_KINDS.includes(step.kind) && pickOf(match, step.kind, seat)?.length) return;
      if (recordPick(match, step.kind, seat, targets)) {
        draw();
        onChange();
      }
    },
    /** ما يراه اللاعب على موبايله. */
    viewOf(seat) {
      const { role, team, alive } = players[seat];
      const { step } = state;
      const kind = roleById(role).acts;
      const pick = kind && state.phase === "night" ? pickOf(match, kind, seat) : undefined;
      const isAwake = lead === "phones" && alive && Boolean(step?.actors.includes(seat));
      const mates = players
        .filter((player, other) => player.team === "m" && other !== seat)
        .map(({ name }) => name);
      return {
        phase: state.phase === "dawn" ? "morning" : state.phase,
        role,
        alive,
        mates: team === "m" ? mates : [],
        winner: state.winner,
        ending:
          state.phase === "end" && state.winner === "jester"
            ? players.find((p) => p.role === "jester")?.name
            : "",
        act: isAwake
          ? {
              kind,
              needed: targetsNeeded(kind),
              pick: pick ?? null,
              targets: targetsOf(match, kind, seat).map((other) => ({
                seat: other,
                name: nameOf(other),
                votes:
                  kind === "kill"
                    ? step.actors.filter(
                        (actor) => actor !== seat && pickOf(match, kind, actor)?.includes(other),
                      ).length
                    : 0,
              })),
            }
          : null,
        result: RESULT_KINDS.includes(kind) && pick?.length ? resultOf(kind, pick[0]) : null,
      };
    },
  };
  draw();
  return api;
}

/** جواب الشيخ أو المحقّق. */
export const resultText = ({ name, mafia, role }) =>
  role
    ? t("act.roleIs", { n: name, r: roleName(roleById(role).id) })
    : t(mafia ? "act.isMafia" : "act.notMafia", { n: name });
