// Details from an old shop's product file (shopper filters, 24 December 2026).
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { detailsInRow, ownFacets, placeDetails } from "./movedDetails";
import { loadDetailsFile, matchFacets, resetKindDetails, withKindFacets } from "./KindDetailsCard";
import { planShopMove, readProductExport } from "./shopMove";
import { filterRowsIn } from "../features/site/catalogFilters";

const apparel = JSON.parse(readFileSync("public/product-kinds/details/aa.en.json", "utf8"));

describe("details in an old shop's file", () => {
  it("reads each kind of column, and leaves out what isn't a short detail", () => {
    expect(detailsInRow(
      ["Fabric (product.metafields.shopify.fabric)", "Fit (product.metafields.custom.fit)", "Reviews (product.metafields.reviews.rating)", "Look (product.metafields.custom.look)", "Google Shopping / Age Group", "Notes (product.metafields.custom.notes)"],
      ["cotton; cotton-blend", "Regular", "4.8", "https://old.example/a", "adult", "x".repeat(80)],
    )).toEqual([{ name: "Fabric", values: ["Cotton", "Cotton blend"] }, { name: "Fit", values: ["Regular"] }, { name: "Age group", values: ["Adults"] }]);
    expect(detailsInRow(["Attribute 1 name", "Attribute 1 value(s)", "Attribute 2 name", "Attribute 2 value(s)"], ["Size", "S, M", "Leg length", "28, 30"], ["Size"])).toEqual([{ name: "Leg length", values: ["28", "30"] }]);
    expect(detailsInRow(["MATERIALS"], ["organic_cotton,linen"])).toEqual([{ name: "Material", values: ["Organic cotton", "Linen"] }]);
    expect(detailsInRow(["Custom Fields"], ["Neckline=Crew;Care=Wash cold;ISBN=978"])).toEqual([{ name: "Neckline", values: ["Crew"] }, { name: "Care", values: ["Wash cold"] }]);
    expect(detailsInRow(["Product Custom Fields"], ['[{"name":"Sleeve","value":"Long"}]'])).toEqual([{ name: "Sleeve", values: ["Long"] }]);
    expect(detailsInRow(["Custom Fields"], ["[broken"])).toEqual([]);
  });

  it("fills in the kind's own details and keeps the rest under the old shop's name", () => {
    const { kindDetails, kindFacets } = matchFacets(ownFacets([{ name: "Fabric", values: ["Cotton", "Moon wool"] }, { name: "Leg length", values: ["30"] }]), apparel, "aa-1-13-8", false);
    expect(kindDetails).toEqual({ fabric: ["cotton", "~Moon wool"] });
    expect(kindFacets).toEqual({ fabric: { name: "Fabric", values: [["cotton", "Cotton"], ["~", "Moon wool"]] }, "leg-length": { name: "Leg length", values: [["~", "30"]] } });
  });

  it("stay on the product when it is saved again, with or without a kind picked", () => {
    const kindFacets = ownFacets([{ name: "Wash care", values: ["Cold wash"] }]);
    expect(withKindFacets({ title: "Thing", kind: "other", standardKind: { id: "na", path: "", auto: false }, kindFacets }).kindFacets).toEqual(kindFacets);
    expect(withKindFacets({ title: "Poems", kind: "book", kindFacets }).kindFacets).toEqual({});
  });

  it("fill the ready-made box once the owner picks a kind, and stay cleared when the owner clears them", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => apparel })));
    await loadDetailsFile("aa");
    const kindFacets = ownFacets([{ name: "Fabric", values: ["Cotton"] }, { name: "Leg length", values: ["30"] }]);
    const picked = { title: "Tee", kind: "clothing", standardKind: { id: "aa-1-13-8", path: "T-Shirts", auto: false }, kindFacets };
    const saved = withKindFacets(picked) as any;
    expect(saved.kindDetails).toEqual({ fabric: ["cotton"] });
    expect(saved.kindFacets).toEqual({ fabric: { name: "Fabric", values: [["cotton", "Cotton"]] }, "leg-length": { name: "Leg length", values: [["~", "30"]] } });
    expect(Object.keys(withKindFacets({ ...picked, kindDetails: { fabric: [] } }).kindFacets)).toEqual(["leg-length"]);
    resetKindDetails();
    vi.unstubAllGlobals();
  });

  const csv = "Handle,Title,Option1 Name,Option1 Value,Variant Price,Fabric (product.metafields.shopify.fabric)\ntee,Tee,Size,S,30,cotton\ntee,,,M,30,\nwrap,Wrap,Title,Default Title,50,wool\n";
  it("brings them over with a new product, ready to filter by", () => {
    expect(readProductExport(csv)!.books.map((b) => b.details)).toEqual([[{ name: "Fabric", values: ["Cotton"] }], [{ name: "Fabric", values: ["Wool"] }]]);
    const { plan } = planShopMove(csv, [], [], {}, { keepOptions: true });
    expect(plan.rows[0].changes).toContainEqual({ field: "kindFacets", label: "Details", from: "", to: "Fabric: Cotton" });
    expect(plan.rows[0].changes.some((c) => c.field === "options")).toBe(true);
    const items = plan.rows.map((r) => ({ ...r.patch, kind: "clothing" }));
    expect(filterRowsIn(items).find((r) => r.key === "d-fabric")?.group?.values.map((v) => v.label)).toEqual(["Cotton", "Wool"]);
  });
  it("leaves books and products already in the shop alone", async () => {
    expect(planShopMove(csv, [], [], {}).plan.rows[0].patch.kindFacets).toBeUndefined();
    const again = planShopMove(csv, [{ id: "x", title: "Tee", retailPrice: 20 }], [], {}, { keepOptions: true }).plan.rows[0];
    expect([again.action, again.patch.kindFacets]).toEqual(["update", undefined]);
    const book = { title: "Poems", kind: "book", kindFacets: ownFacets([{ name: "Fabric", values: ["Cloth"] }]) };
    expect(await placeDetails(book)).toEqual({ title: "Poems", kind: "book" });
    // The lists can't load here: the details still come over.
    const tee = { title: "Tee", kind: "clothing", kindFacets: book.kindFacets };
    expect(await placeDetails(tee)).toEqual(tee);
  });
});
