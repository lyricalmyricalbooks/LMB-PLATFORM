// Unified appointment + retail checkout modal (Bookings Plan 5, Phase 2).
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Minus, Plus, Repeat, ShoppingBag, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { balanceDue, type BookingService } from "../../shared/bookingTimes";
import { calculateDeskCheckout, deskTaxAt, validateSplitTenders, type CheckoutTender, type TenderMethod } from "../../shared/bookingCheckout";
import { deskProducts, deskProductTax, type DeskProduct, type DeskTaxPlace } from "../../shared/deskProducts";
import { matchTaxRate } from "../features/site/taxRate";
import { adminApi } from "./api";
import { bookingsAdmin, type Booking } from "./bookingsApi";
import { moneyText } from "./bookingsView";
import { MONEY_SIGN } from "./moneySign";
import { GhostButton, PrimaryButton, SearchField, SecondaryButton, SelectField, StatusBadge, TextField } from "./riso/components";

const TENDER_LABELS: Record<TenderMethod, string> = {
  cash: "Cash",
  card: "Card (at desk)",
  giftCard: "Gift card",
};

const nameOf = (product: DeskProduct): string => (product.variantName ? `${product.title}, ${product.variantName}` : product.title);

/** One part of the payment; a gift card carries its code, so its balance goes down. */
const part = (method: TenderMethod, amountMinor: number, code: string): CheckoutTender => (method === "giftCard" ? { method, amountMinor, code: code.trim() } : { method, amountMinor });

function GiftCode({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return <TextField label="Gift card code" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)} hint="The amount comes off this card's balance." />;
}

export function BookingCheckoutDialog({ booking: b, service, onClose, onCompleted, onRebook }: {
  booking: Booking;
  service?: BookingService;
  onClose: () => void;
  onCompleted?: () => void;
  onRebook?: (weeks: number) => void;
}) {
  const [catalog, setCatalog] = useState<DeskProduct[] | null>(null);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [addedExtraIds, setAddedExtraIds] = useState<string[]>([]);
  const [retailItems, setRetailItems] = useState<{ product: DeskProduct; quantity: number }[]>([]);
  const [discountInput, setDiscountInput] = useState("");
  const [tipPercent, setTipPercent] = useState<number>(0);
  const [split, setSplit] = useState(false);
  const [method1, setMethod1] = useState<TenderMethod>("card");
  const [method2, setMethod2] = useState<TenderMethod>("cash");
  const [splitAmountInput, setSplitAmountInput] = useState("");
  const [giftCode1, setGiftCode1] = useState("");
  const [giftCode2, setGiftCode2] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ grandTotalMinor: number; retailCount: number } | null>(null);

  useEffect(() => {
    let active = true;
    adminApi.getAllBooks({ includePrivate: false })
      .then((books) => { if (active) setCatalog(deskProducts(books)); })
      .catch(() => { if (active) setCatalogFailed(true); });
    return () => { active = false; };
  }, []);

  const availableExtras = useMemo(() => {
    const existing = new Set((b.extras || []).map((x) => x.id));
    return (service?.extras || []).filter((x) => !existing.has(x.id));
  }, [b.extras, service]);

  const pickedExtras = useMemo(
    () => availableExtras.filter((x) => addedExtraIds.includes(x.id)),
    [availableExtras, addedExtraIds],
  );

  // Products and a taxed service's add-ons carry sales tax. Without the rates the total would be short, so they wait for them.
  const extrasTaxed = !!service?.chargeTax && availableExtras.some((x) => x.priceMinor > 0);
  const [tax, setTax] = useState<{ taxPpm: number; products: DeskTaxPlace } | null>(null);
  const needsTax = extrasTaxed || !!catalog?.length;
  useEffect(() => {
    if (!needsTax) return;
    let active = true;
    bookingsAdmin<{ taxPpm: number; products?: DeskTaxPlace }>("deskTax", { id: b.id })
      .then((r) => { if (active) setTax({ taxPpm: r?.taxPpm || 0, products: r?.products || null }); })
      .catch(() => { if (active) toast.error("Add-ons and products aren't available just now. Close this and open it again to add one."); });
    return () => { active = false; };
  }, [needsTax, b.id]);
  const extrasTaxMinor = extrasTaxed ? deskTaxAt(pickedExtras.reduce((sum, x) => sum + x.priceMinor, 0), tax?.taxPpm || 0) : 0;

  const serviceDueMinor = balanceDue(b);
  const discountNum = Number(discountInput);
  const discountMinor = Number.isFinite(discountNum) && discountNum > 0 ? Math.round(discountNum * 100) : 0;

  const sums = useMemo(() => {
    const bill = {
      serviceDueMinor, addedExtras: pickedExtras, extrasTaxMinor, discountMinor,
      retailItems: retailItems.map(({ product, quantity }) => ({ id: product.key, title: product.title, priceMinor: product.priceMinor, quantity })),
    };
    const { taxMinor } = deskProductTax(retailItems, calculateDeskCheckout(bill).retailDiscountMinor, tax?.products || null, matchTaxRate);
    return { ...bill, retailTaxMinor: taxMinor };
  }, [serviceDueMinor, pickedExtras, extrasTaxMinor, retailItems, discountMinor, tax]);
  const baseCalc = useMemo(() => calculateDeskCheckout(sums), [sums]);

  const tipMinor = tipPercent > 0 ? Math.round((Math.max(0, baseCalc.grandTotalMinor) * tipPercent) / 100) : 0;
  const totalDueMinor = baseCalc.grandTotalMinor + tipMinor;

  const tenders: CheckoutTender[] = useMemo(() => {
    if (totalDueMinor <= 0) return [];
    if (!split) return [part(method1, totalDueMinor, giftCode1)];
    const firstNum = Number(splitAmountInput);
    const firstMinor = Number.isFinite(firstNum) && firstNum > 0 ? Math.min(totalDueMinor, Math.round(firstNum * 100)) : 0;
    const secondMinor = Math.max(0, totalDueMinor - firstMinor);
    const list: CheckoutTender[] = [];
    if (firstMinor > 0) list.push(part(method1, firstMinor, giftCode1));
    if (secondMinor > 0) list.push(part(method2, secondMinor, giftCode2));
    return list;
  }, [totalDueMinor, split, method1, method2, splitAmountInput, giftCode1, giftCode2]);

  const calc = useMemo(() => calculateDeskCheckout({ ...sums, tipMinor, tenders }), [sums, tipMinor, tenders]);

  const matches = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (catalog || []).filter((p) => words.every((w) => `${p.title} ${p.variantName}`.toLowerCase().includes(w)));
  }, [catalog, search]);

  const setRetailQty = (product: DeskProduct, delta: number) => {
    const next = (retailItems.find((r) => r.product.key === product.key)?.quantity || 0) + delta;
    if (delta > 0 && product.stock !== null && next > product.stock) {
      toast.error(`Only ${product.stock} left in stock.`);
      return;
    }
    setRetailItems((prev) => (next <= 0 ? prev.filter((r) => r.product.key !== product.key)
      : prev.some((r) => r.product.key === product.key) ? prev.map((r) => (r.product.key === product.key ? { ...r, quantity: next } : r))
        : [...prev, { product, quantity: next }]));
  };

  const complete = async () => {
    const check = validateSplitTenders(calc.grandTotalMinor, tenders);
    if (!check.ok) { toast.error(check.problem); return; }
    setBusy(true);
    try {
      await bookingsAdmin("deskCheckout", {
        id: b.id,
        addedExtras: addedExtraIds,
        retailItems: retailItems.map(({ product, quantity }) => ({ bookId: product.bookId, variantId: product.variantId, quantity })),
        discountMinor: calc.discountMinor,
        tipMinor: calc.tipMinor,
        tenders,
      });
      toast.success("Checkout complete");
      setDone({ grandTotalMinor: calc.grandTotalMinor, retailCount: retailItems.reduce((n, r) => n + r.quantity, 0) });
      onCompleted?.();
    } catch (e: any) {
      toast.error(e?.message || "Couldn't complete checkout. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const money = (minor: number) => moneyText(minor, b.currency);

  if (done) {
    return (
      <div className="bkg-checkout-done">
        <div className="bkg-checkout-done-head">
          <CheckCircle2 size={28} aria-hidden />
          <div>
            <strong>Paid {money(done.grandTotalMinor)}</strong>
            <p>{b.customer.name} · {b.serviceName}{done.retailCount > 0 ? ` + ${done.retailCount} retail ${done.retailCount === 1 ? "item" : "items"}` : ""}</p>
          </div>
        </div>
        {onRebook && !b.course && (
          <div className="bkg-rebook-bar">
            <span className="bkg-rebook-label"><Repeat size={15} aria-hidden /> Schedule their next visit now</span>
            <div className="bkg-rebook-chips">
              <button type="button" className="bkg-rebook-chip" onClick={() => onRebook(2)}>+2 weeks</button>
              <button type="button" className="bkg-rebook-chip" onClick={() => onRebook(4)}>+4 weeks</button>
              <button type="button" className="bkg-rebook-chip" onClick={() => onRebook(6)}>+6 weeks</button>
              <button type="button" className="bkg-rebook-chip" onClick={() => onRebook(0)}>Pick date</button>
            </div>
          </div>
        )}
        <div className="bkg-checkout-done-actions">
          <PrimaryButton onClick={onClose}>Done</PrimaryButton>
        </div>
      </div>
    );
  }

  return (
    <div className="bkg-checkout-grid">
      <div className="bkg-checkout-left">
        <div className="bkg-checkout-box">
          <p className="bkg-kicker">Appointment</p>
          <div className="bkg-checkout-line">
            <span>{b.serviceName}</span>
            <strong>{money(serviceDueMinor)}</strong>
          </div>
          {availableExtras.length > 0 && (
            <div className="bkg-checkout-extras">
              <span className="bkg-checkout-sub">Add-ons</span>
              <div className="bkg-rebook-chips">
                {availableExtras.map((x) => {
                  const on = addedExtraIds.includes(x.id);
                  return (
                    <button key={x.id} type="button" className="bkg-rebook-chip" data-active={on || undefined}
                      disabled={extrasTaxed && !tax && x.priceMinor > 0}
                      onClick={() => setAddedExtraIds((prev) => (on ? prev.filter((id) => id !== x.id) : [...prev, x.id]))}>
                      {on ? "✓ " : "+ "}{x.name}{x.priceMinor ? ` (${money(x.priceMinor)})` : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="bkg-checkout-box">
          <p className="bkg-kicker"><ShoppingBag size={14} aria-hidden /> Retail items</p>
          {catalog?.length ? (
            <>
              <SearchField label="Find retail item" placeholder="Search products to add…" value={search} onChange={(e) => setSearch(e.target.value)} />
              {matches.length > 0 ? (
                <ul className="bkg-checkout-picks">
                  {matches.slice(0, 6).map((item) => (
                    <li key={item.key}>
                      <button type="button" className="bkg-checkout-pick" onClick={() => setRetailQty(item, 1)} disabled={!tax || item.stock === 0}>
                        <span>{nameOf(item)}</span>
                        <span>
                          {item.stock !== null && <StatusBadge tone={item.stock > 0 ? "neutral" : "danger"}>{item.stock > 0 ? `${item.stock} left` : "Out"}</StatusBadge>}
                          <strong>{money(item.priceMinor)}</strong>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="bkg-quiet">No product matches that.</p>}
              {matches.length > 6 && <p className="bkg-quiet">{matches.length - 6} more. Search to find one.</p>}
            </>
          ) : (
            <p className="bkg-quiet">{catalogFailed ? "Your products couldn't be loaded. Close this and open it again to add one." : catalog ? "No products to sell here yet." : "Loading your products…"}</p>
          )}
          {retailItems.length > 0 && (
            <ul className="bkg-checkout-bag">
              {retailItems.map(({ product, quantity }) => (
                <li key={product.key} className="bkg-checkout-bag-row">
                  <span>{nameOf(product)}</span>
                  <div className="bkg-checkout-qty">
                    <GhostButton size="sm" onClick={() => setRetailQty(product, -1)} aria-label={`Decrease ${nameOf(product)}`}><Minus size={14} aria-hidden /></GhostButton>
                    <span>{quantity}</span>
                    <GhostButton size="sm" onClick={() => setRetailQty(product, 1)} aria-label={`Increase ${nameOf(product)}`}><Plus size={14} aria-hidden /></GhostButton>
                    <strong>{money(product.priceMinor * quantity)}</strong>
                    <GhostButton size="sm" onClick={() => setRetailQty(product, -quantity)} aria-label={`Remove ${nameOf(product)}`}><Trash2 size={14} aria-hidden /></GhostButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="bkg-checkout-right">
        <div className="bkg-checkout-box">
          <p className="bkg-kicker">Summary &amp; payment</p>
          <div className="bkg-checkout-adjust">
            <TextField label={`Discount (${MONEY_SIGN})`} inputMode="decimal" placeholder="0.00" value={discountInput} onChange={(e) => setDiscountInput(e.target.value)} />
            <div>
              <span className="bkg-checkout-sub" id="bkg-tip-label">Tip</span>
              <div className="bkg-checkout-tips" role="group" aria-labelledby="bkg-tip-label">
                {[0, 15, 18, 20].map((pct) => (
                  <button key={pct} type="button" className="bkg-checkout-tip" aria-pressed={tipPercent === pct} data-active={tipPercent === pct || undefined} onClick={() => setTipPercent(pct)}>
                    {pct === 0 ? "No tip" : `${pct}%`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <dl className="bkg-checkout-totals">
            <div><dt>Service balance</dt><dd>{money(calc.serviceDueMinor)}</dd></div>
            {calc.addedExtrasMinor > 0 && <div><dt>Add-ons</dt><dd>{money(calc.addedExtrasMinor)}</dd></div>}
            {calc.extrasTaxMinor > 0 && <div><dt>Tax on add-ons</dt><dd>{money(calc.extrasTaxMinor)}</dd></div>}
            {calc.retailSubtotalMinor > 0 && <div><dt>Retail items</dt><dd>{money(calc.retailSubtotalMinor)}</dd></div>}
            {calc.taxMinor > 0 && <div><dt>Tax on retail items</dt><dd>{money(calc.taxMinor)}</dd></div>}
            {calc.discountMinor > 0 && <div><dt>Discount</dt><dd>−{money(calc.discountMinor)}</dd></div>}
            {calc.tipMinor > 0 && <div><dt>Tip</dt><dd>{money(calc.tipMinor)}</dd></div>}
            <div className="bkg-checkout-grand"><dt>Total due</dt><dd>{money(calc.grandTotalMinor)}</dd></div>
          </dl>

          {calc.grandTotalMinor > 0 && (
            <div className="bkg-checkout-tenders">
              <div className="bkg-checkout-split-head">
                <span className="bkg-checkout-sub">Payment method</span>
                <GhostButton size="sm" onClick={() => { setSplit((s) => !s); setSplitAmountInput(""); }}>
                  {split ? "Single payment" : "Split payment"}
                </GhostButton>
              </div>
              <div className={split ? "bkg-two" : undefined}>
                <SelectField label={split ? "First payment" : "Method"} value={method1} onChange={(e) => setMethod1(e.target.value as TenderMethod)}>
                  <option value="card">{TENDER_LABELS.card}</option>
                  <option value="cash">{TENDER_LABELS.cash}</option>
                  <option value="giftCard">{TENDER_LABELS.giftCard}</option>
                </SelectField>
                {split && (
                  <TextField label={`Amount (${MONEY_SIGN})`} inputMode="decimal" placeholder={(calc.grandTotalMinor / 200).toFixed(2)} value={splitAmountInput} onChange={(e) => setSplitAmountInput(e.target.value)} />
                )}
              </div>
              {method1 === "giftCard" && <GiftCode value={giftCode1} onChange={setGiftCode1} />}
              {split && (
                <div className="bkg-two">
                  <SelectField label="Second payment" value={method2} onChange={(e) => setMethod2(e.target.value as TenderMethod)}>
                    <option value="cash">{TENDER_LABELS.cash}</option>
                    <option value="card">{TENDER_LABELS.card}</option>
                    <option value="giftCard">{TENDER_LABELS.giftCard}</option>
                  </SelectField>
                  <TextField label="Remaining" value={money(Math.max(0, calc.grandTotalMinor - (tenders[0]?.amountMinor || 0)))} disabled />
                </div>
              )}
              {split && method2 === "giftCard" && <GiftCode value={giftCode2} onChange={setGiftCode2} />}
            </div>
          )}

          <div className="bkg-checkout-actions">
            <SecondaryButton onClick={onClose} disabled={busy}>Cancel</SecondaryButton>
            <PrimaryButton onClick={() => void complete()} busy={busy} disabled={!calc.balanced}>
              Complete checkout · {money(calc.grandTotalMinor)}
            </PrimaryButton>
          </div>
        </div>
      </div>
    </div>
  );
}
