// Fix a stock count without leaving the order (improvement 18): a side panel with the shelf count of each thing on one
// order line. It saves through the same safe path as Inventory, so a sale made meanwhile is never written over.
import { useEffect, useState } from "react";
import { adminApi } from "./api";
import { inventoryApi } from "./inventoryApi";
import { buildInventory, lowStockThreshold, parseStock, rowKey, waitingReaders, wakesRestockEmails, DEFAULT_LOW_STOCK, type InventoryRow } from "./inventoryInsights";
import { isStockLinked, type InventoryLinks } from "./inventoryLink";
import { inventoryLinkApi } from "./inventoryLinkApi";
import { hasStockroom } from "../../lib/shopProfile";
import { lowLineFor } from "../../shared/lowStock";
import { useShopWords } from "./shopWords";
import { Drawer, PrimaryButton, SecondaryButton } from "./riso/components";
import "./stockFix.css";

/** The shelf counts behind one order line: a box set is counted as the things inside it. */
export function stockTargets(item: any): { bookId: string; variantId: string | null; quantity: number }[] {
  const each = Math.max(1, Math.floor(Number(item?.quantity) || 1));
  const parts = Array.isArray(item?.components) ? item.components.filter((p: any) => p?.id) : [];
  if (parts.length) return parts.map((p: any) => ({ bookId: String(p.id), variantId: p.variantId ? String(p.variantId) : null, quantity: each * Math.max(1, Math.floor(Number(p.quantity) || 1)) }));
  return item?.id ? [{ bookId: String(item.id), variantId: item.variantId ? String(item.variantId) : null, quantity: each }] : [];
}

const nameOf = (r: InventoryRow) => (r.edition ? `${r.title} · ${r.edition}` : r.title);

export function StockFixDrawer({ item, orderId, waiting, onClose }: {
  item: any;
  orderId: string;
  /** The order is paid and not sent yet, so its copies are already off the count but still on the shelf. */
  waiting: boolean;
  onClose: () => void;
}) {
  const w = useShopWords();
  const [rows, setRows] = useState<(InventoryRow & { inOrder: number })[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Which things the stockroom counts. If this can't be read, saving still refuses them (inventoryApi checks again).
  const [links, setLinks] = useState<InventoryLinks>({});
  const [threshold, setThreshold] = useState(DEFAULT_LOW_STOCK);

  useEffect(() => {
    let alive = true;
    const targets = stockTargets(item);
    Promise.all([
      Promise.all([...new Set(targets.map((t) => t.bookId))].map((id) => adminApi.getBook(id))),
      inventoryApi.lowStockSetting().catch(() => ({})),
      inventoryLinkApi.links().catch(() => ({})),
    ]).then(([books, settings, stockroom]) => {
      if (!alive) return;
      setLinks(stockroom);
      const line = lowStockThreshold(settings);
      const all = buildInventory(books.filter(Boolean), [], line);
      setThreshold(line);
      setRows(targets.flatMap((t) => {
        const exact = all.filter((r) => r.id === rowKey(t.bookId, t.variantId));
        // An order line that names no edition of something sold in editions: show each edition.
        return (exact.length || t.variantId ? exact : all.filter((r) => r.bookId === t.bookId)).map((r) => ({ ...r, inOrder: t.quantity }));
      }));
    }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [item]);

  return (
    <Drawer open onClose={onClose} title={item?.title || w("Stock")} description="Fix the stock count without leaving the order.">
      {failed ? <p role="alert" className="sfix-note">The count couldn't be loaded. Close this and try again.</p>
        : rows === null ? <p className="sfix-note" role="status">Loading the count…</p>
        : rows.length === 0 ? <p className="sfix-note">This is no longer in your shop, so there is no count to fix.</p>
        : rows.map((r) => (
          <StockRow key={r.id} row={r} many={rows.length > 1} orderId={orderId} inOrder={waiting ? r.inOrder : 0}
            linked={hasStockroom() && isStockLinked(links, r.bookId, r.variantId)} lowAt={lowLineFor(r.book, threshold)} />
        ))}
      <p className="sfix-more"><a href="#inventory" onClick={onClose}>See all stock</a></p>
    </Drawer>
  );
}

function StockRow({ row, many, orderId, inOrder, linked, lowAt }: {
  row: InventoryRow; many: boolean; orderId: string; inOrder: number; linked: boolean; lowAt: number;
}) {
  const w = useShopWords();
  const [count, setCount] = useState(row.stock);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState<{ from: number; to: number } | null>(null);
  // Readers waiting to hear it is back: saving from none would email them, so say so before the button is pressed.
  const [readers, setReaders] = useState(0);
  const name = nameOf(row);

  useEffect(() => {
    if (count > 0 || !wakesRestockEmails(row.book, 0, 1)) { setReaders(0); return; }
    let alive = true;
    inventoryApi.stockAlerts(row.bookId).then((a) => { if (alive) setReaders(waitingReaders(a, row.variantId)); }).catch(() => {});
    return () => { alive = false; };
  }, [count, row]);

  const meta = { title: row.title, edition: row.edition, note: `From order ${orderId}` };
  const write = async (run: () => Promise<any>, after: (res: { from: number; to: number }) => void) => {
    setBusy(true); setProblem("");
    try {
      const res = await run();
      if (res.ok) { setCount(res.to); after(res); }
      else if (res.reason === "conflict") { setCount(res.live); setSaved(null); setProblem(`The count changed to ${res.live} while this was open, probably a sale. Check the shelf again, then save.`); }
      else setProblem(res.reason === "linked" ? "This one is counted in the stockroom. Change it there and the website follows."
        : res.reason === "missing" ? "This is no longer in your shop." : "This one isn't counted.");
    } catch (e) {
      console.error(e);
      setProblem("The count couldn't be saved. Your sign-in may not be allowed to change stock.");
    } finally { setBusy(false); }
  };

  const typed = parseStock(draft);
  const save = () => {
    if (typed === null) return;
    void write(() => inventoryApi.adjustStock(row.bookId, row.variantId, { kind: "set", to: typed, expected: count }, { reason: "Count correction", ...meta }),
      (res) => { setSaved(res); setDraft(""); });
  };
  // Undo puts back the difference, so a sale made since is kept.
  const undo = () => saved && void write(() => inventoryApi.adjustStock(row.bookId, row.variantId, { kind: "delta", delta: saved.from - saved.to }, { reason: "Undo", ...meta }),
    () => setSaved(null));

  const uncounted = row.kind !== "stock";
  return (
    <section className="sfix-row" aria-label={name}>
      {many && <h3>{name}</h3>}
      {!many && row.edition && <p className="sfix-edition">{row.edition}</p>}
      {uncounted ? <p className="sfix-note">This one isn't counted, so there is nothing to fix.</p> : <>
        <div className="sfix-count">
          <span>Free to sell, by your count</span>
          <b>{count}</b>
          {count <= lowAt && <span className="sfix-low">{count === 0 ? "Sold out" : "Running low"}</span>}
        </div>
        {linked ? <p className="sfix-note">This one is counted in the stockroom. <a href="#inventory">Change it there</a> and the website follows.</p> : (
          <form onSubmit={(e) => { e.preventDefault(); save(); }}>
            <label htmlFor={`sfix-${row.id}`}>How many are really there?</label>
            {inOrder > 0 && <p className="sfix-hint">{w(`Leave out the ${inOrder} for this order. ${inOrder === 1 ? "It is" : "They are"} already taken off.`)}</p>}
            <input id={`sfix-${row.id}`} inputMode="numeric" value={draft} disabled={busy} placeholder="Type the number"
              onChange={(e) => { setDraft(e.target.value.replace(/\D/g, "")); setSaved(null); setProblem(""); }} />
            {readers > 0 && typed !== null && typed > 0 && (
              <p className="sfix-note" role="status">{`${readers} ${readers === 1 ? "person asked" : "people asked"} to hear when this is back. Saving emails ${readers === 1 ? "them" : "them all"}.`}</p>
            )}
            <PrimaryButton type="submit" disabled={busy || typed === null || typed === count}>{busy ? "Saving…" : readers > 0 && typed ? "Save and email them" : "Save new count"}</PrimaryButton>
          </form>
        )}
        {problem && <p className="sfix-problem" role="alert">{problem}</p>}
        {saved && saved.from !== saved.to && (
          <div className="sfix-saved" role="status">
            <span>{`Saved: ${saved.from} is now ${saved.to}.`}</span>
            <SecondaryButton size="sm" disabled={busy} onClick={undo}>Undo</SecondaryButton>
          </div>
        )}
      </>}
    </section>
  );
}
