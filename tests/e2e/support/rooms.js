/* خطوات متكررة في اختبارات الغرف */
import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";

const strings = JSON.parse(readFileSync("src/i18n/ar.json", "utf8"));

/** نص الواجهة العربي كما يراه اللاعب. */
export const text = (key) => strings[key];

const screen = (page, game) => page.locator(`[data-screen="${game}"]`);

/** المنظّم يفتح غرفة، ويعيد رمزها. */
export async function createRoom(page, game) {
  await screen(page, game).locator("[data-do=host]").click();
  const code = screen(page, game).locator(".room__code");
  await expect(code).toHaveText(/^[A-Z2-9]{6}$/);
  return code.innerText();
}

/** اللاعب يفتح رابط الدعوة نفسه الذي يصله بالواتساب. */
export const inviteLink = (game, code, extra = "") => `?g=${game}&room=${code}${extra}#${game}`;

export const expectPlayers = (page, game, count) =>
  expect(screen(page, game).locator(".roster li")).toHaveCount(count);

/**
 * لاعب آلي داخل الصفحة: يضغط أول زر مناسب كلما جاء دوره، حتى تظهر لوحة نهاية الجولة.
 * الترتيب مهم: اختيار الطرف قبل الحجر، والنزول قبل الرمي.
 */
const MOVES = [
  ".chain .is-target",
  ".contract:not(:disabled)",
  "[data-do='bid:7']:not(:disabled)",
  "[data-do='bid:0']",
  "[data-do^='trump:']",
  ".table__hand .is-playable",
  ".table__actions [data-do=draw]",
  ".table__actions [data-do=pass]",
  ".table__actions [data-do=deck]",
  ".table__actions [data-do=down]:not(:disabled)",
  ".table__actions [data-do=discard]:not(:disabled)",
  ".table__actions [data-do=hint]",
];

export const playUntilResult = (page, game) =>
  page.evaluate(
    ([selector, moves]) =>
      new Promise((resolve) => {
        const root = document.querySelector(selector);
        const timer = setInterval(() => {
          if (root.querySelector(".table__over:not(.hide)")) {
            clearInterval(timer);
            resolve();
            return;
          }
          for (const move of moves) {
            const target = root.querySelector(move);
            if (target) return target.click();
          }
        }, 40);
      }),
    [`[data-screen="${game}"]`, MOVES],
  );
