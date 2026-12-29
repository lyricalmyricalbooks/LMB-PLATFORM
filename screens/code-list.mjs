// The full list, read from the code: every pop-up, menu, fold, question box and view a React app can draw.
// Each one is named by where it is written (file, component, title), never by line number, so the name survives edits.
import fs from "node:fs";
import path from "node:path";

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
};
const isTest = (f) => /\.(test|spec|bench)\.[jt]sx?$/.test(f);

/** Words of a title as written: a plain string, a template (its gaps become *), or both sides of a choice. */
function words(ts, node, sf) {
  if (!node) return [];
  if (ts.isJsxExpression(node)) return words(ts, node.expression, sf);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isTemplateExpression(node)) return [node.head.text + node.templateSpans.map((s) => "*" + s.literal.text).join("")];
  if (ts.isConditionalExpression(node)) return [...words(ts, node.whenTrue, sf), ...words(ts, node.whenFalse, sf)];
  if (ts.isParenthesizedExpression(node)) return words(ts, node.expression, sf);
  if (ts.isBinaryExpression(node)) return [...words(ts, node.left, sf), ...words(ts, node.right, sf)];
  return ["*"];
}
const slug = (s) => s.replace(/\s+/g, " ").trim().slice(0, 60);

/**
 * @param ts      the TypeScript library with a JavaScript interface (typescript6 in our apps)
 * @param root    folder the names are relative to
 * @param dirs    folders under root to read
 * @param look    { popups, menus, folds: tag names; kit: files that only define shared parts; skip: files to leave out }
 */
export function codeList({ ts, root, dirs, look }) {
  const popups = new Set(look.popups), menus = new Set(look.menus), folds = new Set(["details", ...(look.folds || [])]);
  const items = new Map(), sites = {}, kit = new Set(look.kit || []), stray = [];
  const files = dirs.flatMap((d) => (fs.statSync(path.join(root, d)).isDirectory() ? walk(path.join(root, d)) : [path.join(root, d)]))
    .filter((f) => /\.[jt]sx$/.test(f) && !isTest(f)).map((f) => path.relative(root, f).split(path.sep).join("/")).filter((f) => !(look.skip || []).some((s) => f.startsWith(s))).sort();
  for (const file of files) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const inKit = kit.has(file), counts = {};
    const name = (kind, comp, tag, title) => {
      const base = `${file}#${comp}${tag ? `/${tag}` : ""}${title ? `[${slug(title)}]` : ""}`;
      const n = (counts[base] = (counts[base] || 0) + 1);
      return n > 1 ? `${base}~${n}` : base;
    };
    const visit = (node, comp) => {
      // A component is a function with a capital letter, or a variable holding one (memo and forwardRef included).
      if (ts.isFunctionDeclaration(node) && node.name && /^[A-Z]/.test(node.name.text)) comp = node.name.text;
      else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && /^[A-Z]/.test(node.name.text) && node.initializer
        && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer) || ts.isCallExpression(node.initializer))) comp = node.name.text;
      if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) {
        const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
        const tag = opening ? opening.tagName.getText(sf) : "";
        const attr = (n) => opening?.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === n)?.initializer;
        const role = words(ts, attr("role"), sf)[0];
        const kind = popups.has(tag) || role === "dialog" || role === "alertdialog" ? "popup" : menus.has(tag) || role === "menu" ? "menu"
          : folds.has(tag) && (tag === "details" || opening?.attributes.properties.some((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === "collapsible")) ? "fold" : "";
        const titles = [...words(ts, attr("title"), sf), ...(attr("title") ? [] : words(ts, attr("label") || attr("aria-label"), sf))];
        const title = kind ? titles.filter((t) => t !== "*").join(" or ") : "";
        const id = name(kind, comp || "file", tag || "fragment", title);
        const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        sites[`${file}:${line + 1}:${character + 1}`] = [id, `${file}#${comp || "file"}`];
        if (!inKit && comp && !items.has(`${file}#${comp}`)) items.set(`${file}#${comp}`, { id: `${file}#${comp}`, kind: "view", file, name: comp });
        if (kind && !inKit) items.set(id, { id, kind, file, name: title || comp || file, in: comp || "" });
      }
      // Questions asked from code: ask({ title, message }) or prompt({ title, label }).
      if (!inKit && ts.isCallExpression(node) && node.arguments[0] && ts.isObjectLiteralExpression(node.arguments[0]) && /^(ask|confirm|prompt|askFor|askConfirm|askPrompt|confirmDialog|promptDialog)/i.test(node.expression.getText(sf))) {
        const get = (n) => node.arguments[0].properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === n)?.initializer;
        if (get("title") && (get("message") || get("label"))) {
          const t = words(ts, get("title"), sf);
          const id = name("ask", comp || "file", "ask", t.join(" or "));
          items.set(id, { id, kind: "ask", file, name: t.join(" or "), titles: t, in: comp || "" });
        }
      }
      // The browser's own grey boxes can't be styled, and a layer put straight on the page is invisible to this list.
      if (!inKit && ts.isCallExpression(node) && /^(createPortal|ReactDOM\.createPortal)$/.test(node.expression.getText(sf))) stray.push({ file, comp: comp || "file" });
      ts.forEachChild(node, (c) => visit(c, comp));
    };
    visit(sf, "");
  }
  return { items: [...items.values()], sites, files, stray };
}

/** What the code sends or prints: one line per email subject, and every file that makes a printed page. */
export function papers({ root, mail = [], print = [] }) {
  const items = [];
  const files = (dirs, ext) => dirs.flatMap((d) => walk(path.join(root, d))).filter((f) => !f.includes("node_modules")).filter((f) => ext.test(f) && !isTest(f)).map((f) => path.relative(root, f).split(path.sep).join("/")).sort();
  for (const file of files(mail, /\.[cm]?[jt]s$/)) {
    const counts = {};
    for (const m of fs.readFileSync(path.join(root, file), "utf8").matchAll(/\bsubject:\s*(`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g)) {
      const words = slug(m[1].slice(1, -1).replace(/\$\{[^}]*\}/g, "*")) || "*", n = (counts[words] = (counts[words] || 0) + 1);
      items.push({ id: `email:${file}[${words}]${n > 1 ? `~${n}` : ""}`, kind: "email", file, name: words });
    }
  }
  for (const file of files(print, /\.([jt]sx?|css)$/)) if (/window\.print|\.print\(\)|@media print/.test(fs.readFileSync(path.join(root, file), "utf8"))) items.push({ id: `print:${file}`, kind: "print", file, name: path.basename(file) });
  return items;
}
