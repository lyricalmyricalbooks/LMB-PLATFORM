import { useEffect, useState } from "react";
import { adminApi } from "./api";
import { SelectField, TextField, SecondaryButton, Dialog, PrimaryButton } from "./riso/components";

type Swap = { toVariantId: string; quantity: string };
export type ExchangeLine = { index: number; toVariantId: string; quantity: number };
const stockOf = (v: any) => Number(v.stockLevel !== undefined ? v.stockLevel : v.stock) || 0;
const priceOf = (book: any, v: any) => Number(v && v.price !== undefined && v.price !== "" ? v.price : book.retailPrice);

export function exchangeChoices(order: any, inspected: any[], books: Record<string, any>) {
  return inspected.filter(r => Number(r.quantity) > 0).map(r => {
    const item = order.items?.[r.index];
    const book = item && books[item.id];
    const versions: any[] = Array.isArray(book?.variants) ? book.variants : [];
    const from = versions.find(v => v.id === (item?.variantId || null));
    const tracked = book?.trackInventory !== false;
    const options = versions.filter(v => v.id && v.id !== item?.variantId && priceOf(book, v) === priceOf(book, from) && (!tracked || stockOf(v) > 0));
    return { r, item, options, tracked, noBoxSet: !(Array.isArray(item?.components) && item.components.length) };
  }).filter(x => x.item && x.options.length && x.noBoxSet);
}

export function exchangeReview(rows: ReturnType<typeof exchangeChoices>, picks: Record<number, Swap>) {
  const totals = new Map<string, number>();
  const swaps: ExchangeLine[] = [];
  const errors = new Map<number, "quantity" | "stock">();
  const selected = rows.filter(({ r }) => picks[r.index]?.toVariantId);
  for (const { r, item } of selected) {
    const { toVariantId, quantity: input } = picks[r.index];
    const quantity = /^\d+$/.test(input) ? Number(input) : 0;
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > r.quantity) errors.set(r.index, "quantity");
    const key = JSON.stringify([item.id, toVariantId]);
    totals.set(key, (totals.get(key) || 0) + quantity);
    swaps.push({ index: r.index, toVariantId, quantity });
  }
  for (const { r, item, tracked, options } of selected) {
    const id = picks[r.index].toVariantId;
    const target = options.find(v => v.id === id);
    if (!errors.has(r.index) && (!target || (tracked && stockOf(target) < totals.get(JSON.stringify([item.id, id]))!))) errors.set(r.index, "stock");
  }
  return { swaps, errors, valid: swaps.length > 0 && swaps.length <= 20 && !errors.size };
}

export function ReturnExchange({ order, inspected, busy, onExchange, fr = false }: {
  order: any; inspected: any[]; busy: boolean; onExchange: (swaps: ExchangeLine[]) => void; fr?: boolean;
}) {
  const [books, setBooks] = useState<Record<string, any> | null>(null);
  const [picks, setPicks] = useState<Record<number, Swap>>({});
  const [attempt, retry] = useState(0);
  const [review, setReview] = useState(false);
  const idsKey = JSON.stringify([...new Set(inspected.filter(r => r.quantity > 0).map(r => order.items?.[r.index]?.id).filter(Boolean))]);
  useEffect(() => {
    let alive = true;
    setBooks(null);
    setReview(false);
    const ids: string[] = JSON.parse(idsKey);
    Promise.all(ids.map(id => adminApi.getBook(id).catch(() => null))).then(rows => {
      if (alive) setBooks(Object.fromEntries(ids.map((id, i) => [id, rows[i]])));
    });
    return () => { alive = false; };
  }, [order.id, idsKey, attempt]);
  if (!books) return <p role="status">{fr ? "Vérification du stock…" : "Checking exchange stock…"}</p>;
  const rows = exchangeChoices(order, inspected, books);
  const { swaps, errors, valid } = exchangeReview(rows, picks);
  const remaining = inspected.reduce((n, row) => n + Number(row.quantity), 0) - swaps.reduce((n, swap) => n + swap.quantity, 0);
  const refresh = <SecondaryButton disabled={busy} onClick={() => { setPicks({}); retry(n => n + 1); }}>{fr ? "Recharger le stock et réinitialiser" : "Reload stock and reset choices"}</SecondaryButton>;
  return <div className="rt-line rp-stack" role="group" aria-label={fr ? "Échange" : "Exchange"}>
    <strong>{fr ? "Échanger des articles" : "Exchange items"}</strong>
    {Object.values(books).some(book => !book) && <p role="alert">{fr ? "Certains articles sont introuvables. Vérifiez le stock." : "Some items could not be loaded. Check stock again."}</p>}
    {!rows.length ? <p>{fr ? "Aucune variante au même prix disponible." : "No other same-price variants are available."}</p> : <>
      <p className="rp-hint">{fr ? "Seules les variantes au même prix sont proposées. Vous devrez expédier les articles de remplacement." : "Choose same-price replacements. You’ll need to send the new items to the customer."}</p>
      {rows.map(({ r, item, options, tracked }) => {
        const pick = picks[r.index];
        return <div key={r.index} className="rt-fields">
          <SelectField label={[item.title, item.variantName].filter(Boolean).join(" · ") + " × " + r.quantity}
            value={pick?.toVariantId || ""} onChange={e => setPicks({ ...picks, [r.index]: { toVariantId: e.target.value, quantity: String(r.quantity) } })}
            error={errors.get(r.index) === "stock" ? (fr ? "Stock insuffisant pour l’ensemble des articles sélectionnés." : "Insufficient stock for the combined selection.") : undefined}>
            <option value="">{fr ? "Ne pas échanger" : "No exchange"}</option>
            {options.map(v => <option key={v.id} value={v.id}>{v.name || v.id}{tracked && " · " + stockOf(v) + (fr ? " en stock" : " in stock")}</option>)}
          </SelectField>
          {pick?.toVariantId && r.quantity > 1 && <TextField label={fr ? "Quantité à échanger" : "Quantity to exchange"} inputMode="numeric" value={pick.quantity}
            error={errors.get(r.index) === "quantity" ? (fr ? "Nombre entier de 1 à " : "Whole number from 1 to ") + r.quantity : undefined}
            onChange={e => setPicks({ ...picks, [r.index]: { ...pick, quantity: e.target.value } })} />}
        </div>;
      })}
      {swaps.length > 20 && <p role="alert">{fr ? "Maximum de 20 lignes." : "Select up to 20 lines."}</p>}
      <PrimaryButton disabled={busy || !valid} onClick={() => setReview(true)}>{fr ? "Vérifier l’échange" : "Review exchange"}</PrimaryButton>
    </>}
    {refresh}
    <Dialog open={review && valid} title={fr ? "Confirmer l’échange" : "Confirm exchange"} onClose={() => setReview(false)}
      footer={<><SecondaryButton onClick={() => setReview(false)}>{fr ? "Modifier" : "Edit"}</SecondaryButton>
        <PrimaryButton disabled={busy || !valid} onClick={() => { setReview(false); if (valid && !busy) onExchange(swaps); }}>{fr ? "Échanger et fermer" : "Exchange and close return"}</PrimaryButton></>}>
      <div className="rp-stack">
        {swaps.map(swap => {
          const row = rows.find(x => x.r.index === swap.index)!;
          const target = row.options.find(v => v.id === swap.toVariantId);
          return <p key={swap.index}>{swap.quantity} × {row.item.title} · {row.item.variantName} → {target?.name || swap.toVariantId}
            <br />{fr ? "Remise en stock" : "Restock"} · {Math.min(swap.quantity, Number(row.r.restockQuantity) || 0)}</p>;
        })}
        <p>{fr ? "Le retour sera fermé sans remboursement. Expédiez les articles indiqués." : "This closes the return without a refund. Send the replacements listed above."}</p>
        {remaining > 0 && <strong role="alert">{fr ? "Articles reçus sans échange ni remise en stock" : "Returned units excluded from exchange and restocking"} · {remaining}</strong>}
      </div>
    </Dialog>
  </div>;
}
