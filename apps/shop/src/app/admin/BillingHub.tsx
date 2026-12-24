import { useCallback, useEffect, useState, type ReactNode } from "react";
import { CreditCard, DoorClosed, ExternalLink, Plus, Store } from "lucide-react";
import {
  DataTable, Dialog, EmptyState, ErrorState, LoadingState, PrimaryButton, SecondaryButton, SectionCard, SelectField,
  StatusBadge, TextField, useConfirm,
} from "./riso/components";
import { Bars, Board, BoardTile } from "./riso/board";
import { TileArt } from "./riso/tileArt";
import { StIcon } from "./settingsBoards";
import { printBill } from "./billPaper";
import { RunningCostCard } from "./RunningCosts";
import { ShopHelperCard } from "./ShopHelperCard";
import "./addOns.css";
import { PlaidLogo } from "./stockroom/PlaidLogo";
import { hubReady, planDate, type PlatformPlan } from "./platformPlan";
import {
  BillingCallError, DROP_CHOICES, bankFeedBanksWords, bankFeedPriceWords, priceWords, EMAIL_LANGUAGES, downloadableClosedApps, emailLanguageWords, planAddingBack, ADDRESS_COUNTRIES, appsInWords, billCoversWords, billState, billingCall, previewWords, statusBadge,
  type BankFeedAddOn, type Bill, type BillingDetails, type PaymentWayView, type PlanId, type PlanPreview, type SavedCard, type StatusAnswer, type UpcomingBill,
} from "./platformBilling";

// The billing hub inside the shop admin (code plan 22.3), where Shopify keeps it:
//   Settings › Plan     the plan and what it includes, how you pay, cancelling or keeping it
//   Settings › Billing  a payment problem with Pay now, the next bill, saved cards, billing details, past bills
// Every call goes to the platform (platformBilling.ts), which checks this is the shop's owner. On a paid plan the
// changes need two-step sign-in, which this admin's sign-in doesn't offer yet: those answers carry the account page,
// and the hub sends the owner there to finish. Admin-only words, plain and with no technical terms.

type Hub = { plan: PlatformPlan & { hub: string; shopId: string } };

/** The platform's answer to "where does this shop's plan stand?", read again after every change. */
export function useBillingStatus(plan: Hub["plan"]) {
  const [answer, setAnswer] = useState<StatusAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setAnswer(await billingCall<StatusAnswer>(plan, "status"));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Billing couldn't be read.");
    }
  }, [plan.hub, plan.shopId]);
  // The plan document changes after every billing change (a card added on Stripe's page, an event): read again then.
  useEffect(() => { void load(); }, [load, plan.state, plan.hasCard, plan.cancelAtPeriodEnd, plan.paymentWay, plan.nextPaymentAt]);
  return { answer, error, load };
}

/** A problem from a call: plain words, and on a paid plan's change the button that finishes it on the account page. */
export function Problem({ error }: { error: BillingCallError | Error | null }) {
  if (!error) return null;
  const twoStep = error instanceof BillingCallError && error.twoStep && error.accountPage;
  return (
    <div role="alert" className="rp-alert" data-tone={twoStep ? "warning" : "danger"}>
      <span className="rp-alert-glyph" aria-hidden="true">!</span>
      <div className="rp-alert-text"><span className="rp-alert-detail">{error.message}</span></div>
      {twoStep && (
        <div className="rp-alert-actions">
          <a className="rp-btn rp-btn-primary rp-btn-sm" href="#settings/security">Set up two-step sign-in</a>
          <a className="rp-btn rp-btn-secondary rp-btn-sm" href={error.accountPage!}><ExternalLink size={14} aria-hidden /> Or use your account page</a>
        </div>
      )}
    </div>
  );
}

/** Runs one change: busy while it runs, the problem kept to show, and the status read again after. */
export function useChange(after: () => Promise<void> | void) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const run = useCallback(async <T,>(name: string, work: () => Promise<T>): Promise<T | undefined> => {
    setBusy(name);
    setError(null);
    try {
      const result = await work();
      await after();
      return result;
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
      return undefined;
    } finally {
      setBusy(null);
    }
  }, [after]);
  return { busy, error, run, clear: () => setError(null) };
}

const Facts = ({ rows }: { rows: Array<[string, ReactNode]> }) => (
  <dl style={{ margin: 0, display: "grid", gap: 10 }}>
    {rows.map(([label, value]) => (
      <div key={label} style={{ display: "grid", gridTemplateColumns: "minmax(96px, 35%) minmax(0, 1fr)", gap: 12 }}>
        <dt className="rp-label">{label}</dt>
        <dd style={{ margin: 0, minWidth: 0, overflowWrap: "anywhere" }}>{value}</dd>
      </div>
    ))}
  </dl>
);

/** A note shown once, up front, when this plan's changes finish on the account page. */
function TwoStepNote({ answer }: { answer: StatusAnswer }) {
  if (!answer.changesNeedTwoStep) return null;
  return (
    <p className="rp-hint" style={{ margin: 0 }} data-two-step-note="">
      Your plan is paid, so changes to your plan, cards and billing details need two-step sign-in. Turn it on under <a href="#settings/security">Settings › Security</a>, then sign in again with your code.
    </p>
  );
}

/**
 * Add-ons: Bank feed (beta). Turning it on only opens Connect your bank in Bookkeeping; the charge is one line on the
 * monthly bill for each calendar month it was on. Turning it off disconnects every bank at once (the platform does
 * that itself, so nothing keeps costing), after a confirm that says so.
 */
function AddOnsCard({ plan, addOn, change }: { plan: Hub["plan"]; addOn: BankFeedAddOn; change: ReturnType<typeof useChange> }) {
  const [confirm, dialog] = useConfirm();
  const turnOn = async () => {
    if (!(await confirm({ title: "Add the bank feed?", message: `${bankFeedPriceWords(addOn)} You're billed after each calendar month a bank was connected, on your plan's bill. Nothing during your free trial. You can turn it off any time.`, confirmLabel: "Add bank feed" }))) return;
    await change.run("add-on", () => billingCall(plan, "add-on", { addOn: "bank-feed", on: true }));
  };
  const turnOff = async () => {
    if (!(await confirm({ title: "Turn off the bank feed?", message: `${addOn.banks ? `Your ${addOn.banks === 1 ? "bank is" : "banks are"} disconnected right away and new transactions stop arriving. ` : ""}What you already matched stays in your records. A month with a bank connected is the last one billed.`, confirmLabel: "Turn off" }))) return;
    await change.run("add-on", () => billingCall(plan, "add-on", { addOn: "bank-feed", on: false }));
  };
  return (
    <SectionCard title="Add-ons" description="Extras you can add to your plan and take off any time." collapsible={false}>
      <div className="rp-addon" data-add-on="bank-feed" data-on={addOn.on ? "" : undefined}>
        <div className="rp-addon-text">
          <strong className="rp-addon-name">Bank feed <span className="rp-beta">Beta</span> <span className="rp-addon-by">with <PlaidLogo /></span></strong>
          <span>Your bank’s transactions in Bookkeeping through Plaid, matched to your payouts and expenses.</span>
          <span className="rp-hint">{addOn.on ? `${bankFeedBanksWords(addOn)} · ${bankFeedPriceWords(addOn)}` : bankFeedPriceWords(addOn)}</span>
        </div>
        <div className="rp-addon-actions">
          {addOn.on
            ? <><StatusBadge tone="success">On</StatusBadge><a className="rp-btn rp-btn-secondary rp-btn-sm" href="#stockroom/reconcile">Open bank feed</a><SecondaryButton size="sm" busy={change.busy === "add-on"} onClick={() => void turnOff()}>Turn off</SecondaryButton></>
            : <PrimaryButton busy={change.busy === "add-on"} onClick={() => void turnOn()}>Add bank feed</PrimaryButton>}
        </div>
      </div>
      {dialog}
    </SectionCard>
  );
}

/** Settings › Plan. */
export function PlanPage({ plan }: Hub) {
  const { answer, error, load } = useBillingStatus(plan);
  const change = useChange(load);
  const [preview, setPreview] = useState<PlanPreview | null>(null);
  const [dropReason, setDropReason] = useState("");
  const [emailedTo, setEmailedTo] = useState<string | null>(null);
  const [way, setWay] = useState<PaymentWayView | null>(null);

  const loadWay = useCallback(async () => {
    try { setWay((await billingCall<{ view: PaymentWayView }>(plan, "payment-way")).view); } catch { setWay(null); }
  }, [plan.hub, plan.shopId]);
  useEffect(() => { void loadWay(); }, [loadWay, answer?.billing?.paymentWay]);

  if (!answer && error) return <ErrorState title="Plan not loaded" description={error} onRetry={() => void load()} />;
  if (!answer) return <LoadingState label="Reading your plan…" />;
  const billing = answer.billing;
  if (!billing) return <SectionCard title="Your plan"><EmptyState inline title="No plan yet" description="Your plan shows here once it has started." /></SectionCard>;
  const badge = statusBadge(billing);
  // Closed, not just "Stripe's plan ended": a press paying as they sell has no plan running and is open.
  const ended = billing.access === "closed";
  const price = billing.founding?.price
    ? <><s className="rp-hint">{billing.price}</s> {priceWords(billing, billing.founding.price)}<span style={{ display: "block", marginTop: 6 }}><StatusBadge tone="success">Founding: {billing.founding.percentOff}% off the fee for good</StatusBadge></span></>
    : priceWords(billing);

  // The dates go on the tile; anything unusual (an app closing, a closed app's records, the emails' language) under it.
  const when: Array<[string, ReactNode]> = [], facts: Array<[string, ReactNode]> = [];
  if (billing.status === "trialing" && billing.trialEnd) when.push(["Free trial ends", `${planDate(billing.trialEnd)}${billing.trialDaysLeft !== null ? ` (${billing.trialDaysLeft <= 1 ? "last day" : `${billing.trialDaysLeft} days left`})` : ""}`]);
  if (billing.nextPaymentAt) when.push(["Next payment", planDate(billing.nextPaymentAt)]);
  if (billing.cancelAtPeriodEnd && !ended) when.push(["Plan ends", planDate(billing.cancelEndsAt ?? (billing.status === "trialing" ? billing.trialEnd : billing.currentPeriodEnd))]);
  // Changed your mind: one click takes the plan back to one with every app open now (keep-closing-apps).
  if (billing.appsClosing) facts.push(["Closing", <>
    <span style={{ display: "block" }}>{`${appsInWords(billing.appsClosing.apps).replace(/^./, (c) => c.toUpperCase())} on ${planDate(billing.appsClosing.at)}`}</span>
    {!ended && <span style={{ display: "block", marginTop: 6 }}><SecondaryButton size="sm" busy={change.busy === "keep-closing"} onClick={() => void change.run("keep-closing", () => billingCall(plan, "keep-closing-apps"))}>{`Keep ${appsInWords(billing.appsClosing.apps)}`}</SecondaryButton></span>}
  </>]);
  // A closed app's records, while they're kept: the same once-a-day copy as the account page's button, emailed.
  const closedNow = downloadableClosedApps(billing);
  if (closedNow.length) facts.push(["Closed", <>
    {closedNow.map(({ app, downloadUntil }) => (
      <span key={app} style={{ display: "block" }}>{`${appsInWords([app]).replace(/^./, (c) => c.toUpperCase())} is closed. You can download everything in it until ${planDate(downloadUntil)}; after that it's deleted.`}</span>
    ))}
    <span className="flex flex-wrap gap-2 items-center" style={{ marginTop: 6 }}>
      {emailedTo
        ? <span className="rp-hint" role="status">{`We're making your copy and will email the link to ${emailedTo} in a few minutes.`}</span>
        : <SecondaryButton size="sm" busy={change.busy === "download"} onClick={() => void change.run("download", async () => { setEmailedTo((await billingCall<{ emailedTo: string }>(plan, "download")).emailedTo); })}>Download all your data</SecondaryButton>}
      {/* Changed your mind after it closed: the usual plan-change preview, with the price, for the plan that adds it
          back. Its records are still there until the download ends, so it opens as it was. */}
      {!ended && closedNow.map(({ app }) => {
        const to = planAddingBack(billing, app);
        return to && <SecondaryButton key={app} size="sm" busy={change.busy === "preview"} onClick={() => void askPreview(to)}>{`Add ${appsInWords([app])} back`}</SecondaryButton>;
      })}
    </span>
  </>]);
  // The language of the platform's emails to this account, for every shop it pays for.
  if (billing.emailLanguage) facts.push(["Emails", <>
    <SelectField label="Language of our emails" hint={emailLanguageWords(billing.emailLanguage)} value={billing.emailLanguage.choice} disabled={change.busy === "language"}
      onChange={(e) => void change.run("language", () => billingCall(plan, "email-language", { language: e.target.value }))}>
      {EMAIL_LANGUAGES.map((c) => <option key={c.value} value={c.value} lang={c.value === "fr" ? "fr" : undefined}>{c.label}</option>)}
    </SelectField>
  </>]);

  const askPreview = (to: PlanId) => change.run("preview", async () => {
    setDropReason("");
    setPreview((await billingCall<{ preview: PlanPreview }>(plan, "change-plan", { plan: to, preview: true })).preview);
  });
  const confirmPlan = async () => {
    if (!preview) return;
    const done = await change.run("change", () => billingCall(plan, "change-plan", { plan: preview.plan, reason: (preview.closes.length && dropReason) || undefined }));
    if (done !== undefined) setPreview(null);
  };

  return (
    <div className="rp-stack" style={{ gap: 16 }} data-billing-hub="plan">
      <Board label="Your plan at a glance" wide>
        <BoardTile title="Your plan" media={<TileArt name="star" />} tone={ended || billing.cancelAtPeriodEnd || badge.tone === "danger" || badge.tone === "warning" ? "apricot" : "mint"} aside={<StatusBadge tone={badge.tone}>{badge.word}</StatusBadge>}>
          <p className="rp-btile-big" data-size="name">{billing.planName || "Not chosen yet"}</p>
          <p className="rp-btile-line">{price}</p>
          {when.length > 0 && <dl className="st-dl">{when.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
          {billing.cancelAtPeriodEnd && !ended && (
            <div className="rp-btile-foot">
              <PrimaryButton busy={change.busy === "keep"} onClick={() => void change.run("keep", () => billingCall(plan, "keep"))}>Keep my plan</PrimaryButton>
              <span className="rp-btile-note">Your shop stays open until then either way.</span>
            </div>
          )}
        </BoardTile>
        <BoardTile title="Paid with" chart="sky" art="card">
          {billing.card
            ? <span className="st-card" data-big=""><span>{billing.card.words}{billing.card.expMonth && billing.card.expYear ? <small>Expires {String(billing.card.expMonth).padStart(2, "0")}/{billing.card.expYear}</small> : null}</span></span>
            : <p className="rp-btile-empty">{billing.paymentWay === "payAsYouSell" ? "No card needed while you pay as you sell." : "No card yet"}</p>}
        </BoardTile>
      </Board>
      {(facts.length > 0 || answer.changesNeedTwoStep) && (
        <SectionCard title="About your plan" collapsible={false}>
          <div className="rp-stack" style={{ gap: 16 }}>{facts.length > 0 && <Facts rows={facts} />}<TwoStepNote answer={answer} /></div>
        </SectionCard>
      )}

      <Problem error={change.error} />

      {!ended && billing.addOns?.bankFeed && <AddOnsCard plan={plan} addOn={billing.addOns.bankFeed} change={change} />}

      {way && (
        <SectionCard title={way.title} collapsible={false}>
          <div className="rp-stack" style={{ gap: 12 }}>
            {way.lines.map((line) => <p key={line} style={{ margin: 0 }}>{line}</p>)}
            {way.note && <p className="rp-hint" style={{ margin: 0 }}>{way.note}</p>}
            {way.button && (
              <div><SecondaryButton busy={change.busy === "way"} onClick={() => void change.run("way", async () => { await billingCall(plan, "payment-way/switch", { to: way.button!.to }); await loadWay(); })}>{way.button.label}</SecondaryButton></div>
            )}
          </div>
        </SectionCard>
      )}

      {/* One plan for every shop (10 November 2026): what it includes and, on an older plan, the move. Closing the shop has
          its own page, Settings › Close shop (CloseShopCard.tsx). */}
      {!ended && (
        <SectionCard title="What's included" collapsible={false}>
          <ul className="st-rows">
            <li className="st-row">
              <StIcon tone="mint"><Store size={18} /></StIcon>
              <span className="st-row-words"><strong>Your website and your stockroom, kept in step</strong>
                <small>{billing.plan === "both" ? `${billing.price} a month${billing.plusTax ? " plus tax" : ""}, plus what your shop costs to run.` : "Same fee. Happens on its own overnight if you'd rather wait."}</small></span>
              {billing.plan !== "both" && <span className="st-row-side"><PrimaryButton busy={change.busy === "preview"} onClick={() => void askPreview("both")}>Get the website and stockroom</PrimaryButton></span>}
            </li>
            <li className="st-row">
              <StIcon><DoorClosed size={18} /></StIcon>
              <span className="st-row-words"><strong>Leaving?</strong><small>Download everything, then close. 90 days to change your mind.</small></span>
              <span className="st-row-side"><a className="rp-btn rp-btn-secondary rp-btn-sm" href="#settings/close">Close your shop</a></span>
            </li>
          </ul>
        </SectionCard>
      )}

      <Dialog open={!!preview} onClose={() => setPreview(null)} title={preview ? `Switch to ${preview.planName}?` : ""}
        footer={<>
          <SecondaryButton onClick={() => setPreview(null)}>Not now</SecondaryButton>
          <PrimaryButton busy={change.busy === "change"} onClick={() => void confirmPlan()}>Switch plan</PrimaryButton>
        </>}>
        <div className="rp-stack" style={{ gap: 10 }}>
          {preview && previewWords(preview, planDate).map((line) => <p key={line} style={{ margin: 0 }}>{line}</p>)}
          {preview && preview.closes.length > 0 && (
            <SelectField label={`Why are you dropping ${appsInWords(preview.closes)}? (optional)`} value={dropReason} onChange={(e) => setDropReason(e.target.value)}>
              {DROP_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </SelectField>
          )}
          <Problem error={change.error} />
        </div>
      </Dialog>

    </div>
  );
}

/** "CA$1,008.36" as 1008.36: how tall its bar is. 0 when there is no number in it. */
export const billAmount = (words: string) => Number(String(words).replace(/[^0-9.]/g, "")) || 0;

const EMPTY_ADDRESS = { line1: "", line2: "", city: "", state: "ON", postalCode: "", country: "CA" };

/** Settings › Billing. */
export function BillingPage({ plan }: Hub) {
  const { answer, error, load } = useBillingStatus(plan);
  const [cards, setCards] = useState<SavedCard[] | null>(null);
  const [bill, setBill] = useState<UpcomingBill | null | undefined>(undefined);
  const [bills, setBills] = useState<Bill[] | null>(null);
  // Older bills come a page at a time: where the next page starts, and a failed or running read of it.
  const [olderFrom, setOlderFrom] = useState<string | null>(null);
  const [older, setOlder] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const [details, setDetails] = useState<BillingDetails | null>(null);
  const [draft, setDraft] = useState<{ name: string; email: string; address: typeof EMPTY_ADDRESS; taxNumber: string } | null>(null);
  const [saved, setSaved] = useState(false);
  // A part that couldn't be read says so, rather than looking empty ("No card yet" while a card is saved).
  const [failed, setFailed] = useState<Partial<Record<"cards" | "bill" | "bills" | "details", string>>>({});
  const [confirm, dialog] = useConfirm();

  const loadParts = useCallback(async () => {
    const [c, u, b, d] = await Promise.allSettled([
      billingCall<{ cards: SavedCard[] }>(plan, "payment-methods"),
      billingCall<{ bill: UpcomingBill | null }>(plan, "upcoming"),
      billingCall<{ invoices: Bill[]; more?: boolean; after?: string | null }>(plan, "invoices"),
      billingCall<{ details: BillingDetails }>(plan, "details"),
    ]);
    const why = (r: PromiseSettledResult<unknown>) => (r.status === "rejected" ? (r.reason instanceof Error ? r.reason.message : "Something went wrong. Try again in a minute.") : undefined);
    setFailed({ cards: why(c), bill: why(u), bills: why(b), details: why(d) });
    if (c.status === "fulfilled") setCards(c.value.cards);
    if (u.status === "fulfilled") setBill(u.value.bill);
    if (b.status === "fulfilled") { setBills(b.value.invoices); setOlderFrom(b.value.more && b.value.after ? b.value.after : null); }
    if (d.status === "fulfilled") {
      setDetails(d.value.details);
      // A press billed in US dollars starts a new address in the United States.
      const startIn = ADDRESS_COUNTRIES[d.value.details.country ?? "CA"] ? d.value.details.country ?? "CA" : "CA";
      setDraft({ name: d.value.details.name, email: d.value.details.email, address: d.value.details.address ? { ...EMPTY_ADDRESS, ...d.value.details.address } : { ...EMPTY_ADDRESS, country: startIn, state: ADDRESS_COUNTRIES[startIn].first }, taxNumber: d.value.details.taxNumber });
    }
  }, [plan.hub, plan.shopId]);
  const reload = useCallback(async () => { await Promise.all([load(), loadParts()]); }, [load, loadParts]);
  const loadOlder = async () => {
    if (!olderFrom) return;
    setOlder({ busy: true, error: null });
    try {
      const page = await billingCall<{ invoices: Bill[]; more?: boolean; after?: string | null }>(plan, "invoices", { after: olderFrom });
      setBills((now) => [...(now ?? []), ...page.invoices.filter((b) => !(now ?? []).some((had) => had.id === b.id))]);
      setOlderFrom(page.more && page.after ? page.after : null);
      setOlder({ busy: false, error: null });
    } catch (failure) {
      setOlder({ busy: false, error: failure instanceof Error ? failure.message : "Something went wrong. Try again in a minute." });
    }
  };
  const change = useChange(reload);
  useEffect(() => { void loadParts(); }, [loadParts, plan.hasCard, plan.state]);

  // Back from Stripe's card page: the card can take a moment to arrive.
  const [cardBack] = useState(() => typeof window !== "undefined" && /[?&]card=added/.test(window.location.search));

  if (!answer && error) return <ErrorState title="Billing not loaded" description={error} onRetry={() => void reload()} />;
  if (!answer) return <LoadingState label="Reading your billing…" />;
  const billing = answer.billing;
  if (!billing) return <SectionCard title="Billing"><EmptyState inline title="No bills yet" description="Your running costs, bills and cards show here once your plan has started." /></SectionCard>;
  const problem = billing.paymentProblem;

  const addCard = () => change.run("card", async () => {
    const { url } = await billingCall<{ url: string }>(plan, "card");
    if (/^https:\/\//.test(url)) window.location.assign(url);
  });
  const remove = async (card: SavedCard) => {
    if (!(await confirm({ title: "Remove this card?", message: `${card.words} will be taken off your account.`, confirmLabel: "Remove card" }))) return;
    await change.run(`remove-${card.id}`, () => billingCall(plan, "payment-methods/remove", { cardId: card.id }));
  };
  const payNow = () => change.run("pay", async () => {
    const result = await billingCall<{ paid?: boolean; needsConfirming?: boolean; url?: string | null }>(plan, "pay-now");
    if (result.needsConfirming && result.url) window.location.assign(result.url);
  });
  const saveDetails = async () => {
    if (!draft) return;
    setSaved(false);
    const hasAddress = draft.address.line1 || draft.address.city || draft.address.postalCode;
    const done = await change.run("details", () => billingCall(plan, "details/save", { name: draft.name, email: draft.email, taxNumber: draft.taxNumber, address: hasAddress ? draft.address : null }));
    if (done !== undefined) setSaved(true);
  };
  const setAddress = (patch: Partial<typeof EMPTY_ADDRESS>) => setDraft((d) => (d ? { ...d, address: { ...d.address, ...patch } } : d));
  // The last six bills as bars, oldest first; amounts are Stripe's own words ("$8.36"), read as numbers for the height only.
  const past = (bills ?? []).filter((b) => b.date && billAmount(b.amount) > 0).slice(0, 6).reverse()
    .map((b, i, all) => ({ key: b.id, value: billAmount(b.amount), tip: `${planDate(b.date!)}: ${b.amount}`, strong: i === all.length - 1,
      axis: i === 0 || i === all.length - 1 ? new Date(b.date!).toLocaleDateString("en-CA", { month: "short", year: "numeric" }) : "" }));
  /** The region and postal-code words for the address's country (Canada or the United States). */
  const where = ADDRESS_COUNTRIES[draft?.address.country ?? "CA"] ?? ADDRESS_COUNTRIES.CA;

  return (
    <div className="rp-stack" style={{ gap: 16 }} data-billing-hub="billing">
      {cardBack && <div role="status" className="rp-alert"><span className="rp-alert-glyph" aria-hidden="true">i</span><div className="rp-alert-text"><span className="rp-alert-detail">Thanks, your card is saved. It can take a minute to show here.</span></div></div>}
      {problem && (
        <div role="alert" className="rp-alert" data-tone="danger" data-payment-problem={problem.kind}>
          <span className="rp-alert-glyph" aria-hidden="true">!</span>
          <div className="rp-alert-text">
            <span className="rp-alert-kicker">Billing</span>
            <strong className="rp-alert-title">{problem.kind === "confirm" ? "Your bank wants you to confirm a payment." : `We couldn't take your ${problem.amount} payment.`}</strong>
            <span className="rp-alert-detail">{problem.kind === "confirm"
              ? "It's a normal safety step some banks take. Your shop stays open meanwhile."
              : `Your shop stays open while we sort it out.${problem.nextTry ? ` We'll try again on ${planDate(problem.nextTry)}.` : ""} Pay now, or add another card first.`}</span>
          </div>
          <div className="rp-alert-actions">
            {problem.kind === "confirm" && problem.pageUrl
              ? <a className="rp-btn rp-btn-primary rp-btn-sm" href={problem.pageUrl}>Confirm the payment</a>
              : billing.canPayNow && <PrimaryButton size="sm" busy={change.busy === "pay"} onClick={() => void payNow()}>Pay now</PrimaryButton>}
          </div>
        </div>
      )}
      {billing.cardRunsOut && !problem && (
        <div role="status" className="rp-alert" data-tone="warning" data-card-runs-out>
          <span className="rp-alert-glyph" aria-hidden="true">!</span>
          <div className="rp-alert-text">
            <span className="rp-alert-kicker">Card</span>
            <strong className="rp-alert-title">{billing.cardRunsOut.expired ? `Your ${billing.card?.words ?? "card"} has run out.` : `Your ${billing.card?.words ?? "card"} runs out on ${planDate(billing.cardRunsOut.ends)}.`}</strong>
            <span className="rp-alert-detail">Add a new card so your next payment goes through and your shop stays open.</span>
          </div>
          <div className="rp-alert-actions"><PrimaryButton size="sm" busy={change.busy === "card"} onClick={() => void addCard()}>Add a card</PrimaryButton></div>
        </div>
      )}
      <Problem error={change.error} />
      <TwoStepNote answer={answer} />

      <Board label="Bills at a glance" wide>
        <BoardTile title="Next bill" art="receipt" tone={bill ? "mint" : undefined} aside={bill ? (bill.date ? planDate(bill.date) : "When your trial ends") : undefined}>
          {failed.bill && bill === undefined ? <ErrorState title="Next bill not loaded" description={failed.bill} onRetry={() => void loadParts()} />
            : bill === undefined ? <LoadingState label="Working out your next bill…" />
            : !bill ? <p className="rp-btile-line">{billing.paymentWay === "payAsYouSell" ? "You pay as you sell: a small share comes out of each website sale, so there's no monthly bill." : billing.cancelAtPeriodEnd ? "No more bills: your plan ends at the end of this period." : "No bill is coming."}</p>
            : <>
              <p className="rp-btile-big">{bill.total}</p>
              <dl className="st-bill">
                {bill.lines.map((line) => <div key={line.words}><dt>{line.words}</dt><dd>{line.amount}</dd></div>)}
                {bill.discount && <div><dt>Founding discount</dt><dd>−{bill.discount}</dd></div>}
                {bill.tax ? <div><dt>Tax</dt><dd>{bill.tax}</dd></div> : billing.plusTax ? <div data-long=""><dt>Tax</dt><dd>Added when the bill is made</dd></div> : null}
              </dl>
            </>}
        </BoardTile>
        {past.length > 1 && (
          <BoardTile title="Bills so far" chart="sky"><Bars label="Bills so far" ends bars={past} /></BoardTile>
        )}
      </Board>

      {billing.usage && <RunningCostCard plan={plan} usage={billing.usage} bill={bill?.cents} change={change} />}

      <ShopHelperCard />

      <SectionCard title="Payment methods" description="The primary card pays your plan. Cards are saved by our payment partner; we never see the full number."
        actions={<SecondaryButton size="sm" icon={<Plus size={14} aria-hidden />} busy={change.busy === "card"} onClick={() => void addCard()}>Add a card</SecondaryButton>} collapsible={false}>
        {failed.cards && cards === null ? <ErrorState title="Cards not loaded" description={failed.cards} onRetry={() => void loadParts()} />
          : cards === null ? <LoadingState label="Reading your cards…" />
          : !cards.length ? <EmptyState inline icon={<CreditCard size={20} aria-hidden />} title="No card yet" description={billing.status === "trialing" ? "Add one before your trial ends so your shop stays open. You won't be charged until then." : "Add a card to keep your shop open."} />
          : (
            <ul className="rp-stack" style={{ gap: 0, listStyle: "none", margin: 0, padding: 0 }}>
              {cards.map((card) => (
                <li key={card.id} className="flex flex-wrap items-center gap-3" style={{ padding: "12px 0", borderTop: "1px solid var(--rp-divider)" }} data-card={card.id}>
                  <span className="st-card" aria-hidden="true"><span>{card.last4}</span></span>
                  <span style={{ flex: "1 1 160px", minWidth: 0 }}>
                    <span style={{ fontWeight: 600 }}>{card.words}</span>
                    <span className="rp-hint" style={{ display: "block" }}>{card.expMonth && card.expYear ? `Expires ${String(card.expMonth).padStart(2, "0")}/${card.expYear}` : ""}</span>
                  </span>
                  {card.primary && <StatusBadge tone="success">Primary</StatusBadge>}
                  {card.expired && <StatusBadge tone="danger">Expired</StatusBadge>}
                  {!card.primary && (
                    <span className="flex gap-2">
                      <SecondaryButton size="sm" busy={change.busy === `primary-${card.id}`} onClick={() => void change.run(`primary-${card.id}`, () => billingCall(plan, "payment-methods/primary", { cardId: card.id }))}>Make primary</SecondaryButton>
                      <SecondaryButton size="sm" busy={change.busy === `remove-${card.id}`} onClick={() => void remove(card)}>Remove</SecondaryButton>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
      </SectionCard>

      <SectionCard title="Billing details" description="Printed on every bill. Bills and billing emails go to this address." collapsible={false}>
        {failed.details && !draft ? <ErrorState title="Billing details not loaded" description={failed.details} onRetry={() => void loadParts()} />
          : !draft ? <LoadingState label="Reading your billing details…" /> : (
          <form className="rp-stack" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); void saveDetails(); }}>
            <TextField label="Business name" autoComplete="organization" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <TextField label="Email for bills" type="email" autoComplete="email" required value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            <TextField label="Street address" autoComplete="address-line1" value={draft.address.line1} onChange={(e) => setAddress({ line1: e.target.value })} />
            <TextField label="Apartment, suite (optional)" autoComplete="address-line2" value={draft.address.line2} onChange={(e) => setAddress({ line2: e.target.value })} />
            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
              <TextField label="City" autoComplete="address-level2" value={draft.address.city} onChange={(e) => setAddress({ city: e.target.value })} />
              <SelectField label={where.regionLabel} value={draft.address.state} onChange={(e) => setAddress({ state: e.target.value })}>
                {where.regions.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </SelectField>
              <TextField label={where.postalLabel} autoComplete="postal-code" value={draft.address.postalCode} onChange={(e) => setAddress({ postalCode: e.target.value })} />
              <SelectField label="Country" autoComplete="country" value={draft.address.country} onChange={(e) => setAddress({ country: e.target.value, state: ADDRESS_COUNTRIES[e.target.value].first })}>
                {Object.entries(ADDRESS_COUNTRIES).map(([code, c]) => <option key={code} value={code}>{c.name}</option>)}
              </SelectField>
            </div>
            {draft.address.country === "CA" && <TextField label="GST/HST or QST number (optional)" hint="Printed on your bills so you can claim the tax back. For example 123456789 RT 0001." value={draft.taxNumber} onChange={(e) => setDraft({ ...draft, taxNumber: e.target.value })} />}
            {details?.plusTax && <p className="rp-hint" style={{ margin: 0 }}>Prices are plus tax. The tax is worked out from this address.</p>}
            <div className="flex flex-wrap items-center gap-3">
              <PrimaryButton type="submit" busy={change.busy === "details"}>Save billing details</PrimaryButton>
              {saved && <span role="status" className="rp-hint">Saved.</span>}
            </div>
          </form>
        )}
      </SectionCard>

      <SectionCard title="Bills" description="Every bill, newest first, with a copy to download." collapsible={false}>
        {failed.bills && bills === null ? <ErrorState title="Bills not loaded" description={failed.bills} onRetry={() => void loadParts()} />
          : bills === null ? <LoadingState label="Reading your bills…" /> : (
          <>
          <DataTable<Bill> caption="Your bills" rows={bills} rowKey={(b) => b.id} stackOnPhone
            empty={<EmptyState inline title="No bills yet" description={billing.status === "trialing" ? "Your first bill comes when your trial ends." : "Your bills show here."} />}
            columns={[
              { key: "date", header: "Date", lead: true, render: (b) => (b.date ? planDate(b.date) : "") },
              { key: "covers", header: "For", render: (b) => billCoversWords(b.covers) || "—" },
              { key: "number", header: "Bill", phone: "hide", render: (b) => b.number || "—" },
              { key: "amount", header: "Amount", numeric: true, render: (b) => <>{b.amount}{b.tax ? <span className="rp-hint" style={{ display: "block" }}>incl. {b.tax} tax</span> : null}</> },
              { key: "status", header: "Status", render: (b) => { const s = billState(b.status); return <StatusBadge tone={s.tone}>{s.word}</StatusBadge>; } },
              { key: "copy", header: "Copy", phone: "act", render: (b) => {
                const name = b.number || (b.date ? planDate(b.date) : "");
                const stripe = b.pdfUrl ? <a href={b.pdfUrl} target="_blank" rel="noopener noreferrer" aria-label={`Download bill ${name} as a PDF from Stripe`}>{b.paper ? "Stripe PDF" : "Download PDF"}</a>
                  : b.pageUrl ? <a href={b.pageUrl} target="_blank" rel="noopener noreferrer">View</a> : null;
                return b.paper ? (
                  <span style={{ display: "inline-flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                    <SecondaryButton size="sm" type="button" onClick={() => printBill(b)} aria-label={`Print or save bill ${name}`}>Print or save</SecondaryButton>
                    {stripe}
                  </span>
                ) : stripe ?? "";
              } },
            ]} />
          {older.error && <p className="rp-hint" role="alert" style={{ margin: "12px 0 0" }}>{older.error}</p>}
          {olderFrom && (
            <div style={{ marginTop: 12 }}>
              <SecondaryButton type="button" onClick={() => void loadOlder()} disabled={older.busy}>{older.busy ? "Reading older bills…" : "Show older bills"}</SecondaryButton>
            </div>
          )}
          </>
        )}
      </SectionCard>
      {dialog}
    </div>
  );
}

/** A Settings page for a plan document that predates the hub: the old link to the account page. */
export function HubNotReady({ plan }: { plan: PlatformPlan }) {
  return (
    <SectionCard title="Plan and billing">
      <div className="rp-stack" style={{ gap: 12 }}>
        <p style={{ margin: 0 }}>Your plan, cards and bills are on your account page for now. They'll show here after your plan's next update.</p>
        {plan.link && <div><a className="rp-btn rp-btn-primary rp-btn-sm" href={plan.link}>Open your account page</a></div>}
      </div>
    </SectionCard>
  );
}

export const canUseHub = hubReady;
