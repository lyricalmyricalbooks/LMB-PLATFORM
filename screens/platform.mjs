// What the platform's own plain pages share: served by the walkthrough (pretend data, made-up people), with the screen
// finder's marks put in as each file is sent. The files on disk are never changed.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { MARKS, stamp } from "./vanilla.mjs";

export const LOOK = { kindOf: "vanilla", folder: ".", tools: "apps/shop", clock: "real", kit: [], look: { kit: [] }, skip: [], tokens: ["--rp-", "--cp-"] };

/** Where each address comes from on disk, as the walkthrough serves it. */
const fileOf = (mounts, pathname) => {
  if (pathname === "/account/billing") return "accounts/billing.html";
  const mount = Object.keys(mounts).find((m) => pathname.startsWith(m));
  if (!mount) return "";
  const rest = pathname.slice(mount.length) || "index.html";
  return `${mounts[mount]}/${/\.\w+$/.test(rest) ? rest : path.posix.join(rest, "index.html")}`;
};

export async function serveWalkthrough(app, { root, req }, open) {
  const from = (f) => import(pathToFileURL(path.join(root, f)).href);
  const { startWalkthrough, MOUNTS } = await from("walkthrough/server.js");
  const ts = req("@typescript/typescript6");
  const walk = await startWalkthrough({ sweepEveryMs: 200 });
  const origin = new URL(walk.url).origin, base = `${origin}/`;
  const { chromium } = req("playwright");
  const browser = await chromium.launch(open);
  const serveThrough = async (route) => {
    const url = new URL(route.request().url()), type = route.request().resourceType();
    const file = fileOf(MOUNTS, url.pathname);
    if (!file || route.request().method() !== "GET" || !["document", "script"].includes(type)) return route.continue();
    const res = await route.fetch({ maxRedirects: 0 });
    if (res.status() !== 200) return route.fulfill({ response: res });
    await route.fulfill({ response: res, body: stamp(ts, file, await res.text()) });
  };
  const ready = { ...app, init: MARKS, serveThrough, url: (s) => `${base}${app.address(s)}`, allow: (u) => u.origin === origin };
  return { load: from, browser, app: ready, close: async () => { await browser.close(); await walk.close(); } };
}
