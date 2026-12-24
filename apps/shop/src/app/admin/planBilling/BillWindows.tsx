// The Plan and billing page's windows about bills: what's in the next one, one past bill, and sending bills to a bookkeeper.
import { useCallback, useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Printer, Receipt, Send } from "lucide-react";
import { billPage, printBill } from "../billPaper";
import { billCoversWords, billingCall, moneyLike, trendWords, type Bill, type CostTracker } from "../platformBilling";
import { planDate } from "../platformPlan";
import type { ShopHelperStatus } from "../shopHelper";
import { Checkbox, Dialog, PrimaryButton, SecondaryButton, TextField, useRisoToast } from "../riso/components";
import { Chips, FootSum, Pan, TwoCols } from "../riso/popup";
import { Problem } from "../BillingHub";
import { billText, busierBill, busyTimes, dayWords, perOrderWords, type Busy, type NextBill } from "./planBilling";
import type { PlanBilling } from "./usePlanBilling";

export function Ticks({ items }: { items: string[] }) {
  return <ul className="pb-ticks">{items.map((t) => <li key={t}><Check size={18} aria-hidden /><span>{t}</span></li>)}</ul>;
}

/** What to look at when the bill feels high: only what this shop really has, each with the place to do it. */
export function savings({ next, costs, helper, canPause }: { next: NextBill; costs: CostTracker | null | undefined; helper: ShopHelperStatus | null; canPause: boolean }): Array<{ id: "helper" | "emails" | "pause"; title: string; note: string; button: string }> {
  const list: ReturnType<typeof savings> = [];
  if (helper?.available && helper.on && !helper.trial) list.push({ id: "helper", title: "Lower the helper's limit", note: `It stops at ${moneyLike(next.total, helper.limitCents)} a month now`, button: "Change limit" });
  const soFar = costs?.soFar?.cents ?? 0, emails = costs?.groups.find((g) => g.id === "emails")?.cents ?? 0;
  if (soFar && emails / soFar >= 0.2) list.push({ id: "emails", title: "Send newsletters to a group", note: "Each email costs a little, so fewer readers cost less", button: "See groups" });
  if (canPause) list.push({ id: "pause", title: "Take a break", note: "Pay a small part of the fee while you're away", button: "Pause my shop" });
  return list;
}

export function NextBillWindow({ next, costs, helper, orders, cardWords, canPause, busier, onClose, onHelper, onPause }: {
  next: NextBill; costs: CostTracker | null | undefined; helper: ShopHelperStatus | null; /** Paid orders this month. */ orders: number; cardWords: string; canPause: boolean;
  /** Opened from "What if I get busier?". */ busier: boolean; onClose: () => void; onHelper: () => void; onPause: () => void;
}) {
  const toast = useRisoToast();
  const [busy, setBusy] = useState<Busy>(busier ? "twice" : "now");
  const measured = !!costs?.measured && !!costs.monthEnd;
  const guess = measured ? busierBill(next, costs!, helper, busy) : null;
  const trend = costs ? trendWords(costs) : "";
  const day = next.date ? dayWords(next.date) : "";
  const tips = savings({ next, costs, helper, canPause });
  const copy = async () => {
    try { await navigator.clipboard.writeText(billText(next, day)); toast("Copied. Paste it anywhere."); } catch { toast("Your browser wouldn't copy it. Try again.", { tone: "err" }); }
  };
  const go = (id: string) => { if (id === "helper") onHelper(); else if (id === "pause") onPause(); else { onClose(); window.location.hash = "#newsletter"; } };
  const why = costs?.reasons ?? [];
  // Asked "What if I get busier?": on a phone that part is below the lines, so it is brought up.
  const askedBusier = useCallback((el: HTMLDivElement | null) => { if (busier) el?.scrollIntoView?.({ block: "nearest" }); }, [busier]);
  return (
    <Dialog open onClose={onClose} size="wide" savesItself title="What's in your next bill" mark={{ icon: <Receipt size={20} />, tone: "mint" }}
      description={[day || "When your trial ends", cardWords && `paid with ${cardWords}`].filter(Boolean).join(", ")}
      footerStart={<FootSum title={next.total}>{next.estimate ? `Estimate${day ? ` for ${day}` : ""}` : day}</FootSum>}
      footer={<><SecondaryButton icon={<Copy size={16} aria-hidden />} onClick={() => void copy()}>Copy as text</SecondaryButton><PrimaryButton onClick={onClose}>Done</PrimaryButton></>}>
      <TwoCols
        left={<>
          <Pan title="Line by line">
            <dl className="pb-lines">
              {next.parts.map((p) => <div key={p.id}><dt>{p.label}{p.detail && <small>{p.detail}</small>}</dt><dd>{p.text}</dd></div>)}
              {next.taxLater && <div><dt>Tax<small>Added when the bill is made</small></dt><dd /></div>}
            </dl>
          </Pan>
          {(why.length > 0 || trend) && <Pan title="Why it's changing">{why.length ? <Ticks items={why} /> : <p className="pb-text">Running costs: {trend.replace(/^./, (c) => c.toLowerCase())}.</p>}</Pan>}
        </>}
        right={<>
          {guess && (
            <div className="pb-tint" data-tone="apricot" ref={askedBusier}>
              <Pan title="If things get busier">
                <Chips label="How busy" hideLabel value={busy} onChange={setBusy} options={[{ value: "now", label: "Like now" }, { value: "twice", label: "Twice as busy" }, { value: "launch", label: "A big launch" }]} />
                <p className="pb-mid" aria-live="polite">{guess.text}</p>
                <p className="pb-text">{busy === "now" ? "A month like this one." : `About ${guess.moreText} more${orders ? `, for about ${(orders * busyTimes(busy)).toLocaleString("en-CA")} orders instead of ${orders.toLocaleString("en-CA")}` : `, with ${busyTimes(busy)} times the visits`}.`}</p>
              </Pan>
            </div>
          )}
          <Pan title="Ways to spend less">
            {tips.length > 0 && <ul className="pb-tips">{tips.map((t) => <li key={t.id}><span><strong>{t.title}</strong><small>{t.note}</small></span><SecondaryButton size="sm" onClick={() => go(t.id)}>{t.button}</SecondaryButton></li>)}</ul>}
            <p className="rp-hint">Your photos are already made smaller for shoppers by themselves.</p>
          </Pan>
          {measured && perOrderWords(costs!, orders) && <p className="rp-hint pb-under">{perOrderWords(costs!, orders)} so far this month.</p>}
        </>} />
    </Dialog>
  );
}

/** One past bill as it was sent, to read, print or save. */
export function BillWindow({ bill, why, onClose }: { bill: Bill; why: string; onClose: () => void }) {
  const html = useMemo(() => billPage(bill), [bill]);
  const covers = billCoversWords(bill.covers);
  return (
    <Dialog open onClose={onClose} size="lg" savesItself title={`Bill ${bill.number || (bill.date ? planDate(bill.date) : "")}`.trim()} mark={{ icon: <Receipt size={20} />, tone: "mint" }}
      description={[bill.date && planDate(bill.date), covers && `for ${covers}`].filter(Boolean).join(", ")}
      footerStart={<FootSum title={bill.amount}>{why}</FootSum>}
      footer={<>
        {bill.pdfUrl && <a className="rp-btn rp-btn-secondary" href={bill.pdfUrl} target="_blank" rel="noopener noreferrer" aria-label={`Download bill ${bill.number} as a PDF from Stripe`}><ExternalLink size={16} aria-hidden /> Stripe PDF</a>}
        <PrimaryButton icon={<Printer size={16} aria-hidden />} onClick={() => printBill(bill)} aria-label={`Print or save bill ${bill.number}`}>Print or save</PrimaryButton>
      </>}>
      <iframe className="pb-sheet" title={`Bill ${bill.number}`} srcDoc={html} sandbox="" />
    </Dialog>
  );
}

/** Sends chosen bills to a bookkeeper: one email with a link to each. */
export function SendBillsWindow({ data, onClose }: { data: PlanBilling; onClose: () => void }) {
  const toast = useRisoToast();
  const list = (data.bills ?? []).filter((b) => b.pdfUrl || b.pageUrl || b.paper).slice(0, 24);
  const [email, setEmail] = useState(data.details?.bookkeeper ?? "");
  const [picked, setPicked] = useState<string[]>(() => list.slice(0, 1).map((b) => b.id));
  const send = async () => {
    const done = await data.change.run("send-bills", () => billingCall<{ sent: number; to: string; sample?: boolean }>(data.plan, "bills/send", { email: email.trim(), invoiceIds: picked }));
    if (!done) return;
    toast(done.sample ? `Practice shop: nothing was emailed. ${done.to} is remembered.` : `${done.sent === 1 ? "One bill is" : `${done.sent} bills are`} on the way to ${done.to}.`);
    onClose();
  };
  const all = picked.length === list.length;
  return (
    <Dialog open onClose={onClose} title="Send bills to your bookkeeper" mark={{ icon: <Send size={20} />, tone: "sky" }} description="One email, with a link to each bill"
      footerStart={<FootSum title={picked.length === 1 ? "1 bill" : `${picked.length} bills`}>{email.trim() || "Add their email"}</FootSum>}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={!picked.length || !email.trim()} busy={data.change.busy === "send-bills"} onClick={() => void send()}>Send</PrimaryButton></>}>
      <div className="rp-pop">
        <Pan><TextField label="Their email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} hint="We'll remember it for next time." /></Pan>
        <Pan title="Which bills?">
          {list.length > 1 && <Checkbox label={all ? "All of them" : `All ${list.length}`} checked={all} onChange={() => setPicked(all ? [] : list.map((b) => b.id))} />}
          <ul className="pb-pick">
            {list.map((b) => <li key={b.id}><Checkbox label={<span className="pb-pick-row"><span>{b.date ? planDate(b.date) : b.number}</span><b>{b.amount}</b></span>} checked={picked.includes(b.id)} onChange={() => setPicked((p) => (p.includes(b.id) ? p.filter((x) => x !== b.id) : [...p, b.id]))} /></li>)}
          </ul>
        </Pan>
        <Problem error={data.change.error} />
      </div>
    </Dialog>
  );
}
