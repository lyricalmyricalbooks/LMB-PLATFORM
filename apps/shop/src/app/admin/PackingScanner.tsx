import React, { useState } from "react";
import { copiesToSend, packingInfo } from "./fulfillment";

type Props = {
  order: any; books?: Record<string, any>; lines: number[]; checked: Set<number>;
  busy: boolean; complete: (index: number) => void;
};

const code = (value: unknown) => String(value ?? "").trim().toUpperCase();
const isbn = (value: unknown) => code(value).replace(/[- ]/g, "");

export function scanMatches(order: any, books: Record<string, any>, input: string) {
  const key = code(input);
  const matches: number[] = [];
  if (!key) return matches;
  order.items.forEach((item: any, index: number) => {
    const book = books[item.id || item.bookId];
    const variant = item.variantId || item.variantName || item.variant;
    const variants = Array.isArray(book?.variants) ? book.variants : [];
    const sources = variant ? variants.filter((v: any) => v && (item.variantId
      ? v.id === item.variantId : v.name === (item.variantName || item.variant))) : [book ?? item];
    // Never use a parent product code as evidence for a specific size or edition.
    if (sources.length !== 1) return;
    const record = sources[0];
    if (code(record.sku) === key || code(record.barcode) === key ||
      (isbn(record.isbn) && isbn(record.isbn) === isbn(key))) matches.push(index);
  });
  return matches;
}

export function packingUnits(order: any, lines: number[]) {
  return lines.flatMap(line => {
    const parent = order.items[line];
    const bundle = Array.isArray(parent.components) && parent.components.length > 0;
    const parts: any[] = bundle ? parent.components : [parent];
    return parts.map((part, position) => ({
      line, key: line + ":" + position, item: part || {}, parent, bundle,
      needed: copiesToSend(order, line) * (bundle ? Math.max(1, Math.floor(Number(part?.quantity) || 1)) : 1),
      manual: parts.some(p => !p || (bundle && p.quantity != null &&
        (!Number.isSafeInteger(Number(p.quantity)) || Number(p.quantity) < 1))) || !!parent.addOns?.length,
    }));
  });
}

export function PackingScanner({ order, books = {}, lines, checked, busy, complete }: Props) {
  const fr = typeof document !== "undefined" && /^fr/i.test(document.documentElement.lang);
  const rows = packingUnits(order, lines);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [message, setMessage] = useState("");
  React.useEffect(() => {
    setCounts(previous => {
      const keys = Object.keys(previous).filter(key => checked.has(Number(key.split(":")[0])));
      if (!keys.length) return previous;
      const next = { ...previous };
      for (const key of keys) delete next[key];
      return next;
    });
  }, [checked]);
  const field = React.useRef<HTMLInputElement>(null);
  function scan() {
    const input = field.current;
    if (!input || busy || !input.value.trim()) return;
    const hits = scanMatches({ items: rows.map(row => row.item) }, books, input.value);
    input.value = "";
    input.focus();
    if (hits.length !== 1) {
      setMessage(hits.length > 1
        ? (fr ? "Plusieurs lignes correspondent. Vérifiez-les à la main." : "Several lines match. Check them by hand.")
        : (fr ? "Aucun article à emballer ne correspond." : "No matching item to pack."));
      return;
    }
    const { line: index, key, item, needed, manual } = rows[hits[0]];
    const name = [item.title, item.variantName].filter(Boolean).join(" · ");
    if (checked.has(index)) {
      setMessage(name + (fr ? " · Déjà coché" : " · Already checked"));
      return;
    }
    if ((counts[key] || 0) >= needed) {
      setMessage(name + (fr ? " · Quantité atteinte" : " · Quantity reached"));
      return;
    }
    const next = (counts[key] ?? 0) + 1;
    const updated = { ...counts, [key]: next };
    const group = rows.filter(row => row.line === index);
    const full = group.every(row => updated[row.key] === row.needed);
    if (full && !manual) {
      for (const row of group) delete updated[row.key];
      complete(index);
    }
    setCounts(updated);
    setMessage(name + " · " + next + " / " + needed + (full ? manual
      ? (fr ? " · Vérifiez les détails et cochez la ligne à la main." : " · Review details and tick the line by hand.")
      : (fr ? " · Coché" : " · Checked") : ""));
  }
  const remaining = rows.filter(row => !checked.has(row.line)).map(row => ({
    ...row, left: row.needed - (counts[row.key] || 0),
    shelf: packingInfo(row.item, books[row.item.id || row.item.bookId]).shelf,
  }));
  const units = remaining.reduce((sum, row) => sum + row.left, 0);
  return <details className="fw-scanner">
    <summary>{fr ? "Vérifier les articles par code" : "Check items by scanning"}</summary>
    <p>{fr ? "Balayez chaque unité. Les comptes partiels sont temporaires. Confirmez ensuite l’emballage." :
      "Scan each unit. Partial counts last while this order is open. Confirm packing separately."}</p>
    <div>
      <input ref={field} disabled={busy} aria-label={fr ? "Code-barres, ISBN ou code d’article" : "Barcode, ISBN or item code"}
        placeholder={fr ? "Code-barres, ISBN ou code d’article" : "Barcode, ISBN or item code"} autoComplete="off"
        onKeyDown={event => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.stopPropagation();
            scan();
          }
        }} />
      <button type="button" disabled={busy} onClick={scan}>{fr ? "Vérifier" : "Check code"}</button>
    </div>
    <p role="status">{message}</p>
    <strong>{fr ? "Unités restantes" : "Units remaining"} · {units}</strong>
    {remaining.map(({ key, item, left, needed, parent, bundle, shelf, manual }) => <div key={key}>
      <span>{left} × {[item.title || item.id, item.variantName || item.variant].filter(Boolean).join(" · ")}
        {bundle && <small> · {parent.title}</small>}
        {shelf && <small> · {fr ? "Emplacement" : "Shelf"} {shelf}</small>}
        {counts[key] ? " · " + counts[key] + " / " + needed : ""}
        {manual && <small> · {fr ? "Vérification manuelle" : "Manual check"} {Array.isArray(parent.addOns) && parent.addOns.map((a: any) => a?.label).filter(Boolean).join(", ")}</small>}
      </span>
      {!!counts[key] && <button type="button" disabled={busy} onClick={() => {
        const remaining = { ...counts };
        delete remaining[key];
        setCounts(remaining);
        setMessage(fr ? "Compte réinitialisé." : "Count reset.");
      }}>{fr ? "Recommencer" : "Reset count"}</button>}
    </div>)}
  </details>;
}
