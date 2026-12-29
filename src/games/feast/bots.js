/* روبوتات «ليلة العزيمة»: تمشي وتجمع مثل اللاعبين وبأفعالهم نفسها، وتشك بمن يتكرر اسمه في آثار الملح */
import { pick, randomInt } from "../../core/random.js";
import { distance, findPath, GENERATOR, isNear, ITEMS, POT, SHOPS, WALK_SPEED } from "./map.js";

const BOT_SPEED = WALK_SPEED * 0.72;
const SUSPICION_MIN = 1.4; // أقل شك للاتهام
const SUSPICION_LEAD = 0.35; // والفرق عن المشتبه الثاني
const TALK_BEFORE_VOTE_MS = 3000;
const LINES = ["azm.b.no", "azm.b.ask", "azm.b.wait"];

const oneIn = (n) => randomInt(n) === 0;
const between = (low, high) => low + randomInt(high - low);

/* كم ينتظر الروبوت بعد وصوله لكل هدف (وقت اللعبة المصغّرة للاعب البشري) */
const WAIT_MS = {
  shop: () => between(3500, 7000),
  generator: () => 3000,
  lurk: () => between(2500, 5500),
  walk: () => between(1000, 3500),
  pot: () => between(500, 1400),
  bell: () => between(500, 1400),
};

/** يبدأ كل روبوت طورًا جديدًا (طبخ أو مجلس) محتفظًا بشكوكه. */
export function createBots(count, previous = [], now = 0, meetingSeconds = 0) {
  return Array.from({ length: count }, (_, seat) => {
    const suspicion = previous[seat]?.suspicion ?? new Map();
    return {
      suspicion,
      path: [],
      goal: null,
      waitUntil: 0,
      rang: previous[seat]?.rang && meetingSeconds > 0,
      spoke: false,
      voteAt: now + 5000 + randomInt(Math.max(3000, meetingSeconds * 450)),
      suspect(others) {
        for (const other of others)
          suspicion.set(other, (suspicion.get(other) ?? 0) + 0.3 + 1 / (others.length + 1));
      },
    };
  });
}

/** المشتبه به الواضح، أو null. */
function topSuspect(state, seat) {
  const ranked = [...state.bots[seat].suspicion]
    .filter(([other]) => state.present[other])
    .sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return null;
  const [[suspect, level], second] = ranked;
  return level >= SUSPICION_MIN && level - (second?.[1] ?? 0) >= SUSPICION_LEAD ? suspect : null;
}

const aroundPot = () => {
  const angle = (randomInt(628) / 628) * Math.PI * 2;
  return { x: POT.x + Math.cos(angle) * 75, y: POT.y + Math.sin(angle) * 65 };
};

const isCrasher = (state, seat) => state.crashers.includes(seat);
const isWanted = (state, item) =>
  state.need[item] -
    state.got[item] -
    state.hands.filter((held, seat) => held === item && state.present[seat]).length >
  0;

/* أقرب روبوت طبّاخ للمولّدة هو من يصلحها */
function isNearestToGenerator(state, seat) {
  const candidates = state.positions.flatMap((point, other) =>
    state.isBot[other] && state.present[other] && !isCrasher(state, other)
      ? [{ other, away: distance(point, GENERATOR.stand) }]
      : [],
  );
  return candidates.sort((a, b) => a.away - b.away)[0]?.other === seat;
}

function chooseGoal(state, seat) {
  const crasher = isCrasher(state, seat);
  if (state.dark && !crasher && isNearestToGenerator(state, seat))
    return { kind: "generator", at: GENERATOR.stand };
  if (state.hands[seat]) return { kind: "pot", at: aroundPot() };
  const hasFood = ITEMS.some((item) => state.got[item] > 0);
  if (crasher && state.saltWait[seat] <= 0 && hasFood && oneIn(2)) return { kind: "lurk", at: aroundPot() };
  const wanted = ITEMS.filter((item) => isWanted(state, item));
  if (wanted.length && randomInt(100) < (crasher ? 55 : 85)) {
    const item = pick(wanted);
    return { kind: "shop", item, at: SHOPS[item].stand };
  }
  const { rang } = state.bots[seat];
  if (!crasher && !rang && state.bells[seat] > 0 && topSuspect(state, seat) !== null && oneIn(3)) {
    return { kind: "bell", at: aroundPot() };
  }
  return { kind: "walk", at: SHOPS[pick(ITEMS)].stand };
}

/* وصل الروبوت لهدفه وانتهى انتظاره: ينفّذ الفعل */
function reachGoal(state, seat, { kind, item }, now, act) {
  if (kind === "shop") act(state, seat, { k: "take", item }, now);
  else if (kind === "pot") act(state, seat, { k: "drop" }, now);
  else if (kind === "generator") act(state, seat, { k: "fix" }, now);
  else if (kind === "bell" && topSuspect(state, seat) !== null) {
    state.bots[seat].rang = true;
    act(state, seat, { k: "bell" }, now);
  }
}

function sabotage(state, seat, now, act) {
  const crowd = new Set(state.nearPot.map((visit) => visit.seat)).size;
  const atPot = isNear(state.positions[seat], POT, 120);
  if (state.saltWait[seat] <= 0 && atPot && (crowd >= 3 || oneIn(60))) act(state, seat, { k: "salt" }, now);
  if (state.darkWait[seat] <= 0 && oneIn(150)) act(state, seat, { k: "cut" }, now);
}

function walk(state, seat, seconds) {
  const { path } = state.bots[seat];
  const position = { ...state.positions[seat] };
  let left = BOT_SPEED * seconds;
  while (left > 0 && path.length) {
    const [target] = path;
    const away = distance(position, target);
    const step = Math.min(left, away);
    if (away > 0) {
      position.x += ((target.x - position.x) / away) * step;
      position.y += ((target.y - position.y) / away) * step;
    }
    left -= step;
    if (step === away) path.shift();
  }
  state.positions[seat] = position;
}

export function moveBots(state, now, seconds, act) {
  for (let seat = 0; seat < state.names.length; seat++) {
    if (state.phase !== "cook") return; // انتهت اللعبة أو جُمع المجلس
    if (!state.isBot[seat] || !state.present[seat]) continue;
    const bot = state.bots[seat];
    if (isCrasher(state, seat)) sabotage(state, seat, now, act);
    if (now < bot.waitUntil) continue;
    if (bot.goal && !bot.path.length) {
      const { goal } = bot;
      bot.goal = null;
      reachGoal(state, seat, goal, now, act);
      continue;
    }
    if (!bot.goal) {
      bot.goal = chooseGoal(state, seat);
      bot.path = findPath(state.positions[seat], bot.goal.at);
    }
    walk(state, seat, seconds);
    if (!bot.path.length) bot.waitUntil = now + WAIT_MS[bot.goal.kind]();
  }
}

export function voteBots(state, now, { say, castVote }) {
  state.bots.forEach((bot, seat) => {
    if (!state.isBot[seat] || !state.present[seat] || state.meeting.votes[seat] !== null) return;
    const crasher = isCrasher(state, seat);
    const suspect = topSuspect(state, seat);
    const innocents = state.names.flatMap((_, other) =>
      state.present[other] && other !== seat && !isCrasher(state, other) ? [other] : [],
    );
    if (!bot.spoke && now > bot.voteAt - TALK_BEFORE_VOTE_MS) {
      bot.spoke = true;
      const framed = crasher && state.trails.length && innocents.length && oneIn(2) ? pick(innocents) : null;
      const accused = crasher ? framed : suspect;
      say(
        state,
        seat,
        accused === null ? { key: pick(LINES) } : { key: "azm.b.list", name: state.names[accused] },
      );
    }
    if (now >= bot.voteAt)
      castVote(state, seat, crasher ? followCrowd(state, innocents) : (suspect ?? "skip"), now);
  });
}

/* الطفيلي ينضم لأكثر اتهام على بريء */
function followCrowd(state, innocents) {
  const votesFor = (target) => state.meeting.votes.filter((vote) => vote === target).length;
  const [top] = innocents.sort((a, b) => votesFor(b) - votesFor(a));
  return top !== undefined && votesFor(top) > 0 ? top : "skip";
}
