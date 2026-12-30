/* محرك المسابقة (نقي، والوقت يُمرَّر إليه)، لغرفتها ولمباراة «1 ضد 1». السؤال نفسه للكل، والأسرع يأخذ نقاطًا أكثر:
   النقاط = الصعوبة × 100 + مكافأة سرعة حتى 100. */
import { randomInt, range, shuffle } from "../../core/random.js";

export const CHOICES = 4;
const RIGHT = 0; // الخيار 0 في بنك الأسئلة هو الصحيح دائمًا، والترتيب المعروض عشوائي
export const REVEAL_SECONDS = 4.5; // يقرأ الجميع الجواب ومن اختار ماذا
const SPEED_BONUS = 100;
const BOT_MIN_MS = 1800;
const HURRY_MIN_MS = 400; // أجاب كل الناس، فلا ينتظرون الروبوت أكثر من هذا
const HURRY_SPREAD_MS = 800;
const BOT_ACCURACY = [82, 60, 42]; // نسبة صواب الروبوت حسب الصعوبة
const BOT_LEVEL_BONUS = [-25, 0, 14];

/**
 * @param {object} options
 * @param {{name: string, bot: boolean}[]} options.players
 * @param {{index: number, difficulty: number, worth?: number}[]} options.questions worth: نقاط الجواب الصحيح
 * @param {number} options.seconds وقت كل سؤال
 * @param {number} options.revealSeconds وقت عرض الجواب
 * @param {number} options.botLevel 0..2
 */
export function createQuiz({ players, questions, seconds, revealSeconds = REVEAL_SECONDS, botLevel }, now) {
  const state = {
    names: players.map((player) => player.name),
    bots: players.map((player) => player.bot),
    botLevel,
    questions,
    total: seconds * 1000,
    revealing: revealSeconds * 1000,
    scores: players.map(() => 0),
    current: -1,
  };
  askNext(state, now);
  return state;
}

function askNext(state, now) {
  state.current++;
  if (state.current >= state.questions.length) {
    state.phase = "end";
    return;
  }
  const accuracy =
    BOT_ACCURACY[state.questions[state.current].difficulty - 1] + BOT_LEVEL_BONUS[state.botLevel];
  state.phase = "question";
  state.order = shuffle(range(CHOICES)); // order[مكان الخيار على الشاشة] = رقمه في البنك
  state.answers = state.names.map(() => null); // { choice, left }
  state.gains = null;
  state.until = now + state.total;
  state.plans = state.bots.map((bot) => (bot ? botPlan(state, now, randomInt(100) < accuracy) : null));
}

/* متى يجيب الروبوت وهل يصيب. left يحدد نقاط سرعته، فلا يكسب شيئًا إن استعجل من أجل الناس */
function botPlan(state, now, right) {
  const at = now + BOT_MIN_MS + randomInt(Math.max(1000, Math.floor(state.total * 0.6)));
  return { at, left: Math.max(0, state.until - at), right };
}

function hurryBots(state, now) {
  if (state.answers.some((given, seat) => !given && !state.bots[seat])) return;
  for (const plan of state.plans) {
    if (plan) plan.at = Math.min(plan.at, now + HURRY_MIN_MS + randomInt(HURRY_SPREAD_MS));
  }
}

function reveal(state, now) {
  const { difficulty, worth = difficulty * 100 } = state.questions[state.current];
  state.gains = state.answers.map((answer) =>
    answer && state.order[answer.choice] === RIGHT
      ? worth + Math.round((SPEED_BONUS * answer.left) / state.total)
      : 0,
  );
  state.gains.forEach((gain, seat) => (state.scores[seat] += gain));
  state.phase = "reveal";
  state.until = now + state.revealing;
}

/** يسجّل جواب لاعب. question يمنع احتساب جواب متأخر لسؤال سابق. */
export function answer(state, seat, { choice, question }, now) {
  const valid = Number.isInteger(choice) && choice >= 0 && choice < CHOICES;
  if (state.phase !== "question" || question !== state.current || state.answers[seat] !== null || !valid)
    return false;
  state.answers[seat] = { choice, left: Math.max(0, state.until - now) };
  if (!state.bots[seat]) hurryBots(state, now);
  return true;
}

/** ينهي عرض الجواب فورًا. لمباراة على جهاز واحد، ففي الغرفة لكل لاعب سرعة قراءته. */
export function skip(state, now) {
  if (state.phase === "reveal") state.until = now;
}

function playBots(state, now) {
  let changed = false;
  state.plans.forEach((plan, seat) => {
    if (!plan || state.answers[seat] || now < plan.at) return;
    const right = state.order.indexOf(RIGHT);
    const wrong = (right + 1 + randomInt(CHOICES - 1)) % CHOICES;
    state.answers[seat] = { choice: plan.right ? right : wrong, left: plan.left };
    changed = true;
  });
  return changed;
}

/** يتقدّم بالزمن. absent(seat): لاعب منقطع لا ننتظره. يعيد true إن تغيّر شيء. */
export function tick(state, now, absent = () => false) {
  if (state.phase === "end") return false;
  if (state.phase === "reveal") {
    if (now < state.until) return false;
    askNext(state, now);
    return true;
  }
  const changed = playBots(state, now);
  const everyoneAnswered = state.answers.every((given, seat) => given || absent(seat));
  if (now < state.until && !everyoneAnswered) return changed;
  reveal(state, now);
  return true;
}

/** اختيارات الآخرين لا تُرسل قبل كشف الجواب. */
export function view(state, seat, now) {
  const revealed = state.phase === "reveal";
  const base = {
    phase: state.phase,
    names: state.names,
    scores: state.scores,
    number: state.current + 1,
    count: state.questions.length,
  };
  if (state.phase === "end") return base;
  return {
    ...base,
    question: state.questions[state.current].index,
    order: state.order,
    left: Math.max(0, state.until - now),
    total: state.total,
    answered: state.answers.map(Boolean),
    mine: state.answers[seat]?.choice ?? null,
    choices: revealed ? state.answers.map((given) => given?.choice ?? null) : null,
    gains: state.gains,
  };
}
