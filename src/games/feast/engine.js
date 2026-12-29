/* محرك «ليلة العزيمة» (نقي، والوقت يُمرَّر إليه): العمام يملؤون القدر قبل نهاية الوقت، وبينهم طفيلي
   يرشّ الملح ويطفّي المولّدة. كل رشّة تترك أثرًا: من كانوا قرب القدر. من يصوّت عليه المجلس يروح لبيته.
   الأفعال تُتحقَّق هنا، ومن هو خارج مدى الرؤية لا يُرسل موقعه أصلًا. */
import { pick, range, shuffle } from "../../core/random.js";
import { createBots, moveBots, voteBots } from "./bots.js";
import { distance, GENERATOR, isNear, isWalkable, ITEMS, POT, SHOPS, spawnPoint } from "./map.js";

const SALT_WAIT = 22; // ثوانٍ بين رشّة وأخرى
const DARK_WAIT = 55;
const SALT_AFTER_MEETING = 12;
const SALT_DELAY_MS = 5000; // الطعم يتغيّر بعد الرشّة بخمس ثوانٍ
const TRAIL_MS = 8000; // من مرّ على القدر خلالها يدخل بالأثر
const OUTCOME_MS = 4500;
const LAST_VOTE_MS = 1200;
const REACH_SHOP = 110;
const REACH_POT = 130;
const REACH_BELL = 150;
const MAX_JUMP = 260; // أبعد مسافة مقبولة بين موقعين متتاليين
export const SIGHT = 360;
export const SIGHT_DARK = 150;
const SIGHT_MARGIN = 40;
const CHAT_LINES = 40;
const CHAT_LENGTH = 80;
const TRAILS_SHOWN = 4;

export const isCrasher = (state, seat) => state.crashers.includes(seat);
const isPresent = (state, seat) => state.present[seat];
const seats = (state) => range(state.names.length);
const countPresent = (state, crashers) =>
  seats(state).filter((seat) => state.present[seat] && isCrasher(state, seat) === crashers).length;

const sum = (amounts) => ITEMS.reduce((total, item) => total + amounts[item], 0);
export const filled = (state) => sum(state.got);
/** ما زال مطلوبًا ولا يحمله أحد. */
export const missing = (state, item) =>
  state.need[item] -
  state.got[item] -
  state.hands.filter((held, seat) => held === item && state.present[seat]).length;

const announce = (state, kind, details) => {
  state.news = { id: (state.news?.id ?? 0) + 1, kind, ...details };
};

/**
 * @param {{name: string, bot: boolean}[]} players
 * @param {{crashers: number, minutes: number, perPlayer: number, meetingSeconds: number}} options
 */
export function createFeast(players, options, now) {
  const count = players.length;
  const crashers = Math.max(1, Math.min(options.crashers, Math.floor((count - 1) / 3)));
  const total = options.perPlayer * count;
  const need = {};
  shuffle([...ITEMS]).forEach((item, i) => {
    need[item] = Math.floor(total / ITEMS.length) + (i < total % ITEMS.length ? 1 : 0);
  });
  return {
    names: players.map((player) => player.name),
    isBot: players.map((player) => player.bot),
    options,
    crashers: shuffle(range(count)).slice(0, crashers),
    present: players.map(() => true),
    positions: players.map((_, seat) => spawnPoint(seat, count)),
    hands: players.map(() => null),
    need,
    got: Object.fromEntries(ITEMS.map((item) => [item, 0])),
    timeLeft: options.minutes * 60,
    saltWait: players.map(() => SALT_WAIT * 0.6),
    darkWait: players.map(() => DARK_WAIT * 0.5),
    bells: players.map(() => 1),
    dark: false,
    nearPot: [], // [{at, seat}]
    pendingSalt: [], // [{at, seats}]
    trails: [],
    news: null,
    phase: "cook", // cook ← meeting ← outcome ← (cook | end)
    stretch: 1, // يزيد بعد كل مجلس حين يعود الكل لأماكن البداية
    meeting: null,
    outcome: null,
    end: null,
    chat: [],
    clock: now,
    bots: createBots(count),
  };
}

function checkEnd(state) {
  if (state.phase === "end") return true;
  const cooks = countPresent(state, false);
  const crashers = countPresent(state, true);
  const result = !crashers
    ? ["cooks", "out"]
    : filled(state) >= sum(state.need)
      ? ["cooks", "pot"]
      : state.timeLeft <= 0
        ? ["crashers", "time"]
        : cooks <= crashers
          ? ["crashers", "few"]
          : null;
  if (!result) return false;
  state.phase = "end";
  state.end = { winner: result[0], reason: result[1] };
  return true;
}

/* ===== الأفعال ===== */

const cooking = {
  move(state, seat, { x, y, stretch }) {
    const target = { x: Number(x), y: Number(y) };
    if (stretch !== state.stretch || !Number.isFinite(target.x) || !Number.isFinite(target.y)) return;
    if (isWalkable(target.x, target.y) && distance(target, state.positions[seat]) < MAX_JUMP) {
      state.positions[seat] = target;
    }
  },
  take(state, seat, { item }) {
    if (!Object.hasOwn(SHOPS, item) || state.hands[seat] || missing(state, item) <= 0) return;
    if (isNear(state.positions[seat], SHOPS[item].stand, REACH_SHOP)) state.hands[seat] = item;
  },
  drop(state, seat) {
    const item = state.hands[seat];
    if (!item || !isNear(state.positions[seat], POT, REACH_POT)) return;
    state.hands[seat] = null;
    if (state.got[item] < state.need[item]) state.got[item]++;
    checkEnd(state);
  },
  fix(state, seat) {
    if (!state.dark || !isNear(state.positions[seat], GENERATOR.stand, REACH_SHOP)) return;
    state.dark = false;
    announce(state, "powerBack");
  },
  salt(state, seat, _, now) {
    const allowed = isCrasher(state, seat) && state.saltWait[seat] <= 0 && filled(state) > 0;
    if (!allowed || !isNear(state.positions[seat], POT, REACH_POT)) return;
    state.saltWait[seat] = SALT_WAIT;
    const around = state.nearPot.filter(({ at, seat: other }) => now - at < TRAIL_MS && state.present[other]);
    const trail = new Set([seat, ...around.map(({ seat: other }) => other)]);
    state.pendingSalt.push({ at: now + SALT_DELAY_MS, seats: shuffle([...trail]) });
  },
  cut(state, seat) {
    if (!isCrasher(state, seat) || state.darkWait[seat] > 0 || state.dark) return;
    state.darkWait[seat] = DARK_WAIT;
    state.dark = true;
    announce(state, "powerCut");
  },
  bell(state, seat, _, now) {
    if (state.bells[seat] <= 0 || !isNear(state.positions[seat], POT, REACH_BELL)) return;
    state.bells[seat]--;
    startMeeting(state, seat, now);
  },
};

const talking = {
  chat(state, seat, { text }) {
    const line = String(text ?? "")
      .trim()
      .slice(0, CHAT_LENGTH);
    if (line) say(state, seat, line);
  },
  vote(state, seat, { target }, now) {
    const valid = target === "skip" || (Number.isInteger(target) && state.present[target]);
    if (valid) castVote(state, seat, target, now);
  },
};

/** ينفّذ فعل لاعب بعد التحقق منه. */
export function act(state, seat, action, now) {
  const allowed = { cook: cooking, meeting: talking }[state.phase];
  if (!allowed || !isPresent(state, seat) || !Object.hasOwn(allowed, action.k)) return;
  allowed[action.k](state, seat, action, now);
}

/* ===== المجلس ===== */

/** line: نص كتبه لاعب، أو {key, name} لجملة روبوت تُترجم على كل جهاز. */
export function say(state, seat, line) {
  state.chat = [...state.chat, { seat, line }].slice(-CHAT_LINES);
}

export function castVote(state, seat, target, now) {
  const { votes } = state.meeting;
  if (votes[seat] !== null) return;
  votes[seat] = target;
  const everyone = seats(state).every((other) => !state.present[other] || votes[other] !== null);
  if (everyone) state.meeting.until = Math.min(state.meeting.until, now + LAST_VOTE_MS);
}

function startMeeting(state, caller, now) {
  state.phase = "meeting";
  state.meeting = {
    caller,
    votes: state.names.map(() => null),
    until: now + state.options.meetingSeconds * 1000,
  };
  state.chat = [];
  state.bots = createBots(state.names.length, state.bots, now, state.options.meetingSeconds);
}

/* الأكثر أصواتًا يروح لبيته. التعادل أو أغلبية «ما نطرد أحد» = لا أحد */
function countVotes(state, now) {
  const tally = new Map();
  for (const vote of state.meeting.votes) if (vote !== null) tally.set(vote, (tally.get(vote) ?? 0) + 1);
  const most = Math.max(0, ...tally.values());
  const leaders = [...tally.keys()].filter((target) => tally.get(target) === most);
  const sentHome = leaders.length === 1 && leaders[0] !== "skip" ? leaders[0] : null;
  if (sentHome !== null) {
    state.present[sentHome] = false;
    state.hands[sentHome] = null;
  }
  state.phase = "outcome";
  state.outcome = {
    seat: sentHome,
    wasCrasher: sentHome !== null && isCrasher(state, sentHome),
    left: countPresent(state, true),
    until: now + OUTCOME_MS,
  };
}

function resume(state) {
  state.phase = "cook";
  state.stretch++;
  state.nearPot = [];
  state.pendingSalt = [];
  state.positions = state.names.map((_, seat) => spawnPoint(seat, state.names.length));
  state.saltWait = state.saltWait.map((wait) => Math.max(wait, SALT_AFTER_MEETING));
  state.bots = createBots(state.names.length, state.bots);
}

/* ===== الزمن ===== */

/* الملح يبان: تضيع مكوّنات بعدد يناسب اللاعبين، ويظهر الأثر للكل */
function spoil(state, { seats: trail }) {
  const damage = Math.max(3, Math.round((state.names.length * 0.6) / state.crashers.length));
  let ruined = 0;
  while (ruined < damage && filled(state) > 0) {
    state.got[pick(ITEMS.filter((item) => state.got[item] > 0))]--;
    ruined++;
  }
  state.trails.push(trail);
  announce(state, "salted", { count: ruined, seats: trail });
  state.bots.forEach((bot, seat) => bot.suspect(trail.filter((other) => other !== seat)));
}

function cook(state, now, seconds) {
  state.timeLeft -= seconds;
  state.saltWait = state.saltWait.map((wait) => Math.max(0, wait - seconds));
  state.darkWait = state.darkWait.map((wait) => Math.max(0, wait - seconds));
  state.nearPot = state.nearPot.filter(({ at }) => now - at < TRAIL_MS);
  for (const seat of seats(state)) {
    if (state.present[seat] && isNear(state.positions[seat], POT, REACH_BELL))
      state.nearPot.push({ at: now, seat });
  }
  const due = state.pendingSalt.filter(({ at }) => now >= at);
  state.pendingSalt = state.pendingSalt.filter(({ at }) => now < at);
  due.forEach((salt) => spoil(state, salt));
  if (!checkEnd(state)) moveBots(state, now, seconds, act);
}

/** يتقدّم بالزمن حتى now. */
export function tick(state, now) {
  const seconds = Math.min(1, (now - state.clock) / 1000);
  state.clock = now;
  if (state.phase === "cook") cook(state, now, seconds);
  else if (state.phase === "meeting") {
    voteBots(state, now, { say, castVote });
    if (now >= state.meeting.until) countVotes(state, now);
  } else if (state.phase === "outcome" && now >= state.outcome.until && !checkEnd(state)) resume(state);
}

/* ===== ما يراه كل لاعب ===== */

/** حالة تتغيّر قليلًا: تُرسل عند تغيّرها فقط. */
export function view(state, seat) {
  const crasher = isCrasher(state, seat);
  const { meeting, outcome } = state;
  return {
    phase: state.phase,
    stretch: state.stretch,
    names: state.names,
    present: state.present,
    dark: state.dark,
    hands: state.hands.map((item, other) => (state.present[other] ? item : null)),
    need: state.need,
    got: state.got,
    wanted: ITEMS.filter((item) => missing(state, item) > 0),
    crasher,
    crashers: crasher || state.phase === "end" ? state.crashers : [],
    bells: state.present[seat] ? state.bells[seat] : 0,
    news: state.news,
    trails: state.trails.slice(-TRAILS_SHOWN),
    meeting:
      state.phase === "meeting"
        ? {
            caller: meeting.caller,
            voted: meeting.votes.map((vote) => vote !== null),
            mine: meeting.votes[seat] ?? null,
            chat: state.chat,
          }
        : null,
    outcome:
      state.phase === "outcome"
        ? { seat: outcome.seat, wasCrasher: outcome.wasCrasher, left: outcome.left }
        : null,
    end: state.end,
  };
}

/** حالة تتغيّر باستمرار: المواقع والعدّادات، تُرسل عشر مرات في الثانية. */
export function motion(state, seat, now) {
  const watching = seat < 0 || !state.present[seat];
  const crasher = isCrasher(state, seat);
  const sight = (state.dark && !crasher ? SIGHT_DARK : SIGHT) + SIGHT_MARGIN;
  const own = state.positions[seat];
  return {
    positions: state.positions.map((point, other) => {
      const visible = other === seat || (state.present[other] && (watching || isNear(point, own, sight)));
      return visible ? [Math.round(point.x), Math.round(point.y)] : null;
    }),
    timeLeft: Math.max(0, Math.ceil(state.timeLeft)),
    meetingLeft: state.phase === "meeting" ? Math.max(0, Math.ceil((state.meeting.until - now) / 1000)) : 0,
    saltWait: crasher ? Math.ceil(state.saltWait[seat]) : 0,
    darkWait: crasher ? Math.ceil(state.darkWait[seat]) : 0,
  };
}
