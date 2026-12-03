import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  cleanDetailNames, cleanKindDetails, detailFromChoices, detailsForKind, matchValue, orderDetails, productDetails,
  topKindOf, valueLabel, type DetailsFile,
} from "./productDetails";

const file = (top: string): DetailsFile =>
  JSON.parse(readFileSync(join(__dirname, "..", "..", "public", "product-kinds", "details", `${top}.en.json`), "utf8"));
const apparel = file("aa");

describe("the details files", () => {
  it("has one file per top kind, each with the release and every listed detail defined", () => {
    const kinds = JSON.parse(readFileSync(join(__dirname, "..", "..", "public", "product-kinds", "kinds.en.json"), "utf8"));
    const tops = (kinds.kinds as [string, string][]).filter(([id]) => !id.includes("-")).map(([id]) => id);
    for (const top of tops) {
      const f = file(top);
      expect(f.version).toBe(kinds.version);
      for (const list of Object.values(f.kinds)) for (const h of list) expect(f.details[h], `${top} ${h}`).toBeTruthy();
    }
  });
});

describe("details for a kind", () => {
  it("walks up to the nearest kind with a list", () => {
    expect(topKindOf("aa-1-13-8")).toBe("aa");
    const tees = detailsForKind(apparel, "aa-1-13-8");
    expect(tees).toEqual(expect.arrayContaining(["color", "size", "fabric"]));
    expect(detailsForKind(apparel, "aa-1-13-8-999")).toEqual(tees);
    expect(detailsForKind(null, "aa")).toEqual([]);
  });

  it("puts the main details first, the rest A to Z", () => {
    const { main, more } = orderDetails(apparel, detailsForKind(apparel, "aa-1-13-8"));
    expect(main.slice(0, 2)).toEqual(["color", "size"]);
    const names = more.map((h) => apparel.details[h][0]);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(more).not.toContain("color");
  });
});

describe("values", () => {
  it("matches words to list values by name, short form and spelling", () => {
    expect(matchValue(apparel, "color", "Navy")).toBe("navy");
    expect(matchValue(apparel, "color", "grey")).toBe("gray");
    expect(matchValue(apparel, "size", "M")).toBe("medium-m");
    expect(matchValue(apparel, "size", "xl")).toBe("extra-large-xl");
    expect(matchValue(apparel, "color", "Bone")).toBeNull();
    expect(matchValue(apparel, "color", "Ink", { color__navy: "Ink" })).toBe("navy");
  });

  it("turns choices into values, own words where nothing fits", () => {
    expect(detailFromChoices(apparel, "color", ["Black", "Bone", "black"])).toEqual(["black", "~Bone"]);
  });

  it("labels values with the shop's names", () => {
    expect(valueLabel(apparel, "color", "navy")).toBe("Navy");
    expect(valueLabel(apparel, "color", "navy", { color__navy: "Ink" })).toBe("Ink");
    expect(valueLabel(apparel, "color", "~Bone")).toBe("Bone");
  });
});

describe("a product's details", () => {
  const options = [{ name: "Colour", values: ["Black", "Bone"] }, { name: "Size", values: ["S", "M"] }];
  it("follows the choices until the owner sets a detail", () => {
    const { details, from } = productDetails(apparel, "aa-1-13-8", { fabric: ["cotton"] }, options);
    expect(details.color).toEqual(["black", "~Bone"]);
    expect(details.size).toEqual(["small-s", "medium-m"]);
    expect(details.fabric).toEqual(["cotton"]);
    expect(from).toEqual({ color: "Colour", size: "Size" });
    const set = productDetails(apparel, "aa-1-13-8", { color: ["white"] }, options);
    expect(set.details.color).toEqual(["white"]);
    expect(set.from.color).toBeUndefined();
  });
  it("an emptied detail stays empty", () => {
    expect(productDetails(apparel, "aa-1-13-8", { color: [] }, options).details.color).toBeUndefined();
  });
});

describe("cleaning", () => {
  it("keeps handles, own words and limits", () => {
    expect(cleanKindDetails({ color: ["navy", "navy", "~  Bone  ", "~", 3, "Bad Value"], "Bad Key": ["x"] }))
      .toEqual({ color: ["navy", "~Bone"] });
    expect(cleanKindDetails({ color: Array.from({ length: 30 }, (_, i) => `v${i}`) }).color).toHaveLength(20);
    expect(cleanKindDetails(null)).toEqual({});
    expect(cleanDetailNames({ color__navy: " Ink ", nope: "x", size__m: "" })).toEqual({ color__navy: "Ink" });
  });
});

describe("spelling", () => {
  it("writes colour and grey outside the US", async () => {
    const { spelled } = await import("./productDetails");
    expect(spelled("Color", false)).toBe("Colour");
    expect(spelled("Light gray", false)).toBe("Light grey");
    expect(spelled("Color", true)).toBe("Color");
    expect(spelled("Grayson", false)).toBe("Grayson");
  });
});

describe("facets for the shop and Google", () => {
  it("keeps only what the owner set, with names and labels", async () => {
    const { kindFacets, cleanKindFacets, relabelFacets } = await import("./productDetails");
    const facets = kindFacets(apparel, "aa-1-13-8", { fabric: ["cotton", "~Organic hemp"], color: ["navy"], nope: ["x"], pattern: [] }, { color__navy: "Ink" });
    expect(facets).toEqual({
      fabric: { name: "Fabric", values: [["cotton", "Cotton"], ["~", "Organic hemp"]] },
      color: { name: "Colour", values: [["navy", "Ink"]] },
    });
    expect(kindFacets(apparel, "aa-1-13-8", { color: ["gray"] }, {}, true).color).toEqual({ name: "Color", values: [["gray", "Gray"]] });
    expect(cleanKindFacets(facets)).toEqual(facets);
    expect(cleanKindFacets({ x: { name: "X", values: [["Bad Handle", "a"], ["ok", ""]] }, y: "z" })).toEqual({});
    const renamed = relabelFacets(facets, (h, v) => (h === "color" && v === "navy" ? "Midnight" : null));
    expect(renamed?.color.values).toEqual([["navy", "Midnight"]]);
    expect(renamed?.fabric).toEqual(facets.fabric);
    expect(relabelFacets(facets, () => null)).toBeNull();
  });
});
