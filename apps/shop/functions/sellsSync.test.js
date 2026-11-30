import { describe, expect, it } from "vitest";
import sync from "./sellsSync";
const { sellsAnswer, shopKindAnswer, shopLeadAnswer, syncSells } = sync;

function fakes(websiteSells = undefined) {
  const writes = { website: [], stockroom: [] };
  return {
    writes,
    readWebsiteSells: async () => websiteSells,
    writeWebsiteSells: async answer => { writes.website.push(answer); },
    writeStockroomWords: async answer => { writes.stockroom.push(answer); },
    warn: () => {},
  };
}

describe("what the shop sells reaches the storefront and the stockroom (plan 12.14)", () => {
  it("reads the Settings answer before the sign-up answer", () => {
    expect(sellsAnswer({ sells: "clothing", publishes: "books" })).toBe("clothing");
    expect(sellsAnswer({ publishes: "zines" })).toBe("zines");
    expect(sellsAnswer(null)).toBe("");
  });

  it("a change goes to both", async () => {
    const f = fakes("books");
    expect(await syncSells({ before: { publishes: "books" }, after: { publishes: "books", sells: "clothing" }, ...f })).toEqual({ website: true, stockroom: true });
    expect(f.writes).toEqual({ website: ["clothing"], stockroom: ["clothing"] });
  });

  it("an older shop gets the storefront copy on its next edit, without touching the stockroom", async () => {
    const f = fakes(undefined);
    await syncSells({ before: { publishes: "jewelry" }, after: { publishes: "jewelry", done: { x: "1" } }, ...f });
    expect(f.writes).toEqual({ website: ["jewelry"], stockroom: [] });
  });

  it("nothing to do: no answer, or both already in step", async () => {
    const none = fakes();
    await syncSells({ before: null, after: { done: {} }, ...none });
    const same = fakes("music");
    await syncSells({ before: { sells: "music" }, after: { sells: "music" }, ...same });
    expect([none.writes, same.writes]).toEqual([{ website: [], stockroom: [] }, { website: [], stockroom: [] }]);
  });

  it("a failed storefront copy still updates the stockroom", async () => {
    const f = fakes("books");
    f.writeWebsiteSells = async () => { throw new Error("offline"); };
    expect(await syncSells({ before: { sells: "books" }, after: { sells: "shoes" }, ...f })).toEqual({ website: false, stockroom: true });
  });

  it("the shop's type reaches the website too, also when only the type changed (shop types plan)", async () => {
    expect(shopKindAnswer({ sells: "clothing" })).toBe("products");
    expect(shopKindAnswer({ sells: "hair" })).toBe("services");
    expect(shopKindAnswer({ sells: "hair", sellsProducts: true })).toBe("both");
    const kinds = [];
    let saved = "services";
    const f = fakes("hair");
    await syncSells({ before: { sells: "hair" }, after: { sells: "hair", sellsProducts: true }, ...f, readWebsiteKind: async () => saved, writeWebsiteKind: async (k) => { kinds.push(k); saved = k; } });
    expect(kinds).toEqual(["both"]);
    expect(f.writes).toEqual({ website: [], stockroom: [] });
    await syncSells({ before: { sells: "hair", sellsProducts: true }, after: { sells: "hair", sellsProducts: true }, ...f, readWebsiteKind: async () => saved, writeWebsiteKind: async (k) => { kinds.push(k); } });
    expect(kinds).toEqual(["both"]);
  });

  it("which side leads reaches the website, services unless the owner said products (make bookings real)", async () => {
    expect(shopLeadAnswer({ sells: "hair", sellsProducts: true })).toBe("services");
    expect(shopLeadAnswer({ sells: "hair", sellsProducts: true, leadSide: "products" })).toBe("products");
    expect(shopLeadAnswer(null)).toBe("services");
    const leads = [];
    let saved;
    const f = fakes("hair");
    const io = { readWebsiteLead: async () => saved, writeWebsiteLead: async (l) => { leads.push(l); saved = l; } };
    await syncSells({ before: { sells: "hair" }, after: { sells: "hair", sellsProducts: true, leadSide: "products" }, ...f, ...io });
    await syncSells({ before: { sells: "hair" }, after: { sells: "hair", sellsProducts: true, leadSide: "products" }, ...f, ...io });
    expect(leads).toEqual(["products"]);
    const warned = [];
    await syncSells({ before: { sells: "hair" }, after: { sells: "hair" }, ...f, readWebsiteLead: async () => { throw new Error("offline"); }, writeWebsiteLead: async () => {}, warn: (...a) => warned.push(a.join(" ")) });
    expect(warned.join()).toContain("leads");
  });
});
