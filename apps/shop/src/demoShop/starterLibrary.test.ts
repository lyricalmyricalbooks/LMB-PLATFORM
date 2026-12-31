import { describe, expect, it } from "vitest";
import { AWAITING_YES, STARTER_SITES } from "../app/admin/lookGallery";
import { COLOUR_FRENCH, LIBRARY_FRENCH } from "./libraryFrench";
import { libraryEntries, libraryRoute, liveHref, readOfferedChoice, STARTER_INFO, joinHref } from "./starterLibrary";

const everyone = { order: STARTER_SITES, known: STARTER_SITES };

describe("starter library", () => {
  it("knows what every website suits, in English and French, with its colours", () => {
    const all = libraryEntries(everyone);
    expect(all.map((e) => e.id)).toEqual(STARTER_SITES);
    for (const e of all) {
      expect(e.styles.filter((s) => !s.shared)).toHaveLength(4);
      expect(e.styles.filter((s) => s.shared)).toHaveLength(12);
      expect(LIBRARY_FRENCH[e.id]?.bestFor, e.id).toHaveLength(e.bestFor.length);
      expect(LIBRARY_FRENCH[e.id].strengths, e.id).toHaveLength(3);
      for (const s of e.styles) expect(COLOUR_FRENCH[s.name], `${e.id} ${s.name}`).toBeTruthy();
    }
  });

  it("keeps what each website is for, which the screen check (scripts/starter-check.mjs) reads", () => {
    for (const id of STARTER_SITES) expect(STARTER_INFO[id].kinds.length, id).toBeGreaterThan(0);
    expect(STARTER_INFO["starter-salon"].kinds).toEqual(["services"]);
    expect(STARTER_INFO["starter-workshop"].kinds).toEqual(["services"]);
  });

  it("lists only what the control room offers: new starters wait for the yes, hidden styles stay hidden", () => {
    expect(libraryEntries(null).map((e) => e.id)).toEqual(STARTER_SITES.filter((id) => !AWAITING_YES.includes(id)));
    const choice = { ...everyone, hidden: ["juniper-catalogue"], hiddenStyles: ["aurel-editorial/night"] };
    const entries = libraryEntries(choice);
    expect(entries.map((e) => e.id)).not.toContain("juniper-catalogue");
    expect(entries.find((e) => e.id === "aurel-editorial")!.styles.slice(0, 3).map((s) => s.id)).toEqual(["cobalt", "sand", "oxblood"]);
  });

  it("reads its address: the library, one starter, or a sample shop", () => {
    expect(libraryRoute("/demo/starters/")).toEqual({ page: "library" });
    expect(libraryRoute("/demo/starters")).toEqual({ page: "library" });
    expect(libraryRoute("/demo/starters/starter-larder")).toEqual({ page: "starter", id: "starter-larder" });
    expect(libraryRoute("/demo/starters/nope")).toEqual({ page: "library" });
    expect(libraryRoute("/demo/")).toBeNull();
    expect(libraryRoute("/demo/products/x")).toBeNull();
  });

  it("links to the live sample shop and to sign-up with the starter and style picked", () => {
    const larder = libraryEntries(everyone).find((e) => e.id === "starter-larder")!;
    expect(liveHref(larder, "olive")).toBe("/demo/?starter=starter-larder&style=olive&sells=home");
    expect(joinHref(larder, "olive")).toBe("/join/?starter=starter-larder&style=olive&name=Larder+Green");
    expect(joinHref(larder, "harvest")).toBe("/join/?starter=starter-larder&style=harvest&name=Larder+Yellow");
    expect(joinHref(larder, "berry", "fr")).toBe("/join/?starter=starter-larder&style=berry&name=Larder&lang=fr");
    expect(joinHref(larder, "berry")).toBe("/join/?starter=starter-larder&style=berry&name=Larder");
  });

  it("falls back to the ready starters when the record can't be read", async () => {
    expect(await readOfferedChoice((async () => { throw new Error("offline"); }) as any)).toBeNull();
    expect(await readOfferedChoice((async () => ({ ok: false })) as any)).toBeNull();
    expect(await readOfferedChoice((async () => ({ ok: true, json: async () => ({ choice: { known: ["a"] } }) })) as any)).toEqual({ known: ["a"] });
    expect(await readOfferedChoice((() => new Promise(() => {})) as any, 10)).toBeNull();
  });
});
