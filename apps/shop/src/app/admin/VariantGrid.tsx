// Product editor › Editions (Variants in a shop that doesn't sell books) › Every combination (11 November 2026).
// Shown only for a product sold in options (size, colour…, `usesOptionPicker`): one row per combination with its own
// price, SKU and stock, figures over it in the Colophon tiles, and "same for every row" for price and stock. Edits land in
// the editor's form like every other field and save with it; stock counted in the stockroom stays read-only here.
// Pure parts: variantGridRules.ts.
import { useState } from "react";
import { DataTable, MetricCard, SectionCard, useConfirm, type Column } from "./riso/components";
import { productOptions, variantPicks } from "../../shared/productOptions";
import { bumpBySize, fillEvery, gridStock, gridSummary, notMadeRow, parseFill, rowsWith, setMade, sizeOptionOf, type FillField, type GridVariant } from "./variantGridRules";
import { joinWeight, splitWeight } from "./bookEditorState";
import { useShopWords } from "./shopWords";
import { MONEY_SIGN } from "./moneySign";
import { AmountInput } from "./riso/AmountInput";

const money = (n: number) => `${MONEY_SIGN}${n.toFixed(2)}`;

export function VariantGrid({ form, lowLine, onChange, onReplace, stockLocked, stockLockHint }: {
  form: any;
  lowLine: number;
  /** One field of one variant, as the editor's own boxes write it. */
  onChange: (id: string, field: string, value: any) => void;
  /** Every variant at once ("same for every row"). */
  onReplace: (variants: GridVariant[]) => void;
  stockLocked: (variantId: string) => boolean;
  stockLockHint: (variantId: string) => string | undefined;
}) {
  const w = useShopWords();
  const [ask, confirmNode] = useConfirm();
  const options = productOptions(form);
  const variants: GridVariant[] = (form.variants || []).filter((v: any) => v && v.id);
  const [fill, setFill] = useState({ price: "", stock: "", salePrice: "" });
  // Sizes and colours plan step 5: ticked rows take "same for…" values; none ticked means every row.
  const [ticked, setTicked] = useState<Set<string>>(() => new Set());
  const live = new Set(variants.map((v) => v.id));
  const pickedIds = new Set([...ticked].filter((id) => live.has(id)));
  const picking = pickedIds.size > 0;
  const tick = (ids: string[], on: boolean) => setTicked((prev) => { const next = new Set([...prev].filter((id) => live.has(id))); for (const id of ids) { if (on) next.add(id); else next.delete(id); } return next; });
  const allOf = (ids: string[]) => ids.length > 0 && ids.every((id) => pickedIds.has(id));
  const onSale = !!form.isOnSale;
  // Weight per combination, in the product's own unit (or the shop's first unit).
  const weightUnit = splitWeight(form.weight).unit;
  const sum = gridSummary(variants, lowLine);
  const priceLine = sum.minPrice === null ? "—" : money(sum.minPrice);
  const priceFoot = sum.minPrice === null || sum.maxPrice === sum.minPrice ? undefined : `up to ${money(sum.maxPrice!)}`;
  const anyUnlocked = variants.some((v) => !stockLocked(v.id) && !notMadeRow(v));
  // Sizes and colours plan step 2: "Not made" hides a combination from shoppers and empties its stock.
  const toggleMade = async (v: GridVariant) => {
    const made = notMadeRow(v);
    const units = gridStock(v);
    if (!made && units > 0) {
      if (stockLocked(v.id)) {
        await ask({ title: "Counted in the stockroom", message: `${v.name || "This combination"} has ${units} in stock, counted in the stockroom. Sell or move those first, then mark it as not made.`, confirmLabel: "OK" });
        return;
      }
      const ok = await ask({ title: `Mark ${v.name || "this combination"} as not made?`, confirmLabel: "Mark as not made",
        message: `It has ${units} in stock. Shoppers won't see it any more and its stock goes to 0. Its price and item code are kept, so you can turn it back on.` });
      if (!ok) return;
    }
    onReplace(setMade(variants, v.id, made));
  };
  // Adding products round 3: "a price bump for bigger sizes", from the price typed above or the product's own price.
  const size = sizeOptionOf(options);
  const [bump, setBump] = useState({ extra: "", from: "" });
  const bumpFrom = bump.from || (size ? size.values[Math.min(2, size.values.length - 1)] : "");
  const bumpBase = parseFill("price", fill.price) ?? (Number(form.retailPrice) > 0 ? Number(form.retailPrice) : sum.minPrice);
  const bumpExtra = parseFill("price", bump.extra);
  const applyBump = () => {
    if (!size || bumpBase === null || bumpExtra === null) return;
    onReplace(bumpBySize(variants, size, bumpFrom, bumpBase, bumpExtra));
    setBump((b) => ({ ...b, extra: "" }));
  };

  const columns: Column<GridVariant>[] = [
    { key: "pick", header: "Pick", render: (v) => (
      <input type="checkbox" className="be-vg-tick" checked={pickedIds.has(v.id)} onChange={(e) => tick([v.id], e.target.checked)}
        aria-label={`Pick ${v.name || "this combination"}`} />
    ) },
    ...options.map((o, i): Column<GridVariant> => ({
      key: `opt-${i}`, header: o.name, lead: i === 0,
      render: (v) => <span className={notMadeRow(v) ? "be-vg-off" : undefined} style={{ fontWeight: i === 0 ? 600 : undefined }}>{variantPicks(v as any, options)?.[o.name] ?? "—"}</span>,
    })),
    { key: "made", header: "Sold", render: (v) => {
      const made = !notMadeRow(v);
      return (
        <button type="button" role="switch" aria-checked={made} className="be-vg-made" onClick={() => void toggleMade(v)}
          aria-label={made ? `${v.name || "This combination"} is sold. Mark as not made` : `${v.name || "This combination"} is not made. Sell it`}>
          <span className="be-vg-made-track" aria-hidden="true" />
          <span className="be-vg-made-word">{made ? "Sold" : "Not made"}</span>
        </button>
      );
    } },
    { key: "price", header: `Price (${MONEY_SIGN})`, render: (v) => (
      <AmountInput className="rp-input rp-mono be-vg-num" type="number" min={0} step="0.01" inputMode="decimal"
        disabled={notMadeRow(v)} aria-label={`Price of ${v.name || "this combination"}`} value={v.price === undefined || v.price === null ? "" : String(v.price)}
        onChange={(e) => onChange(v.id, "price", e.target.value === "" ? "" : Number(e.target.value))} />
    ) },
    ...(onSale ? [{ key: "sale", header: `Sale price (${MONEY_SIGN})`, render: (v: GridVariant) => {
      const bad = v.salePrice !== "" && v.salePrice != null && !(Number(v.salePrice) > 0 && Number(v.salePrice) < Number(v.price));
      return (
        <AmountInput className="rp-input rp-mono be-vg-num" type="number" min={0} step="0.01" inputMode="decimal" placeholder="—"
          disabled={notMadeRow(v)} aria-invalid={bad || undefined} title={bad ? "Must be above 0 and below its price" : undefined}
          aria-label={`Sale price of ${v.name || "this combination"}`} value={v.salePrice === undefined || v.salePrice === null ? "" : String(v.salePrice)}
          onChange={(e) => onChange(v.id, "salePrice", e.target.value === "" ? "" : Number(e.target.value))} />
      );
    } } as Column<GridVariant>] : []),
    { key: "sku", header: "Item code", render: (v) => (
      <input className="rp-input rp-mono be-vg-sku" aria-label={`Item code of ${v.name || "this combination"}`} value={String(v.sku || "")}
        onChange={(e) => onChange(v.id, "sku", e.target.value)} />
    ) },
    { key: "stock", header: "Stock", render: (v) => (
      <input className="rp-input rp-mono be-vg-num" type="number" min={0} step={1} inputMode="numeric"
        aria-label={`Stock of ${v.name || "this combination"}`} value={String(gridStock(v))}
        disabled={stockLocked(v.id) || notMadeRow(v)} title={notMadeRow(v) ? "Not made: holds no stock" : stockLockHint(v.id)}
        onChange={(e) => onChange(v.id, "stock", Number(e.target.value))} />
    ) },
    { key: "weight", header: `Weight (${weightUnit})`, render: (v) => {
      const saved = splitWeight(v.weight, weightUnit);
      const same = saved.unit === weightUnit && !saved.unreadable;
      return (
        <AmountInput className="rp-input rp-mono be-vg-num" type="number" min={0} step="any" inputMode="decimal"
          placeholder={same ? "—" : String(v.weight || "—")} disabled={notMadeRow(v)}
          aria-label={`Weight of ${v.name || "this combination"} in ${weightUnit}`} value={same ? saved.amount : ""}
          onChange={(e) => onChange(v.id, "weight", joinWeight(e.target.value, weightUnit))} />
      );
    } },
  ];

  const apply = (field: FillField) => {
    onReplace(fillEvery(variants, field, fill[field], stockLocked, picking ? pickedIds : null));
    setFill((f) => ({ ...f, [field]: "" }));
  };
  const target = picking ? `the ${pickedIds.size} picked` : "every row";
  // Quick picks: All, then each choice ("All Red", "All M").
  const quickPicks = [
    { label: "All", ids: variants.filter((v) => !notMadeRow(v)).map((v) => v.id) },
    ...options.flatMap((o) => o.values.map((value) => ({ label: `All ${value}`, ids: rowsWith(variants, o.name, value).filter((id) => !notMadeRow(variants.find((v) => v.id === id)!)) }))),
  ].filter((p) => p.ids.length > 0);

  return (
    <SectionCard title={w("Every combination")} foldKey="be-variant-grid"
      description={w("One row per combination, each with its own price, item code, stock and weight. Pick rows to change several at once, and switch off the ones you don't make.")}>
      {confirmNode}
      <div className="rp-kpi-grid be-vg-figures">
        <MetricCard label="Combinations" value={sum.count} footer={sum.notMade ? `${sum.notMade} not made` : undefined} />
        <MetricCard label="In stock" value={sum.units} footer={w("copies across all of them")} />
        <MetricCard label="Sold out" value={sum.soldOut} tone={sum.soldOut ? "danger" : undefined} footer={sum.low ? `${sum.low} running low` : undefined} />
        <MetricCard label={priceFoot ? "Price from" : "Price"} value={priceLine} footer={priceFoot} />
      </div>
      <div className="be-vg-picks" role="group" aria-label="Pick rows">
        <span className="be-label-xs">Pick rows</span>
        {quickPicks.map((p) => {
          const on = allOf(p.ids);
          return <button key={p.label} type="button" className="be-vg-pick" aria-pressed={on} onClick={() => tick(p.ids, !on)}>{p.label}</button>;
        })}
        {picking && <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => setTicked(new Set())}>Clear ({pickedIds.size})</button>}
      </div>
      <div className="be-vg-fill" role="group" aria-label={`Same for ${target}`}>
        <span className="be-vg-fill-pair"><label className="be-vg-fill-field">
          <span className="be-label-xs">Price for {target}</span>
          <AmountInput className="rp-input rp-mono be-vg-num" type="number" min={0} step="0.01" inputMode="decimal" placeholder="e.g. 30"
            value={fill.price} onChange={(e) => setFill({ ...fill, price: e.target.value })} />
        </label>
        <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={parseFill("price", fill.price) === null} onClick={() => apply("price")}>Set price</button></span>
        <span className="be-vg-fill-pair"><label className="be-vg-fill-field">
          <span className="be-label-xs">Stock for {target}</span>
          <input className="rp-input rp-mono be-vg-num" type="number" min={0} step={1} inputMode="numeric" placeholder="e.g. 10" disabled={!anyUnlocked}
            value={fill.stock} onChange={(e) => setFill({ ...fill, stock: e.target.value })} />
        </label>
        <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!anyUnlocked || parseFill("stock", fill.stock) === null} onClick={() => apply("stock")}>Set stock</button></span>
        {onSale && (<>
          <span className="be-vg-fill-pair"><label className="be-vg-fill-field">
            <span className="be-label-xs">Sale price for {target}</span>
            <AmountInput className="rp-input rp-mono be-vg-num" type="number" min={0} step="0.01" inputMode="decimal" placeholder="e.g. 24"
              value={fill.salePrice} onChange={(e) => setFill({ ...fill, salePrice: e.target.value })} />
          </label>
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={parseFill("salePrice", fill.salePrice) === null} onClick={() => apply("salePrice")}>Set sale price</button></span>
        </>)}
      </div>
      {onSale && <p className="be-vg-fill-note">Sale prices are charged while this product is on sale (Pricing › On sale). Leave one empty to sell that row at its price.</p>}
      {size && (
        <div className="be-vg-fill" role="group" aria-label="Bigger sizes cost more">
          <label className="be-vg-fill-field">
            <span className="be-label-xs">Extra for bigger sizes</span>
            <AmountInput className="rp-input rp-mono be-vg-num" type="number" min={0} step="0.01" inputMode="decimal" placeholder="e.g. 5"
              value={bump.extra} onChange={(e) => setBump({ ...bump, extra: e.target.value })} />
          </label>
          <label className="be-vg-fill-field">
            <span className="be-label-xs">Starting at</span>
            <select className="rp-input be-vg-select" aria-label={`Extra starting at this ${size.name.toLowerCase()}`} value={bumpFrom} onChange={(e) => setBump({ ...bump, from: e.target.value })}>
              {size.values.slice(1).map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={bumpBase === null || bumpExtra === null} onClick={applyBump}>Set prices</button>
          <p className="be-vg-fill-note">{bumpBase === null ? "Set a price for every row first." : bumpExtra === null ? `Sizes below ${bumpFrom} stay at ${money(bumpBase)}; ${bumpFrom} and up get the extra.` : `Sizes below ${bumpFrom} ${money(bumpBase)}, ${bumpFrom} and up ${money(bumpBase + bumpExtra)}.`}</p>
        </div>
      )}
      <div className="be-vg-table">
        <DataTable columns={columns} rows={variants} rowKey={(v) => v.id} caption={w("Every combination of this book's options")} stackOnPhone="fields" />
      </div>
    </SectionCard>
  );
}
