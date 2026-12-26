// Use the site's generated HTML and the Shop's pinned axe-core. Intercept every
// request locally so the check neither calls production nor needs credentials.
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { buildSite } from "../site/build.js";
import { createApi } from "../signup/api.js";
import { platformSettings } from "../services/settings.js";

const routes = ["/", "/fr/", "/help/", "/fr/help/", "/pricing", "/fr/pricing/", "/websites", "/fr/websites/", "/services",
  "/fr/services/", "/bookshops/", "/fr/bookshops/", "/retail/", "/fr/retail/", "/report/", "/fr/report/", "/terms/", "/trust/", "/status/"];

export async function publicAccessibility(browser, log = console.log) {
  const out = mkdtempSync(join(tmpdir(), "colophon-accessibility-"));
  const problems = [];
  try {
    const { files } = buildSite({ out: join(out, "site"), api: true });
    const assets = new Set(files);
    const origin = "https://public.example";
    const api = createApi({ signup: {}, settings: platformSettings({}), live: async () => ({ signupOpen: true, servicesShops: true }), openingAvailable: false });
    const plans = (await api({ method: "GET", path: "/api/plans" })).body;
    const page = await browser.newPage();
    try {
      page.on("pageerror", error => problems.push(page.url() + " " + error.message));
      await page.addInitScript({ path: fileURLToPath(new URL("../apps/shop/node_modules/axe-core/axe.min.js", import.meta.url)) });
      await page.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin || route.request().method() !== "GET") return route.abort();
        if (url.pathname === "/api/plans") return route.fulfill({ json: plans });
        const file = url.pathname.endsWith("/") ? url.pathname + "index.html"
          : ["/services", "/pricing", "/websites"].includes(url.pathname) ? "/waitlist" + url.pathname + ".html" : url.pathname;
        if (!assets.has(file)) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ path: join(out, "site/public", file) });
      });
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        for (const path of routes) {
          const response = await page.goto(origin + path);
          if (!response.ok()) throw new Error("Missing public page " + path);
          const ready = path.endsWith("help/") ? "details.article" : path.includes("pricing") ? "#own:not([hidden])" : "main";
          await page.waitForSelector(ready, { timeout: 6000 });
          const issues = await page.evaluate(async () => {
            const report = await window.axe.run(document, {
              runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
            });
            const failures = report.violations.flatMap(rule => rule.nodes.map(node => rule.id + " " + node.target.join(" ")));
            if (document.documentElement.scrollWidth > innerWidth) failures.push("horizontal overflow");
            return failures;
          });
          problems.push(...issues.map(issue => path + " at " + width + "px " + issue));
        }
      }
    } finally {
      await page.close();
    }
    log("Public accessibility checks on " + routes.length + " pages at two widths. Findings " + problems.length + problems.map(problem => "\n    " + problem).join(""));
    return problems;
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}
