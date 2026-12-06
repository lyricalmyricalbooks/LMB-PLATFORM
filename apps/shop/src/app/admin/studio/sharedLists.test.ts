import { describe, expect, it } from "vitest";
import { deleteList, linkList, listUsage, renameList, saveAsList, stopUsingList, syncSharedLists } from "./sharedLists";

const faq = (id: string, items: any[], extra: any = {}) => ({ id, type: "FAQSection", settings: { title: "Questions", items, ...extra } });
const q1 = { id: "a", question: "Do you ship?", answer: "Yes." };
const q2 = { id: "b", question: "Returns?", answer: "Within 30 days." };
const base = () => ({
  storefront: { sections: [faq("home-faq", [q1])] },
  "page:shipping": { sections: [faq("ship-faq", [q2])] },
});

describe("reusable lists", () => {
  it("saves a section's items as a list and links the section", () => {
    const d = saveAsList(base(), "storefront", "home-faq", { id: "L1", name: " Shipping questions " }, "T");
    expect(d.sharedLists).toEqual([{ id: "L1", name: "Shipping questions", kind: "faq", items: [q1], updatedAt: "T" }]);
    expect(d.storefront.sections[0].settings.sharedListId).toBe("L1");
  });

  it("shows a saved list in another section, and an edit in either changes both", () => {
    let d = saveAsList(base(), "storefront", "home-faq", { id: "L1", name: "Shipping" }, "T");
    d = linkList(d, "page:shipping", "ship-faq", "L1");
    expect(d["page:shipping"].sections[0].settings.items).toEqual([q1]);
    expect(listUsage(d, "L1").map(u => u.sectionId)).toEqual(["home-faq", "ship-faq"]);
    // Typing in the shipping page's copy (any edit path writes the section's items).
    const edited = { ...d, "page:shipping": { sections: [{ ...d["page:shipping"].sections[0], settings: { ...d["page:shipping"].sections[0].settings, items: [q1, q2] } }] } };
    const synced = syncSharedLists(d, edited, "T2");
    expect(synced.sharedLists[0].items).toEqual([q1, q2]);
    expect(synced.storefront.sections[0].settings.items).toEqual([q1, q2]);
  });

  it("returns the very same design when nothing linked changed", () => {
    const d = linkList(saveAsList(base(), "storefront", "home-faq", { id: "L1", name: "S" }, "T"), "page:shipping", "ship-faq", "L1");
    const next = { ...d, copy: { x: "y" } };
    expect(syncSharedLists(d, next)).toBe(next);
    expect(syncSharedLists({}, base())).toEqual(base());
  });

  it("stopping keeps the items; deleting the list keeps every section's items", () => {
    let d = linkList(saveAsList(base(), "storefront", "home-faq", { id: "L1", name: "S" }, "T"), "page:shipping", "ship-faq", "L1");
    const stopped = stopUsingList(d, "page:shipping", "ship-faq");
    expect(stopped["page:shipping"].sections[0].settings).toEqual({ title: "Questions", items: [q1] });
    d = deleteList(d, "L1");
    expect(d.sharedLists).toEqual([]);
    expect(listUsage(d, "L1")).toEqual([]);
    expect(d.storefront.sections[0].settings.items).toEqual([q1]);
  });

  it("drops a link to a missing list or to a list of another kind", () => {
    const d = { storefront: { sections: [faq("x", [q1], { sharedListId: "gone" })] }, sharedLists: [] };
    expect(syncSharedLists({}, d).storefront.sections[0].settings.sharedListId).toBeUndefined();
  });

  it("press quotes and testimonials share a list: who said it shows in both", () => {
    const d = {
      storefront: { sections: [{ id: "p", type: "PraiseQuotesSection", settings: { items: [{ id: "1", quote: "Wonderful.", source: "The Weekly" }] } },
        { id: "t", type: "TestimonialsSection", settings: { items: [] } }] },
    };
    const linked = linkList(saveAsList(d, "storefront", "p", { id: "Q", name: "Praise" }, "T"), "storefront", "t", "Q");
    expect(linked.storefront.sections[1].settings.items[0]).toMatchObject({ quote: "Wonderful.", author: "The Weekly", source: "The Weekly" });
    expect(renameList(linked, "Q", "  ").sharedLists[0].name).toBe("Praise");
    expect(renameList(linked, "Q", "Reviews", "T").sharedLists[0].name).toBe("Reviews");
  });
});
