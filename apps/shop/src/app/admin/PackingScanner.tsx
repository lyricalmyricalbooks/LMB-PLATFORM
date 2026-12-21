import React, { useState } from "react";
import { copiesToSend } from "./fulfillment";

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

export function PackingScanner({ order, books = {}, lines, checked, busy, complete }: Props) {
  const fr = typeof document !== "undefined" && /^fr/i.test(document.documentElement.lang);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [message, setMessage] = useState("");
  React.useEffect(() => {
    setCounts(previous => {
      if (!Object.keys(previous).some(key => checked.has(Number(key)))) return previous;
      const next = { ...previous };
      for (const index of checked) delete next[index];
      return next;
    });
  }, [checked]);
  const field = React.useRef<HTMLInputElement>(null);
  function scan() {
    const input = field.current;
    if (!input || busy || !input.value.trim()) return;
    const hits = scanMatches(order, books, input.value);
    input.value = "";
    input.focus();
    if (hits.length !== 1 || !lines.includes(hits[0])) {
      setMessage(hits.length > 1
        ? (fr ? "Plusieurs lignes correspondent. Vérifiez-les à la main." : "Several lines match. Check them by hand.")
        : (fr ? "Aucun article à emballer ne correspond." : "No matching item to pack."));
      return;
    }
    const index = hits[0];
    const item = order.items[index];
    const name = [item.title, item.variantName].filter(Boolean).join(" · ");
    if (checked.has(index)) {
      setMessage(name + (fr ? " · Déjà coché" : " · Already checked"));
      return;
    }
    const needed = copiesToSend(order, index);
    const next = (counts[index] ?? 0) + 1;
    const updated = { ...counts };
    if (next === needed) {
      delete updated[index];
      complete(index);
    } else updated[index] = next;
    setCounts(updated);
    setMessage(name + " · " + next + " / " + needed + (next === needed ? (fr ? " · Coché" : " · Checked") : ""));
  }
  const remaining = lines.filter(i => !checked.has(i)).map(i => ({
    i, item: order.items[i], left: copiesToSend(order, i) - (counts[i] || 0),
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
    {remaining.map(({ i, item, left }) => <div key={i}>
      <span>{left} × {[item.title, item.variantName || item.variant].filter(Boolean).join(" · ")}{counts[i] ? " · " + counts[i] + " / " + copiesToSend(order, i) : ""}</span>
      {!!counts[i] && <button type="button" disabled={busy} onClick={() => {
        const remaining = { ...counts };
        delete remaining[i];
        setCounts(remaining);
        setMessage(fr ? "Compte réinitialisé." : "Count reset.");
      }}>{fr ? "Recommencer" : "Reset count"}</button>}
    </div>)}
  </details>;
}
