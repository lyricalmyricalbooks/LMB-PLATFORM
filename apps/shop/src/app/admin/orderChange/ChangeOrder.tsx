// Orders › an order › Change order: what is in the order on the left, and what the customer owes or gets back for the
// change on the right. Nothing happens until the one button; the server works out every amount.
import "./change.css";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Minus, Plus, Search, Undo2, X } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "../api";
import { parseMoneyToMinor } from "../orderLines";
import { MONEY_SIGN } from "../moneySign";
import { Photo } from "../riso/board";
import { PageHead, PrimaryButton, SecondaryButton } from "../riso/components";
import { changeApi, ChangeRefused, type ChangeSum, type RefundTo, type Settle } from "./changeApi";
import { askOf, bare, choicesFor, emptyDraft, firstName, lineCapped, lineCopies, lineFixed, openPlace, sum, type Choice, type Draft, type Extra } from "./changeView";

const TROUBLE = "We couldn't work this out just now. Check your connection and try again.";
const paidOn = (order: any) => {
  const d = new Date(order.paidAt || order.createdAt);
  if (Number.isNaN(d.getTime())) return "";
  return d.toDateString() === new Date().toDateString() ? " today" : ` on ${d.toLocaleDateString(undefined, { month: "long", day: "numeric" })}`;
};

function Stepper({ name, value, max = 99, min = 0, onChange }: { name: string; value: number; max?: number; min?: number; onChange: (n: number) => void }) {
  return (
    <span className="co-step" role="group" aria-label={`Quantity of ${name}`}>
      <button type="button" aria-label={`One fewer ${name}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={16} aria-hidden /></button>
      <b aria-live="polite">{value}</b>
      <button type="button" aria-label={`One more ${name}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={16} aria-hidden /></button>
    </span>
  );
}

/** Type part of a name, pick a row. Arrow keys move through the rows, Escape closes them. */
function AddProduct({ books, failed, instead, onRetry, onPick }: { books: any[] | null; failed: boolean; instead: string; onRetry: () => void; onPick: (c: Choice) => void }) {
  const [words, setWords] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const rows = useMemo(() => (books && open ? choicesFor(books, words) : []), [books, words, open]);
  const label = instead ? `Add something instead of ${instead}` : "Add a product";
  const move = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); box.current?.querySelector("input")?.focus(); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const all = Array.from(box.current?.querySelectorAll<HTMLElement>("input, .co-found button:not([disabled])") || []);
    const next = all[all.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1)];
    if (next) { e.preventDefault(); next.focus(); }
  };
  const pick = (c: Choice) => { onPick(c); setWords(""); setOpen(false); };
  return (
    <div className="co-add" ref={box} onKeyDown={move} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <label htmlFor={id}><Search size={19} aria-hidden /><span className="rp-sr-only">{label}</span>
        <input id={id} type="text" autoComplete="off" value={words} placeholder={label} onFocus={() => setOpen(true)} onChange={(e) => { setWords(e.target.value); setOpen(true); }} />
      </label>
      {open && (
        <div className="co-found">
          {failed ? <p role="alert">Your products didn't load. <button type="button" className="co-link" onClick={onRetry}>Try again</button></p>
            : !books ? <p role="status">Loading your products…</p>
              : !rows.length ? <p role="status">Nothing matches "{words.trim()}".</p>
                : <ul>{rows.map((c) => (
                  <li key={`${c.id}|${c.variantId}`}><button type="button" disabled={c.soldOut} onClick={() => pick(c)}>
                    <Photo src={c.photo} name={c.title} size={48} />
                    <span className="co-t"><strong>{c.title}</strong><em>{[c.variantName, c.soldOut ? "Sold out" : c.left != null && c.left <= 5 ? `${c.left} left` : ""].filter(Boolean).join(", ")}</em></span>
                    <b>{sum(Math.round(c.price * 100))}</b>
                  </button></li>
                ))}</ul>}
        </div>
      )}
    </div>
  );
}

const SETTLE: [Settle, (n: string) => string][] = [["link", (n) => `Email ${n} a link to pay`], ["paid", () => "They paid me another way"], ["forgive", () => "Don't charge the difference"]];

export function ChangeOrder({ order, books, onClose, onSaved }: {
  order: any;
  /** The order's own products, for their photos. */
  books: Record<string, any>;
  onClose: () => void;
  /** Saved, or stopped halfway: the order is read again and its page says which. */
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [catalog, setCatalog] = useState<any[] | null>(null);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [total, setTotal] = useState<ChangeSum | null>(null);
  const [working, setWorking] = useState(false);
  const [trouble, setTrouble] = useState("");
  const [settle, setSettle] = useState<Settle>("link");
  const byCard = !!order.stripePaymentIntentId, byPayPal = !byCard && !!order.paypalCaptureId;
  const [refundTo, setRefundTo] = useState<RefundTo>(byCard || byPayPal ? "original" : "self");
  const [saving, setSaving] = useState(false);
  const [again, setAgain] = useState(0);
  const name = firstName(order), number = order.orderId || order.id;
  const items: any[] = Array.isArray(order.items) ? order.items : [];

  const loadCatalog = () => {
    setCatalogFailed(false);
    adminApi.getAllBooks({ includePrivate: false }).then((list: any) => setCatalog(list || []), () => setCatalogFailed(true));
  };
  useEffect(loadCatalog, []);

  const typed = draft.takeOff.trim() ? parseMoneyToMinor(draft.takeOff) : 0;
  const badAmount = typed == null || typed < 0;
  const change = useMemo(() => (badAmount ? null : askOf(order, draft, typed)), [order, draft, typed, badAmount]);
  const key = JSON.stringify(change);
  // One id per change, kept while the same change is tried again, so a lost answer never saves it twice.
  const changeId = useMemo(() => crypto.randomUUID(), [key]);
  useEffect(() => {
    setTrouble("");
    if (!change) { setTotal(null); setWorking(false); return; }
    let alive = true;
    setWorking(true);
    const wait = setTimeout(() => {
      changeApi.preview(order.id, change).then((t) => { if (alive) { setTotal(t); setWorking(false); } }, (err) => {
        if (!alive) return;
        setWorking(false); setTotal(null);
        if (!(err instanceof ChangeRefused && err.code === "nothing")) setTrouble(err instanceof ChangeRefused ? err.message : TROUBLE);
      });
    }, 350);
    return () => { alive = false; clearTimeout(wait); };
  }, [key, again]);

  const setCount = (index: number, quantity: number) => setDraft((d) => ({ ...d, counts: { ...d.counts, [index]: quantity }, extras: quantity ? d.extras.map((x) => (x.insteadOf === index ? { ...x, insteadOf: null } : x)) : d.extras }));
  const setExtra = (at: string, patch: Partial<Extra> | null) => setDraft((d) => ({ ...d, extras: patch ? d.extras.map((x) => (x.key === at ? { ...x, ...patch } : x)) : d.extras.filter((x) => x.key !== at) }));
  const add = (c: Choice) => setDraft((d) => {
    const same = d.extras.find((x) => x.id === c.id && x.variantId === c.variantId);
    if (same) return { ...d, extras: d.extras.map((x) => (x === same ? { ...x, quantity: Math.min(99, x.quantity + 1) } : x)) };
    const { soldOut: _soldOut, left: _left, ...rest } = c;
    return { ...d, extras: [...d.extras, { ...rest, key: `${c.id}|${c.variantId || ""}`, quantity: 1, insteadOf: openPlace(order, d) }] };
  });

  const net = total?.netMinor || 0;
  const ready = !!total && !working && !badAmount && !trouble;
  const save = async () => {
    if (!change || !total || saving) return;
    setSaving(true);
    setTrouble("");
    try {
      const done = await changeApi.save(order.id, { ...change, changeId, netMinor: total.netMinor, ...(net > 0 ? { settle } : net < 0 ? { refundTo } : {}) });
      if (done.emailed === false) toast.error(`Saved, but the email to ${name} didn't go. Send it again from the order.`);
      else toast.success(net > 0 && settle === "link" && done.netMinor > 0 ? `Saved. ${name} has the link.` : net < 0 && refundTo === "original" ? `Saved. ${sum(-net)} is on its way back.` : "Order changed");
      onSaved();
    } catch (err) {
      if (err instanceof ChangeRefused && err.sum) setTotal(err.sum);
      setTrouble(err instanceof ChangeRefused ? err.message : "We lost the connection while saving. Press the button again: it won't be saved twice.");
      // Saved but stopped halfway: the order page shows what is left to do.
      if (err instanceof ChangeRefused && err.code !== "amount_changed") {
        const now = await adminApi.getOrderById(order.id).catch(() => null);
        if ((now?.changes || []).some((c: any) => c?.id === changeId && c.state === "working")) onSaved();
      }
    } finally { setSaving(false); }
  };

  const extraRow = (x: Extra) => {
    const was = x.insteadOf == null ? null : items[x.insteadOf];
    return (
      <li key={x.key}>
        {was ? <span className="co-swap"><Photo src={photoFor(was)} name={was.title} /><Photo src={x.photo} name={x.title} /></span> : <Photo src={x.photo} name={x.title} size={76} />}
        <div className="co-t"><strong>{x.title}</strong><em>{was ? <>Instead of <s>{was.title}</s></> : x.variantName || `${sum(Math.round(x.price * 100))} each`}</em><span className="co-tag" data-tone={was ? "sky" : "mint"}>{was ? "Swapped" : "New"}</span></div>
        <Stepper name={x.title} value={x.quantity} min={1} onChange={(quantity) => setExtra(x.key, { quantity })} />
        <b className="co-money">{sum(Math.round(x.price * 100) * x.quantity)}</b>
        <button type="button" className="co-x" aria-label={`Remove ${x.title}`} onClick={() => setExtra(x.key, null)}><X size={18} aria-hidden /></button>
      </li>
    );
  };
  const photoFor = (item: any) => { const b = books[item.id]; const v = (b?.variants || []).find((y: any) => y.id === item.variantId); return v?.photoUrl || b?.photoUrl || b?.photos?.[0]?.url || item.photoUrl || item.imageUrl || ""; };

  const place = openPlace(order, draft);
  const picks = net > 0 ? SETTLE.map(([id, words]) => ({ id, words: words(name), on: settle === id, pick: () => setSettle(id) }))
    : net < 0 ? ([...(byCard || byPayPal ? [["original", byCard ? "Back to the card they paid with" : "Back to their PayPal"]] : []), ["credit", "As store credit, by email"], ["self", "I've paid them back myself"]] as [RefundTo, string][])
      .map(([id, words]) => ({ id, words, on: refundTo === id, pick: () => setRefundTo(id) })) : [];
  const button = saving ? "Saving…" : net > 0 ? { link: "Save and send the link", paid: "Save as paid", forgive: "Save and let it go" }[settle]
    : net < 0 ? { original: `Save and refund ${sum(-net)}`, credit: `Save and send ${sum(-net)} credit`, self: "Save as paid back" }[refundTo] : "Save the change";
  // The longer bar is the whole width; the part in black is the difference, never too thin to read.
  const most = total ? Math.max(total.paidMinor, total.newTotalMinor, 1) : 1;
  const bar = total ? Math.min(82, Math.max(42, Math.round(Math.min(total.paidMinor, total.newTotalMinor) / most * 100))) : 100;

  return (
    <div className="co-page">
      <PageHead title={`Change order ${number}`} description={`${order.customer?.name || "The customer"} paid ${sum(Math.round((Number(order.total) || 0) * 100))}${paidOn(order)}.`} back={{ label: `Order ${number}`, onClick: onClose }} />
      <div className="co-two">
        <section className="co-card" aria-label="What's in the order">
          <h2>What's in the order</h2>
          <ul className="co-items">
            {items.map((item, index) => {
              const had = lineCopies(order, index);
              if (!had) return null;
              const now = draft.counts[index] ?? had, title = String(item.title || "Item");
              const swaps = draft.extras.filter((x) => x.insteadOf === index);
              if (!now && swaps.length) return swaps.map(extraRow);
              const fixed = lineFixed(item);
              return (
                <li key={index} data-gone={!now || undefined}>
                  <Photo src={photoFor(item)} name={title} size={76} />
                  <div className="co-t"><strong>{title}</strong><em>{fixed ? "Sent by email" : item.promoGift ? "Free gift" : [item.variantName, `${sum(Math.round((Number(item.price) || 0) * 100))} each`].filter(Boolean).join(", ")}</em>
                    {now !== had && <span className="co-tag" data-tone={now > had ? "mint" : "apricot"}>{!now ? "Taken off" : now > had ? `${now - had} more` : `${had - now} fewer`}</span>}</div>
                  {fixed ? <span className="co-fixed">{had}</span> : now ? <Stepper name={title} value={now} max={lineCapped(item) ? had : 99} onChange={(n) => setCount(index, n)} /> : <span />}
                  <b className="co-money">{sum(item.promoGift ? 0 : Math.round((Number(item.price) || 0) * 100) * now)}</b>
                  {fixed ? <span /> : now ? <button type="button" className="co-x" aria-label={`Take off ${title}`} onClick={() => setCount(index, 0)}><X size={18} aria-hidden /></button>
                    : <button type="button" className="co-x" aria-label={`Put ${title} back`} title="Put it back" onClick={() => setCount(index, had)}><Undo2 size={18} aria-hidden /></button>}
                </li>
              );
            })}
            {draft.extras.filter((x) => x.insteadOf == null).map(extraRow)}
          </ul>
          <AddProduct books={catalog} failed={catalogFailed} instead={place == null ? "" : String(items[place]?.title || "")} onRetry={loadCatalog} onPick={add} />
          {Number(order.shipping) > 0 && <div className="co-line"><strong>Delivery</strong><b className="co-money">{sum(Math.round(Number(order.shipping) * 100))}</b></div>}
          <div className="co-line">
            <label htmlFor="co-off" className="co-t"><strong>Take something off</strong><em>A code they forgot, or a thank you</em></label>
            <span className="co-box" data-bad={badAmount || undefined}><i>{MONEY_SIGN}</i><input id="co-off" inputMode="decimal" autoComplete="off" placeholder="0" value={draft.takeOff} aria-invalid={badAmount || undefined} aria-describedby={badAmount ? "co-off-bad" : undefined} onChange={(e) => { const takeOff = e.target.value; setDraft((d) => ({ ...d, takeOff })); }} /></span>
          </div>
          {badAmount && <p id="co-off-bad" role="alert" className="rp-error-text">Enter an amount, like 5 or 5.50.</p>}
        </section>

        <aside className="co-sum" data-tone={!total || !net ? "plain" : net > 0 ? "mint" : "sky"} aria-label="What it comes to" aria-busy={working || saving}>
          {!total ? (
            <div className="co-start"><h2>{trouble ? "This change can't be saved" : working ? "Working it out…" : "Nothing changed yet"}</h2>
              {trouble ? <><p role="alert">{trouble}</p>{trouble === TROUBLE && <SecondaryButton onClick={() => setAgain((n) => n + 1)}>Try again</SecondaryButton>}</>
                : !working && <p>Change a quantity, or add or take off a product. What {name} owes or gets back shows here first.</p>}</div>
          ) : <>
            <div role="status"><h2>{net > 0 ? `${name} still owes` : net < 0 ? `${name} gets back` : "It comes to the same"}</h2><p className="co-big">{net ? sum(Math.abs(net)) : "Even"}</p></div>
            {net !== 0 && <div className="co-bars" aria-hidden="true">
              <div style={net > 0 ? { width: `${bar}%` } : undefined}><span>Paid</span><b>{sum(total.paidMinor)}</b>{net < 0 && <u style={{ width: `${100 - bar}%` }}>−{bare(-net)}</u>}</div>
              <div data-now="" style={net < 0 ? { width: `${bar}%` } : undefined}><span>New total</span><b>{sum(total.newTotalMinor)}</b>{net > 0 && <u style={{ width: `${100 - bar}%` }}>+{bare(net)}</u>}</div>
            </div>}
            {picks.length > 0 && <div className="co-picks" role="radiogroup" aria-label={net > 0 ? "How the difference is paid" : "How the money goes back"}>
              {picks.map((p) => <label key={p.id} data-on={p.on || undefined}><input type="radio" name="co-how" checked={p.on} onChange={p.pick} /><i aria-hidden="true" />{p.words}</label>)}
            </div>}
            {trouble && <p role="alert" className="co-trouble">{trouble}</p>}
            <PrimaryButton disabled={saving || !(ready || (total && trouble && !working))} onClick={save}>{button}</PrimaryButton>
          </>}
        </aside>
      </div>
    </div>
  );
}
