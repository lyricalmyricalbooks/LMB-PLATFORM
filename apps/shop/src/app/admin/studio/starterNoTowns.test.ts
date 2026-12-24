import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// A shop that picks a starter keeps its sample sentences until it rewrites them, and that shop can be anywhere in Canada
// or the United States. So no sample may name a town, a street or a province, in English or in French (24 December 2026).
const TOWNS = /\b(Toronto|Ontario|Hamilton|Guelph|Sudbury|Dundas|Niagara|Markham|Flesherton|Granby|Vancouver|Calgary|Ottawa|Halifax|Winnipeg|Chicago|Portland|Brooklyn|Algonquin|Dufferin|Spadina|Barton Street|Queen Street)\b|Montr[eé]al|Qu[eé]bec|(in|au|of) Canada\b|United States|États-Unis/;
const from = (dir: string, keep: (f: string) => boolean) => readdirSync(resolve(__dirname, dir)).filter(keep).map((f) => resolve(__dirname, dir, f));

describe("starters' sample sentences", () => {
  it("name no town, street, province or country a shop might not be in", () => {
    const files = [
      ...from("starterMaker", (f) => !f.includes(".test.")),
      resolve(__dirname, "starterPages.ts"),
      ...from("../../../demoShop/french", (f) => f.endsWith(".ts")),
    ];
    expect(files.length).toBeGreaterThan(28);
    const found = files.flatMap((f) => readFileSync(f, "utf8").split("\n").filter((line) => !/^\s*(\/\/|\/\*|\*)/.test(line) && TOWNS.test(line)).map((line) => `${f.split("/").pop()}: ${line.match(TOWNS)![0]}`));
    expect(found).toEqual([]);
  });
});
