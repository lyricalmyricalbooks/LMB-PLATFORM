// More bulk actions (products round two, step 7, 3 December 2026). Every action on the Products bulk bar is a plan:
// which ticked products change (with a before → after line each), which are left out and why. The dialog shows the
// plan as "N products will change" before anything is written, and Undo writes each product's old values back.
// Pure; the page writes the patches through the editor's own save (adminApi.updateBook), one product at a time.
import { productKind, type ProductKind } from "../../shared/productOptions";
import { KIND_CHOICES, planKindChange } from "./bulkKind";
import { approvalTypeOf } from "../../shared/typeApproval";
import { isGiftCardProduct } from "../features/site/promotions";
import { MONEY_SIGN } from "./moneySign";
import { planPriceChange, type PriceMode } from "./bulkPricing";
import { hasTag, tagsOf, withTag, withoutTag } from "./productTags";

export type BulkChange = { kindChange?: boolean; id: string; title: string; from: string; to: string; patch: Record<string, any> };
export type BulkSkip = { id: string; title: string; reason: string };
export type BulkPlan = { changes: BulkChange[]; skipped: BulkSkip[] };

const titleOf = (b: any) => b?.title || "Untitled";
const STATUS_WORD: Record<string, string> = { published: "Live", draft: "Draft", archived: "Archived" };
const statusOf = (b: any) => (b?.status === "draft" || b?.status === "archived" ? b.status : "published");
const money = (n: number) => `${MONEY_SIGN}${n.toFixed(2)}`;

/** Publish, set as draft or archive. A product whose type needs our check goes live only from its own page. */
export function planStatus(books: any[], to: "published" | "draft" | "archived", takenDown: (bookId: string) => unknown = () => null): BulkPlan {
  const plan: BulkPlan = { changes: [], skipped: [] };
  for (const b of books) {
    const from = statusOf(b);
    if (from === to) { plan.skipped.push({ id: b.id, title: titleOf(b), reason: `already ${STATUS_WORD[to].toLowerCase()}` }); continue; }
    if (to === "published") {
      if (takenDown(b.id)) { plan.skipped.push({ id: b.id, title: titleOf(b), reason: "we took it down: see why on its page" }); continue; }
      if (approvalTypeOf(b)) { plan.skipped.push({ id: b.id, title: titleOf(b), reason: "needs our check first: publish it from its page" }); continue; }
      const editions = Array.isArray(b.variants) && b.variants.length > 0;
      if (!isGiftCardProduct(b) && !editions && !(Number(b.retailPrice) >= 0 && b.retailPrice !== "" && b.retailPrice != null)) {
        plan.skipped.push({ id: b.id, title: titleOf(b), reason: "no price yet" }); continue;
      }
    }
    plan.changes.push({ id: b.id, title: titleOf(b), from: STATUS_WORD[from], to: STATUS_WORD[to], patch: { status: to } });
  }
  return plan;
}

/** Raise or lower prices by an amount or a percentage, or set one price (bulkPricing's rules: sales kept below). */
export function planPrices(books: any[], mode: PriceMode, value: number, includeEditions: boolean): BulkPlan {
  const { changes, skipped } = planPriceChange(books, mode, value, { includeEditions });
  return {
    changes: changes.map((c) => ({
      id: c.id, title: c.title, patch: c.patch,
      from: c.editions ? `${c.editions.length} size${c.editions.length === 1 ? "" : "s"} from ${money(c.from)}` : money(c.from),
      to: c.editions ? `from ${money(c.to)}` : money(c.to),
    })),
    skipped,
  };
}

/** Move products to one shipping rate. Gift cards ship nothing. */
export function planShipping(books: any[], profiles: { id: string; name?: string }[], profileId: string): BulkPlan {
  const plan: BulkPlan = { changes: [], skipped: [] };
  const name = (id: string) => profiles.find((p) => p.id === id)?.name || (id ? "Another rate" : "Your usual rate");
  if (!profiles.some((p) => p.id === profileId)) return plan;
  for (const b of books) {
    if (isGiftCardProduct(b)) { plan.skipped.push({ id: b.id, title: titleOf(b), reason: "gift card" }); continue; }
    const from = String(b.shippingProfileId || "");
    if (from === profileId) { plan.skipped.push({ id: b.id, title: titleOf(b), reason: "already on it" }); continue; }
    plan.changes.push({ id: b.id, title: titleOf(b), from: name(from), to: name(profileId), patch: { shippingProfileId: profileId } });
  }
  return plan;
}

/** Products round two, step 11: add a tag to the ticked products, or take one off. */
export function planTag(books: any[], tag: string, add: boolean): BulkPlan {
  const plan: BulkPlan = { changes: [], skipped: [] };
  const word = tag.trim();
  if (!word) return plan;
  for (const b of books) {
    if (hasTag(b, word) === add) { plan.skipped.push({ id: b.id, title: titleOf(b), reason: add ? "has it already" : "doesn't have it" }); continue; }
    const tags = add ? withTag(b, word) : withoutTag(b, word);
    const said = (list: string[]) => (list.length ? list.join(", ") : "No tags");
    plan.changes.push({ id: b.id, title: titleOf(b), from: said(tagsOf(b)), to: said(tags), patch: { tags } });
  }
  return plan;
}

/** "3 products will change" / "1 product will change". */
export const willChange = (n: number) => `${n} product${n === 1 ? "" : "s"} will change`;

export function planKinds(books: any[], target: ProductKind): BulkPlan {
  const label = (kind: ProductKind) => KIND_CHOICES.find(c => c.kind === kind)?.label ?? kind;
  const { changes } = planKindChange(books, target);
  return {
    changes: changes.map(({ book, next }) => ({
      id: book.id, title: titleOf(book), from: label(productKind(book)), to: label(target), kindChange: true, patch: next,
    })),
    skipped: books.filter(book => productKind(book) === target).map(book => ({
      id: book.id, title: titleOf(book), reason: "Already " + label(target),
    })),
  };
}

/** Preserve unrelated edits made since a kind change, including stock and pricing. */
export function applyKindFields(loaded: any, source: Record<string, any>) {
  const next = { ...loaded };
  for (const key of ["kind", "format"]) {
    if (Object.prototype.hasOwnProperty.call(source, key)) next[key] = source[key];
    else delete next[key];
  }
  return next;
}

/**
 * The patches that put back what a plan changed, read from the products as they were before it (`before`).
 * A field that wasn't there goes back to empty, so the product reads as it did.
 */
export function undoPlan(before: any[], plan: BulkPlan): BulkChange[] {
  const byId = new Map(before.map((b) => [b.id, b]));
  return plan.changes.flatMap((c) => {
    const b = byId.get(c.id);
    if (!b) return [];
    if (c.kindChange) return [{ ...c, from: c.to, to: c.from, patch: b }];
    const patch: Record<string, any> = {};
    for (const key of Object.keys(c.patch)) patch[key] = b[key] === undefined ? (key === "status" ? "published" : key === "variants" || key === "tags" ? [] : "") : b[key];
    return [{ id: c.id, title: c.title, from: c.to, to: c.from, patch }];
  });
}
