/* سجل الألعاب. المعرّف ثابت: يظهر في الروابط (#dom) وفي جداول الدعوات والترتيب.
   duel: تبدأ باختيار «1 ضد 1» أو «جماعي» (src/games/duel).
   لإضافة لعبة: سطر هنا، وملفها، ورسمتها في src/art، ونصوصها tab.* و home.* و help.* */

export const GAMES = [
  { id: "quiz", group: "local", players: "1+", duel: true, load: () => import("./quiz.js") },
  { id: "guess", group: "local", players: "1+", duel: true, load: () => import("./guess.js") },
  { id: "said", group: "local", players: "1+", duel: true, only: "ar", load: () => import("./said.js") },
  { id: "pic", group: "local", players: "1+", duel: true, load: () => import("./picture.js") },
  { id: "salfa", group: "local", players: "3+", load: () => import("./outsider.js") },
  { id: "mafia", group: "local", players: "5+", load: () => import("./mafia/index.js") },
  { id: "qz", group: "online", players: "1–12", load: () => import("./quiz-room/index.js") },
  { id: "azm", group: "online", players: "1–12", load: () => import("./feast/index.js") },
  { id: "dom", group: "online", players: "1–4", load: () => import("./dominoes/index.js") },
  { id: "kon", group: "online", players: "1–4", load: () => import("./konkan/index.js") },
  { id: "tar", group: "online", players: "1–4", load: () => import("./tarneeb/index.js") },
  { id: "trx", group: "online", players: "1–4", load: () => import("./trix/index.js") },
];

export const gameById = (id) => GAMES.find((game) => game.id === id);
export const isOnlineGame = (id) => gameById(id)?.group === "online";

/** الألعاب التي تُفتح لها غرفة ويمكن الدعوة إليها. */
export const ROOM_GAMES = [
  "mafia",
  ...GAMES.filter((game) => game.group === "online").map((game) => game.id),
];
