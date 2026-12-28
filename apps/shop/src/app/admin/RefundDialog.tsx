// Refund an order, or take items off it before it is sent (24 December 2026). Everything, some of the items or any
// amount; the right side says what will happen before the one button that does it.
import { useEffect, useRef, useState } from "react";
import { Banknote, Mail, PackageCheck, ReceiptText } from "lucide-react";
import { copiesTakenOff, defaultRestockOnRefund } from "./fulfillment";
import { amountText, MONEY_SIGN, SHOP_CURRENCY } from "./moneySign";
import { firstName } from "./PersonFinder";
import { chargedOf, formatMinor, giftCardPaid, refundableMinor, refundedMinor } from "./orderLines";
import { usePhotoFinder } from "./productPhotos";
import { providerName } from "./providerWords";
import { canRestock, mostCopies, pickedMinor, REFUND_REASONS, refundPlanOf, shippingMinor, taxShareMinor, type RefundHow, type RefundPlan } from "./refundWindow";
import { Photo } from "./riso/board";
import { DestructiveButton, Dialog, SecondaryButton, TextField } from "./riso/components";
import { FormToggle } from "./riso/FormKit";
import { Chips, FootSum, Heads, Pan, Stepper, TwoCols } from "./riso/popup";
import { copyWord, useShopWords } from "./shopWords";

export type RefundAsk = { plan: RefundPlan; reason: string; restock: boolean; restockLines: { index: number; quantity: number }[] };
/** What the window opens with: the menu's choice, or what the helper filled in. */
export type RefundStart = { takeOff: boolean; amount?: string; reason?: string; other?: string };

export function RefundDialog({ order, start, byHand, emails, busy, onClose, onRefund }: {
  order: any; start: RefundStart; /** Paid outside the shop's checkout: the owner sends the money back. */ byHand: boolean;
  /** The refund email is on; null when that isn't known. */ emails: boolean | null;
  busy: boolean; onClose: () => void; onRefund: (ask: RefundAsk) => void;
}) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  const { takeOff } = start;
  const left = refundableMinor(order), currency = chargedOf(order).currency;
  // The shop's own money as the order page writes it; a payment in another currency keeps that one's name.
  const home = (minor: number) => `${MONEY_SIGN}${amountText(minor / 100)}`;
  const cash = (minor: number) => (currency === SHOP_CURRENCY ? home(minor) : formatMinor(minor, currency));
  const lines = (order.items || []).map((item: any, index: number) => ({ item, index, max: mostCopies(order, index, takeOff) })).filter((l: any) => l.max > 0);
  const [how, setHow] = useState<RefundHow>(takeOff ? "items" : start.amount ? "amount" : "all");
  const [copies, setCopies] = useState<Record<number, number>>({});
  const [withTax, setWithTax] = useState(true);
  const [withShipping, setWithShipping] = useState(false);
  const [amount, setAmount] = useState(start.amount || "");
  const [restock, setRestock] = useState(() => takeOff || defaultRestockOnRefund(order));
  const [reason, setReason] = useState(start.reason || "Customer request");
  const [other, setOther] = useState(start.other || "");
  // The amount follows what is picked until the owner types one.
  const typed = useRef(!!start.amount);
  const picked = Object.values(copies).reduce((n, q) => n + q, 0);
  useEffect(() => {
    if (how !== "items" || typed.current) return;
    const minor = pickedMinor(order, copies, withTax, withShipping);
    setAmount(minor > 0 ? (minor / 100).toFixed(2) : "");
  }, [how, copies, withTax, withShipping]);

  const plan = refundPlanOf(order, how, takeOff, copies, amount);
  const everything = !plan.error && !plan.partial;
  const back = everything
    ? (order.items || []).reduce((n: number, item: any, i: number) => n + (canRestock(item) ? Math.max(0, (Number(item.quantity) || 0) - copiesTakenOff(order, i)) : 0), 0)
    : how === "items" ? Object.entries(copies).reduce((n, [i, q]) => n + (canRestock(order.items[Number(i)]) ? q : 0), 0) : 0;
  const goesBack = back > 0 && (takeOff || restock);
  const who = firstName(order.customer?.name || "") || "The customer";
  const ship = shippingMinor(order);
  const tax = taxShareMinor(order, pickedMinor(order, copies, false, withShipping));
  const gift = giftCardPaid(order) > 0;
  const giftOnly = gift && !left;
  const through = order.paypalCaptureId ? "PayPal" : providerName();
  const pick = (index: number, n: number) => { typed.current = false; setCopies((all) => ({ ...all, [index]: n })); };
  const choose = (v: RefundHow) => { typed.current = false; setAmount(""); setHow(v); };
  const ready = !plan.error && (reason !== "Other" || !!other.trim());
  const press = everything && giftOnly ? "Refund order" : plan.error ? "Refund" : `Refund ${cash(plan.minor)}`;

  const amountBox = (
    <TextField label={`Amount to refund (${currency})`} asTyped inputMode="decimal" value={amount} placeholder={(left / 100).toFixed(2)}
      onChange={(e) => { typed.current = true; setAmount(e.target.value); }}
      error={amount.trim() && plan.error ? plan.error : undefined} hint={`Up to ${cash(left)}.`} />
  );

  return (
    <Dialog open onClose={busy ? () => {} : onClose} size="wide" title={takeOff ? "Take items off this order" : "Refund order"} unsaved={picked > 0 || !!other.trim() || (how === "amount" && !!amount.trim())}
      description={takeOff ? "They're refunded for what you take off, and the rest of the order carries on as usual." : `${order.customer?.name || "Customer"} · ${order.orderId || order.id} · ${cash(chargedOf(order).minor)} paid${refundedMinor(order) ? `, ${cash(refundedMinor(order))} already refunded` : ""}`}
      footerStart={<FootSum title={plan.error || (!ready ? "Type your reason" : everything && giftOnly ? "The gift card gets its balance back" : `${cash(plan.minor)} back to ${who}`)}>{plan.error ? "" : "This can't be undone."}</FootSum>}
      footer={<>
        <SecondaryButton onClick={onClose} disabled={busy}>Cancel</SecondaryButton>
        <DestructiveButton busy={busy} disabled={!ready || busy} onClick={() => onRefund({
          plan, reason: reason === "Other" && other.trim() ? `Other: ${other.trim()}` : reason, restock: goesBack,
          restockLines: plan.partial && goesBack ? Object.entries(copies).filter(([i, q]) => q > 0 && canRestock(order.items[Number(i)])).map(([index, quantity]) => ({ index: Number(index), quantity })) : [],
        })}>{busy ? "Refunding…" : press}</DestructiveButton>
      </>}>
      <TwoCols
        left={<>
          <Pan title={takeOff ? "What comes off" : "What to refund"}>
            {!takeOff && !giftOnly && <Chips label="What to refund" hideLabel value={how} onChange={choose}
              options={[{ value: "all", label: refundedMinor(order) ? "Everything left" : "Everything" }, ...(lines.length ? [{ value: "items" as const, label: "Some of the items" }] : []), { value: "amount", label: "Another amount" }]} />}
            {how === "all" && <p className="rp-pop-big">{cash(left)}</p>}
            {how === "items" && <>
              <ul className="rp-pop-things">
                {lines.map(({ item, index, max }: any) => {
                  const n = copies[index] || 0;
                  const name = `${item.title}${item.variantName ? ` · ${item.variantName}` : ""}`;
                  return (
                    <li key={index}>
                      <label>
                        <input type="checkbox" checked={n > 0} onChange={(e) => pick(index, e.target.checked ? max : 0)} />
                        <Photo src={photoOf(item)} name={String(item.title || "")} size={48} />
                        <span><strong>{name}</strong><small>{max > 1 ? `${max} × ` : ""}{home(Math.round((Number(item.price) || 0) * 100))}</small></span>
                      </label>
                      {n > 0 && max > 1 && <Stepper of={name} value={String(n)} max={max} onChange={(v) => pick(index, Math.max(1, Math.min(max, Math.floor(Number(v)) || 1)))} />}
                    </li>
                  );
                })}
              </ul>
              {picked > 0 && <>
                {Number(order.tax) > 0 && <FormToggle label="Add their share of the tax" hint={withTax && tax ? `About ${cash(tax)}.` : undefined} checked={withTax} onChange={(v) => { typed.current = false; setWithTax(v); }} />}
                {ship > 0 && <FormToggle label="Add the shipping they paid" hint={`${cash(ship)}.`} checked={withShipping} onChange={(v) => { typed.current = false; setWithShipping(v); }} />}
                {Number(order.discount) > 0 && <Heads title="This order had a discount">They paid {home(Math.round(Number(order.discount) * 100))} less than the prices here, so check the amount.</Heads>}
                {amountBox}
              </>}
            </>}
            {how === "amount" && amountBox}
          </Pan>
        </>}
        right={<>
          <Pan title="Why">
            <Chips label="Refund reason" hideLabel options={REFUND_REASONS} value={reason as (typeof REFUND_REASONS)[number]["value"]} onChange={setReason} />
            {reason === "Other" && <TextField label="Your reason" value={other} maxLength={300} onChange={(e) => setOther(e.target.value)} placeholder="e.g. Price adjustment" />}
          </Pan>
          <Pan title="What happens">
            {back > 0 && !takeOff && <FormToggle label={`Put ${back === 1 ? "it" : "them"} back in stock`} checked={restock} onChange={setRestock}
              hint={plan.partial ? "Anything not sent yet leaves the packing list too." : undefined} />}
            <ul className="rp-pop-then">
              {!giftOnly && <li><Banknote size={18} aria-hidden /><span>{byHand ? "You send the money back yourself, the way they paid. This records it." : `The money goes back through ${through}. It can take a few days to show.`}</span></li>}
              {gift && everything && <li><Banknote size={18} aria-hidden /><span>What they paid by gift card goes back on the card.</span></li>}
              <li><ReceiptText size={18} aria-hidden /><span>{everything ? "The whole order is cancelled." : "The order stays paid and carries on."}</span></li>
              <li><PackageCheck size={18} aria-hidden /><span>{goesBack ? `${back} ${copyWord(w, back)} ${back === 1 ? "goes" : "go"} back in stock${takeOff ? " and off the packing list" : ""}.` : "Stock stays as it is."}</span></li>
              <li><Mail size={18} aria-hidden /><span>{!everything ? `${who} isn't emailed about part of the money, so let them know.`
                : emails === null ? "Your email settings didn't load, so it isn't known whether they'll be emailed." : emails ? `${who} gets your refund email.` : "Your refund email is off, so let them know."}</span></li>
            </ul>
          </Pan>
        </>} />
    </Dialog>
  );
}
