import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Every setup page ticks itself off with a small record in firstWeek/start. A key the rules don't list makes the whole
// save fail ("this step couldn't be ticked off"), as the website page's colour version did on 22 December 2026.
const here = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
const rules = here("../../../../firestore.rules");

function keysOf(file: string, name: string): string[] {
  const body = here(file).match(new RegExp(`(?:interface ${name}|type ${name} =) \\{([\\s\\S]*?)\\}`))?.[1];
  if (!body) throw new Error(`${name} isn't in ${file}`);
  return [...body.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(\w+)\??:/g)].map((m) => m[1]);
}
const allowed = (field: string) =>
  [...(rules.match(new RegExp(`data\\.${field}\\.keys\\(\\)\\.hasOnly\\(\\[([^\\]]*)\\]`))?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);

describe("the rules accept what each setup page records", () => {
  it.each([
    ["welcome", "../firstWeek.ts", "WelcomeDone"],
    ["bring", "../bringShop.ts", "BringMarker"],
    ["shipping", "../shippingStage.ts", "ShippingMarker"],
    ["payments", "../paymentsStage.ts", "PaymentsMarker"],
    ["finalCheck", "../finalCheckStage.ts", "FinalCheckMarker"],
    ["google", "../googleStage.ts", "GoogleMarker"],
    ["progress", "../firstWeek.ts", "GuideProgress"],
  ])("%s", (field, file, name) => {
    const keys = keysOf(file, name);
    expect(keys).toContain("at");
    expect(allowed(field)).toEqual(expect.arrayContaining(keys));
  });
});
