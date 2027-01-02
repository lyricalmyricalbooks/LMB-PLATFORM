// Stock › Reorder › Order more, the orders on their way and ticking one off when the boxes arrive (improvements plan,
// item 32). The rules are supplierOrders.ts; ReorderPanel.tsx opens these three views.
import { useMemo, useRef, useState } from "react";
import { fmt, fmtD } from "@stockroom/money.js";
import { shopShortDay } from "../shopMoments";

import { shopProfile } from "../../../lib/shopProfile";
import { inventoryApi } from "../inventoryApi";
import { SHOP_CURRENCY } from "../moneySign";
import type { ReorderRow } from "../reorderList";
import { Board, BoardTile, Initials, ListCard, Meter, Photo, TileList, TileRow } from "../riso/board";
import { TileArt } from "../riso/tileArt";
import { ActionMenu, Dialog, EmptyState, GhostButton, PageActions, PageHead, PrimaryButton, SecondaryButton, SelectField, StatusBadge, TextField, useConfirm, useRisoToast } from "../riso/components";
import { useShopWords } from "../shopWords";
import type { PhotoFinder } from "../productPhotos";
import { blankBill, checkBill, saveBill, type BillErrors } from "./bills";
import { cleanInvoiceSettings } from "./invoiceMake";
import { stockistReceiptApi } from "./stockistReceipt";
import type { StockroomRecords } from "./stockroomData";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import { printOrder } from "./supplierOrderPaper";
import {
  addOrder, closeOrder, deliveryCost, deliveryId, draftLine, draftLines, left, likelySupplier, linesProblem, lineTotal, nextNumber, openOrders, orderTotal, readDesk,
  recordDelivery, splitDelivery, stockDelivery, SUPPLIER_ORDERS_KEY, supplierProblem, type DraftLine, type Orderable, type Supplier, type SupplierDesk, type SupplierOrder,
} from "./supplierOrders";
import "./supplierOrders.css";
import { AmountInput } from "../riso/AmountInput";

const dayOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const digits = (v: string) => v.replace(/[^\d]/g, "").slice(0, 6);
const words = (e: unknown) => (e instanceof Error ? e.message : "That didn't save. Nothing was changed.");

/** Saves a change to the orders and answers with the desk as it is now, or throws words for the owner. */
async function saveDesk(mutate: (current: unknown) => unknown): Promise<SupplierDesk> {
  const result = await stockroomWriteApi.updateSetting(SUPPLIER_ORDERS_KEY, mutate);
  if (result.status === "saved" || result.status === "unchanged") return readDesk(result.value);
  throw new Error(describeResult(result).text);
}

export type Low = ReorderRow & { coming: number };
const LOW_LINE = (r: Low | undefined, onHand: number) => {
  if (!r) return `${onHand} left`;
  if (r.onHand <= 0) return "Sold out";
  const weeks = r.weeksLeft;
  return `${r.onHand} left${weeks == null ? "" : weeks < 1 ? ", gone within a week" : `, gone in about ${Math.floor(weeks)} ${Math.floor(weeks) === 1 ? "week" : "weeks"}`}`;
};

/** "50 Salt Letters" for one thing, "260 in all" for several. */
export function waitingWords(o: SupplierOrder, w: (text: string) => string): string {
  const open = o.lines.filter((l) => left(l) > 0);
  return open.length === 1 ? `${left(open[0])} ${open[0].title}` : `${open.reduce((n, l) => n + left(l), 0)} in all, ${open.length} ${w("book") === "book" ? "titles" : "products"}`;
}

/** The orders still on their way, oldest first: press one when its boxes arrive. */
export function OnTheWayTile({ desk, photoOf, onOpen }: { desk: SupplierDesk; photoOf: PhotoFinder; onOpen: (o: SupplierOrder) => void }) {
  const w = useShopWords();
  const open = openOrders(desk);
  const today = dayOf(Date.now());
  const shown = open.slice(0, 3);
  return (
    <BoardTile title="Already on the way" tone="sky" art="truck" aside={open.length > shown.length ? `${open.length} orders` : undefined}>
      <TileList label="Press an order when it arrives">
        {shown.map((o) => {
          const first = o.lines.find((l) => left(l) > 0) || o.lines[0];
          const late = !!o.dueBy && o.dueBy < today;
          return <TileRow key={o.id} media={<Photo src={photoOf(first)} name={first.title} size={48} />} name={waitingWords(o, w)} warn={late}
            note={`From ${o.supplier}${o.dueBy ? `, ${late ? "was due" : "due"} ${shopShortDay(o.dueBy)}` : ""}`} onOpen={() => onOpen(o)} />;
        })}
      </TileList>
      <p className="rp-btile-note so-tip">Press one when it arrives.</p>
    </BoardTile>
  );
}

function SupplierDialog({ desk, start, needsEmail, onPick, onClose }: { desk: SupplierDesk; start: Supplier; needsEmail: boolean; onPick: (s: Supplier) => void; onClose: () => void }) {
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const pick = (id: string) => { setErrors({}); setForm(desk.suppliers.find((s) => s.id === id) || { id: newId(), name: "", email: "" }); };
  const known = desk.suppliers.some((s) => s.id === form.id);
  const save = () => { const p = supplierProblem(form, needsEmail); if (p) setErrors(p); else onPick(form); };
  return (
    <Dialog open onClose={onClose} title="Who is it for?" footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={save}>Use them</PrimaryButton></>}>
      <div className="so-form">
        {desk.suppliers.length > 0 && (
          <SelectField label="Supplier" value={known ? form.id : ""} onChange={(e) => pick(e.target.value)}>
            {desk.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            <option value="">Someone new</option>
          </SelectField>
        )}
        <TextField label="Name" placeholder="Your printer or maker" value={form.name} error={errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextField label="Email" type="email" placeholder="orders@example.com" value={form.email} error={errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </div>
    </Dialog>
  );
}

export type OrderStart = { supplierId?: string; lines?: DraftLine[] };

export function OrderMore({ desk, low, all, records, photoOf, start, onDesk, onArrived, onBack }: {
  desk: SupplierDesk; low: Low[]; all: Orderable[]; records: StockroomRecords | null; photoOf: PhotoFinder; start?: OrderStart;
  onDesk: (d: SupplierDesk) => void; onArrived: (o: SupplierOrder) => void; onBack: () => void;
}) {
  const w = useShopWords();
  const toast = useRisoToast();
  const settings = useMemo(() => cleanInvoiceSettings(records?.invoiceSettings, shopProfile.name || ""), [records]);
  const [supplier, setSupplier] = useState<Supplier>(() => desk.suppliers.find((s) => s.id === (start?.supplierId || likelySupplier(desk, low))) || { id: newId(), name: "", email: "" });
  const [lines, setLines] = useState<DraftLine[]>(() => start?.lines || draftLines(desk, low, supplier.id, all));
  const [edited, setEdited] = useState(!!start?.lines);
  const [note, setNote] = useState(() => (settings.addr ? `Please deliver to ${settings.addr.split("\n").map((l) => l.trim()).filter(Boolean).join(", ")}.` : ""));
  const [dueBy, setDueBy] = useState("");
  const [picking, setPicking] = useState<null | "email" | "any">(null);
  const [busy, setBusy] = useState<"" | "email" | "self">("");
  const [problem, setProblem] = useState("");
  // One id and number per order being written, and whether its email already went: a second press never sends it twice.
  const id = useRef(newId());
  const number = useRef(nextNumber(desk));
  const emailed = useRef(false);
  const lowOf = useMemo(() => new Map(low.map((r) => [r.key, r])), [low]);
  const { total, complete } = orderTotal(lines);
  const real = lines.filter((l) => Number(l.qty) > 0);
  const others = all.filter((o) => !lines.some((l) => l.key === o.key));
  const count = low.filter((r) => r.suggested > 0).length;

  const set = (key: string, patch: Partial<DraftLine>) => { setEdited(true); setProblem(""); setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l))); };
  const step = (l: DraftLine, by: number) => { const each = Number(l.qty) >= 20 ? 10 : 1; set(l.key, { qty: String(Math.max(0, (Number(l.qty) || 0) + by * each)) }); };
  const add = (key: string) => {
    const item = all.find((o) => o.key === key);
    if (item) { setEdited(true); setLines((ls) => [...ls, draftLine(desk, item, lowOf.get(key)?.suggested || 10, item.cost)]); }
  };
  const use = (s: Supplier) => {
    setSupplier(s); setPicking(null); setProblem("");
    if (!edited) setLines(draftLines(desk, low, s.id, all));
  };

  const send = async (how: "email" | "self") => {
    if (busy) return;
    const wrong = linesProblem(lines);
    if (wrong) { setProblem(wrong); return; }
    if (supplierProblem(supplier, how === "email")) { setPicking(how === "email" ? "email" : "any"); return; }
    setBusy(how); setProblem("");
    try {
      if (how === "email" && !emailed.current) {
        await stockistReceiptApi.sendOrder({
          to: supplier.email.trim(), supplier: supplier.name.trim(), from: settings.name, number: number.current, neededBy: dueBy ? fmtD(dueBy) : "", note,
          lines: real.map((l) => { const t = lineTotal(l); return { title: l.title, qty: Number(l.qty), amount: t == null ? "" : fmt(t, SHOP_CURRENCY) }; }), total: complete ? fmt(total, SHOP_CURRENCY) : "",
        });
        emailed.current = true;
      }
    } catch (e) { setBusy(""); setProblem(words(e)); return; }
    try {
      const next = await saveDesk(addOrder({ id: id.current, supplier, lines, note, currency: SHOP_CURRENCY, dueBy, how: emailed.current ? "email" : "self", number: number.current, now: Date.now() }));
      toast(emailed.current ? `Order ${number.current} emailed to ${supplier.name}.` : `Order ${number.current} kept. Tick it off when it arrives.`);
      onDesk(next); onBack();
    } catch (e) {
      setBusy("");
      setProblem(emailed.current ? `The email went to ${supplier.name}, but the order wasn't kept here. Press the button again to keep it. It won't be emailed twice.` : words(e));
    }
  };
  const print = () => {
    const wrong = linesProblem(lines);
    if (wrong) { setProblem(wrong); return; }
    printOrder({ number: number.current, supplier: supplier.name, email: supplier.email, note, dueBy, currency: SHOP_CURRENCY,
      lines: real.map((l) => ({ key: l.key, title: l.title, qty: Number(l.qty), cost: l.cost.trim() ? Number(l.cost) : null, came: 0 })) }, dayOf(Date.now()), settings);
  };

  return (
    <div className="so">
      <PageHead title="Order more" description={count ? w(count === 1 ? "1 book is running low." : `${count} books are running low.`) : "Nothing is running low. Add what you'd like more of."} back={{ label: "Reorder", onClick: onBack }} />
      <PageActions><SecondaryButton onClick={() => setPicking("any")} disabled={!!busy || emailed.current}>{supplier.name ? "Change supplier" : "Choose a supplier"}</SecondaryButton></PageActions>
      <div className="so-two">
        <div className="so-side">
          <ListCard label="What to order">
            <div className="so-pad">
              <h2>What to order</h2>
              {lines.length ? (
                <ul className="so-lines">
                  {lines.map((l) => {
                    const t = lineTotal(l);
                    return (
                      <li key={l.key}>
                        <Photo src={photoOf({ title: l.title, id: l.key.slice(2).split("::")[0] })} name={l.title} size={56} />
                        <div className="so-name"><b>{l.title}</b><span>{LOW_LINE(lowOf.get(l.key), all.find((o) => o.key === l.key)?.onHand ?? 0)}</span></div>
                        <div className="so-step">
                          <button type="button" aria-label={`Fewer ${l.title}`} onClick={() => step(l, -1)} disabled={!Number(l.qty)}>−</button>
                          <input aria-label={`How many ${l.title}`} inputMode="numeric" value={l.qty} onChange={(e) => set(l.key, { qty: digits(e.target.value) })} />
                          <button type="button" aria-label={`More ${l.title}`} onClick={() => step(l, 1)}>+</button>
                        </div>
                        <label className="so-each"><span>Each</span><AmountInput placeholder="0.00" aria-label={`Price for one ${l.title}`} value={l.cost} onChange={(e) => set(l.key, { cost: e.target.value })} /></label>
                        <strong className="so-sum">{t == null ? "" : fmt(t, SHOP_CURRENCY)}</strong>
                      </li>
                    );
                  })}
                </ul>
              ) : <EmptyState inline title="Nothing on the order yet" description="Pick something below to start." />}
              {others.length > 0 && (
                <select className="rp-select so-add" aria-label={w("Add another book")} value="" onChange={(e) => add(e.target.value)}>
                  <option value="">{w("Add another book")}</option>
                  {others.map((o) => <option key={o.key} value={o.key}>{o.title} ({o.onHand} left)</option>)}
                </select>
              )}
            </div>
          </ListCard>
          {openOrders(desk).length > 0 && <OnTheWayTile desk={desk} photoOf={photoOf} onOpen={onArrived} />}
        </div>
        <div className="so-paperwrap">
          <article className="so-paper" aria-label={`Order ${number.current}`}>
            <header><strong>{settings.name || "Your shop"}</strong><span>Order {number.current}</span></header>
            {supplier.name ? <p className="so-to"><b>To {supplier.name}</b><span>{supplier.email || "No email yet"}</span></p>
              : <p className="so-to"><b>To</b><button type="button" onClick={() => setPicking("any")}>Choose a supplier</button></p>}
            <dl>
              {real.map((l) => { const t = lineTotal(l); return <div key={l.key}><dt>{Number(l.qty)} × {l.title}</dt><dd>{t == null ? "" : fmt(t, SHOP_CURRENCY)}</dd></div>; })}
              {complete && <div data-total=""><dt>Total</dt><dd>{fmt(total, SHOP_CURRENCY)}</dd></div>}
            </dl>
            <label className="so-note"><span>Your note</span><textarea rows={3} maxLength={2000} placeholder="Where to deliver, and anything they should know" value={note} onChange={(e) => setNote(e.target.value)} /></label>
            <label className="so-due"><span>Needed by</span><input type="date" value={dueBy} min={dayOf(Date.now())} onChange={(e) => setDueBy(e.target.value)} /></label>
          </article>
          {problem && <p className="so-problem" role="alert">{problem}</p>}
          <div className="so-acts">
            <PrimaryButton busy={busy === "email"} disabled={!!busy} onClick={() => void send("email")}>Email the order</PrimaryButton>
            <SecondaryButton onClick={print}>Download</SecondaryButton>
            <GhostButton busy={busy === "self"} disabled={!!busy || emailed.current} onClick={() => void send("self")}>I ordered it myself</GhostButton>
          </div>
        </div>
      </div>
      {picking && <SupplierDialog desk={desk} start={supplier} needsEmail={picking === "email"} onClose={() => setPicking(null)} onPick={use} />}
    </div>
  );
}

/** Tick an order off: how many of each came, then put them on the shelf. */
export function OrderArrived({ order: opened, records, photoOf, onDesk, onStock, onBack }: {
  order: SupplierOrder; records: StockroomRecords | null; photoOf: PhotoFinder; onDesk: (d: SupplierDesk) => void; onStock: () => void; onBack: () => void;
}) {
  const w = useShopWords();
  const [order, setOrder] = useState(opened);
  const [came, setCame] = useState<Record<string, string>>(() => Object.fromEntries(opened.lines.map((l) => [l.key, String(left(l))])));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [shelved, setShelved] = useState<null | { total: number; lines: Array<{ key: string; qty: number }> }>(null);
  const [billing, setBilling] = useState(false);
  const [billed, setBilled] = useState(false);
  const [ask, confirmNode] = useConfirm();
  const open = order.lines.filter((l) => left(l) > 0);
  const lines = open.map((l) => ({ key: l.key, qty: Number(came[l.key]) || 0 }));
  const total = lines.reduce((n, l) => n + l.qty, 0);
  const short = open.map((l) => ({ ...l, missing: left(l) - (Number(came[l.key]) || 0) })).filter((l) => l.missing > 0);

  const putAway = async () => {
    if (busy) return;
    if (!total) { setProblem("Type how many came first."); return; }
    setBusy(true); setProblem("");
    const id = deliveryId(order);
    const parts = splitDelivery(lines);
    try {
      if (parts.stockroom.length) {
        const costs = new Map(order.lines.map((l) => [l.key, order.currency === SHOP_CURRENCY ? l.cost : null]));
        const result = await stockroomWriteApi.updateSetting("catalog", stockDelivery(id, parts.stockroom.map((p) => ({ id: p.id, qty: p.qty, cost: costs.get(p.key) ?? null })), records?.states));
        if (result.status !== "saved" && result.status !== "unchanged") throw new Error(describeResult(result).text);
      }
      for (const p of parts.website) {
        const [bookId, variantId] = p.id.split("::");
        const done = await inventoryApi.adjustStock(bookId, variantId || null, { kind: "delta", delta: p.qty }, { reason: "Received", note: `Order ${order.number} from ${order.supplier}`, title: order.lines.find((l) => l.key === p.key)?.title, once: `delivery-${id}-${p.id}` });
        if (!done.ok) throw new Error(`${order.lines.find((l) => l.key === p.key)?.title} couldn't be added to the count. Everything before it was. Press the button again to finish.`);
      }
      const next = await saveDesk(recordDelivery(order.id, { id, at: Date.now(), lines: lines.filter((l) => l.qty > 0) }));
      onDesk(next); onStock();
      setShelved({ total, lines });
      setOrder(next.orders.find((o) => o.id === order.id) || order);
    } catch (e) { setProblem(words(e)); }
    setBusy(false);
  };
  const nothingMore = async () => {
    const some = order.deliveries.length > 0;
    if (!(await ask({ title: some ? "Is nothing more coming?" : "Cancel this order?", message: some ? "The order is finished with what came." : `This doesn't tell ${order.supplier}. Let them know yourself.`, confirmLabel: some ? "Finish the order" : "Cancel the order" }))) return;
    try { onDesk(await saveDesk(closeOrder(order.id, Date.now()))); onBack(); } catch (e) { setProblem(words(e)); }
  };
  const expected = open.reduce((n, l) => n + left(l), 0);
  const missing = short.map((l) => `${l.missing} ${l.title}`);
  return (
    <div className="so so-arrived">
      <PageHead title={shelved ? "On the shelf" : "How many came?"} description={`${order.supplier}, order ${order.number}`} back={{ label: "Reorder", onClick: onBack }} />
      {order.status === "sent" && <PageActions><ActionMenu label="More for this order" text="More" actions={[{ label: order.deliveries.length ? "Nothing more is coming" : "Cancel this order", onSelect: () => void nothingMore() }]} /></PageActions>}
      {shelved ? (
        <BoardTile title={`Order ${order.number}`} tone="mint">
          <p className="rp-btile-big">{shelved.total} <small>{w("copies")} added to your count</small></p>
          {order.status === "sent" && <p className="rp-btile-line">{waitingWords(order, w)} still to come.</p>}
          {billed && <p className="rp-btile-line">Their bill is in Bills to pay.</p>}
        </BoardTile>
      ) : (<div className="so-two">
        <div className="so-side">
        <ListCard label="What came">
          <ul className="so-lines so-came">
            {open.map((l) => {
              const n = Number(came[l.key]) || 0;
              const state = n === left(l) ? "all" : n > left(l) ? "more" : "short";
              return (
                <li key={l.key}>
                  <Photo src={photoOf({ title: l.title, id: l.key.slice(2).split("::")[0] })} name={l.title} size={56} />
                  <div className="so-name"><b>{l.title}</b><span>{l.came ? `${left(l)} still to come of ${l.qty}` : `You ordered ${l.qty}`}</span></div>
                  <input aria-label={`How many ${l.title} came`} inputMode="numeric" value={came[l.key]} onFocus={(e) => e.target.select()} onChange={(e) => { setProblem(""); setCame({ ...came, [l.key]: digits(e.target.value) }); }} />
                  <i data-state={state} role="img" aria-label={state === "all" ? "All of them" : state === "more" ? "More than you ordered" : "Some are missing"}>{state === "all" ? "✓" : "!"}</i>
                </li>
              );
            })}
          </ul>
        </ListCard>
        {short.length > 0 && total > 0 && (
          <div className="so-short" role="status"><b>{missing.slice(0, 3).join(", ")}{missing.length > 3 ? ` and ${missing.length - 3} more` : ""} didn't come</b><span>They stay on the order. You only pay for what came.</span></div>
        )}
        </div>
        <BoardTile title={`From ${order.supplier}`} tone={short.length ? "apricot" : "mint"}>
          <p className="rp-btile-big">{total} <small>of {expected}</small></p>
          <Meter value={total} of={expected} label={`${total} of ${expected} came`} />
          <p className="rp-btile-line">{short.length ? `${expected - total > 0 ? expected - total : short.length} still to come.` : "Everything you ordered is here."}</p>
          <p className="rp-btile-note">Ordered {shopShortDay(dayOf(order.sentAt))}</p>
        </BoardTile>
      </div>)}
      {problem && <p className="so-problem" role="alert">{problem}</p>}
      <div className="so-acts">
        {shelved ? <PrimaryButton onClick={onBack}>Done</PrimaryButton> : <PrimaryButton busy={busy} onClick={() => void putAway()}>{total ? `Put ${total} on the shelf` : "Put them on the shelf"}</PrimaryButton>}
        {!billed && <SecondaryButton onClick={() => setBilling(true)} disabled={busy}>Add their bill</SecondaryButton>}
      </div>
      {billing && <BillDialog order={order} lines={shelved?.lines || lines} onClose={() => setBilling(false)} onSaved={() => { setBilling(false); setBilled(true); if (!shelved) setProblem(""); }} />}
      {confirmNode}
    </div>
  );
}

function BillDialog({ order, lines, onClose, onSaved }: { order: SupplierOrder; lines: Array<{ key: string; qty: number }>; onClose: () => void; onSaved: () => void }) {
  const toast = useRisoToast();
  const id = useRef(`bill-${newId()}`);
  const cost = deliveryCost(order, lines);
  const [form, setForm] = useState(() => ({ ...blankBill(order.currency || SHOP_CURRENCY, dayOf(Date.now())), supplier: order.supplier, desc: `Order ${order.number}`, amount: cost ? cost.toFixed(2) : "", dueDate: dayOf(Date.now() + 30 * 86_400_000) }));
  const [errors, setErrors] = useState<BillErrors>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const save = async () => {
    const checked = checkBill(form);
    if (!checked.ok) { setErrors(checked.errors); return; }
    setErrors({}); setBusy(true); setProblem("");
    try {
      const r = await stockroomWriteApi.updateSetting("taxCenter", (tc) => saveBill(tc as Record<string, any> | null, form, checked.amount, id.current, { now: Date.now() }));
      if (r.status !== "saved" && r.status !== "unchanged") throw new Error(describeResult(r).text);
      toast(`Bill from ${order.supplier} added. Due ${fmtD(form.dueDate)}.`);
      onSaved();
    } catch (e) { setProblem(words(e)); setBusy(false); }
  };
  return (
    <Dialog open onClose={onClose} title={`Bill from ${order.supplier}`} description="It joins Bills to pay. You're told before it's due."
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton busy={busy} onClick={() => void save()}>Add the bill</PrimaryButton></>}>
      <div className="so-form">
        <TextField label={`Amount (${form.currency})`} inputMode="decimal" placeholder="0.00" value={form.amount} error={errors.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        <TextField label="Pay by" type="date" value={form.dueDate} error={errors.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
        <TextField label="Bill number" hint="Optional." value={form.ref} onChange={(e) => setForm({ ...form, ref: e.target.value })} />
        {problem && <p className="so-problem" role="alert">{problem}</p>}
      </div>
    </Dialog>
  );
}

/** Every order so far, newest first. */
export function PastOrders({ desk, records, onArrived, onAgain, onBack }: { desk: SupplierDesk; records: StockroomRecords | null; onArrived: (o: SupplierOrder) => void; onAgain: (o: SupplierOrder) => void; onBack: () => void }) {
  const settings = cleanInvoiceSettings(records?.invoiceSettings, shopProfile.name || "");
  const w = useShopWords();
  const said = (o: SupplierOrder) => (o.status === "cancelled" ? "Cancelled" : o.status === "arrived" ? `Arrived ${shopShortDay(dayOf(o.closedAt || o.sentAt))}` : o.deliveries.length ? "Some arrived" : "On the way");
  const coming = desk.orders.filter((o) => o.status === "sent");
  return (
    <div className="so">
      <PageHead title="Your orders" description="Everything you've ordered from your suppliers." back={{ label: "Reorder", onClick: onBack }} />
      {desk.orders.length > 0 && <Board label="Your orders at a glance">
        <BoardTile title="On the way" media={<TileArt name="truck" />} tone={coming.length ? "sky" : undefined}>
          <p className="rp-btile-big">{coming.length} <small>{coming.length === 1 ? "order" : "orders"}</small></p>
          <p className="rp-btile-line">{coming[0] ? `${waitingWords(coming[0], w)} from ${coming[0].supplier}` : "Nothing is on its way."}</p>
          {coming[0] && <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => onArrived(coming[0])}>It arrived</SecondaryButton></div>}
        </BoardTile>
        <BoardTile title="Arrived" art="parcel" tone="mint" phone>
          <p className="rp-btile-big">{desk.orders.filter((o) => o.status === "arrived").length}</p>
          <p className="rp-btile-note">put on your shelf</p>
        </BoardTile>
        <BoardTile title="Suppliers" art="people" tone="lilac" phone>
          <p className="rp-btile-big">{new Set(desk.orders.map((o) => o.supplier)).size}</p>
          <p className="rp-btile-note">you've ordered from</p>
        </BoardTile>
      </Board>}
      <ListCard label="Your orders">
        <table className="rp-listtable">
          <caption className="rp-sr-only">Orders to suppliers, newest first</caption>
          <thead><tr><th scope="col">Order</th><th scope="col">Status</th><th scope="col" className="rp-num rp-wide">Total</th><th scope="col"><span className="rp-sr-only">Actions</span></th></tr></thead>
          <tbody>{desk.orders.map((o) => {
            const t = orderTotal(o.lines);
            return (
              <tr key={o.id}>
                <td><span className="so-who"><Initials name={o.supplier} /><span><span className="rp-row-name">{o.supplier}</span><span className="rp-row-sub">Order {o.number}, {shopShortDay(dayOf(o.sentAt))}</span></span></span></td>
                <td><StatusBadge tone={o.status === "sent" ? "info" : o.status === "arrived" ? "success" : "neutral"}>{said(o)}</StatusBadge></td>
                <td className="rp-num rp-wide">{t.complete ? fmt(t.total, o.currency) : ""}</td>
                <td className="ls-acts"><ActionMenu label={`More for order ${o.number}`} actions={[
                  ...(o.status === "sent" ? [{ label: "It arrived", onSelect: () => onArrived(o) }] : []),
                  { label: "Order again", onSelect: () => onAgain(o) },
                  { label: "Download", onSelect: () => printOrder(o, dayOf(o.sentAt), settings) },
                ]} /></td>
              </tr>
            );
          })}</tbody>
        </table>
      </ListCard>
    </div>
  );
}
