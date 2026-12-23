// Every card on a new shop's Home (overview/setupCards.ts `SetupTileId`) opens a page, and that page passes the
// shop-facing checks. Words: platformPlainWords.test.ts reads every file in the admin. Phone width: a static check of the
// page's own code; `test:admin-phone` draws them.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ADMIN = __dirname;
const PHONE_CONTENT_WIDTH = 328;

// Each card's page, as SetupStart.tsx opens it, and the two that open without a card.
const STAGE_SCREENS: Record<string, string> = {
  website: "overview/LookStage.tsx",
  product: "overview/BringShopStage.tsx",
  service: "overview/ServicesStage.tsx",
  pay: "overview/PaymentsStage.tsx",
  delivery: "overview/ShippingStage.tsx",
  hours: "overview/HoursStage.tsx",
  address: "overview/AddressStage.tsx",
  offer: "overview/OfferStage.tsx",
  open: "overview/OpenShopDialog.tsx",
};
const NO_CARD = ["offer", "open"];

const cards = (): string[] => {
  const source = readFileSync(join(ADMIN, "overview/setupCards.ts"), "utf8");
  const union = source.match(/export type SetupTileId = ([^;]+);/)?.[1] ?? "";
  return [...union.matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
};

describe("the pages a new shop is set up on", () => {
  it("every card has a page, and the page is a plain admin file the words check reads", () => {
    expect([...cards(), ...NO_CARD].sort()).toEqual(Object.keys(STAGE_SCREENS).sort());
    for (const [stage, path] of Object.entries(STAGE_SCREENS)) expect(() => readFileSync(join(ADMIN, path), "utf8"), stage).not.toThrow();
  });

  it("no stage screen fixes a width wider than a phone, unless the box scrolls sideways", () => {
    const wide: string[] = [];
    for (const [stage, path] of Object.entries(STAGE_SCREENS)) {
      const source = readFileSync(join(ADMIN, path), "utf8");
      const scrolls = /overflowX:\s*"auto"/.test(source);
      for (const m of source.matchAll(/\b(min)?[wW]idth:\s*(\d+)\b/g)) {
        if (Number(m[2]) > PHONE_CONTENT_WIDTH && !scrolls) wide.push(`${stage}: ${m[0]}`);
      }
    }
    expect(wide, "a fixed width over 328px would push a 360px phone sideways").toEqual([]);
  });

  it("any table in a stage screen sits in a box that scrolls sideways, so it never pushes the page", () => {
    for (const [stage, path] of Object.entries(STAGE_SCREENS)) {
      const source = readFileSync(join(ADMIN, path), "utf8");
      if (/<table\b/.test(source)) expect(source, stage).toMatch(/overflowX:\s*"auto"/);
    }
  });
});
