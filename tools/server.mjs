/* خادم محلي لمجلد www:
     npm run dev        يبني، ويعيد البناء مع كل حفظ، على http://localhost:5173
   ويستعمله أيضًا اختبار المتصفح (tests/e2e). */
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".webm": "audio/webm",
  ".webmanifest": "application/manifest+json",
};

/**
 * @param {string} root
 * @param {{port?: number, patch?: (path: string, body: Buffer) => Buffer|string}=} options patch يعدّل ملفًا قبل إرساله
 * @returns {Promise<{url: string, close: function}>}
 */
export async function serve(root, { port = 0, patch = (path, body) => body } = {}) {
  const base = resolve(root);
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    const path = decodeURIComponent(pathname).replace(/\/$/, "/index.html").slice(1);
    const file = resolve(join(base, path));
    try {
      if (!file.startsWith(base + sep)) throw new Error("outside root");
      const body = patch(path, await readFile(file));
      response.writeHead(200, {
        "content-type": TYPES[extname(file)] ?? "application/octet-stream",
        "cache-control": "no-store",
      });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((ready) => server.listen(port, "127.0.0.1", ready));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

async function dev() {
  const { buildSite } = await import("./build.mjs");
  const rebuild = () => buildSite().then(({ id }) => console.log(`built ${id}`), console.error);
  await rebuild();
  const { url } = await serve("www", { port: 5173 });
  console.log(url);
  let timer = 0;
  for (const folder of ["src", "public"]) {
    watch(folder, { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(rebuild, 80);
    });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await dev();
