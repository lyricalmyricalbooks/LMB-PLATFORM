import { shopTimeZone } from "../../shared/shopTimeZone";
// Book editor sections for scheduled sales, paid add-ons, box sets and gift-card products.
// State lives in BookEditor's formData; these components only edit their own fields.
import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { SecondaryButton, SectionCard, SelectField, StatusBadge, TextField, Toggle } from "./riso/components";
import {
  ADD_ON_PRESETS, GOODS_ADD_ON_PRESETS, MAX_ADD_ONS, MAX_BUNDLE_PARTS, bundleAvailable, bundlePartProblem, newAddOn, saleStatus, saleWindowProblem,
} from "./productExtras";
import { productKind, type ProductKind } from "../../shared/productOptions";
import { useShopSells, useShopWords } from "./shopWords";
import { TypePicker } from "./TypePicker";
import { ProductKindRow } from "./ProductKindField";
import type { StandardKind } from "../../shared/productKinds";
import { useProductGroups } from "./productGroups";
import { sellsGroups, typeGroup, typeOfProduct, type OwnType, type ProductType } from "../../shared/productTypes";
import { MONEY_SIGN } from "./moneySign";
import { cleanProductSubscription, INTERVAL_LABELS, SUBSCRIPTION_INTERVALS } from "../../shared/productSubscriptions";

type Setter = (name: string, value: any) => void;

// ── Pricing › Sale pricing: dates ──────────────────────────────────
export function SaleWindowFields({ form, set }: { form: any; set: Setter }) {
  const status = saleStatus(form);
  const problem = saleWindowProblem(form);
  const badge = status === "scheduled" ? <StatusBadge tone="info">Scheduled — starts {form.saleStartsAt}</StatusBadge>
    : status === "ended" ? <StatusBadge tone="neutral">Ended {form.saleEndsAt} — shoppers see the regular price</StatusBadge>
    : status === "on" ? <StatusBadge tone="success">On now{form.saleEndsAt ? ` — until ${form.saleEndsAt}` : ""}</StatusBadge>
    : null;
  return (
    <div className="mt-4">
      <div className="be-grid be-grid-3">
        <TextField label="Sale starts" type="date" value={form.saleStartsAt || ""} onChange={(e) => set("saleStartsAt", e.target.value)}
          hint="Leave blank to start now." />
        <TextField label="Sale ends" type="date" value={form.saleEndsAt || ""} min={form.saleStartsAt || undefined} onChange={(e) => set("saleEndsAt", e.target.value)}
          hint="Leave blank to never end. The sale runs to the end of this day." error={problem || undefined} />
        <div className="be-stock-status" aria-live="polite">{badge}</div>
      </div>
      <p className="rp-hint">Dates follow the shop's calendar ({shopTimeZone()}). Outside these dates shoppers see and pay the regular price, without changing anything here.</p>
    </div>
  );
}

// ── Add-ons tab ────────────────────────────────────────────────────
export function AddOnsEditor({ form, set }: { form: any; set: Setter }) {
  const w = useShopWords();
  const addOns: any[] = Array.isArray(form.addOns) ? form.addOns : [];
  const full = addOns.length >= MAX_ADD_ONS;
  const update = (id: string, patch: any) => set("addOns", addOns.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  const move = (index: number, delta: number) => {
    const next = [...addOns];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    set("addOns", next);
  };
  return (
    <SectionCard title="Paid add-ons" description={`Extras shoppers can tick for each copy, like a signed copy or gift wrap. Up to ${MAX_ADD_ONS}. The price is added per copy, and the packing checklist shows each one (with any inscription wording) so you don't miss it.`}
      actions={<button type="button" className="rp-btn rp-btn-primary rp-btn-sm" disabled={full} onClick={() => set("addOns", [...addOns, newAddOn()])}><Plus size={14} aria-hidden /> Add add-on</button>}>
      <div className="be-inline-actions" role="group" aria-label="Quick add">
        <span className="be-label-xs">Quick add:</span>
        {(productKind(form) === "book" ? ADD_ON_PRESETS : GOODS_ADD_ON_PRESETS).map((preset) => (
          <button key={preset.key} type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={full}
            onClick={() => set("addOns", [...addOns, newAddOn(preset)])}>
            <Plus size={13} aria-hidden /> {preset.label}
          </button>
        ))}
      </div>
      {addOns.length === 0 && <p className="be-note">{w("No add-ons. Shoppers buy the book as it is.")}</p>}
      <div className="be-variants mt-4">
        {addOns.map((a, i) => (
          <fieldset key={a.id} className="be-variant">
            <legend>Add-on {i + 1}{a.label ? ` — ${a.label}` : ""}</legend>
            <div className="be-variant-tools">
              {a.enabled === false && <StatusBadge tone="neutral">Off</StatusBadge>}
              <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${a.label || `add-on ${i + 1}`} up`}>Move up</button>
              <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" disabled={i === addOns.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${a.label || `add-on ${i + 1}`} down`}>Move down</button>
              <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => set("addOns", addOns.filter((x) => x.id !== a.id))} aria-label={`Remove ${a.label || `add-on ${i + 1}`}`}><Trash2 size={13} aria-hidden /> Remove</button>
            </div>
            <div className="be-grid be-grid-4">
              <div className="be-span-2"><TextField label="Name shoppers see" maxLength={80} value={a.label} placeholder="e.g. Signed copy" onChange={(e) => update(a.id, { label: e.target.value })} /></div>
              <TextField label={`Price per copy (${MONEY_SIGN})`} type="number" min={0} step="0.01" value={a.price} onChange={(e) => update(a.id, { price: e.target.value === "" ? "" : Number(e.target.value) })} hint="0 for a free option." />
              <SelectField label="Type" value={a.kind === "text" ? "text" : a.kind === "file" ? "file" : "option"} onChange={(e) => {
                const k = e.target.value;
                update(a.id, k === "text"
                  ? { kind: "text", maxLength: a.maxLength || 120, accept: undefined, maxMb: undefined }
                  : k === "file"
                    ? { kind: "file", accept: a.accept || "both", maxMb: a.maxMb || 10, maxLength: undefined }
                    : { kind: "option", maxLength: undefined, accept: undefined, maxMb: undefined });
              }}>
                <option value="option">Tick box</option>
                <option value="text">Short message (e.g. inscription)</option>
                <option value="file">File upload (image or PDF)</option>
              </SelectField>
              {a.kind === "text" && (
                <TextField label="Longest message (characters)" type="number" min={1} max={300} step={1} value={a.maxLength ?? 120}
                  onChange={(e) => update(a.id, { maxLength: e.target.value === "" ? "" : Number(e.target.value) })} hint="Shoppers must type the wording; 1–300." />
              )}
              {a.kind === "file" && (
                <SelectField label="Accepted files" value={a.accept || "both"} onChange={(e) => update(a.id, { accept: e.target.value })}>
                  <option value="both">Images or PDF</option>
                  <option value="images">Images only (JPG, PNG, WebP)</option>
                  <option value="pdf">PDF only</option>
                </SelectField>
              )}
              <div className="be-self-end"><Toggle label="Offer this add-on" checked={a.enabled !== false} onChange={(v) => update(a.id, { enabled: v })} /></div>
            </div>
          </fieldset>
        ))}
      </div>
    </SectionCard>
  );
}

// ── Box set tab ────────────────────────────────────────────────────
export function BoxSetEditor({ form, set, bookId, catalog, catalogError, on, onToggle }: {
  form: any; set: Setter; bookId?: string | null; catalog: any[]; catalogError: boolean; on: boolean; onToggle: (on: boolean) => void;
}) {
  const w = useShopWords();
  const [search, setSearch] = useState("");
  const parts: any[] = Array.isArray(form.bundleItems) ? form.bundleItems : [];
  const byId = useMemo(() => Object.fromEntries(catalog.map((b) => [b.id, b])), [catalog]);
  const sets = bundleAvailable({ bundleItems: parts }, (id) => byId[id]);
  const update = (index: number, patch: any) => set("bundleItems", parts.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  const move = (index: number, delta: number) => {
    const next = [...parts];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    set("bundleItems", next);
  };
  const q = search.trim().toLowerCase();
  const choices = catalog.filter((b) => !bundlePartProblem(b, bookId) && !parts.some((p) => p.bookId === b.id) && String(b.title || "").toLowerCase().includes(q));

  return (
    <SectionCard title="Box set" description={w("Sell several of your books together at one price. The set has no stock of its own: each set sold takes copies from every book inside it, so it sells out when any of them does.")}>
      <Toggle label={w("This product is a box set of other books")} checked={on} onChange={onToggle} />
      {on && (
        <>
          <p className="be-note">{w("Stock comes from the books inside, so inventory tracking is switched off for the set itself when you save. Add-ons aren't offered on box sets.")}</p>
          <ol className="be-variants" style={{ listStyle: "none", padding: 0 }}>
            {parts.map((part, i) => {
              const book = byId[part.bookId];
              const editions = Array.isArray(book?.variants) ? book.variants : [];
              return (
                <li key={`${part.bookId}-${i}`}>
                  <fieldset className="be-variant">
                    <legend>{i + 1}. {book?.title || "Book no longer in the catalog"}{book && book.status !== "published" ? " (not published)" : ""}</legend>
                    <div className="be-variant-tools">
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${book?.title || "book"} up`}>Move up</button>
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" disabled={i === parts.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${book?.title || "book"} down`}>Move down</button>
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => set("bundleItems", parts.filter((_, x) => x !== i))} aria-label={`Remove ${book?.title || "book"} from the set`}><Trash2 size={13} aria-hidden /> Remove</button>
                    </div>
                    <div className="be-grid be-grid-3">
                      {editions.length > 0 ? (
                        <SelectField label="Edition" value={part.variantId || ""} onChange={(e) => update(i, { variantId: e.target.value || null })}
                          error={!part.variantId ? "Choose which edition goes in the set." : undefined}>
                          <option value="">Choose an edition</option>
                          {editions.map((v: any) => <option key={v.id} value={v.id}>{v.name || "Edition"}</option>)}
                        </SelectField>
                      ) : <div className="be-stock-status rp-hint">Single edition</div>}
                      <TextField label="Copies in each set" type="number" min={1} max={20} step={1} value={part.quantity ?? 1}
                        onChange={(e) => update(i, { quantity: e.target.value === "" ? "" : Number(e.target.value) })} />
                      <div className="be-stock-status rp-hint">
                        {book ? (book.trackInventory !== true || book.allowBackorder ? "Stock not limited" : `${Number(part.variantId ? (editions.find((v: any) => v.id === part.variantId)?.stock ?? 0) : book.stockLevel) || 0} in stock`) : ""}
                      </div>
                    </div>
                  </fieldset>
                </li>
              );
            })}
          </ol>
          {parts.length === 0 && <p className="be-warn" role="status">{w("⚠ Add at least one book below, or turn this off. A box set with no books is saved as an ordinary product.")}</p>}
          {parts.length > 0 && (
            <p className="be-note" aria-live="polite"><strong>Sets available from current stock: {Number.isFinite(sets) ? sets : "unlimited (no book inside tracks stock)"}</strong></p>
          )}
          {catalogError ? <p role="alert">{w("The catalog could not be loaded. Your saved books are kept; reopen this editor to retry.")}</p> : parts.length < MAX_BUNDLE_PARTS && (
            <div className="be-grid">
              <TextField label={w("Find a book to add")} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Type part of the title" />
              <SelectField label={w("Add a book to the set")} value="" onChange={(e) => {
                const id = e.target.value;
                if (!id) return;
                const book = byId[id];
                const editions = Array.isArray(book?.variants) ? book.variants : [];
                set("bundleItems", [...parts, { bookId: id, variantId: editions.length === 1 ? editions[0].id : null, quantity: 1 }]);
              }}>
                <option value="">{w("Choose a book")}</option>
                {choices.map((b) => <option key={b.id} value={b.id}>{b.title}{b.status !== "published" ? " (not published)" : ""}</option>)}
              </SelectField>
            </div>
          )}
          <p className="rp-hint">Gift cards, other box sets and this product itself can't be added.</p>
        </>
      )}
    </SectionCard>
  );
}

// ── Details › Product type ─────────────────────────────────────────
/** The kinds a product saved before types existed can be, named for the card. */
const KIND_LABELS: Record<ProductKind, string> = {
  book: "Book", ebook: "E-book", clothing: "Clothing", shoes: "Shoes", jewelry: "Jewelry", art: "Art or print", music: "Music", other: "Something else",
};

/**
 * What a product is (product types plan, change 3): its type and group, with Change type opening the same "What is it?"
 * window Add product starts with. A product saved before types shows its kind and Choose a type.
 */
export function ProductTypeCard({ form, onType, onKind }: { form: any; onType: (type: ProductType, own: OwnType | null) => void; onKind?: (kind: StandardKind | null) => void }) {
  const [picking, setPicking] = useState(false);
  const sells = useShopSells();
  const fallback = useMemo(() => sellsGroups(sells), [sells]);
  const groups = useProductGroups(fallback);
  const giftCard = form.productType === "giftCard";
  const type = typeOfProduct(form);
  const named = !!form.typeId || giftCard || !!type;
  const ownName = typeof form.typeName === "string" && form.typeName.trim() && type ? form.typeName.trim() : null;
  const name = ownName ?? type?.name ?? KIND_LABELS[productKind(form)];
  const group = type ? (ownName ? `Your type · like ${type.name}` : typeGroup(type.group)?.name) : null;
  return (
    <SectionCard title="Product type" description="The page asks only what this kind of product needs.">
      <div className="rp-tp-current">
        <span>
          <span className="rp-tp-name">{name}</span>
          {group && <span className="rp-tp-group">{group}</span>}
        </span>
        <SecondaryButton onClick={() => setPicking(true)}>{named ? "Change type" : "Choose a type"}</SecondaryButton>
      </div>
      {onKind && <ProductKindRow form={form} onPick={onKind} />}
      {giftCard && (
        <p className="be-note">Each edition is an amount, e.g. {MONEY_SIGN}25 — set them on the <strong>Amounts</strong> tab. Gift cards are always delivered by email, never shipped, taxed or discounted, and have no stock limit or add-ons.</p>
      )}
      {picking && (
        <TypePicker open groups={groups} current={type?.id} currentName={ownName} allowBlank={false} title={named ? "Change type" : "Choose a type"}
          onClose={() => setPicking(false)} onPick={(picked, own) => { setPicking(false); if (picked) onType(picked, own ?? null); }} />
      )}
    </SectionCard>
  );
}

// ── Subscribe & Save ───────────────────────────────────────────────
export function SubscriptionEditor({ form, set }: { form: any; set: Setter }) {
  const cfg = cleanProductSubscription(form.subscription);
  const update = (patch: Partial<typeof cfg>) => set("subscription", cleanProductSubscription({ ...cfg, ...patch }));
  const toggleInterval = (id: (typeof SUBSCRIPTION_INTERVALS)[number]) => {
    const has = cfg.intervals.includes(id);
    const next = has ? cfg.intervals.filter((x) => x !== id) : [...cfg.intervals, id];
    update({ intervals: next.length ? next : ["1m"] });
  };
  return (
    <SectionCard title="Subscribe & Save" description="Let shoppers subscribe to repeat deliveries at a discount.">
      <div className="be-stack">
        <Toggle label="Offer recurring delivery" checked={cfg.enabled} onChange={(v) => update({ enabled: v })} />
        {cfg.enabled && (
          <>
            <TextField
              label="Subscriber discount (%)"
              type="number"
              min={0}
              max={50}
              step={1}
              value={cfg.discountPercent}
              onChange={(e) => update({ discountPercent: Number(e.target.value) || 0 })}
              hint="0 to 50% off the regular price."
            />
            <div className="flex flex-wrap gap-2">
              {SUBSCRIPTION_INTERVALS.map((id) => (
                <label key={id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input type="checkbox" checked={cfg.intervals.includes(id)} onChange={() => toggleInterval(id)} />
                  <span>{INTERVAL_LABELS[id].en}</span>
                </label>
              ))}
            </div>
          </>
        )}
      </div>
    </SectionCard>
  );
}
