import { beforeEach, describe, expect, it, vi } from "vitest";
import { mixThree, FIRST_ANSWERS } from "./studio/starterMaker/mixYourOwn";
import { keptMixes, MAX_KEPT_MIXES, ownSavedDesigns } from "./websiteChoice";

vi.mock("./api", () => ({ adminApi: { getAllBooks: async () => [], getPages: async () => [], createPage: async () => ({}) } }));
const { applyChosenLook, keepMix, removeSaved } = await import("./chooseLook");
const { setThemeBackend } = await import("./themeStore");

let draft: any, saved: any[];
beforeEach(() => {
  draft = { copy: { cartTitle: "Your basket" }, themeBase: { id: "atlas", name: "Atlas" } };
  saved = [{ id: "spring", name: "Spring", savedAt: "2026-10-01T12:00:00.000Z", design: {} }];
  setThemeBackend({
    open: async () => ({ draft, rev: 1, savedThemes: saved }), write: async (rev: number, next: any) => { draft = next; return rev + 1; },
    saveThemes: async (_b: any[], next: any[]) => { saved = next; }, fieldUpdate: async () => {}, readField: async () => undefined,
  } as any);
});
const mix = (n: number) => ({ key: `mix_${n}`, name: `Mix ${n}`, theme: mixThree(FIRST_ANSWERS, { name: "Fern", books: [] }, 0)[n % 3].theme });

/** Firestore refuses a list directly inside a list. */
const listInList = (v: any): boolean => Array.isArray(v) ? v.some((x) => Array.isArray(x) || listInList(x)) : !!v && typeof v === "object" && Object.values(v).some(listInList);

describe("Mix your own › Keep", () => {
  it("saves the website and leaves the draft alone, once however often it is pressed", async () => {
    const before = JSON.stringify(draft);
    await keepMix(mix(0), {}, "other", { kind: "products" });
    await keepMix(mix(0), {}, "other", { kind: "products" });
    expect(JSON.stringify(draft)).toBe(before);
    expect(keptMixes(saved).map((t) => t.name)).toEqual(["Mix 0"]);
    expect(saved[0].design).toMatchObject({ copy: { cartTitle: "Your basket" }, themeBase: { id: "mix-your-own", mix: { feel: "calm", colour: "forest" } } });
    expect(listInList(saved[0])).toBe(false);
    expect(ownSavedDesigns(saved).map((t) => t.id)).toEqual(["spring"]);
  });

  it("stops at the most there is room for and never drops an older one", async () => {
    for (let n = 0; n < MAX_KEPT_MIXES; n++) await keepMix(mix(n), {}, "other", {});
    expect(await keepMix(mix(99), {}, "other", {})).toBeNull();
    expect(keptMixes(saved)).toHaveLength(MAX_KEPT_MIXES);
    expect(saved.some((t) => t.id === "spring")).toBe(true);
    await removeSaved("mix_0", {});
    expect(keptMixes(saved)).toHaveLength(MAX_KEPT_MIXES - 1);
  });

  it("using a kept one later keeps the words written since, and says which mix it is", async () => {
    await keepMix(mix(1), {}, "other", {});
    draft = { ...draft, copy: { cartTitle: "Your trolley" } };
    await applyChosenLook(keptMixes(saved)[0].mix.theme, {}, "other", { keepBefore: true });
    expect(draft.copy.cartTitle).toBe("Your trolley");
    expect(draft.themeBase.mix).toMatchObject({ feel: "calm", colour: "forest" });
    expect(keptMixes(saved)).toHaveLength(1);
  });
});
