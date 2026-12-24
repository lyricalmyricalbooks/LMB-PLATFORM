// Owners know this screen as "the designer" (Julian, 24 December 2026). "Studio" is only its name in the code, so no
// string an owner can read inside it may say so.
import { expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "@typescript/typescript6";

const APP = join(__dirname, "..", "..");
const files = (readdirSync(__dirname, { recursive: true }) as string[])
  .filter(f => /\.tsx?$/.test(f) && !/\.(test|bench)\.|^fixture|Bridge\.ts$/.test(f)).map(f => join(__dirname, f))
  .concat(["components/SectionComponents.tsx", "components/sectionRender.tsx", "features/site/storeCopy.ts", "features/site/frenchCopy.ts"].map(f => join(APP, f)));

// "Studio" as a name of something else: a letter pair, a colour version, a theme, and who a sample quote is from.
const OTHER = new Set(["Studio", "Earthy Studio", "The first version, in Ridge, Harbour, Summit and Studio."]);

function studioWords(file: string): string[] {
  const text = readFileSync(file, "utf8");
  if (!/\bStudio\b/.test(text)) return [];
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && /^console\./.test(node.expression.getText())) return;
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const words = node.text.trim();
      if (/\bStudio\b/.test(words) && !OTHER.has(words)) found.push(`${relative(APP, file)}: ${words}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

it("calls itself the designer in every word an owner reads", () => {
  expect(files.length).toBeGreaterThan(50);
  expect(files.flatMap(studioWords)).toEqual([]);
});
