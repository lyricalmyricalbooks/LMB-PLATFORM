// "What do you sell?" at sign-up (new path to creating a shop, 23 December 2026): the tiles, and what each pick sets up.
// One pick-any question in place of the kind of shop, its catalogue and its activity: things to sell make a product
// shop, things people book make a services shop, and a mix makes both. Pure, with one import, so the sign-up page
// (join/) and the front door's server read the same list.
import { cleanProductGroups, sellsForGroups } from "./form.js";

/**
 * The tiles, in the page's order. `group` is a product group (form.js PRODUCT_GROUPS), `service` a services answer
 * (form.js SERVICE_SELLS). Two tiles hold a second answer, a tick under the tiles: Books and prints is `books` (the book
 * tools) or `prints` (without them), and Something else is `other` (a thing) or `booked` (a time people book).
 */
export const KINDS = Object.freeze([
  Object.freeze({ id: "clothing", label: "Clothing", groups: ["clothing"] }),
  Object.freeze({ id: "home", label: "Homeware", groups: ["home"] }),
  Object.freeze({ id: "food", label: "Food and drink", groups: ["food"] }),
  Object.freeze({ id: "furniture", label: "Furniture", groups: ["home"] }),
  Object.freeze({ id: "books", label: "Books and prints", groups: ["books", "art"], sells: "books" }),
  Object.freeze({ id: "beauty", label: "Hair and beauty", service: "hair" }),
  Object.freeze({ id: "classes", label: "Classes", service: "lessons" }),
  Object.freeze({ id: "other", label: "Something else", groups: [] }),
]);
/** The second answers that share a tile. */
export const SECOND = Object.freeze({
  prints: Object.freeze({ id: "prints", tile: "books", groups: ["art"] }),
  booked: Object.freeze({ id: "booked", tile: "other", service: "services" }),
});
/** Saved when the question was skipped, so it is never asked again inside the shop. */
export const SKIPPED = "skip";
export const OTHER_WORDS_MAX = 80;

const kindOf = (id) => KINDS.find((k) => k.id === id) ?? SECOND[id];
const ORDER = [...KINDS.flatMap((k) => [k.id, ...Object.values(SECOND).filter((s) => s.tile === k.id).map((s) => s.id)])];

/** The known picks in a saved answer ("clothing,food"), in the page's order; [] for none or skipped. */
export const kindList = (text) => { const ids = String(text ?? "").split(","); return ORDER.filter((id) => ids.includes(id)); };
/** Whether `text` is an answer this page saves: "", "skip", or picks in their order. */
export const validKinds = (text) => text === "" || text === SKIPPED || (typeof text === "string" && text === kindList(text).join(","));
/** The picks as saved. */
export const kindText = (ids) => kindList((ids ?? []).join(",")).join(",");
/** Whether any pick is something people book. */
export const anyBooked = (ids) => kindList((ids ?? []).join(",")).some((id) => kindOf(id).service);

/**
 * What the picks set up: { kinds, sells, sellsProducts, productGroups, leadSide, otherSells }, the front door's own
 * fields. `withServices` false (the control room's switch is off) leaves out what people book.
 */
export function answersFor(ids, words = "", { withServices = true } = {}) {
  const picks = kindList((ids ?? []).join(",")).filter((id) => withServices || !kindOf(id).service);
  const things = picks.filter((id) => !kindOf(id).service), booked = picks.filter((id) => kindOf(id).service);
  const productGroups = cleanProductGroups(things.flatMap((id) => kindOf(id).groups));
  const goods = things.map((id) => kindOf(id).sells).find(Boolean) ?? (sellsForGroups(productGroups) || "other");
  return {
    kinds: picks.length ? picks.join(",") : SKIPPED,
    sells: booked.length ? kindOf(booked[0]).service : goods,
    sellsProducts: booked.length > 0 && things.length > 0,
    productGroups,
    // Which side comes first in a shop doing both: the one with more picks, bookings on a tie.
    leadSide: booked.length && things.length > booked.length ? "products" : "",
    otherSells: picks.includes("other") || picks.includes("booked") ? String(words ?? "").replace(/\s+/g, " ").trim().slice(0, OTHER_WORDS_MAX) : "",
  };
}

/** The picks a record made by the older questions stands for, so someone coming back finds their answer. */
export function kindsOf(record) {
  if (record?.kinds) return kindList(record.kinds);
  const sells = record?.sells ?? "";
  const service = { hair: "beauty", lessons: "classes", fitness: "classes", wellness: "booked", studio: "booked", services: "booked" }[sells];
  if (service) return record.sellsProducts ? kindList([service, "other"].join(",")) : [service];
  return { books: ["books"], zines: ["books"], comics: ["books"], mix: ["books"], prints: ["prints"], clothing: ["clothing"], shoes: ["clothing"], jewelry: ["clothing"] }[sells] ?? (sells ? ["other"] : []);
}

/** The words that go with a saved answer, checked: what the shop's own "What you offer" step would have saved. */
export function offerOf(row) {
  const words = typeof row?.otherSells === "string" ? row.otherSells.trim().slice(0, OTHER_WORDS_MAX) : "";
  return {
    ...(typeof row?.kinds === "string" && row.kinds && validKinds(row.kinds) ? { kinds: row.kinds } : {}),
    ...(words ? { otherSells: words } : {}),
    ...(row?.leadSide === "products" ? { leadSide: "products" } : {}),
  };
}
