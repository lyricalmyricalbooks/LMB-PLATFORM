// Every answer the admin saves about the shop is one the security rules let it save. A field missing from the rules'
// list made "Other people's work" refuse to switch on, with nothing on the page to say why.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("the shop's own answers", () => {
  it("are all allowed by the rules", () => {
    const rules = read("../../../firestore.rules");
    const block = rules.slice(rules.indexOf("match /firstWeek/{docId}"));
    const allowed: string[] = JSON.parse(`[${/keys\(\)\.hasOnly\(\[([^\]]*)\]\)/.exec(block)![1]}]`);
    const change = /updateFirstWeek: async \(change: \{([\s\S]*?)\}\) => \{/.exec(read("./api.ts"))![1];
    const sent = [...change.matchAll(/(?:^|;)\s*(\w+)\?:/g)].map((m) => m[1]);
    expect(sent.length).toBeGreaterThan(10);
    expect(sent.filter((key) => !allowed.includes(key))).toEqual([]);
  });
});
