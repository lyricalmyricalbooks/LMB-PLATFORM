// The trade order page (/account/trade): every product with the shop's own prices, how many of each, and what it comes to.
// It fills the shopper's own bag and then goes to checkout, so there is one way to pay and one set of rules. A signed-in
// shop that isn't approved can ask here. In Studio's preview the figures are made up and nothing is asked, saved or bagged.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Minus, Plus } from "lucide-react";
import { Link, useNavigate } from "react-router";
import type { User } from "firebase/auth";
import { cartLineKey, useCart, type CartItem } from "../../../CartContext";
import { askForTrade, loadTradeSheet, rememberTradeNumber, savedTradeNumber, type TradePrices, type TradeSheet } from "../../../lib/tradeSheet";
import { orderChargedTotal } from "../orderMoney";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import type { AccountHome } from "./accountHome";
import { AccountPhoto } from "./AccountPhoto";
import { inAccountPreview } from "./accountPreview";
import { dueLine, orderPath, type Copy } from "./accountRules";
import { MOST_ON_A_LINE, rowKey, stepAt, tradeRows, tradeSum, type TradeRow } from "./tradeOrder";
import { TRADE_CSS } from "./tradeStyle";

const SAMPLE: TradePrices = { state: "approved", name: "Harbour Goods", terms: 30, percentOff: 40, steps: [{ minQty: 12, percentOff: 45 }, { minQty: 36, percentOff: 50 }], minimum: 250, own: {} };
/** A long list gets a search box. */
const FIND_FROM = 12;
const PLAIN = (i: CartItem) => !i.addOns?.length && !i.repeat && !i.giftCard && i.chosenPrice === undefined;

type Props = { design: any; user: User; books: any[]; invoices: NonNullable<AccountHome["trade"]>["invoices"]; formatPrice: (n: number) => string };

export function TradeOrder({ design, user, books, invoices, formatPrice }: Props) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const [preview] = useState(inAccountPreview);
  const [sheet, setSheet] = useState<TradeSheet | null>(preview ? SAMPLE : null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    if (preview) return;
    setFailed(false);
    loadTradeSheet().then(setSheet, () => setFailed(true));
  }, [preview]);
  useEffect(load, [load, user.uid]);

  if (failed) return (
    <div role="alert" className="fm-acct-sec fm-acct-empty"><p>{copy("accountPartError")}</p><button type="button" className="fm-track-btn" onClick={load}>{copy("accountHistoryRetry")}</button></div>
  );
  if (!sheet || !books.length) return <p role="status" className="fm-acct-sec fm-acct-wait"><Loader2 className="animate-spin" size={18} aria-hidden="true" /> {copy("accountPartLoading")}</p>;
  return (
    <div {...regionProps("accountTrade")}>
      <style>{TRADE_CSS}</style>
      {sheet.state === "approved" ? <OrderSheet design={design} books={books} prices={sheet} preview={preview} formatPrice={formatPrice} />
        : <AskToJoin copy={copy} email={user.email || ""} asked={sheet.state === "asked"} open={sheet.asks} />}
      {invoices.length > 0 && (
        <section aria-labelledby="fm-acct-unpaid" className="fm-acct-sec fm-acct-part">
          <h2 id="fm-acct-unpaid" className="fm-acct-h2">{copy("accountTradeUnpaid")}</h2>
          <ul className="fm-acct-lines">
            {invoices.map((bill) => <li key={bill.id} className="fm-acct-plain">
              <div>
                <Link to={orderPath(bill)} className="fm-acct-u">{copy("accountOrderNumber", { order: bill.orderId })}</Link>
                {bill.dueAt && <p className={Date.parse(bill.dueAt) < Date.now() ? undefined : "fm-acct-soft"}>{dueLine(bill.dueAt, copy)}</p>}
              </div>
              <span translate="no">{orderChargedTotal(bill, formatPrice)}</span>
            </li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

/** The bag this page writes to: the shopper's own, or a made-up one in Studio's preview. */
function useOrderBag(rows: TradeRow[], preview: boolean) {
  const bag = useCart();
  const [sample, setSample] = useState<Record<string, number>>(() => {
    const open = rows.filter((r) => !r.soldOut);
    return Object.fromEntries([12, 6, 36].flatMap((n, i) => (open[i] ? [[open[i].key, n]] : [])));
  });
  const cart = useMemo<CartItem[]>(() => (preview
    ? rows.flatMap((r) => (sample[r.key] ? [{ id: r.id, variantId: r.variantId, variantName: r.variantName, title: r.title, price: r.shopPrice, quantity: sample[r.key], photoUrl: "", stripePriceId: "" } as CartItem] : []))
    : bag.cart), [preview, rows, sample, bag.cart]);
  const lineOf = (row: TradeRow) => cart.find((i) => rowKey(i.id, i.variantId) === row.key && PLAIN(i));
  const set = (row: TradeRow, wanted: number) => {
    const next = Math.max(0, Math.min(MOST_ON_A_LINE, wanted)), line = lineOf(row), now = line?.quantity || 0;
    if (next === now) return;
    if (preview) setSample((all) => ({ ...all, [row.key]: next }));
    else if (!line) bag.addToCart(row.book, row.variant, next, { quiet: true });
    else if (!next) bag.removeFromCart(line.lineKey || cartLineKey(line));
    else bag.updateQuantity(line.lineKey || cartLineKey(line), next - now);
  };
  return { cart, set, quantity: (row: TradeRow) => lineOf(row)?.quantity || 0 };
}

function OrderSheet({ design, books, prices, preview, formatPrice }: { design: any; books: any[]; prices: TradePrices; preview: boolean; formatPrice: (n: number) => string }) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const navigate = useNavigate();
  const rows = useMemo(() => tradeRows(books, prices), [books, prices]);
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const bag = useOrderBag(rows, preview);
  const sum = useMemo(() => tradeSum(bag.cart, (id) => byId.get(id), prices), [bag.cart, byId, prices]);
  const [find, setFind] = useState("");
  const [number, setNumber] = useState(preview ? "" : savedTradeNumber);
  const asked = find.trim().toLowerCase();
  const shown = asked ? rows.filter((r) => `${r.title} ${r.variantName}`.toLowerCase().includes(asked)) : rows;
  const part = prices.minimum ? Math.min(100, (sum.goods / prices.minimum) * 100) : 100;
  const ready = sum.count > 0 && sum.short === 0;

  return (
    <div className="fm-trade">
      <div className="fm-trade-list">
        <p className="fm-trade-who">{prices.name && <strong>{prices.name}</strong>}<span>{prices.terms > 0 ? copy("accountTradeTerms", { days: prices.terms }) : copy("accountTradeCard")}</span></p>
        {rows.length > FIND_FROM && <input type="search" className="fm-track-input" aria-label={copy("accountTradeFind")} placeholder={copy("accountTradeFind")} value={find} onChange={(e) => setFind(e.target.value)} />}
        {!shown.length && <p className="fm-acct-soft fm-trade-none">{copy("accountTradeNothing")}</p>}
        <ul>
          {shown.map((row) => {
            const quantity = bag.quantity(row), on = stepAt(row, sum.pieces.get(row.id) || 0), title = [row.title, row.variantName].filter(Boolean).join(", ");
            return (
              <li key={row.key} className="fm-trade-row" data-in={quantity > 0 ? "" : undefined}>
                <AccountPhoto design={design} book={{ ...row.book, photos: row.photo ? [row.photo] : [] }} sizes="104px" />
                <div className="fm-trade-name">
                  <h2>{row.title}</h2>
                  <p className="fm-acct-soft">{row.variantName && <>{row.variantName}<br /></>}<span translate="no">{copy("accountTradeShops", { price: formatPrice(row.shopPrice) })}</span></p>
                </div>
                <ol className="fm-trade-steps" data-steps={row.steps.length}>
                  {row.steps.map((step, n) => <li key={step.minQty} data-on={n === on ? "" : undefined}><b translate="no">{formatPrice(step.price)}</b>{row.steps.length > 1 ? copy("accountTradeStep", { count: step.minQty }) : copy("accountTradeEach")}</li>)}
                </ol>
                {row.soldOut && !quantity ? <span className="fm-acct-soft fm-trade-gone">{copy("accountTradeSoldOut")}</span> : (
                  <div className="fm-trade-qty" data-empty={quantity ? undefined : ""}>
                    <button type="button" aria-label={copy("cartDecreaseAria", { title })} disabled={!quantity} onClick={() => bag.set(row, quantity - 1)}><Minus size={15} aria-hidden="true" /></button>
                    <input inputMode="numeric" autoComplete="off" aria-label={copy("accountTradeQty", { title })} value={quantity} onFocus={(e) => e.target.select()}
                      onChange={(e) => bag.set(row, Number(e.target.value.replace(/\D/g, "").slice(-3)) || 0)} />
                    <button type="button" aria-label={copy("cartIncreaseAria", { title })} disabled={quantity >= MOST_ON_A_LINE} onClick={() => bag.set(row, quantity + 1)}><Plus size={15} aria-hidden="true" /></button>
                  </div>
                )}
                <span className="fm-trade-sum" translate="no">{quantity ? formatPrice((row.steps[Math.max(0, on)]?.price ?? row.shopPrice) * quantity) : ""}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <aside className="fm-trade-total" aria-label={copy("accountTradeTotal")}>
        <p className="fm-trade-pair fm-trade-wide"><span>{copy("accountTradePieces")}</span><span translate="no">{sum.count}</span></p>
        {sum.saved > 0 && <p className="fm-trade-pair fm-trade-wide"><span>{copy("accountTradeSaved")}</span><span translate="no">{formatPrice(sum.saved)}</span></p>}
        {prices.minimum > 0 && (
          <div className="fm-trade-least">
            <p className="fm-trade-pair" role="status"><span>{copy("accountTradeSmallest", { price: formatPrice(prices.minimum) })}</span><span>{sum.short ? copy("accountTradeMore", { price: formatPrice(sum.short) }) : copy("accountTradeReached")}</span></p>
            <span className="fm-trade-meter" aria-hidden="true"><i style={{ width: `${part}%` }} /></span>
          </div>
        )}
        <label className="fm-trade-wide">{copy("accountTradeNumber")}
          <input className="fm-track-input" autoComplete="off" maxLength={40} value={number} onChange={(e) => { setNumber(e.target.value); if (!preview) rememberTradeNumber(e.target.value); }} />
        </label>
        <p className="fm-trade-pair fm-trade-big"><span>{copy("accountTradeTotal")}</span><strong translate="no">{formatPrice(sum.goods)}</strong></p>
        <button type="button" className="fm-track-btn" disabled={!ready} onClick={() => { if (!preview) navigate("/checkout"); }}>{copy("accountTradeGo")}</button>
      </aside>
    </div>
  );
}

function AskToJoin({ copy, email, asked, open }: { copy: Copy; email: string; asked: boolean; open: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "sent" | "failed">(asked ? "sent" : "idle");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  if (state === "sent") return <p role="status" className="fm-acct-sec fm-trade-note">{copy("accountTradeAsked", { email })}</p>;
  if (!open) return <p className="fm-acct-sec fm-acct-soft">{copy("accountTradeNot")}</p>;
  return (
    <form className="fm-acct-sec fm-trade-ask" onSubmit={async (e) => {
      e.preventDefault();
      if (!name.trim() || state === "busy") return;
      setState("busy");
      try { await askForTrade(name.trim(), note.trim()); setState("sent"); } catch { setState("failed"); }
    }}>
      <p className="fm-trade-note">{copy("accountTradeAskText")}</p>
      <label>{copy("accountTradeAskName")}<input className="fm-track-input" required maxLength={120} autoComplete="organization" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label>{copy("accountTradeAskNote")}<textarea className="fm-track-input" rows={4} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {state === "failed" && <p role="alert">{copy("accountTradeAskFailed")}</p>}
      <button type="submit" className="fm-track-btn" disabled={state === "busy" || !name.trim()} aria-busy={state === "busy"}>{copy("accountTradeAskButton")}</button>
    </form>
  );
}
