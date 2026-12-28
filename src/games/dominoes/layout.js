/* ترتيب سلسلة الدومينو على اللوح كثعبان يلتف عند الأطراف (نقي ومفحوص).
   الوحدة = ضلع نصف الحجر. الحجر الأفقي 2×1 والعمودي 1×2. */

const MAX_UNIT = 26;
const MIN_UNIT = 9;
const LINE_GAP = 3; // المسافة بين سطر وسطر

const isDouble = ([a, b]) => a === b;

/** يوزّع الأحجار بعرض columns وحدة: [{tile, x, y, vertical}]. */
function wind(chain, columns) {
  const placed = [];
  let x = 0;
  let y = 0;
  let forward = true;
  let turning = 0; // حجران عموديان عند الطرف ينقلان السلسلة للسطر التالي
  for (const tile of chain) {
    const width = isDouble(tile) ? 1 : 2;
    if (!turning && x + width > columns - 1) turning = 2;
    if (turning) {
      placed.push({
        tile,
        x: forward ? x : columns - x - 1,
        y: turning === 2 ? y - 0.5 : y + 1.5,
        vertical: true,
      });
      if (--turning === 0) {
        y += LINE_GAP;
        forward = !forward;
        x = columns - x;
      }
      continue;
    }
    placed.push({
      tile: forward ? tile : [tile[1], tile[0]],
      x: forward ? x : columns - x - width,
      y: isDouble(tile) ? y - 1 : y - 0.5,
      vertical: isDouble(tile),
    });
    x += width;
  }
  return placed;
}

function bounds(placed) {
  const right = placed.map((spot) => spot.x + (spot.vertical ? 1 : 2));
  const bottom = placed.map((spot) => spot.y + (spot.vertical ? 2 : 1));
  const left = Math.min(...placed.map((spot) => spot.x));
  const top = Math.min(...placed.map((spot) => spot.y));
  return { left, top, width: Math.max(...right) - left, height: Math.max(...bottom) - top };
}

/** أكبر مقاس يسع السلسلة داخل width×height بكسل، موسّطة: {unit, spots:[{tile, left, top, vertical}]}. */
export function layoutChain(chain, width, height) {
  if (!chain.length) return { unit: MAX_UNIT, spots: [] };
  for (let unit = MAX_UNIT; ; unit--) {
    const placed = wind(chain, Math.floor(width / unit));
    const box = bounds(placed);
    if (box.height * unit > height && unit > MIN_UNIT) continue;
    const offsetX = (width - box.width * unit) / 2 - box.left * unit;
    const offsetY = (height - box.height * unit) / 2 - box.top * unit;
    return {
      unit,
      spots: placed.map(({ tile, x, y, vertical }) => ({
        tile,
        vertical,
        left: offsetX + x * unit,
        top: offsetY + y * unit,
      })),
    };
  }
}
