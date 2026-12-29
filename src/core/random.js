/* عشوائية آمنة وبلا انحياز: التوزيع في ألعاب الورق والمافيا يعتمد عليها */

/** عدد صحيح عشوائي من 0 إلى n-1. */
export function randomInt(n) {
  const limit = Math.floor(0x100000000 / n) * n;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % n;
}

/** خلط في المكان نفسه (Fisher–Yates) ويعيد المصفوفة. */
export function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export const pick = (list) => list[randomInt(list.length)];

export const range = (n) => [...Array(n).keys()];

export function randomHex(bytes) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
