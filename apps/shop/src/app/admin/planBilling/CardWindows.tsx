// The Plan and billing page's windows about what you pay for: your saved cards, adding the bank feed, and the helper's limit.
import { useState } from "react";
import { CreditCard, Landmark, MessageCircle, Plus } from "lucide-react";
import { Problem, type useChange } from "../BillingHub";
import { PlaidLogo } from "../stockroom/PlaidLogo";
import { bankFeedPriceWords, billAmount, billingCall, moneyLike, type BankFeedAddOn, type SavedCard } from "../platformBilling";
import { helperLimitCents } from "../ShopHelperCard";
import { shopHelperApi, type ShopHelperStatus } from "../shopHelper";
import { ActionMenu, Dialog, EmptyState, ErrorState, LoadingState, PrimaryButton, SecondaryButton, StatusBadge, TextField, useConfirm, useRisoToast } from "../riso/components";
import { Chips, FootSum, Pan, TwoCols } from "../riso/popup";
import "../settingsBoards.css";
import { bankFeedCents, type NextBill } from "./planBilling";
import { Ticks } from "./BillWindows";
import type { HubPlan, PlanBilling } from "./usePlanBilling";

const expires = (card: SavedCard) => (card.expMonth && card.expYear ? `Expires ${String(card.expMonth).padStart(2, "0")}/${card.expYear}` : "");

/** Every saved card: which one pays, which one steps in if it is declined, and adding another. */
export function CardsWindow({ data, onAdd, onClose }: { data: PlanBilling; onAdd: (backup: boolean) => void; onClose: () => void }) {
  const { plan, cards, failed, change, billing } = data;
  const [confirm, dialog] = useConfirm();
  const pays = cards?.find((c) => c.primary), backup = cards?.find((c) => c.backup);
  const run = (name: string, call: string, body: Record<string, unknown>) => void change.run(name, () => billingCall(plan, call, body));
  const remove = async (card: SavedCard) => {
    if (await confirm({ title: "Remove this card?", message: `${card.words} will be taken off your account.`, confirmLabel: "Remove card" })) run("card-work", "payment-methods/remove", { cardId: card.id });
  };
  return (
    <>
      <Dialog open onClose={onClose} savesItself title="Your cards" mark={{ icon: <CreditCard size={20} />, tone: "apricot" }} description="Saved by our payment partner. We never see the full number."
        footerStart={<FootSum title={pays ? `${pays.words} pays` : "No card yet"}>{pays && (backup ? `${backup.words} steps in if it's declined` : "No backup card")}</FootSum>}
        footer={<PrimaryButton onClick={onClose}>Done</PrimaryButton>}>
        <div className="rp-pop">
          <Problem error={change.error} />
          {failed.cards && cards === null ? <ErrorState title="Cards not loaded" description={failed.cards} onRetry={() => void data.loadParts()} />
            : cards === null ? <LoadingState label="Reading your cards…" />
            : !cards.length ? <EmptyState inline icon={<CreditCard size={20} aria-hidden />} title="No card yet" description={billing?.status === "trialing" ? "Add one before your trial ends so your shop stays open. You won't be charged until then." : "Add a card to keep your shop open."} />
            : (
              <Pan>
                <ul className="pb-cards">
                  {cards.map((card) => (
                    <li key={card.id} data-card={card.id}>
                      <span className="st-card" aria-hidden="true"><span>{card.last4}</span></span>
                      <span className="pb-card-words"><strong>{card.words}</strong><small>{[card.primary ? "Pays your bills" : card.backup ? "Backup, if the other is declined" : "", expires(card)].filter(Boolean).join(". ")}</small></span>
                      {card.expired && <StatusBadge tone="danger">Expired</StatusBadge>}
                      {!card.primary && (
                        <ActionMenu label={`Change ${card.words}`} actions={[
                          { label: "Pay with this one", onSelect: () => run("card-work", "payment-methods/primary", { cardId: card.id }) },
                          card.backup ? { label: "Stop using it as the backup", onSelect: () => run("card-work", "payment-methods/backup", { cardId: "" }) }
                            : { label: "Make it the backup", onSelect: () => run("card-work", "payment-methods/backup", { cardId: card.id }) },
                          { label: "Remove", tone: "danger", onSelect: () => void remove(card) },
                        ]} />
                      )}
                    </li>
                  ))}
                </ul>
              </Pan>
            )}
          <Pan title={cards?.length ? "Add another card" : "Add your card"}>
            <p className="pb-text">{cards?.length ? "A backup is only tried if your main card is declined, so your shop never closes over a lost card." : "It opens our payment partner's page, then brings you back here."}</p>
            <div className="pb-acts">
              <SecondaryButton icon={<Plus size={16} aria-hidden />} busy={change.busy === "card"} onClick={() => onAdd(false)}>{cards?.length ? "Add a card to pay with" : "Add a card"}</SecondaryButton>
              {!!cards?.length && !backup && <SecondaryButton icon={<Plus size={16} aria-hidden />} busy={change.busy === "card-backup"} onClick={() => onAdd(true)}>Add a backup card</SecondaryButton>}
            </div>
          </Pan>
        </div>
      </Dialog>
      {dialog}
    </>
  );
}

type Many = "few" | "3" | "4" | "more";

/** Adding the bank feed: what it does, what it adds to the bill, then straight on to picking a bank. */
export function BankFeedWindow({ plan, addOn, next, change, onClose }: { plan: HubPlan; addOn: BankFeedAddOn; next: NextBill | null; change: ReturnType<typeof useChange>; onClose: () => void }) {
  const [many, setMany] = useState<Many>("few");
  const [typed, setTyped] = useState("5");
  const count = many === "few" ? addOn.included : many === "more" ? Math.max(5, Math.min(50, Math.floor(Number(typed)) || 5)) : Number(many);
  const cents = bankFeedCents(addOn, count);
  const tax = Math.round(cents * (next?.taxRate ?? 0));
  const add = async () => {
    const done = await change.run("add-on", () => billingCall(plan, "add-on", { addOn: "bank-feed", on: true }));
    if (done !== undefined) window.location.hash = "#stockroom/reconcile";
  };
  const price = moneyLike(addOn.price, cents);
  return (
    <Dialog open onClose={onClose} size="wide" savesItself title="Add the bank feed" mark={{ icon: <Landmark size={20} />, tone: "sky" }} description="Bank lines arrive in Bookkeeping by themselves"
      footerStart={<FootSum title={`${price} a month`}>{addOn.plusTax ? "plus tax" : undefined}</FootSum>}
      footer={<><SecondaryButton onClick={onClose}>Not now</SecondaryButton><PrimaryButton busy={change.busy === "add-on"} onClick={() => void add()}>Add and choose my bank</PrimaryButton></>}>
      <TwoCols
        left={<>
          <Pan title="What you get">
            <Ticks items={["Payouts matched to your orders", "Costs sorted the way you sorted them before", bankFeedPriceWords(addOn)]} />
            <p className="pb-with">With <PlaidLogo /></p>
          </Pan>
          <Pan title="How many banks?">
            <Chips<Many> label="How many banks" hideLabel value={many} onChange={setMany} options={[{ value: "few", label: addOn.included > 1 ? `1 to ${addOn.included}` : "1" }, { value: "3", label: "3" }, { value: "4", label: "4" }, { value: "more", label: "More" }]} />
            {many === "more" && <TextField label="Number of banks" type="number" min={5} max={50} inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} />}
          </Pan>
        </>}
        right={<>
          <div className="pb-tint" data-tone="mint">
            <Pan title={next ? "A bill like your next one" : "On your bill"}>
              {next && billAmount(next.total) > 0
                ? <><p className="pb-mid pb-vs"><s>{next.total}</s> {moneyLike(next.total, next.cents + cents + tax)}</p><p className="pb-text">{price} a month{tax ? ` and ${moneyLike(next.total, tax)} tax` : addOn.plusTax ? " plus tax" : ""}.</p></>
                : <p className="pb-mid">{price}</p>}
              <p className="pb-text">You pay for a month after it ends, and only if a bank was connected. Nothing during a free trial.</p>
            </Pan>
          </div>
          <Pan title="Then"><Ticks items={["Choose your bank and sign in", "See up to 90 days of lines", "Turn it off any day, from the same switch"]} /></Pan>
          <Problem error={change.error} />
        </>} />
    </Dialog>
  );
}

const LIMITS = [200, 500, 1000, 2000] as const;

/** The most the helper may cost in a month. */
export function HelperLimitWindow({ helper, onSaved, onClose }: { helper: ShopHelperStatus; onSaved: (next: ShopHelperStatus) => void; onClose: () => void }) {
  const toast = useRisoToast();
  const known = LIMITS.some((c) => c === helper.limitCents);
  const [pick, setPick] = useState<string>(known ? String(helper.limitCents) : "own");
  const [typed, setTyped] = useState((helper.limitCents / 100).toFixed(2));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cents = pick === "own" ? helperLimitCents(typed) : Number(pick);
  const save = async () => {
    if (cents === null) return;
    setBusy(true); setError("");
    try { onSaved(await shopHelperApi.call({ op: "set", limitCents: cents })); toast("Saved."); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : "That didn't save. Try again in a minute."); setBusy(false); }
  };
  const $ = (c: number) => `$${(c / 100).toFixed(2)}`;
  return (
    <Dialog open onClose={onClose} title="The helper's monthly limit" mark={{ icon: <MessageCircle size={20} />, tone: "lilac" }} description="It stops for the month when it gets there"
      footerStart={<FootSum title={cents === null ? "Type an amount" : `Never past ${$(cents)}`}>{`${$(helper.usedCents)} used this month`}</FootSum>}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={cents === null || cents === helper.limitCents} busy={busy} onClick={() => void save()}>Save</PrimaryButton></>}>
      <div className="rp-pop">
        <Pan>
          <Chips label="Most it may cost in a month" value={pick} onChange={setPick} options={[...LIMITS.map((c) => ({ value: String(c), label: `$${c / 100}` })), { value: "own", label: "Another amount" }]} />
          {pick === "own" && <TextField label="Amount" inputMode="decimal" value={typed} onChange={(e) => setTyped(e.target.value)} error={cents === null ? "Type an amount from 1 to 100." : undefined} />}
          <p className="rp-hint">{helper.trial ? `Free during your trial, up to ${$(helper.trialLimitCents ?? 100)} a month.` : "We email you at 80%. Whatever it uses is added to your next bill, at cost."}</p>
        </Pan>
        {error && <p role="alert" className="rp-error-text">{error}</p>}
      </div>
    </Dialog>
  );
}
