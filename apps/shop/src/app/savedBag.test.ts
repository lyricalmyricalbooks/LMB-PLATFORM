import { describe, expect, it } from "vitest";
import { cartLineKey, sanitizeCart } from "./CartContext";
import { lineChoices, linesToSave, savedLinesToBag } from "./savedBag";

const file = { path: "order-uploads/pending/abc/art.pdf", name: "art.pdf", contentType: "application/pdf", size: 1200 };
const poster = { id: "poster", title: "Poster", retailPrice: 20, addOns: [{ id: "art", label: "Your artwork", price: 5, kind: "file" }, { id: "note", label: "Wording", price: 2, kind: "text" }] };
const zine = { id: "zine", title: "Zine", retailPrice: 10, payWhatYouWant: true };
const line = (over: any) => ({ id: "poster", title: "Poster", price: 25, quantity: 1, photoUrl: "", ...over });
const withFile = line({ addOns: [{ id: "art", label: "Your artwork", price: 5, file }] });

describe("what a bag line keeps", () => {
  it("keeps an uploaded file through a reload and sends it with the order", () => {
    const [kept] = sanitizeCart(JSON.parse(JSON.stringify([withFile])));
    expect(kept.addOns?.[0].file).toEqual(file);
    expect(lineChoices(kept).addOns).toEqual([{ id: "art", file }]);
  });
  it("two different files are two lines, and a line without a file keeps its old key", () => {
    const other = line({ addOns: [{ id: "art", label: "", price: 5, file: { ...file, path: "order-uploads/pending/def/art.pdf" } }] });
    expect(cartLineKey(withFile)).not.toBe(cartLineKey(other));
    expect(cartLineKey(line({ addOns: [{ id: "note", text: "Hi" }] }))).toBe('poster::::{"a":[["note","Hi"]],"g":null}');
  });
  it("drops a made-up file path", () => {
    const [kept] = sanitizeCart([line({ addOns: [{ id: "art", label: "", price: 5, file: { ...file, path: "../../settings" } }] })]);
    expect(kept.addOns?.[0].file).toBeUndefined();
  });
});

describe("the bag brought back by the reminder", () => {
  it("comes back with its extras and file, at today's prices", () => {
    const back = savedLinesToBag(linesToSave([withFile]), [{ ...poster, retailPrice: 30 }], []);
    expect(back).toHaveLength(1);
    expect(back[0]).toMatchObject({ id: "poster", price: 35, addOns: [{ id: "art", price: 5, file }] });
  });
  it("leaves out what is gone, and never saves who a gift card is for", () => {
    const gift = { id: "gc", title: "Gift card", price: 25, quantity: 1, photoUrl: "", variantId: "g25", giftCard: true, giftCardDetails: { recipientName: "Ana", recipientEmail: "ana@example.com", senderName: "", message: "" } } as any;
    expect(JSON.stringify(linesToSave([gift]))).not.toContain("ana@example.com");
    expect(savedLinesToBag([line({ id: "gone" })], [zine], [gift]).map((l) => l.id)).toEqual(["gc"]);
  });
});
