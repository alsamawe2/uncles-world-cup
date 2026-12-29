import assert from "node:assert/strict";
import { test } from "node:test";
import { dealRoles, ROLES, setupProblem, suggestedCounts, teamSizes } from "../../src/games/mafia/roles.js";
import {
  actorsOf,
  announcedSuspects,
  createMatch,
  isMafiaTied,
  nightSteps,
  nightVictims,
  recordPick,
  startNight,
  targetsOf,
  voteOut,
  winnerOf,
} from "../../src/games/mafia/rules.js";

const ROLE_LIST = ["mafia", "boss", "doctor", "sniper", "victim", "sheikh", "good", "jester"];
const [MAFIA, BOSS, DOCTOR, SNIPER, VICTIM, SHEIKH, GOOD, JESTER] = ROLE_LIST.keys();

function newMatch(roles = ROLE_LIST) {
  const match = createMatch(
    roles.map((_, i) => `p${i}`),
    roles,
  );
  startNight(match);
  return match;
}

test("التوزيع المقترح صالح لكل الأعداد من 3 إلى 40", () => {
  for (let players = 3; players <= 40; players++) {
    const counts = suggestedCounts(players);
    assert.equal(setupProblem(counts, players), "", `${players} لاعبين`);
    const roles = dealRoles(counts, players);
    assert.equal(roles.length, players);
    for (const role of ROLES) assert.equal(roles.filter((id) => id === role.id).length, counts[role.id]);
  }
});

test("مشاكل الإعداد تُكشف", () => {
  const none = Object.fromEntries(ROLES.map((role) => [role.id, 0]));
  assert.equal(setupProblem(none, 6), "mafia.noMafia");
  assert.equal(setupProblem({ ...none, mafia: 3 }, 6), "mafia.tooManyM");
  assert.equal(setupProblem({ ...none, mafia: 1, doctor: 3 }, 3), "mafia.tooMany");
  assert.deepEqual(teamSizes({ ...none, mafia: 1, joker: 1, doctor: 1 }, 8), {
    mafia: 2,
    city: 6,
    citizens: 5,
  });
});

test("خطوات الليل بالترتيب، والميت يُنادى أيضًا", () => {
  const match = newMatch();
  match.players[DOCTOR].alive = false;
  assert.deepEqual(
    nightSteps(match).map((step) => [step.group, step.kind]),
    [
      ["mafia", "kill"],
      ["doctor", "save"],
      ["sniper", "shoot"],
      ["victim", "suspect"],
      ["sheikh", "check"],
    ],
  );
  assert.deepEqual(actorsOf(match, "mafia"), [MAFIA, BOSS]);
  assert.deepEqual(actorsOf(match, "doctor"), []);
});

test("المافيا تقتل، والطبيب ينقذ منها ومن القنّاص", () => {
  const match = newMatch();
  recordPick(match, "kill", MAFIA, [GOOD]);
  recordPick(match, "kill", BOSS, [GOOD]);
  recordPick(match, "shoot", SNIPER, [SHEIKH]);
  assert.deepEqual(nightVictims(match), [GOOD, SHEIKH]);
  recordPick(match, "save", DOCTOR, [SHEIKH]);
  assert.deepEqual(nightVictims(match), [GOOD]);
  recordPick(match, "save", DOCTOR, [GOOD]);
  assert.deepEqual(nightVictims(match), [SHEIKH]);
});

test("تعادل المافيا لا يقتل أحدًا", () => {
  const match = newMatch();
  recordPick(match, "kill", MAFIA, [GOOD]);
  recordPick(match, "kill", BOSS, [SHEIKH]);
  assert.equal(isMafiaTied(match), true);
  assert.deepEqual(nightVictims(match), []);
});

test("الاختيارات غير الصحيحة مرفوضة", () => {
  const match = newMatch();
  match.players[GOOD].alive = false;
  assert.equal(recordPick(match, "kill", MAFIA, [GOOD]), false, "ميت");
  assert.equal(recordPick(match, "kill", MAFIA, [MAFIA]), false, "نفسه");
  assert.equal(recordPick(match, "kill", MAFIA, [SHEIKH, DOCTOR]), false, "اثنان");
  assert.equal(recordPick(match, "kill", MAFIA, "x"), false);
  assert.equal(recordPick(match, "kill", MAFIA, [99]), false);
  assert.equal(recordPick(match, "suspect", VICTIM, [MAFIA, BOSS]), true);
  assert.equal(recordPick(match, "save", DOCTOR, [DOCTOR]), true, "الطبيب ينقذ نفسه");
  assert.equal(recordPick(match, "shoot", SNIPER, []), true, "تخطّي");
  assert.ok(!targetsOf(match, "kill", MAFIA).includes(GOOD));
});

test("شكوك المتّهم تُعلن فقط إن بقي حيًّا", () => {
  const match = newMatch();
  recordPick(match, "suspect", VICTIM, [MAFIA, GOOD]);
  assert.deepEqual(announcedSuspects(match, []), [MAFIA, GOOD]);
  assert.equal(announcedSuspects(match, [VICTIM]), null);
});

test("شروط الفوز: المدينة، المافيا، والمهرّج", () => {
  const match = newMatch(["mafia", "good", "good", "jester"]);
  assert.equal(winnerOf(match), "");
  assert.equal(voteOut(match, 3), "jester");
  const second = newMatch(["mafia", "good", "good", "good"]);
  assert.equal(voteOut(second, 1), "");
  assert.equal(voteOut(second, 2), "mafia");
  assert.equal(voteOut(newMatch(["mafia", "good", "good"]), 0), "city");
  assert.equal(JESTER, 7);
});
