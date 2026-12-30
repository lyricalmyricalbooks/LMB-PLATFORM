import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PAGE_FOLDERS } from "./sync.mjs";

// A redesign changes text sizes and spacing in adminThemes.css. A size typed into a style sheet would stay behind.
const root = fileURLToPath(new URL("../..", import.meta.url));
const sheets = ["apps/shop/src/app/admin", "control-room", "join", "shared/admin-look", ...PAGE_FOLDERS].flatMap((folder) =>
  readdirSync(root + folder, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => /\.(css|html)$/.test(f) && !f.includes("node_modules") && !/(^|\/)look\//.test(f)).map((f) => `${folder}/${f}`));   // look/ folders are copies, checked at their source

/** A sheet's declarations on screen: no comments, no printed pages. In a web page, only its <style> blocks. */
function screenCss(sheet) {
  let css = readFileSync(root + sheet, "utf8");
  if (sheet.endsWith(".html")) css = [...css.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
  css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (let at; (at = css.search(/@(media print|page)\b/)) >= 0;) {
    let end = css.indexOf("{", at) + 1;
    for (let depth = 1; depth && end < css.length; end++) depth += css[end] === "{" ? 1 : css[end] === "}" ? -1 : 0;
    css = css.slice(0, at) + css.slice(end);
  }
  return css;
}

// A name (with its fallback) or a calc offset is not a typed size.
const bare = (value) => value.replace(/var\((?:[^()]|\([^()]*\))*\)/g, "x").replace(/calc\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, "x");
const declarations = (css, properties) => [...css.matchAll(new RegExp(`(?<![\\w-])(?:${properties})\\s*:\\s*([^;{}]+)`, "g"))];
const typedIn = (properties, typed) => sheets.flatMap((sheet) =>
  declarations(screenCss(sheet), properties).filter(([, value]) => typed(bare(value))).map(([rule]) => `${sheet}: ${rule.trim()}`));

test("admin style sheets read text sizes from the shared scale", () => {
  // Left typed: under 9px (drawn marks), over 36px (big figures), the fluid middle of a clamp, and the phones' no-zoom guard.
  const typed = typedIn("font|font-size", (value) =>
    [...value.replace("max(16px, 1rem)", "").replace(/[\d.]+(px|rem)\s*\+\s*[\d.]+vw|[\d.]+vw\s*\+\s*[\d.]+(px|rem)/g, "").replace(/\/\s*[\d.]+(px|rem)/g, "").matchAll(/(?<![\w.-])([\d.]*\d)(px|rem)/g)]
      .some(([, n, unit]) => { const px = n * (unit === "rem" ? 16 : 1); return px >= 9 && px <= 36; }));
  assert.deepEqual(typed, [], "use a var(--rp-type-…) size from adminThemes.css");
});

test("admin style sheets read gaps and padding from the shared steps", () => {
  // Left typed: 1px nudges and layout space over 32px.
  const typed = typedIn("gap|row-gap|column-gap|padding(?:-[a-z]+)*", (value) =>
    [...value.matchAll(/(?<![\w.-])([\d.]*\d)px/g)].some(([, n]) => n > 1 && n <= 32));
  assert.deepEqual(typed, [], "use a var(--rp-gap-…) step from adminThemes.css");
});

test("every size and spacing name a style sheet reads is one that exists", () => {
  const known = [...readFileSync(root + "shared/admin-look/adminThemes.css", "utf8").matchAll(/(--rp-(?:type|gap)-[a-z0-9]+)\s*:/g)].map((m) => m[1]);
  const unknown = sheets.flatMap((sheet) => [...screenCss(sheet).matchAll(/var\((--rp-(?:type|gap)-[a-z0-9]+)/g)].filter((m) => !known.includes(m[1])).map((m) => `${sheet}: ${m[1]}`));
  assert.deepEqual(unknown, []);
});
