// Plain JavaScript pages have no development build to say where each piece was written, so the same reading of the code
// that makes the list also marks each pop-up, menu and fold with its file and line as the page is served. The list and
// the screen finder can't disagree: they come from one place.
import fs from "node:fs";
import path from "node:path";

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === "samples") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
};
// Dialogs, folds, anything with a pop-up or menu role, and boxes the app's own styles make into pop-ups ("overlay").
const TAG = /<(dialog|details|[a-z][\w-]*(?=[^<>]*(?:\brole=\\?["'](?:dialog|alertdialog|menu)\\?["']|\bclass=\\?["'](?:[\w -]*[ -])?(?:overlay|phone-sheet)(?=[ "'\\]))))\b/g;
const BOXED = /(^|[ -])(overlay|phone-sheet)( |$)/;
const MADE = /^(el|make|h|document\.createElement)$/;
const ASKS = /^(askYes|ask|askFor|confirmDialog|promptDialog)$/;
const kindOf = (tag, role) => (tag === "details" ? "fold" : role === "menu" ? "menu" : "popup");
const short = (s) => String(s).replace(/\$\{[^}]*\}/g, "*").replace(/\s+/g, " ").trim().slice(0, 60);

/** Everything in one file worth marking: where to put the mark, what kind it is, and the function that draws it. */
function read(ts, file, text) {
  const out = [];
  if (file.endsWith(".html")) {
    for (const m of text.matchAll(TAG)) {
      const rest = text.slice(m.index, text.indexOf(">", m.index));
      // The box and title bar inside an "overlay" pop-up are parts of it, not pop-ups of their own.
      if (/\bclass="modal[ "-]/.test(rest)) continue;
      out.push({ at: m.index, insert: m.index + m[0].length, tag: m[1], comp: "page", kind: kindOf(m[1], /role=["'](\w+)/.exec(rest)?.[1]), title: /\bid="([^"]+)"/.exec(rest)?.[1] || /\bclass="([^"]+)"/.exec(rest)?.[1] || "" });
    }
    return out;
  }
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const propOf = (obj, name) => obj && ts.isObjectLiteralExpression(obj) ? obj.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf).replace(/["']/g, "") === name)?.initializer : null;
  const said = (node) => (!node ? "" : ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ? node.text : ts.isTemplateExpression(node) ? node.head.text + node.templateSpans.map((s) => "*" + s.literal.text).join("")
    // t("English", "Français")
    : ts.isCallExpression(node) && node.arguments[0] ? said(node.arguments[0]) : ts.isConditionalExpression(node) ? said(node.whenTrue) : "");
  const visit = (node, comp) => {
    if (ts.isFunctionDeclaration(node) && node.name) comp = node.name.text;
    else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) comp = node.name.text;
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText(sf), [first, second] = node.arguments;
      if (MADE.test(name) && first && ts.isStringLiteral(first)) {
        const role = said(propOf(second, "role"));
        if (/^(dialog|details)$/.test(first.text) || /^(dialog|alertdialog|menu)$/.test(role))
          out.push({ at: node.getStart(sf), wrap: node.end, tag: first.text, comp, kind: kindOf(first.text, role), title: said(propOf(second, "ariaLabel")) || said(propOf(second, "id")) || said(propOf(second, "className")) });
      }
      if (ASKS.test(name) && first) {
        const title = said(propOf(first, "title")) || said(first);
        // ask("test") and the like are program words, not a question somebody reads.
        if (/\S \S/.test(title)) out.push({ at: node.getStart(sf), tag: "ask", comp, kind: "ask", title });
      }
    }
    // box.className = "something-overlay": a pop-up put together in code.
    if (ts.isExpressionStatement(node) && ts.isBinaryExpression(node.expression) && ts.isPropertyAccessExpression(node.expression.left) && node.expression.left.name.text === "className" && ts.isStringLiteral(node.expression.right) && BOXED.test(node.expression.right.text))
      out.push({ at: node.getStart(sf), after: node.expression.end, target: node.expression.left.expression.getText(sf), tag: "div", comp, kind: "popup", title: node.expression.right.text });
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const start = node.getStart(sf), raw = text.slice(start, node.end);
      for (const m of raw.matchAll(TAG)) {
        const rest = raw.slice(m.index, raw.indexOf(">", m.index) + 1 || undefined);
        out.push({ at: start + m.index, insert: start + m.index + m[0].length, quote: raw.startsWith('"') ? "'" : '"', tag: m[1], comp, kind: kindOf(m[1], /role=\\?["'](\w+)/.exec(rest)?.[1]), title: /\b(?:id|class)=\\?["']([^"'\\$]+)/.exec(rest)?.[1] || "" });
      }
    }
    ts.forEachChild(node, (c) => visit(c, comp));
  };
  visit(sf, "");
  return out;
}

const siteAt = (file, text, at) => { const before = text.slice(0, at).split("\n"); return `${file}:${before.length}:${before.at(-1).length + 1}`; };

/** The text of a file with its marks in. Lines stay where they were. */
export function stamp(ts, file, text) {
  let out = text;
  // From the end, so earlier places don't move.
  const found = read(ts, file, text).filter((f) => f.insert || f.wrap || f.after).sort((a, b) => b.at - a.at);
  const edits = [];
  for (const f of found) {
    const site = siteAt(file, text, f.at);
    if (f.after) edits.push([f.after, `, window.__scrAt?.(${JSON.stringify(site)},${f.target})`]);
    else if (f.wrap) edits.push([f.wrap, `)`], [f.at, `window.__scrAt(${JSON.stringify(site)},`]);
    else edits.push([f.insert, ` data-scr-at=${f.quote || '"'}${site}${f.quote || '"'}`]);
  }
  for (const [at, add] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, at) + add + out.slice(at);
  return out;
}

/** The same shape as code-list.mjs gives for React apps. */
export function vanillaList({ ts, root, dirs, skip = [] }) {
  const items = new Map(), sites = {};
  const files = dirs.flatMap((d) => (fs.statSync(path.join(root, d)).isDirectory() ? walk(path.join(root, d)) : [path.join(root, d)]))
    .filter((f) => /\.(js|html)$/.test(f) && !/\.test\.js$/.test(f)).map((f) => path.relative(root, f).split(path.sep).join("/")).filter((f) => !skip.some((s) => f.startsWith(s))).sort();
  for (const file of files) {
    const text = fs.readFileSync(path.join(root, file), "utf8"), counts = {};
    // The one question box itself is a shared part; each question asked with it is listed where it is asked.
    const shared = file.endsWith("look/ask.js");
    for (const f of read(ts, file, text)) {
      const base = `${file}#${f.comp || "file"}/${f.tag}${f.title ? `[${short(f.title)}]` : ""}`, n = (counts[base] = (counts[base] || 0) + 1), id = n > 1 ? `${base}~${n}` : base;
      if (!shared) items.set(id, { id, kind: f.kind, file, name: short(f.title) || f.comp || file, in: f.comp || "", ...(f.kind === "ask" ? { titles: [short(f.title)], loose: true } : {}) });
      if (f.kind !== "ask") sites[siteAt(file, text, f.at)] = [id, `${file}#${f.comp || "file"}`];
    }
  }
  return { items: [...items.values()], sites, files, stray: [] };
}

/** Runs in the page before its own code: keeps the marks, and notes what listens for a press. */
export const MARKS = `
window.__scrAt = (site, el) => { try { el.setAttribute("data-scr-at", site); } catch {} return el; };
{ const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, opts) { if (type === "click" && this instanceof Element && this !== document.body && this !== document.documentElement) this.setAttribute("data-scr-click", ""); return add.call(this, type, fn, opts); }; }
`;
