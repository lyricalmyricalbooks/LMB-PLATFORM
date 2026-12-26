import { useEffect, useState, type FormEvent } from "react";
import { Dialog } from "../riso/components";
import { shopActionsApi, type HelperRule } from "../shopHelper";
import { helperData } from "./data";
import "./activity.css";

// What the helper was asked to remember (shop helper plan, step 7): read it, clear it, or add something in your words.

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "That didn't work. Try again in a minute.");

export function Remembered({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [rules, setRules] = useState<HelperRule[] | null>(null);
  const [products, setProducts] = useState<{ id: string; title: string; tracked: boolean }[]>([]);
  const [kind, setKind] = useState<"note" | "never_sale" | "keep_stock">("note");
  const [productId, setProductId] = useState("");
  const [keep, setKeep] = useState("5");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [words, setWords] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    let current = true;
    setError(""); setRules(null);
    shopActionsApi.call({ op: "rules" }).then((r) => { if (current) setRules(r.rules || []); }, (e) => { if (current) setError(messageOf(e)); });
    return () => { current = false; };
  }, [open, attempt]);

  useEffect(() => {
    if (!open || kind === "note" || products.length) return;
    let current = true;
    helperData.books().then((books) => {
      if (!current) return;
      const list = (books || []).filter((b: any) => b && b.status !== "archived").map((b: any) => ({ id: String(b.id), title: String(b.title || "Untitled"), tracked: b.trackInventory === true }));
      setProducts(list);
      if (list[0]) setProductId((prev) => prev || list[0].id);
    }, () => {});
    return () => { current = false; };
  }, [open, kind, products.length]);

  const send = async (id: string, body: Parameters<typeof shopActionsApi.call>[0]) => {
    setBusy(id); setError("");
    try { const r = await shopActionsApi.call(body); setRules(r.rules || []); if (id === "add") setWords(""); }
    catch (e) { setError(messageOf(e)); }
    setBusy("");
  };

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (kind === "note") {
      if (words.trim()) void send("add", { op: "ruleAdd", rules: [{ kind: "note", text: words }] });
      return;
    }
    if (!productId) return;
    if (kind === "never_sale") {
      void send("add", { op: "ruleAdd", rules: [{ kind: "never_sale", productId }] });
      return;
    }
    const minStock = Number(keep);
    if (Number.isInteger(minStock) && minStock >= 1 && minStock <= 10000) {
      void send("add", { op: "ruleAdd", rules: [{ kind: "keep_stock", productId, keep: minStock }] });
    }
  };

  const selectable = kind === "keep_stock" ? products.filter((p) => p.tracked) : products;
  const canAdd = kind === "note" ? Boolean(words.trim()) : kind === "never_sale" ? Boolean(productId) : Boolean(productId) && Number.isInteger(Number(keep)) && Number(keep) >= 1 && Number(keep) <= 10000;

  return (
    <Dialog open={open} onClose={onClose} title="What I remember" description="How you like things. I follow these until you clear them.">
      {error && <p className="rp-ask-error" role="alert">{error} {!rules && <button type="button" className="rp-link" onClick={() => setAttempt((n) => n + 1)}>Try again</button>}</p>}
      {!rules && !error && <p className="rp-hint" role="status">Loading…</p>}
      {rules && !rules.length && <p className="rp-hint">Nothing yet. Tell me in the chat, like “never put the gift set on sale”, or add it below.</p>}
      <ul className="rp-ask-past">
        {(rules || []).map((r) => (
          <li key={r.id}>
            <div><strong>{r.text}</strong></div>
            <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} aria-label={`Forget: ${r.text}`} onClick={() => void send(r.id!, { op: "ruleRemove", id: r.id! })}>{busy === r.id ? "Forgetting…" : "Forget"}</button>
          </li>
        ))}
      </ul>
      <form className="ha-rule-add" onSubmit={add}>
        <div className="ha-rule-row">
          <select className="rp-input" aria-label="Rule type" value={kind} disabled={!!busy} onChange={(e) => setKind(e.target.value as "note" | "never_sale" | "keep_stock")}>
            <option value="note">Note</option>
            <option value="never_sale">Never put on sale</option>
            <option value="keep_stock">Keep stock above</option>
          </select>
          {kind === "note" ? (
            <input className="rp-input" value={words} maxLength={200} onChange={(e) => setWords(e.target.value)} placeholder="Something to remember" aria-label="Something to remember" />
          ) : (
            <select className="rp-input" aria-label="Product" value={productId} disabled={!!busy || !selectable.length} onChange={(e) => setProductId(e.target.value)}>
              {selectable.length ? selectable.map((p) => <option key={p.id} value={p.id}>{p.title}</option>) : <option value="">No matching products</option>}
            </select>
          )}
          {kind === "keep_stock" && (
            <input className="rp-input" type="number" min={1} max={10000} step={1} aria-label="Minimum stock" value={keep} disabled={!!busy} onChange={(e) => setKeep(e.target.value)} />
          )}
          <button type="submit" className="rp-btn rp-btn-primary rp-btn-sm" disabled={!canAdd || !!busy}>{busy === "add" ? "Adding…" : "Add"}</button>
        </div>
      </form>
    </Dialog>
  );
}
