// The control room, on the walkthrough's pretend platform.
import fs from "node:fs";
import path from "node:path";
import { LOOK, serveWalkthrough } from "../platform.mjs";

const pages = ({ root }) => [...new Set([...fs.readFileSync(path.join(root, "control-room/index.html"), "utf8").matchAll(/href="#([\w-]+)"/g)].map((m) => m[1]))].filter((p) => p !== "rp-main");

export default {
  name: "control-room", title: "Colophon control room", ...LOOK,
  papers: { mail: ["control-room"] },
  dirs: ["control-room"],
  skipFiles: ["control-room/letterWorldFakes.js"],
  look: { kit: [] },
  pages,
  ready: "#room h1:visible, #room h2:visible",
  serve(one, open) { return serveWalkthrough(this, one, open); },
  address: (s) => `control/${s.query ? `?${s.query}` : ""}#${s.page}`,
  night: () => { for (const e of document.querySelectorAll("[data-rp-appearance]")) e.setAttribute("data-rp-appearance", "dark"); },
  day: () => { for (const e of document.querySelectorAll("[data-rp-appearance]")) e.setAttribute("data-rp-appearance", "light"); },
  async starts() {
    return [...pages({ root: process.cwd() }).map((page) => ({ page })), { page: "today", query: "signin=ask", shallow: true }];
  },
};
