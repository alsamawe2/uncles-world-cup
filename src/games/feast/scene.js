/* رسم حارة «ليلة العزيمة» على canvas. الأرضية والمباني لا تتغيّر، فتُرسم مرة واحدة على لوحة جانبية،
   ويُرسم فوقها في كل إطار ما يتحرك فقط: القدر والمولّدة واللاعبون ومدى الرؤية. */
import symbols from "sprite:feast";
import { addSprite } from "../../core/sprites.js";
import { GENERATOR, HEIGHT, HOUSES, ITEMS, POT, RIVER, SHOPS, WIDTH } from "./map.js";

addSprite(symbols);

const VISIBLE = 760; // ما يظهر من الحارة على الضلع الأطول للشاشة
const MARGIN = 60; // هامش خارج الخريطة قبل أن تتوقف الكاميرا
const GROUND_SCALE = 1.5; // دقة اللوحة الجانبية
const FONT = "Rubik, sans-serif";
const FULL_CIRCLE = Math.PI * 2;

const COLORS = {
  outside: "#12291f",
  ground: "#1d3d31",
  path: "#2a5243",
  yard: "#34614f",
  yardEdge: "#4f8a72",
  wall: "#eef2ee",
  wallShade: "#cfd9d2",
  roof: "#8fa398",
  door: "#4a3b31",
  window: "#f3d9c4",
  river: "#1f5468",
  wave: "rgba(255,255,255,.22)",
  ink: "#17251f",
  light: "#f6faf7",
  stand: "rgba(255,255,255,.28)",
  wanted: "#9fe3c4",
  alarm: "#ff6b57",
  pot: "#a8491f",
  potEdge: "#c9622f",
  potInside: "#3a1a0d",
  stew: "#d98a4b",
  steam: "rgba(255,255,255,.35)",
};
const LIGHTS = ["#f6faf7", "#e8776a", "#9fe3c4"]; // حبل الأضوية حول الحوش

/** لون دشداشة كل مقعد، ويُستعمل للاسم في قائمة المجلس. */
export const SEAT_COLORS = [
  "#d0453f",
  "#4a86e8",
  "#4fae6a",
  "#cf6bb0",
  "#df7f43",
  "#8a72dc",
  "#93a19a",
  "#2fa7ad",
  "#94674a",
  "#e6dfd2",
  "#7d9f3c",
  "#44579a",
];
export const seatColor = (seat) => SEAT_COLORS[seat % SEAT_COLORS.length];

/** رسمة من مجموعة الرسوم (symbol) كصورة جاهزة للرسم على canvas. */
async function loadArt(name) {
  const symbol = document.getElementById(`a-${name}`);
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${symbol.getAttribute("viewBox")}" width="128" height="128">${symbol.innerHTML}</svg>`,
  )}`;
  await image.decode();
  return image;
}

/* ===== أشكال أساسية ===== */

function box(ctx, [x, y, w, h], radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

function oval(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, FULL_CIRCLE);
  ctx.fill();
}

function label(ctx, text, x, y, { size, fill = COLORS.light, outline = "" }) {
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textAlign = "center";
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = size / 3.5;
    ctx.lineJoin = "round";
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function stand(ctx, { x, y }, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, 20, 0, FULL_CIRCLE);
  ctx.stroke();
}

/* ===== الأرضية الثابتة ===== */

function drawPaths(ctx) {
  ctx.strokeStyle = COLORS.path;
  ctx.lineWidth = 48;
  ctx.lineCap = "round";
  for (const { x, y } of [...ITEMS.map((item) => SHOPS[item].stand), GENERATOR.stand]) {
    ctx.beginPath();
    ctx.moveTo(POT.x, POT.y);
    ctx.quadraticCurveTo(POT.x, y, x, y);
    ctx.stroke();
  }
}

function drawYard(ctx) {
  oval(ctx, POT.x, POT.y, 172, 127, COLORS.yardEdge);
  oval(ctx, POT.x, POT.y, 167, 122, COLORS.yard);
  const bulbs = 24;
  for (let i = 0; i < bulbs; i++) {
    const angle = (i / bulbs) * FULL_CIRCLE;
    oval(ctx, POT.x + Math.cos(angle) * 170, POT.y + Math.sin(angle) * 125, 4, 4, LIGHTS[i % LIGHTS.length]);
  }
}

function drawRiver(ctx) {
  box(ctx, RIVER, 0, COLORS.river);
  ctx.strokeStyle = COLORS.wave;
  ctx.lineWidth = 3;
  const [left, top, width, height] = RIVER;
  for (let y = top + 34; y < height; y += 68) {
    const x = left + 40 + ((y / 68) % 2 < 1 ? 0 : 40);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 18, y - 12, x + 36, y);
    ctx.quadraticCurveTo(x + 54, y + 12, x + width / 2, y);
    ctx.stroke();
  }
}

function drawHouse(ctx, [x, y, w, h]) {
  box(ctx, [x, y, w, h], 7, COLORS.wallShade);
  box(ctx, [x, y, w, h * 0.55], [7, 7, 0, 0], COLORS.roof);
  box(ctx, [x + w / 2 - 10, y + h - 26, 20, 26], [5, 5, 0, 0], COLORS.door);
  for (const windowX of [x + 13, x + w - 29]) box(ctx, [windowX, y + h - 27, 16, 14], 3, COLORS.window);
}

/** مظلة مخطّطة على جهة الوقوف. */
function drawAwning(ctx, { box: [x, y, w, h], stand: spot, color }) {
  const isBelow = spot.y > y + h;
  const top = isBelow ? y + h - 16 : y;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - 4, top, w + 8, 20, 5);
  ctx.clip();
  for (let stripe = 0; stripe * 20 < w + 8; stripe++) {
    ctx.fillStyle = stripe % 2 ? COLORS.light : color;
    ctx.fillRect(x - 4 + stripe * 20, top, 20, 20);
  }
  ctx.restore();
}

function drawShop(ctx, item, art, name) {
  const shop = SHOPS[item];
  const [x, y, w, h] = shop.box;
  box(ctx, [x, y + 6, w, h], 10, "rgba(0,0,0,.25)");
  box(ctx, [x, y, w, h], 10, COLORS.wall);
  box(ctx, [x, y, w, h * 0.62], [10, 10, 0, 0], shop.color);
  drawAwning(ctx, shop);
  if (art) ctx.drawImage(art, x + w / 2 - 34, y + h * 0.31 - 26, 68, 68);
  label(ctx, name, x + w / 2, y + h * 0.62 + 27, { size: 19, fill: COLORS.ink });
}

function paintGround(ctx, art, name) {
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawPaths(ctx);
  drawYard(ctx);
  drawRiver(ctx);
  HOUSES.forEach((house) => drawHouse(ctx, house));
  ITEMS.forEach((item) => drawShop(ctx, item, art[item], name(item)));
}

/* ===== ما يتغيّر ===== */

function drawGenerator(ctx, { dark, name, time }) {
  const [x, y, w, h] = GENERATOR.box;
  const alarm = dark && Math.floor(time / 400) % 2 === 0;
  box(ctx, [x, y + 5, w, h], 8, "rgba(0,0,0,.25)");
  box(ctx, [x, y, w, h], 8, dark ? "#7a2f2b" : "#51625a");
  box(ctx, [x + 10, y + 12, w - 20, 26], 5, alarm ? COLORS.alarm : dark ? "#4a1a17" : COLORS.wanted);
  for (let i = 0; i < 4; i++) box(ctx, [x + 14 + i * 17, y + 46, 9, 8], 2, "rgba(0,0,0,.35)");
  label(ctx, name, x + w / 2, y + h - 9, { size: 14 });
  stand(ctx, GENERATOR.stand, dark ? COLORS.alarm : COLORS.stand, dark ? 5 : 3);
}

function drawPot(ctx, { filled, time }) {
  const { x, y } = POT;
  for (let flame = -1; flame <= 1; flame++) {
    const height = 20 + Math.sin(time / 130 + flame * 2) * 4;
    ctx.fillStyle = flame ? "#c2322f" : "#e58442";
    ctx.beginPath();
    ctx.moveTo(x + flame * 17 - 9, y + 32);
    ctx.quadraticCurveTo(x + flame * 17, y + 32 - height, x + flame * 17 + 9, y + 32);
    ctx.fill();
  }
  oval(ctx, x, y + 5, 38, 25, COLORS.pot);
  oval(ctx, x, y - 8, 38, 16, COLORS.potEdge);
  oval(ctx, x, y - 8, 32, 12, COLORS.potInside);
  const level = Math.max(0.15, filled);
  oval(ctx, x, y - 8, 32 * level, 12 * level, COLORS.stew);
  ctx.strokeStyle = COLORS.steam;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (let puff = -1; puff <= 1; puff++) {
    const rise = ((time / 40 + puff * 14) % 42) + 4;
    ctx.globalAlpha = Math.max(0, 1 - rise / 46);
    ctx.beginPath();
    ctx.moveTo(x + puff * 14, y - 20 - rise);
    ctx.quadraticCurveTo(x + puff * 14 + 6, y - 27 - rise, x + puff * 14, y - 34 - rise);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/* غطاء رأس كل عمّ بحسب مقعده: شماغ بعقال، سدارة، عرقچين، أصلع بشعر جانبي */
const HEADWEAR = [
  (ctx) => {
    ctx.fillStyle = COLORS.light;
    ctx.beginPath();
    ctx.arc(0, -13, 12, Math.PI, 0);
    ctx.lineTo(13, 2);
    ctx.lineTo(8, -5);
    ctx.lineTo(8, -12);
    ctx.lineTo(-8, -12);
    ctx.lineTo(-8, -5);
    ctx.lineTo(-13, 2);
    ctx.closePath();
    ctx.fill();
    box(ctx, [-11, -21, 22, 3.5], 1.5, COLORS.ink);
  },
  (ctx) => {
    ctx.fillStyle = "#2b2f33";
    ctx.beginPath();
    ctx.moveTo(-11, -15);
    ctx.quadraticCurveTo(-2, -33, 12, -15);
    ctx.closePath();
    ctx.fill();
  },
  (ctx, color) => {
    ctx.fillStyle = COLORS.light;
    ctx.beginPath();
    ctx.arc(0, -14, 10, Math.PI, 0);
    ctx.fill();
    box(ctx, [-10, -16.5, 20, 3], 1, color);
  },
  (ctx) => {
    box(ctx, [-11, -14, 4, 7], 2, "#5b4a3e");
    box(ctx, [7, -14, 4, 7], 2, "#5b4a3e");
  },
];

/** العمّ: دشداشة ملوّنة وغطاء رأس وشارب، وما يحمله بيده. bounce لحركة المشي. */
function drawUncle(ctx, { seat, x, y, name, crasher, bounce }, held) {
  const color = seatColor(seat);
  const kind = seat % HEADWEAR.length;
  ctx.save();
  ctx.translate(x, y);
  oval(ctx, 0, 18, 15, 5, "rgba(0,0,0,.3)");
  ctx.translate(0, -bounce);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-7, -4);
  ctx.lineTo(7, -4);
  ctx.lineTo(14, 18);
  ctx.quadraticCurveTo(0, 21, -14, 18);
  ctx.closePath();
  ctx.fill();
  box(ctx, [-1, -2, 2, 12], 1, "rgba(255,255,255,.55)");
  oval(ctx, 0, -11, 9.5, 9.5, "#e6b993");
  HEADWEAR[kind](ctx, color);
  oval(ctx, -3.4, -11, 1.4, 1.6, COLORS.ink);
  oval(ctx, 3.4, -11, 1.4, 1.6, COLORS.ink);
  const moustache = kind === 3 ? "#b4b9b6" : "#2a1c12";
  oval(ctx, -3, -6, 4, 2, moustache);
  oval(ctx, 3, -6, 4, 2, moustache);
  if (held) {
    oval(ctx, 16, 3, 11, 11, COLORS.light);
    ctx.drawImage(held, 7, -6, 18, 18);
  }
  ctx.restore();
  label(ctx, name, x, y - 34, {
    size: 13,
    fill: crasher ? COLORS.alarm : COLORS.light,
    outline: "rgba(9,22,16,.85)",
  });
}

/** ما خارج مدى الرؤية يعتم تدريجيًا، وفي انقطاع الكهرباء يكاد يختفي. */
function drawSight(ctx, { x, y, radius, dark, width, height }) {
  const shade = ctx.createRadialGradient(x, y, radius * 0.62, x, y, radius);
  shade.addColorStop(0, "rgba(6,16,12,0)");
  shade.addColorStop(1, dark ? "rgba(6,14,11,.97)" : "rgba(6,16,12,.72)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
}

function drawStick(ctx, { from, to }, scale) {
  ctx.globalAlpha = 0.25;
  oval(ctx, from.x * scale, from.y * scale, 46 * scale, 46 * scale, COLORS.light);
  ctx.globalAlpha = 0.75;
  oval(ctx, to.x * scale, to.y * scale, 20 * scale, 20 * scale, COLORS.light);
  ctx.globalAlpha = 1;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {(place: string) => string} nameOf اسم المحل أو المولّدة باللغة الحالية
 */
export function createScene(canvas, nameOf) {
  const ctx = canvas.getContext("2d");
  const ground = document.createElement("canvas");
  ground.width = WIDTH * GROUND_SCALE;
  ground.height = HEIGHT * GROUND_SCALE;
  let art = {};
  let scale = 1; // بكسلات الشاشة الحقيقية لكل بكسل CSS

  function repaint() {
    const groundContext = ground.getContext("2d");
    groundContext.setTransform(GROUND_SCALE, 0, 0, GROUND_SCALE, 0, 0);
    paintGround(groundContext, art, nameOf);
  }

  function resize() {
    const { width, height } = canvas.parentElement.getBoundingClientRect();
    scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  resize();
  repaint();
  Promise.all(ITEMS.map(async (item) => [item, await loadArt(item)])).then((entries) => {
    art = Object.fromEntries(entries);
    repaint();
  });
  document.fonts.load(`600 19px ${FONT}`).then(repaint, () => {});

  const clampCamera = (value, half, size) =>
    Math.min(Math.max(value, half - MARGIN), Math.max(half - MARGIN, size - half + MARGIN));

  return {
    repaint,
    dispose: () => observer.disconnect(),
    /**
     * @param {object} frame {time, focus:{x,y}, dark, filled, wanted[], people[], sight (0 = بلا حد), stick}
     */
    draw({ time, focus, dark, filled, wanted, people, sight, stick }) {
      const { width, height } = canvas;
      if (!width || !height) return;
      const zoom = Math.max(width, height) / VISIBLE;
      const camera = {
        x: clampCamera(focus.x, width / 2 / zoom, WIDTH),
        y: clampCamera(focus.y, height / 2 / zoom, HEIGHT),
      };
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = COLORS.outside;
      ctx.fillRect(0, 0, width, height);
      ctx.setTransform(zoom, 0, 0, zoom, width / 2 - camera.x * zoom, height / 2 - camera.y * zoom);
      ctx.drawImage(ground, 0, 0, WIDTH, HEIGHT);
      for (const item of ITEMS) {
        const isWanted = wanted.includes(item);
        const pulse = isWanted ? 4 + Math.sin(time / 220) * 1.5 : 3;
        stand(ctx, SHOPS[item].stand, isWanted ? COLORS.wanted : COLORS.stand, pulse);
      }
      drawGenerator(ctx, { dark, name: nameOf("gen"), time });
      const [behind, inFront] = [people.filter(({ y }) => y < POT.y), people.filter(({ y }) => y >= POT.y)];
      const drawPeople = (list) =>
        list.sort((a, b) => a.y - b.y).forEach((person) => drawUncle(ctx, person, art[person.item]));
      drawPeople(behind);
      drawPot(ctx, { filled, time });
      drawPeople(inFront);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (sight) {
        drawSight(ctx, {
          x: width / 2 + (focus.x - camera.x) * zoom,
          y: height / 2 + (focus.y - camera.y) * zoom,
          radius: sight * zoom,
          dark,
          width,
          height,
        });
      }
      if (stick) drawStick(ctx, stick, scale);
    },
  };
}
