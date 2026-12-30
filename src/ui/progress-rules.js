/* قواعد المستوى والإنجازات (نقية، بلا DOM، ومفحوصة في tests/unit/progress.test.js)
   شكل التخزين {xp, g:{لعبة:[جولات، فوز]}, cur, best, b:[إنجازات]} ثابت لأنه محفوظ في قاعدة البيانات. */

const ONLINE_GAMES = ["qz", "azm", "dom", "kon", "tar", "trx"];
/** ما تُحسب جولاته: ألعاب الغرف، ومباريات «1 ضد 1» ضد الروبوت. */
export const RANKED_GAMES = [...ONLINE_GAMES, "quiz", "guess", "said", "pic"];

/** اسم اللعبة عند الخادم. يعرف ألعاب الغرف وحدها، ومباراة «1 ضد 1» جولة أسئلة ضد الروبوت كالتي في غرفة المسابقة. */
export const boardGame = (id) => (ONLINE_GAMES.includes(id) ? id : "qz");

const XP_WIN = 30;
const XP_PLAY = 10;

export const emptyStats = () => ({ xp: 0, games: {}, streak: 0, best: 0, badges: [] });

const count = (value) => Math.max(0, Math.floor(Number(value)) || 0);

/** يقرأ أي مدخل (تخزين قديم أو رد الخادم) ويعيد شكلًا سليمًا دائمًا. */
export function normalizeStats(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const saved = source.g ?? source.games ?? {};
  const games = {};
  for (const id of RANKED_GAMES) {
    const entry = saved[id];
    if (Array.isArray(entry) && count(entry[0])) games[id] = [count(entry[0]), count(entry[1])];
  }
  const badges = source.b ?? source.badges;
  return {
    xp: count(source.xp),
    games,
    streak: count(source.cur ?? source.streak),
    best: count(source.best),
    badges: Array.isArray(badges) ? Object.keys(ACHIEVEMENTS).filter((id) => badges.includes(id)) : [],
  };
}

/** الشكل المحفوظ في عمود progress.stats. */
export const serializeStats = (stats) => ({
  xp: stats.xp,
  g: stats.games,
  cur: stats.streak,
  best: stats.best,
  b: stats.badges,
});

/** المستوى n يحتاج 100×n خبرة إضافية. */
export function levelOf(total) {
  let level = 1;
  let xp = total;
  while (xp >= 100 * level) {
    xp -= 100 * level;
    level++;
  }
  return { level, xp, needed: 100 * level };
}

export function totals(stats) {
  const entries = Object.values(stats.games);
  return {
    plays: entries.reduce((sum, [plays]) => sum + plays, 0),
    wins: entries.reduce((sum, [, wins]) => sum + wins, 0),
  };
}

export const ACHIEVEMENTS = {
  first: { icon: "medal", earned: (stats) => totals(stats).wins >= 1 },
  s3: { icon: "flame", earned: (stats) => stats.best >= 3 },
  s7: { icon: "bolt", earned: (stats) => stats.best >= 7 },
  p25: { icon: "target", earned: (stats) => totals(stats).plays >= 25 },
  p100: { icon: "hundred", earned: (stats) => totals(stats).plays >= 100 },
  w50: { icon: "crown", earned: (stats) => totals(stats).wins >= 50 },
  all: { icon: "globe", earned: (stats) => ONLINE_GAMES.every((id) => stats.games[id]?.[1] > 0) },
  net: { icon: "link", earned: (_, round) => Boolean(round?.win && !round.solo) },
  kab: { icon: "cards", earned: (_, round) => Boolean(round?.kaboot) },
};

/** نتيجة جولة على الإحصائيات. الغرف الأونلاين بضعف الخبرة. */
export function applyRound(before, game, round) {
  const [plays, wins] = before.games[game] ?? [0, 0];
  const gained = (round.win ? XP_WIN : XP_PLAY) * (round.solo ? 1 : 2);
  const streak = round.win ? before.streak + 1 : 0;
  const stats = {
    xp: before.xp + gained,
    games: { ...before.games, [game]: [plays + 1, wins + (round.win ? 1 : 0)] },
    streak,
    best: Math.max(before.best, streak),
    badges: before.badges,
  };
  const unlocked = Object.keys(ACHIEVEMENTS).filter(
    (id) => !before.badges.includes(id) && ACHIEVEMENTS[id].earned(stats, round),
  );
  stats.badges = [...before.badges, ...unlocked];
  return { stats, gained, unlocked };
}

/** دمج نسختين: الأعلى من كل رقم، واتحاد الإنجازات. */
export function mergeStats(a, b) {
  const games = {};
  for (const id of RANKED_GAMES) {
    const [first, second] = [a.games[id], b.games[id]];
    if (first || second) {
      games[id] = [Math.max(first?.[0] ?? 0, second?.[0] ?? 0), Math.max(first?.[1] ?? 0, second?.[1] ?? 0)];
    }
  }
  return {
    xp: Math.max(a.xp, b.xp),
    games,
    streak: Math.max(a.streak, b.streak),
    best: Math.max(a.best, b.best),
    badges: Object.keys(ACHIEVEMENTS).filter((id) => a.badges.includes(id) || b.badges.includes(id)),
  };
}
