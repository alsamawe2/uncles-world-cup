/* حارة «ليلة العزيمة» (نقي): أماكن المحلات والعوائق، والمشي بينها. الوحدات بكسل الخريطة. */
import { range } from "../../core/random.js";

export const WIDTH = 1500;
export const HEIGHT = 1100;
export const WALK_SPEED = 195; // في الثانية
const BODY = 13; // نصف عرض اللاعب

export const POT = { x: 700, y: 540 };
/** box = المبنى، stand = نقطة الوقوف أمامه، task = اللعبة المصغّرة عند الأخذ. */
export const SHOPS = {
  bread: { box: [110, 80, 240, 140], stand: { x: 230, y: 252 }, color: "#a8683a", task: "weigh" },
  veg: { box: [480, 60, 250, 130], stand: { x: 605, y: 222 }, color: "#3f7d4a", task: "fresh" },
  meat: { box: [860, 80, 230, 140], stand: { x: 975, y: 252 }, color: "#a3403a", task: "weigh" },
  spice: { box: [70, 440, 190, 160], stand: { x: 292, y: 520 }, color: "#b0572c", task: "memo" },
  dates: { box: [110, 830, 260, 190], stand: { x: 240, y: 798 }, color: "#5d7836", task: "fresh" },
  water: { box: [530, 900, 220, 130], stand: { x: 640, y: 868 }, color: "#35709a", task: "pour" },
  fish: { box: [1290, 430, 210, 190], stand: { x: 1258, y: 525 }, color: "#2b6d7b", task: "memo" },
  laban: { box: [900, 860, 230, 150], stand: { x: 1015, y: 828 }, color: "#75689b", task: "pour" },
};
export const ITEMS = Object.keys(SHOPS);
export const GENERATOR = { box: [1100, 330, 90, 80], stand: { x: 1080, y: 440 } };
export const HOUSES = [
  [440, 330, 120, 90],
  [830, 320, 110, 90],
  [420, 680, 120, 90],
  [900, 640, 120, 90],
];
export const RIVER = [1310, 0, 190, HEIGHT];

const SOLID = [
  ...ITEMS.map((item) => SHOPS[item].box),
  GENERATOR.box,
  ...HOUSES,
  RIVER,
  [POT.x - 30, POT.y - 26, 60, 52],
];

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const isNear = (a, b, radius) => distance(a, b) < radius;

export const isWalkable = (x, y) =>
  x >= BODY &&
  y >= BODY &&
  x <= WIDTH - BODY &&
  y <= HEIGHT - BODY &&
  !SOLID.some(
    ([left, top, w, h]) => x > left - BODY && x < left + w + BODY && y > top - BODY && y < top + h + BODY,
  );

/** أماكن البداية: دائرة حول القدر. */
export function spawnPoint(index, count) {
  const angle = (index / count) * Math.PI * 2;
  return { x: POT.x + Math.cos(angle) * 120, y: POT.y + Math.sin(angle) * 85 };
}

/* ===== إيجاد الطريق للروبوتات: بحث بالعرض على شبكة ثم اختصار الزوايا ===== */

const CELL = 20;
const COLUMNS = Math.ceil(WIDTH / CELL);
const ROWS = Math.ceil(HEIGHT / CELL);
const centerOf = (cell) => ({
  x: (cell % COLUMNS) * CELL + CELL / 2,
  y: Math.floor(cell / COLUMNS) * CELL + CELL / 2,
});

let openCells = null;
function grid() {
  openCells ??= range(COLUMNS * ROWS).map((cell) => {
    const { x, y } = centerOf(cell);
    return isWalkable(x, y);
  });
  return openCells;
}

/** أقرب خلية يمكن المشي فيها. */
function cellAt(point) {
  const cells = grid();
  const cell = Math.floor(point.y / CELL) * COLUMNS + Math.floor(point.x / CELL);
  if (cells[cell]) return cell;
  let best = -1;
  let bestDistance = Infinity;
  cells.forEach((open, i) => {
    const away = open ? distance(centerOf(i), point) : Infinity;
    if (away < bestDistance) [best, bestDistance] = [i, away];
  });
  return best;
}

function isClear(from, to) {
  const steps = Math.ceil(distance(from, to) / 8);
  for (let i = 1; i < steps; i++) {
    if (!isWalkable(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps))
      return false;
  }
  return true;
}

function neighbours(cell) {
  const column = cell % COLUMNS;
  return [
    column + 1 < COLUMNS ? cell + 1 : -1,
    column > 0 ? cell - 1 : -1,
    cell + COLUMNS < COLUMNS * ROWS ? cell + COLUMNS : -1,
    cell - COLUMNS,
  ].filter((next) => next >= 0 && grid()[next]);
}

/** نقاط الطريق من from إلى to، أو قائمة فارغة إن لم يوجد طريق. */
export function findPath(from, to) {
  const [start, end] = [cellAt(from), cellAt(to)];
  const cameFrom = new Map([[start, start]]);
  const queue = [start];
  for (let i = 0; i < queue.length && !cameFrom.has(end); i++) {
    for (const next of neighbours(queue[i])) {
      if (cameFrom.has(next)) continue;
      cameFrom.set(next, queue[i]);
      queue.push(next);
    }
  }
  if (!cameFrom.has(end)) return [];
  const points = [];
  for (let cell = end; cell !== start; cell = cameFrom.get(cell)) points.unshift(centerOf(cell));
  if (isWalkable(to.x, to.y)) points.push(to);

  const path = [];
  let current = from;
  for (let i = 0; i < points.length;) {
    let last = i;
    while (last + 1 < points.length && isClear(current, points[last + 1])) last++;
    current = points[last];
    path.push(current);
    i = last + 1;
  }
  return path;
}
