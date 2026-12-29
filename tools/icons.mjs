/* يرسم أيقونات الموقع والتطبيق وصورة المشاركة من رسوم src/art، والناتج محفوظ في المستودع.
   يُشغَّل بعد تغيير الكأس أو ألوان الهوية: npm run icons */
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const FELT = "#0e4632";
const PAPER = "#fbfcfa";
const RED = "#c2322f";
const RES = "android/app/src/main/res/drawable";

const cup = await readFile("src/art/home/cup.svg", "utf8");
const cupPaths = [...cup.matchAll(/<path ([^>]+)\/>/g)].map(([, attributes]) =>
  Object.fromEntries([...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value])),
);

/* ===== الأيقونة: ورقتان فوق اللباد، وعلى الأمامية كأس بشارب =====
   الإحداثيات من المركز، وأبعد نقطة عنه 210 */
const roundedCard = (x, y) =>
  `M${x + 26} ${y}h174a26 26 0 0 1 26 26v260a26 26 0 0 1-26 26h-174a26 26 0 0 1-26-26v-260a26 26 0 0 1 26-26z`;
const card = { d: roundedCard(-113, -156), fill: PAPER };
const shadow = { d: roundedCard(-110, -147), fill: "#000000", "fill-opacity": 0.2 };
const EMBLEM = [
  { x: 40, y: 6, rotate: 14, shapes: [shadow, { ...card, fill: RED }] },
  { x: -24, y: 0, rotate: -8, shapes: [shadow, card] },
  { x: -24, y: 0, rotate: -8, scale: 3.2, pivot: -32, shapes: cupPaths },
];

/* الأيقونات الصغيرة: الكأس وحده */
const CUP_ALONE = [
  {
    pivot: -32,
    shapes: cupPaths.map((path) =>
      Object.fromEntries(
        Object.entries(path).map(([name, value]) => [
          name,
          { "#17251f": PAPER, "#fff": FELT }[value] ?? value,
        ]),
      ),
    ),
  },
];

/* ===== SVG ===== */

const svgPath = (shape) =>
  `<path ${Object.entries(shape)
    .map(([name, value]) => `${name}="${value}"`)
    .join(" ")}/>`;
const svgGroup = ({ x = 0, y = 0, rotate = 0, scale = 1, pivot = 0, shapes }) =>
  `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale}) translate(${pivot} ${pivot})">${shapes.map(svgPath).join("")}</g>`;

/** background: لون الخلفية، radius: استدارة زواياها، scale: حجم الرسمة فيها. */
const svg = (groups, { size = 512, scale = 1, radius = 0, background = FELT }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="${background}"/><g transform="translate(${size / 2} ${size / 2}) scale(${scale})">${groups.map(svgGroup).join("")}</g></svg>`;

/* ===== رسم أندرويد المتّجه ===== */

const VECTOR_NAMES = {
  d: "pathData",
  fill: "fillColor",
  "fill-opacity": "fillAlpha",
  "fill-rule": "fillType",
  stroke: "strokeColor",
  "stroke-width": "strokeWidth",
  "stroke-linecap": "strokeLineCap",
  "stroke-linejoin": "strokeLineJoin",
};
const vectorPath = (shape) =>
  `<path ${Object.entries(shape)
    .filter(([, value]) => value !== "none")
    .map(([name, value]) => `android:${VECTOR_NAMES[name]}="${value === "evenodd" ? "evenOdd" : value}"`)
    .join(" ")} />`;
const vectorGroup = ({ x = 0, y = 0, rotate = 0, scale = 1, pivot = 0, shapes }) =>
  `<group android:translateX="${x}" android:translateY="${y}" android:rotation="${rotate}" android:scaleX="${scale}" android:scaleY="${scale}">
            <group android:translateX="${pivot}" android:translateY="${pivot}">
                ${shapes.map(vectorPath).join("\n                ")}
            </group>
        </group>`;

/* المساحة 108، ولا يضمن النظام إلا ظهور دائرة قطرها 66 في وسطها */
const vector = (groups, scale) => `<?xml version="1.0" encoding="utf-8"?>
<!-- من tools/icons.mjs: لا يُعدَّل باليد -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group android:translateX="54" android:translateY="54" android:scaleX="${scale}" android:scaleY="${scale}">
        ${groups.map(vectorGroup).join("\n        ")}
    </group>
</vector>
`;

/* الأيقونة أحادية اللون: النظام يلوّنها، فالشارب ثقب في جسم الكأس */
const [handles, body, ...others] = cupPaths;
const moustache = others.pop();
const MONOCHROME = [
  {
    pivot: -32,
    shapes: [handles, { ...body, d: `${body.d}${moustache.d}`, "fill-rule": "evenodd" }, ...others],
  },
];

/* ===== صورة المشاركة ===== */

const dataUrl = async (path, type) => `data:${type};base64,${(await readFile(path)).toString("base64")}`;
const artImage = async (name) =>
  `<img src="${await dataUrl(`src/art/home/${name}.svg`, "image/svg+xml")}" alt="">`;
const FAN = ["quiz", "dom", "mafia", "tar", "azm"];

async function shareImage() {
  const [title, text, pattern] = await Promise.all([
    dataUrl("public/fonts/lalezar-arabic.woff2", "font/woff2"),
    dataUrl("public/fonts/rubik-arabic.woff2", "font/woff2"),
    readFile("src/styles/base/base.css", "utf8").then(
      (css) => css.match(/url\("data:image\/svg\+xml,[^"]+"\)/)[0],
    ),
  ]);
  const cards = await Promise.all(FAN.map(artImage));
  return `<!doctype html><html dir="rtl" lang="ar"><style>
    @font-face { font-family: Lalezar; src: url(${title}) }
    @font-face { font-family: Rubik; src: url(${text}); font-weight: 300 900 }
    * { box-sizing: border-box; margin: 0 }
    body { position: relative; width: 1200px; height: 630px; overflow: hidden; color: #fff; background: ${FELT}; text-align: center }
    body::before { content: ""; position: absolute; inset: 0; background: ${pattern}; opacity: .07 }
    h1 { position: relative; padding-top: 58px; font: 400 128px/1.25 Lalezar }
    p { position: relative; font: 500 40px/1.5 Rubik; color: #b4d3c5 }
    div { position: absolute; inset: auto 0 -78px; display: flex; justify-content: center }
    span { display: grid; place-items: center; width: 216px; height: 330px; margin: 0 -12px; padding-bottom: 60px; border-radius: 24px; background: ${PAPER}; box-shadow: 0 10px 34px rgb(0 0 0 / .4) }
    ${FAN.map((_, i) => `span:nth-child(${i + 1}) { rotate: ${(2 - i) * 7}deg; translate: 0 ${[40, 10, 0, 10, 40][i]}px }`).join(" ")}
    img { width: 140px; height: 140px }
  </style><h1>كأس العالم للعمام</h1><p>ألعاب للجمعات والعزايم: على جهاز واحد أو كل واحد من موبايله</p>
  <div>${cards.map((image) => `<span>${image}</span>`).join("")}</div></html>`;
}

/* ===== الحفظ ===== */

const full = (scale) => svg(EMBLEM, { scale });
const rounded = svg(EMBLEM, { scale: 1.12, radius: 116 });

await writeFile("public/favicon.svg", svg(CUP_ALONE, { size: 64, scale: 0.78, radius: 14 }));
await writeFile(`${RES}/ic_launcher_foreground.xml`, vector(EMBLEM, 0.15));
await writeFile(`${RES}/ic_launcher_monochrome.xml`, vector(MONOCHROME, 0.8));

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
async function shoot(path, markup, width, height = width) {
  await page.setViewportSize({ width, height });
  await page.setContent(markup);
  await page.evaluate("document.fonts.ready");
  await page.screenshot({ path, omitBackground: true });
}
const image = (markup) => `<style>body { margin: 0 } svg { display: block; width: 100vw }</style>${markup}`;
await shoot("public/icon-192.png", image(rounded), 192);
await shoot("public/icon-512.png", image(rounded), 512);
await shoot("public/icon-maskable-512.png", image(full(0.97)), 512);
await shoot("public/apple-touch-icon.png", image(full(1.12)), 180);
await shoot("public/og.png", await shareImage(), 1200, 630);
await browser.close();
