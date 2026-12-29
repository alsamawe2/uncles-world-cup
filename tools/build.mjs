/* يبني الموقع كاملًا في www، وهو ما ينشره GitHub Pages ويُحزم في تطبيق أندرويد:
     - كود كل لعبة ملف مستقل يُحمَّل عند فتحها (esbuild)
     - الرئيسية مرسومة مسبقًا داخل index.html مع تنسيقاتها وأيقوناتها
     - قائمة ملفات الأوفلاين وبصمة النسخة في sw.js من الملفات الفعلية
     - privacy.html من نصوص الخصوصية نفسها وحقوق الصور */
import { createHash } from "node:crypto";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { parseFigures } from "../src/content/index.js";
import { art, esc, icon } from "../src/core/html.js";
import { format } from "../src/i18n/format.js";
import { LANGUAGES } from "../src/i18n/index.js";
import { homeMarkup } from "../src/ui/home.js";
import { privacyText } from "../src/ui/privacy-text.js";
import { levelOf } from "../src/ui/progress-rules.js";

const OUT = "www";
const SITE = "https://alsamawe2.github.io/uncles-world-cup/";
const SUPABASE = "elhychzjuquxlcuboxzp.supabase.co";
const PRERENDERED = "ar";
const TARGET = ["chrome105", "safari16", "firefox112"];
/* لا تلزم للعب بلا إنترنت: الموسيقى تُبث، وصور الشخصيات تُحفظ بالتدريج، والبقية للمتاجر والمشاركة */
const NOT_PRECACHED =
  /^(audio|img)\/|^(sw\.js|privacy\.html|unsupported\.html|og\.png|icon-512\.png|icon-maskable-512\.png)$/;

const read = (path) => readFile(path, "utf8");
const sha256 = (data, encoding) => createHash("sha256").update(data).digest(encoding);

/* ===== الرسوم ===== */

/** كل ملفات SVG في مجلد كعناصر symbol: معرّفها البادئة واسم الملف. */
async function symbols(folder, prefix) {
  const files = (await readdir(folder)).filter((name) => name.endsWith(".svg")).sort();
  const markup = await Promise.all(
    files.map(async (name) => {
      const [, viewBox, body] = (await read(join(folder, name))).match(
        /<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>/,
      );
      const id = `${prefix}-${basename(name, ".svg")}`;
      return `<symbol id="${id}" viewBox="${viewBox}">${body.replace(/\s*\n\s*/g, "")}</symbol>`;
    }),
  );
  return markup.join("");
}

/** import symbols from "sprite:cards" ← رسوم src/art/cards. */
const spritePlugin = {
  name: "sprite",
  setup({ onResolve, onLoad }) {
    onResolve({ filter: /^sprite:/ }, ({ path }) => ({ path: path.slice(7), namespace: "sprite" }));
    onLoad({ filter: /.*/, namespace: "sprite" }, async ({ path }) => ({
      contents: await symbols(`src/art/${path}`, "a"),
      loader: "text",
    }));
  },
};

/* ===== الكود والتنسيقات ===== */

const shared = {
  bundle: true,
  minify: true,
  charset: "utf8", // بدونها يصير كل حرف عربي \uXXXX ويتضاعف الحجم
  target: TARGET,
  legalComments: "none",
  logLevel: "warning",
};

async function bundleStyles(path) {
  const { outputFiles } = await build({
    ...shared,
    entryPoints: [path],
    external: ["fonts/*"],
    write: false,
  });
  return outputFiles[0].text.trim();
}

async function bundleScript(path, define = {}) {
  const { outputFiles } = await build({
    ...shared,
    entryPoints: [path],
    format: "iife",
    define,
    write: false,
  });
  return outputFiles[0].text.trim();
}

/** @returns {{main: string, preload: string[]}} الملف الرئيسي، وما يحتاجه معه من البداية */
async function bundleApp(define) {
  const { metafile } = await build({
    ...shared,
    entryPoints: ["src/main.js"],
    outdir: `${OUT}/assets`,
    entryNames: "[name]-[hash]",
    chunkNames: "[name]-[hash]",
    format: "esm",
    splitting: true,
    metafile: true,
    loader: { ".txt": "text" },
    plugins: [spritePlugin],
    define,
  });
  const { outputs } = metafile;
  const paths = Object.keys(outputs);
  const main = paths.find((path) => outputs[path].entryPoint === "src/main.js");
  const strings = paths.find((path) => outputs[path].entryPoint === `src/i18n/${PRERENDERED}.json`);
  const needed = new Set([main, strings]);
  for (const path of needed) {
    for (const { path: next, kind } of outputs[path].imports)
      if (kind === "import-statement") needed.add(next);
  }
  needed.delete(main);
  const local = (path) => path.slice(OUT.length + 1);
  return { main: local(main), preload: [...needed].map(local) };
}

/* ===== الصفحات ===== */

/** يملأ {{name}} و {{name arg}}. أي اسم غير معروف خطأ. */
const fill = (template, values) =>
  template.replace(/\{\{(\w+)(?: ([\w-]+))?\}\}/g, (match, name, arg) => {
    if (!(name in values)) throw new Error(`Unknown placeholder ${match}`);
    return typeof values[name] === "function" ? values[name](arg) : values[name];
  });

const squeeze = (html) => html.replace(/\n\s*/g, "\n").replace(/\n+/g, "\n");

const translator = async (lang) => {
  const strings = JSON.parse(await read(`src/i18n/${lang}.json`));
  const plurals = new Intl.PluralRules(lang);
  return (key, vars) => {
    if (!(key in strings)) throw new Error(`Missing text ${key}`);
    return format(strings[key], vars, plurals);
  };
};

/** النصوص الثابتة في القالب: data-t للنص و data-t-label للوصف. */
const fillTexts = (html, t) =>
  html
    .replace(/data-t-label="([^"]+)"/g, (match, key) => `${match} aria-label="${esc(t(key))}"`)
    .replace(/(data-t="([^"]+)"[^>]*>)(?=<)/g, (match, open, key) => open + esc(t(key)));

const policy = (bootHash) =>
  Object.entries({
    "default-src": "'self'",
    "script-src": `'self' 'sha256-${bootHash}'`,
    "style-src": "'self' 'unsafe-inline'",
    "img-src": `'self' data: blob: https://${SUPABASE} ${[3, 4, 5, 6].map((n) => `https://lh${n}.googleusercontent.com`).join(" ")}`,
    "media-src": "'self' data: blob:",
    "connect-src": `'self' https://${SUPABASE} wss://${SUPABASE} https://0.peerjs.com wss://0.peerjs.com`,
    "object-src": "'none'",
    "base-uri": "'none'",
    "form-action": "'none'",
  })
    .map(([name, value]) => `${name} ${value}`)
    .join("; ");

async function writeIndex({ main, preload }) {
  const t = await translator(PRERENDERED);
  const boot = await bundleScript("src/boot.js");
  const page = fill(fillTexts(await read("src/index.html"), t), {
    csp: policy(sha256(boot, "base64")),
    site: SITE,
    preload: preload.map((path) => `<link rel="modulepreload" href="${path}">`).join("\n"),
    boot: `<script>${boot}</script>`,
    styles: `<style>${await bundleStyles("src/styles/app.css")}</style>`,
    main,
    sprite: (await symbols("src/icons", "i")) + (await symbols("src/art/home", "a")),
    icon,
    art,
    home: homeMarkup({ t, language: PRERENDERED, level: levelOf(0) }),
  });
  await writeFile(`${OUT}/index.html`, squeeze(page));
}

async function writePrivacy() {
  const sections = await Promise.all(
    Object.entries(LANGUAGES).map(async ([lang, { dir }]) => {
      const t = await translator(lang);
      return `<article lang="${lang}" dir="${dir}"><h1>${esc(t("priv.h"))}: ${esc(t("title"))}</h1>
        ${privacyText(t)}<p>${esc(t("priv.music"))}</p></article>`;
    }),
  );
  const credits = parseFigures(await read("src/content/figures.txt")).map(
    ({ names, author, license }) => `<li>${esc(names.en)}: ${esc(author)} (${esc(license)})</li>`,
  );
  const page = fill(await read("src/privacy.html"), {
    styles: `<style>${await bundleStyles("src/styles/privacy.css")}</style>`,
    sections: sections.join("\n"),
    credits: credits.join("\n"),
  });
  await writeFile(`${OUT}/privacy.html`, squeeze(page));
}

/** البصمة من محتوى الملفات، فلا يُطلب من المستخدم تحديث إلا إن تغيّر شيء فعلًا. */
async function writeServiceWorker() {
  const entries = await readdir(OUT, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(OUT.length + 1))
    .filter((path) => !NOT_PRECACHED.test(path))
    .sort();
  const hash = createHash("sha256");
  for (const path of files) hash.update(path).update(await readFile(join(OUT, path)));
  const id = hash.digest("hex").slice(0, 8);
  const worker = await bundleScript("src/sw.js", {
    __BUILD__: JSON.stringify(id),
    __FILES__: JSON.stringify(files),
  });
  await writeFile(`${OUT}/sw.js`, worker);
  return { id, count: files.length };
}

export async function buildSite() {
  const { version } = JSON.parse(await read("package.json"));
  await rm(OUT, { recursive: true, force: true });
  await mkdir(`${OUT}/assets`, { recursive: true });
  await cp("public", OUT, { recursive: true });
  const screens = await bundleStyles("src/styles/screens.css");
  const screensPath = `assets/screens-${sha256(screens, "hex").slice(0, 8).toUpperCase()}.css`;
  await writeFile(join(OUT, screensPath), screens);
  const app = await bundleApp({
    __VERSION__: JSON.stringify(version),
    __SCREEN_STYLES__: JSON.stringify(screensPath),
  });
  await Promise.all([writeIndex(app), writePrivacy()]);
  return { version, ...(await writeServiceWorker()) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { version, id, count } = await buildSite();
  console.log(`${OUT}: version ${version}, build ${id}, ${count} offline files`);
}
