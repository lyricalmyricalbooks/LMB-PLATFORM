// The standalone stockroom app, signed in to made-up books with no network (its own practice copy, scripts/phone-shots).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { MARKS, stamp } from "../vanilla.mjs";
import { settle } from "../finder.mjs";

const popups = ({ root }) => [...fs.readFileSync(path.join(root, "index.html"), "utf8").matchAll(/class="overlay" id="m-([\w-]+)"/g)].map((m) => m[1]);
const tabs = ({ root }) => {
  const src = fs.readFileSync(path.join(root, "src/main.js"), "utf8"), from = src.indexOf("const SHELL_TAB_LABELS");
  return [...src.slice(from, src.indexOf("};", from)).matchAll(/['"]?([\w-]+)['"]?\s*:\s*['"`]/g)].map((m) => m[1]);
};

export default {
  name: "stockroom", title: "Colophon stockroom", kindOf: "vanilla", folder: "apps/stockroom", tools: "apps/shop", kit: [], look: { kit: [] }, skip: [], tokens: ["--"],
  papers: { mail: ["apps-script"], print: ["src"] },
  dirs: ["src", "index.html"],
  pages: (one) => [...tabs(one), ...popups(one).map((p) => `pop-up/${p}`)],
  ready: "body",
  night: () => document.documentElement.setAttribute("data-theme", "dark"),
  day: () => document.documentElement.setAttribute("data-theme", "light"),
  async after(page, start) {
    await page.waitForFunction(() => window.__shotsReady === true, null, { timeout: 30000 });
    const [kind, id] = start.page.split("/");
    await page.evaluate(([tab, pop]) => {
      window.switchBook?.("harbour");
      window.switchTab?.(tab);
      if (pop) window.openM?.(pop);
    }, kind === "pop-up" ? ["consignment", id] : [kind, ""]);
    await settle(page, 3000);
  },
  async serve({ root, req }, open) {
    const app = this, ts = req("@typescript/typescript6"), own = (f) => import(pathToFileURL(path.join(root, "node_modules", f)).href);
    const { createServer } = await own("vite/dist/node/index.js");
    const marks = {
      name: "screen-marks", enforce: "pre",
      transform(code, id) {
        const file = path.relative(root, id.split("?")[0]).split(path.sep).join("/");
        return file.startsWith("src/") && file.endsWith(".js") ? { code: stamp(ts, file, code), map: null } : null;
      },
      transformIndexHtml: { order: "pre", handler: (html) => stamp(ts, "index.html", html) },
    };
    const { default: config } = await import(pathToFileURL(path.join(root, "scripts/phone-shots/vite.shots.config.js")).href);
    const server = await createServer({ ...config, configFile: false, plugins: [marks, ...config.plugins], server: { port: 5390, strictPort: false, hmr: false, watch: null } });
    await server.listen();
    const base = new URL("/", server.resolvedUrls.local[0]).href, origin = new URL(base).origin;
    const { chromium } = req("playwright");
    const browser = await chromium.launch(open);
    const ready = { ...app, init: `${MARKS};window.__layers=".overlay,[class*=-overlay],.phone-sheet";`, url: () => base, allow: (u) => u.origin === origin };
    return { load: (f) => server.ssrLoadModule(f), browser, app: ready, close: async () => { await browser.close(); await server.close(); } };
  },
  async starts() {
    const root = process.cwd();
    return [...tabs({ root }).map((page) => ({ page })), ...popups({ root }).map((p) => ({ page: `pop-up/${p}` }))];
  },
};
