/* أدوار المافيا وقواعد توزيعها (نقي) */
import { shuffle } from "../../core/random.js";

/** team: m مافيا، c مدينة، j وحده. acts: ما يفعله ليلًا. group: من يصحون معًا. الترتيب = ترتيب النداء. */
export const ROLES = [
  { id: "mafia", team: "m", group: "mafia", acts: "kill" },
  { id: "boss", team: "m", group: "mafia", acts: "kill" },
  { id: "joker", team: "m", group: "mafia", acts: "kill" },
  { id: "doctor", team: "c", group: "doctor", acts: "save" },
  { id: "sniper", team: "c", group: "sniper", acts: "shoot" },
  { id: "victim", team: "c", group: "victim", acts: "suspect" },
  { id: "sheikh", team: "c", group: "sheikh", acts: "check" },
  { id: "detective", team: "c", group: "detective", acts: "inspect" },
  { id: "mayor", team: "c" },
  { id: "jester", team: "j" },
];

/** الدور الذي يكمل بقية اللاعبين. */
export const CITIZEN = { id: "good", team: "c" };

const byId = new Map([...ROLES, CITIZEN].map((role) => [role.id, role]));
export const roleById = (id) => byId.get(id) ?? CITIZEN;

/** رسمة الدور في src/icons. */
export const roleIcon = (id) => (id === CITIZEN.id ? "citizen" : id);

/** توزيع مقترح حسب عدد اللاعبين: ربعهم تقريبًا مافيا، ومعهم طبيب وشيخ. */
export function suggestedCounts(players) {
  const mafia = Math.max(1, Math.floor((players + 1) / 4));
  const counts = Object.fromEntries(ROLES.map((role) => [role.id, 0]));
  counts.boss = mafia > 1 ? 1 : 0;
  counts.mafia = mafia - counts.boss;
  counts.doctor = players >= 4 ? 1 : 0;
  counts.sheikh = players >= 5 ? 1 : 0;
  return counts;
}

export function teamSizes(counts, players) {
  const total = ROLES.reduce((sum, role) => sum + counts[role.id], 0);
  const mafia = ROLES.reduce((sum, role) => sum + (role.team === "m" ? counts[role.id] : 0), 0);
  return { mafia, city: players - mafia, citizens: players - total };
}

/** مفتاح نص المشكلة التي تمنع التوزيع، أو "". المافيا المساوية للبقية تفوز فورًا فلا معنى للعبة. */
export function setupProblem(counts, players) {
  const { mafia, city, citizens } = teamSizes(counts, players);
  if (citizens < 0) return "mafia.tooMany";
  if (mafia === 0) return "mafia.noMafia";
  return mafia >= city ? "mafia.tooManyM" : "";
}

/** أدوار عشوائية بعدد اللاعبين. */
export function dealRoles(counts, players) {
  const roles = ROLES.flatMap((role) => Array(counts[role.id]).fill(role.id));
  while (roles.length < players) roles.push(CITIZEN.id);
  return shuffle(roles);
}
