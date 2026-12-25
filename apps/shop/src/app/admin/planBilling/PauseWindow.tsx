// "Pause your shop": for how long, what goes on meanwhile, what shoppers will read, and an email to subscribers the owner
// checks before it goes. The pause itself is the platform's `pause` call. Used here and on Settings › Close shop.
import { useEffect, useState } from "react";
import { Coffee } from "lucide-react";
import { shopBreakWords } from "../../features/site/shopBreak";
import { adminApi } from "../api";
import { Problem, type useChange } from "../BillingHub";
import { peopleText } from "../newsletterIssues";
import { deskCounts } from "../ordersDesk";
import { getOrdersCached } from "../ordersCache";
import { billingCall, type BillingStatus } from "../platformBilling";
import { Dialog, PrimaryButton, SecondaryButton, TextArea, TextField, Toggle } from "../riso/components";
import { Chips, FootSum, Pan, TwoCols } from "../riso/popup";
import { useShopNameForInvoices } from "../stockroom/InvoiceDialogs";
import { dayWords, pauseEnds } from "./planBilling";
import { Ticks } from "./BillWindows";
import type { HubPlan } from "./usePlanBilling";
import "./planBilling.css";

const KEPT = "lm:break-email";
export type BreakEmail = { subject: string; body: string };
/** The email to subscribers that couldn't go when the shop was paused, so the page can offer it again. */
export const unsentBreakEmail = (): BreakEmail | null => { try { return JSON.parse(sessionStorage.getItem(KEPT) || "null"); } catch { return null; } };
export const keepBreakEmail = (email: BreakEmail | null) => { try { if (email) sessionStorage.setItem(KEPT, JSON.stringify(email)); else sessionStorage.removeItem(KEPT); } catch { /* storage blocked */ } };
export const sendBreakEmail = (email: BreakEmail) => adminApi.newsletterAdmin("send", { ...email, buttonText: "", buttonUrl: "", to: "list", itemIds: [] });

export function PauseWindow({ plan, offer, change, months: first = 1, onClose }: {
  plan: HubPlan; offer: NonNullable<BillingStatus["pauseOffer"]>; change: ReturnType<typeof useChange>; months?: number; onClose: () => void;
}) {
  const [months, setMonths] = useState(String(offer.months.includes(first) ? first : offer.months[0]));
  const [message, setMessage] = useState("");
  const [tell, setTell] = useState(false);
  const [checking, setChecking] = useState(false);
  const [readers, setReaders] = useState<number | null>(null);
  const [waiting, setWaiting] = useState<number | null>(null);
  const shopName = useShopNameForInvoices();
  const ends = pauseEnds(Number(months)), day = dayWords(ends);
  const shown = shopBreakWords("paused", { backOn: ends, message });
  const [email, setEmail] = useState<BreakEmail | null>(null);
  useEffect(() => {
    let live = true;
    Promise.resolve().then(() => adminApi.newsletterAdmin("audience", { to: "list" })).then((r) => { if (live) setReaders(r?.audience ?? 0); }, () => { if (live) setReaders(0); });
    Promise.resolve().then(() => getOrdersCached()).then((o) => { if (live) setWaiting(deskCounts(o).needs); }, () => {});
    return () => { live = false; };
  }, []);
  const words = email ?? { subject: `We're back on ${day}`, body: `${shopName || "Our shop"} is taking a short break. You can order again from ${day}.${message.trim() ? `\n\n${message.trim()}` : ""}\n\nThank you for your patience.` };
  const telling = tell && !!readers;
  const pause = async (send: boolean) => {
    // Paused first: an email about a break that didn't start can't be taken back.
    const done = await change.run("pause", async () => {
      keepBreakEmail(send ? words : null);
      try { await billingCall(plan, "pause", { months: Number(months), ...(message.trim() ? { message: message.trim() } : {}) }); }
      catch (e) { keepBreakEmail(null); throw e; }
      if (send) await sendBreakEmail(words).then(() => keepBreakEmail(null), () => { /* kept: the page says it hasn't gone */ });
      return true;
    });
    if (done) onClose();
  };
  const busy = change.busy === "pause";
  const foot = <FootSum title={offer.less ? `${offer.less} less a month` : `${offer.price} a month`}>until {day}</FootSum>;
  if (checking) return (
    <Dialog open onClose={onClose} title="Tell your subscribers" mark={{ icon: <Coffee size={20} />, tone: "sky" }} description={`It goes to ${peopleText(readers ?? 0)} once your shop is paused`} unsaved
      footerStart={foot} footer={<><SecondaryButton disabled={busy} onClick={() => setChecking(false)}>Back</SecondaryButton><PrimaryButton busy={busy} disabled={!words.subject.trim() || !words.body.trim()} onClick={() => void pause(true)}>Pause and send</PrimaryButton></>}>
      <div className="rp-pop">
        <Pan>
          <TextField label="Subject" value={words.subject} onChange={(e) => setEmail({ ...words, subject: e.target.value })} />
          <TextArea label="Message" rows={7} value={words.body} onChange={(e) => setEmail({ ...words, body: e.target.value })} />
        </Pan>
        <Problem error={change.error} />
      </div>
    </Dialog>
  );
  return (
    <Dialog open onClose={onClose} size="wide" title="Pause your shop" mark={{ icon: <Coffee size={20} />, tone: "sky" }} description="Take a break without losing anything"
      footerStart={foot} footer={<><SecondaryButton onClick={onClose}>Not now</SecondaryButton><PrimaryButton busy={busy} onClick={() => (telling ? setChecking(true) : void pause(false))}>{telling ? "Check the email" : "Pause my shop"}</PrimaryButton></>}>
      <TwoCols
        left={<>
          <Pan title="For how long?">
            <Chips label="How long" hideLabel value={months} onChange={setMonths} options={offer.months.map((m) => ({ value: String(m), label: m === 1 ? "1 month" : `${m} months` }))} />
            <p className="pb-text pb-soft">Opens again by itself on {day}. Open it sooner any day.</p>
          </Pan>
          <Pan title="While you're away"><Ticks items={[waiting ? `No new orders. ${waiting === 1 ? "One open order still needs" : `${waiting} open orders still need`} sending first.` : "No new orders come in", "Your address, products and search listings stay", `You pay ${offer.price} a month plus running costs`]} /></Pan>
          {!!waiting && <p className="pb-under rp-hint">While paused, only this page opens, so <a href="#orders">send those orders</a> before you go.</p>}
          {!!readers && <Pan><div className="pb-switch"><span><strong>Tell your subscribers</strong><small>Writes an email for you to check first</small></span><Toggle label="Tell your subscribers" checked={tell} onChange={setTell} /></div></Pan>}
        </>}
        right={<>
          <Pan title="What shoppers see">
            <div className="pb-shut" aria-live="polite"><Coffee size={34} aria-hidden /><strong>{shown.title}</strong><span>{shown.message}</span></div>
            <TextField label="Your message (optional)" maxLength={240} placeholder="We're away until spring. Thank you for waiting." value={message} onChange={(e) => setMessage(e.target.value)} />
          </Pan>
          <Problem error={change.error} />
        </>} />
    </Dialog>
  );
}
