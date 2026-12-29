/* قواعد جولة المافيا (نقية): من يصحى، ومن يختار، ومن يموت، ومن يفوز.
   المباراة: { players: [{name, role, team, alive}], night, picks } — picks[فعل][لاعب] = أهدافه */
import { range } from "../../core/random.js";
import { roleById, ROLES } from "./roles.js";

const TWO_TARGETS = "suspect"; // المتّهم يختار اثنين
export const targetsNeeded = (kind) => (kind === TWO_TARGETS ? 2 : 1);

export const createMatch = (names, roles) => ({
  players: names.map((name, i) => ({ name, role: roles[i], team: roleById(roles[i]).team, alive: true })),
  night: 0,
  picks: {},
});

export const livingSeats = (match) => range(match.players.length).filter((seat) => match.players[seat].alive);
export const livingMafia = (match) =>
  livingSeats(match).filter((seat) => match.players[seat].team === "m").length;

export function startNight(match) {
  match.night++;
  match.picks = {};
}

/**
 * خطوات الليل بالترتيب. الدور يُنادى حتى بعد موت صاحبه، كي لا يعرف أحد أنه مات.
 * @returns {{group: string, kind: string, roles: string[]}[]}
 */
export function nightSteps(match) {
  const present = ROLES.filter(
    (role) => role.group && match.players.some((player) => player.role === role.id),
  );
  const groups = [...new Set(present.map((role) => role.group))];
  return groups.map((group) => {
    const members = present.filter((role) => role.group === group);
    return { group, kind: members[0].acts, roles: members.map((role) => role.id) };
  });
}

export const actorsOf = (match, group) =>
  livingSeats(match).filter((seat) => roleById(match.players[seat].role).group === group);

/** من يمكن لهذا اللاعب اختياره: الأحياء غيره (الطبيب يمكنه إنقاذ نفسه). */
export const targetsOf = (match, kind, actor) =>
  livingSeats(match).filter((seat) => kind === "save" || seat !== actor);

/** يسجّل اختيار لاعب. targets فارغة = تخطّى. يعيد false إن كان الاختيار غير صحيح. */
export function recordPick(match, kind, actor, targets) {
  if (!Array.isArray(targets)) return false;
  const chosen = [...new Set(targets)];
  const allowed = targetsOf(match, kind, actor);
  if (chosen.length > targetsNeeded(kind) || !chosen.every((seat) => allowed.includes(seat))) return false;
  match.picks[kind] ??= {};
  match.picks[kind][actor] = chosen;
  return true;
}

export const pickOf = (match, kind, actor) => match.picks[kind]?.[actor];
const allPicks = (match, kind) => Object.values(match.picks[kind] ?? {}).flat();

/* الأكثر أصواتًا بين المافيا. التعادل لا يقتل أحدًا */
function mafiaChoice(match) {
  const tally = new Map();
  for (const seat of allPicks(match, "kill")) tally.set(seat, (tally.get(seat) ?? 0) + 1);
  const most = Math.max(0, ...tally.values());
  const leaders = [...tally.keys()].filter((seat) => tally.get(seat) === most);
  return { victim: leaders.length === 1 ? leaders[0] : null, tied: leaders.length > 1 };
}

export const isMafiaTied = (match) => mafiaChoice(match).tied;
export const hasPicks = (match) => Object.keys(match.picks).length > 0;

/** ضحايا الليلة: ضحية المافيا وهدف القنّاص، إلا من أنقذه الطبيب. */
export function nightVictims(match) {
  const { victim } = mafiaChoice(match);
  const saved = allPicks(match, "save");
  const targets = [...(victim === null ? [] : [victim]), ...allPicks(match, "shoot")];
  return [...new Set(targets)].filter((seat) => !saved.includes(seat));
}

/** اللاعبان اللذان يشك بهما المتّهم، ولا يُعلَنان إن مات في الليلة نفسها. */
export function announcedSuspects(match, victims) {
  const entry = Object.entries(match.picks.suspect ?? {}).find(
    ([actor, targets]) =>
      targets.length === 2 && match.players[actor].alive && !victims.includes(Number(actor)),
  );
  return entry ? entry[1] : null;
}

/** من فاز؟ "city" | "mafia" | "" */
export function winnerOf(match) {
  const mafia = livingMafia(match);
  if (mafia === 0) return "city";
  return mafia >= livingSeats(match).length - mafia ? "mafia" : "";
}

/** إخراج لاعب بالتصويت. المهرّج يفوز وحده إن أُخرج. */
export function voteOut(match, seat) {
  match.players[seat].alive = false;
  return match.players[seat].role === "jester" ? "jester" : winnerOf(match);
}

/** هل كان هذا اللاعب من الفريق الفائز؟ */
export const isWinner = ({ team }, winner) => team === { city: "c", mafia: "m", jester: "j" }[winner];
