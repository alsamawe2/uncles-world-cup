import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyRound,
  boardGame,
  emptyStats,
  levelOf,
  mergeStats,
  normalizeStats,
  RANKED_GAMES,
  serializeStats,
  totals,
} from "../../src/ui/progress-rules.js";
import { GAMES } from "../../src/games/registry.js";

const win = { win: true, solo: true };
const loss = { win: false, solo: true };
const play = (rounds, game = "dom", stats = emptyStats()) =>
  rounds.reduce((current, round) => applyRound(current, game, round).stats, stats);

test("كل مستوى يحتاج خبرة أكثر من سابقه", () => {
  assert.deepEqual(levelOf(0), { level: 1, xp: 0, needed: 100 });
  assert.deepEqual(levelOf(100), { level: 2, xp: 0, needed: 200 });
  assert.deepEqual(levelOf(650), { level: 4, xp: 50, needed: 400 });
});

test("الخبرة: الفوز ثلاثة أضعاف، والغرف ضعف الروبوت", () => {
  assert.equal(applyRound(emptyStats(), "dom", win).gained, 30);
  assert.equal(applyRound(emptyStats(), "dom", loss).gained, 10);
  assert.equal(applyRound(emptyStats(), "dom", { win: true, solo: false }).gained, 60);
});

test("السلسلة والإنجازات", () => {
  const first = applyRound(emptyStats(), "dom", win);
  assert.deepEqual(first.unlocked, ["first"]);
  const three = play([win, win, win]);
  assert.ok(three.badges.includes("s3"));
  const broken = play([loss], "dom", three);
  assert.deepEqual([broken.streak, broken.best], [0, 3]);
  assert.deepEqual(applyRound(three, "dom", win).unlocked, [], "الإنجاز يُفتح مرة واحدة");
  assert.ok(applyRound(emptyStats(), "tar", { win: true, solo: false }).unlocked.includes("net"));
  assert.ok(applyRound(emptyStats(), "tar", { ...win, kaboot: true }).unlocked.includes("kab"));
});

test("«كل الألعاب» لألعاب الغرف، ومباراة «1 ضد 1» تُحسب جولة ولا تُطلب له", () => {
  const online = GAMES.filter(({ group }) => group === "online").map(({ id }) => id);
  const duels = GAMES.filter(({ duel }) => duel).map(({ id }) => id);
  assert.deepEqual([...RANKED_GAMES].sort(), [...online, ...duels].sort());
  const winAll = (games) => games.reduce((stats, game) => play([win], game, stats), emptyStats());
  assert.ok(winAll(online).badges.includes("all"));
  assert.ok(!winAll([...duels, ...online.slice(1)]).badges.includes("all"));
  assert.deepEqual(totals(winAll(duels)), { plays: duels.length, wins: duels.length });
  assert.deepEqual([...online, ...duels].map(boardGame), [...online, ...duels.map(() => "qz")]);
});

test("الدمج يأخذ الأعلى، والحفظ يعود كما كان", () => {
  const phone = play([win, win, win]);
  const cloud = play([loss, win], "trx");
  const merged = mergeStats(phone, cloud);
  assert.equal(merged.xp, 90);
  assert.deepEqual(totals(merged), { plays: 5, wins: 4 });
  assert.deepEqual(mergeStats(merged, merged), merged);
  assert.deepEqual(normalizeStats(JSON.parse(JSON.stringify(serializeStats(merged)))), merged);
});

test("بيانات تالفة لا تكسر الإحصائيات", () => {
  for (const bad of [null, 5, "x", [], { xp: "abc", g: { dom: "no", hack: [1, 1] }, b: 7 }]) {
    assert.deepEqual(normalizeStats(bad), emptyStats());
  }
});
