import { describe, expect, it } from "vitest";
import { cleanBookFields, cleanCustomValues, detailFieldRows, fieldBadges, fieldShown, fieldsForGroup } from "./bookFields";

const words = (k: string) => ({ fieldYes: "Yes", fieldNo: "No", fieldOpenFile: "Open the file" } as Record<string, string>)[k] || k;

describe("product details you define", () => {
  it("keeps the new kinds, the kinds of product a field is for and the Details tab switch", () => {
    expect(cleanBookFields([
      { key: "burn_time", label: "Burn time", kind: "number", groups: ["home", "home", "Bad Group!", 4], details: true },
      { key: "made_here", label: "Made in Canada", kind: "yesno" },
      { key: "size_chart", label: "Size chart", kind: "image", details: "yes" },
      { key: "care_pdf", label: "Care guide", kind: "file" },
    ])).toEqual([
      { key: "burn_time", label: "Burn time", kind: "number", groups: ["home"], details: true },
      { key: "made_here", label: "Made in Canada", kind: "yesno" },
      { key: "size_chart", label: "Size chart", kind: "image" },
      { key: "care_pdf", label: "Care guide", kind: "file" },
    ]);
  });
  it("accepts only yes or no, and links for photos and files", () => {
    const defs = cleanBookFields([{ key: "made_here", label: "Made", kind: "yesno" }, { key: "care_pdf", label: "Care", kind: "file" }]);
    expect(cleanCustomValues(defs, { made_here: "maybe", care_pdf: "care.pdf" })).toEqual({});
    expect(cleanCustomValues(defs, { made_here: "yes", care_pdf: "https://x.example/care.pdf" })).toEqual({ made_here: "yes", care_pdf: "https://x.example/care.pdf" });
  });
  it("asks a field only on the kinds of product it is for", () => {
    const defs = cleanBookFields([{ key: "all", label: "All", kind: "text" }, { key: "candle", label: "Burn time", kind: "text", groups: ["home"] }]);
    expect(fieldsForGroup(defs, "home").map(d => d.key)).toEqual(["all", "candle"]);
    expect(fieldsForGroup(defs, "clothing").map(d => d.key)).toEqual(["all"]);
    expect(fieldsForGroup(defs, null).map(d => d.key)).toEqual(["all"]);
  });
  it("shows each kind the way shoppers read it", () => {
    expect(fieldShown({ kind: "yesno" }, "yes", words)).toEqual({ text: "Yes" });
    expect(fieldShown({ kind: "yesno" }, "no", words)).toEqual({ text: "No" });
    expect(fieldShown({ kind: "image" }, "https://x.example/chart.webp", words)).toEqual({ text: "", image: "https://x.example/chart.webp" });
    expect(fieldShown({ kind: "file" }, "https://x.example/care.pdf", words)).toEqual({ text: "Open the file", href: "https://x.example/care.pdf", download: true });
    expect(fieldShown({ kind: "url" }, "https://www.maker.example/", words)).toEqual({ text: "maker.example", href: "https://www.maker.example/" });
    expect(fieldShown({ kind: "file" }, "javascript:alert(1)", words)).toBeNull();
    expect(fieldShown({ kind: "text" }, "  ", words)).toBeNull();
  });
  it("puts only answered fields marked for the Details tab into it", () => {
    const defs = cleanBookFields([{ key: "a", label: "Material", kind: "text", details: true }, { key: "b", label: "Hidden", kind: "text" }, { key: "c", label: "Empty", kind: "text", details: true }]);
    expect(detailFieldRows(defs, { custom: { a: "Linen", b: "x" } }, words)).toEqual([{ key: "field:a", label: "Material", shown: { text: "Linen" } }]);
  });
});

describe("badges from your own details", () => {
  it("keeps the badge mark only on yes-or-no fields and shows the names of those answered yes", () => {
    const defs = cleanBookFields([
      { key: "made", label: "Made in Canada", kind: "yesno", badge: true },
      { key: "organic", label: "Organic", kind: "yesno", badge: true },
      { key: "care", label: "Care", kind: "text", badge: true },
    ]);
    expect(defs.map(d => d.badge === true)).toEqual([true, true, false]);
    expect(fieldBadges(defs, { custom: { made: "yes", organic: "no", care: "Hand wash" } })).toEqual([{ key: "made", label: "Made in Canada" }]);
    expect(fieldBadges(defs, {})).toEqual([]);
  });
});
