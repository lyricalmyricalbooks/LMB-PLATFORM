// Settings › Plan and billing, one page (24 December 2026; Julian's approved design). The next bill and the card that pays
// it, what is being paid for, what the shop costs to run, every bill, who they are made out to, and a quiet month. The
// work is in four windows (NextBillWindow, BankFeedWindow, DetailsWindow, PauseWindow) and the smaller ones beside them.
// Every call goes to the platform (platformBilling.ts), which checks this is the shop's owner. The same page is what a
// paused or closed shop opens on (PlanParts.tsx PlanDesk). Notes: docs/agent-notes/admin/2026-12-24-plan-and-billing.md.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Coffee, Download, Landmark, Mail, MessageCircle, Pencil, Plus, Receipt, Store, type LucideIcon } from "lucide-react";
import { Problem } from "../BillingHub";
import { billPaperHtml } from "../billPaper";
import {
  DROP_CHOICES, alertCents, alertWords, appsInWords, bankFeedBanksWords, billAmount, billCoversWords, billState, billingCall, downloadableClosedApps, emailLanguageWords, moneyLike, planAddingBack, previewWords, statusBadge, textsWords, trendWords,
  type Bill, type BillingStatus, type PlanId, type PlanPreview,
} from "../platformBilling";
import { planDate } from "../platformPlan";
import { shopHelperApi } from "../shopHelper";
import { hasStockroom } from "../../../lib/shopProfile";
import { documentPage } from "../../../shared/documentKit";
import { ActionMenu, Dialog, EmptyState, ErrorState, LoadingState, PrimaryButton, SecondaryButton, SelectField, StatusBadge, TextField, Toggle, useConfirm, useRisoToast } from "../riso/components";
import { Chips } from "../riso/popup";
import { PlaidLogo } from "../stockroom/PlaidLogo";
import { stockroomApi } from "../stockroom/stockroomData";
import { downloadCsv } from "@stockroom/download.js";
import { BillWindow, NextBillWindow, SendBillsWindow } from "./BillWindows";
import { BankFeedWindow, CardsWindow, HelperLimitWindow } from "./CardWindows";
import { DetailsWindow, addressLines } from "./DetailsWindow";
import { PauseWindow, keepBreakEmail, sendBreakEmail, unsentBreakEmail } from "./PauseWindow";
import { filingOf, runFiling, stopFiling } from "./billsToBooks";
import { billYears, billsCsv, dayWords, inDays, nextBill, nextBillLine, ordersIn, perOrderWords, whyChanged, type NextBill } from "./planBilling";
import { usePlanBilling, type HubPlan, type PlanBilling } from "./usePlanBilling";
import "./planBilling.css";

type Tone = "mint" | "apricot" | "sky" | "lilac";
type Window = "bill" | "busier" | "bank" | "details" | "pause" | "cards" | "helper" | "send" | null;
const cap = (words: string) => words.replace(/^./, (c) => c.toUpperCase());

function Tile({ title, aside, tone, className, children, id }: { title: string; aside?: ReactNode; tone?: Tone; className?: string; children: ReactNode; id?: string }) {
  return (
    <section className={`pb-tile${className ? ` ${className}` : ""}`} data-tone={tone} data-pb={id} aria-label={title}>
      <div className="pb-head"><h2>{title}</h2>{aside && <div className="pb-aside">{aside}</div>}</div>
      {children}
    </section>
  );
}

function Row({ tone, icon: Icon, title, note, amount, per, side, meter, id }: { tone: Tone; icon: LucideIcon; title: ReactNode; note?: ReactNode; amount?: ReactNode; per?: ReactNode; side?: ReactNode; /** 0 to 1. */ meter?: number; id?: string }) {
  return (
    <li className="pb-row" data-row={id}>
      <span className="pb-ico" data-tone={tone} aria-hidden="true"><Icon size={20} strokeWidth={1.8} /></span>
      <span className="pb-row-words"><strong>{title}</strong>{note && <small>{note}</small>}
        {meter !== undefined && <span className="pb-meter" aria-hidden="true"><span style={{ width: `${Math.round(meter * 100)}%` }} /></span>}</span>
      <span className="pb-amt">{amount}{per && <small>{per}</small>}</span>
      <span className="pb-side">{side}</span>
    </li>
  );
}

/** Something that needs the owner: a declined payment, a card running out, an app closing. */
function Alert({ tone, title, detail, children, ...rest }: { tone: "danger" | "warning" | "info"; title: ReactNode; detail?: ReactNode; children?: ReactNode } & Record<`data-${string}`, string | undefined>) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className="rp-alert" data-tone={tone === "info" ? undefined : tone} {...rest}>
      <span className="rp-alert-glyph" aria-hidden="true">{tone === "info" ? "i" : "!"}</span>
      <div className="rp-alert-text"><strong className="rp-alert-title">{title}</strong>{detail && <span className="rp-alert-detail">{detail}</span>}</div>
      {children && <div className="rp-alert-actions">{children}</div>}
    </div>
  );
}

function NextBillTile({ data, next, onOpen }: { data: PlanBilling; next: NextBill | null; onOpen: (w: Window) => void }) {
  const { billing, bill, failed, bills, costs, change, plan } = data;
  const b = billing!;
  const ended = b.access === "closed", ending = b.cancelAtPeriodEnd && !ended;
  const badge = statusBadge(b);
  const trial = b.status === "trialing";
  const ends = b.cancelEndsAt ?? (trial ? b.trialEnd : b.currentPeriodEnd);
  const last = bills?.find((x) => x.status === "paid");
  const lastCents = last ? last.totalCents ?? Math.round(billAmount(last.amount) * 100) : null;
  const when = next?.date ? `${dayWords(next.date)}${inDays(next.date) ? `, ${inDays(next.date)}` : ""}` : trial && next ? "When your trial ends" : "";
  const bad = ended || ending || badge.tone === "danger" || badge.tone === "warning";
  const plain = b.status === "active" && !bad;
  const trialLeft = trial && b.trialEnd ? `Free until ${planDate(b.trialEnd)}${b.trialDaysLeft !== null ? `, ${b.trialDaysLeft <= 1 ? "last day" : `${b.trialDaysLeft} days left`}` : ""}.` : "";
  return (
    <Tile id="next-bill" title={ending ? "Your plan is ending" : ended ? "Your plan" : "Your next bill"} tone={bad ? "apricot" : "mint"}
      aside={<>{when && !ending && <span>{when}</span>}{!plain && <StatusBadge tone={badge.tone}>{badge.word}</StatusBadge>}</>}>
      {ending ? (
        <>
          <p className="pb-big" data-size="date">{dayWords(ends)}</p>
          <p className="pb-text">Your shop stays open until then either way. No more bills after that.</p>
          <div className="pb-acts"><PrimaryButton busy={change.busy === "keep"} onClick={() => void change.run("keep", () => billingCall(plan, "keep"))}>Keep my plan</PrimaryButton></div>
        </>
      ) : failed.bill && bill === undefined ? <ErrorState title="Next bill not loaded" description={failed.bill} onRetry={() => void data.loadParts()} />
        : bill === undefined ? <LoadingState label="Working out your next bill…" />
        : !next ? <p className="pb-text">{b.paymentWay === "payAsYouSell" ? "You pay as you sell: a small share comes out of each website sale, so there's no monthly bill." : ended ? "Your shop is closed, so no bill is coming." : "No bill is coming."}</p>
        : <>
          <div className="pb-lead">
            <p className="pb-big">{next.total}</p>
            <p className="pb-text">{[trialLeft, nextBillLine(next, lastCents, costs), next.taxLater ? "Tax is added when the bill is made." : ""].filter(Boolean).join(" ")}</p>
          </div>
          <div className="pb-stack" aria-hidden="true">{next.parts.filter((p) => p.cents > 0).map((p) => <i key={p.id} data-part={p.id} style={{ flexGrow: p.cents }} />)}</div>
          <dl className="pb-key">{next.parts.map((p) => <div key={p.id}><dt><i data-part={p.id} aria-hidden="true" />{p.label}</dt><dd>{p.text}</dd></div>)}</dl>
          <div className="pb-acts">
            <PrimaryButton onClick={() => onOpen("bill")}>See what's in it</PrimaryButton>
            {costs?.measured && <SecondaryButton onClick={() => onOpen("busier")}>What if I get busier?</SecondaryButton>}
          </div>
        </>}
    </Tile>
  );
}

function PaidWithTile({ data, onOpen, onAdd }: { data: PlanBilling; onOpen: (w: Window) => void; onAdd: (backup: boolean) => void }) {
  const { billing, cards, failed, change } = data;
  const card = billing!.card, backup = cards?.find((c) => c.backup && !c.primary);
  const others = (cards?.length ?? 0) - (card ? 1 : 0) - (backup ? 1 : 0);
  return (
    <Tile id="card" title="Paid with" className="pb-paid">
      {card ? <div className="pb-card"><i aria-hidden="true" /><span><b>{card.words}</b>{card.expMonth && card.expYear ? `Expires ${String(card.expMonth).padStart(2, "0")}/${card.expYear}` : ""}</span></div>
        : <p className="pb-text pb-nocard">{billing!.paymentWay === "payAsYouSell" ? "No card needed while you pay as you sell." : billing!.status === "trialing" ? "No card yet. Add one before your trial ends so your shop stays open." : "No card yet"}</p>}
      {failed.cards && cards === null && <p className="rp-hint" role="alert">Cards not loaded. <button type="button" className="rp-link" onClick={() => void data.loadParts()}>Try again</button></p>}
      {backup && <p className="rp-hint">{backup.words} is your backup.</p>}
      {others > 0 && !backup && <p className="rp-hint">{others === 1 ? "One more card saved" : `${others} more cards saved`}</p>}
      <div className="pb-acts" data-col="">
        {card ? <SecondaryButton onClick={() => onOpen("cards")}>Change card</SecondaryButton> : <PrimaryButton busy={change.busy === "card"} onClick={() => onAdd(false)}>Add a card</PrimaryButton>}
        {card && !backup && cards !== null && <SecondaryButton icon={<Plus size={16} aria-hidden />} busy={change.busy === "card-backup"} onClick={() => (others > 0 ? onOpen("cards") : onAdd(true))}>Add a backup card</SecondaryButton>}
      </div>
    </Tile>
  );
}

function PayingForTile({ data, onOpen, askPlan }: { data: PlanBilling; onOpen: (w: Window) => void; askPlan: (to: PlanId) => void }) {
  const { billing, helper, setHelper, change, plan } = data;
  const [confirm, dialog] = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const b = billing!, bank = b.addOns?.bankFeed;
  const both = b.plan === "both" || !b.plan;
  const $ = (c: number) => moneyLike(b.price, c);
  const switchHelper = async (on: boolean) => {
    setBusy(true); setError("");
    try { setHelper(await shopHelperApi.call({ op: "set", on })); } catch (e) { setError(e instanceof Error ? e.message : "That didn't save. Try again in a minute."); } finally { setBusy(false); }
  };
  const bankOff = async () => {
    if (!bank || !(await confirm({ title: "Turn off the bank feed?", message: `${bank.banks ? `Your ${bank.banks === 1 ? "bank is" : "banks are"} disconnected right away and new transactions stop arriving. ` : ""}What you already matched stays in your records. A month with a bank connected is the last one billed.`, confirmLabel: "Turn off" }))) return;
    await change.run("add-on", () => billingCall(plan, "add-on", { addOn: "bank-feed", on: false }));
  };
  const limit = helper ? (helper.trial ? Math.min(helper.limitCents, helper.trialLimitCents ?? 100) : helper.limitCents) : 0;
  const full = !!helper && helper.usedCents >= limit;
  const helperNote = !helper ? "" : helper.offForAll ? "Off for every shop on Colophon right now. Nothing is sent to an AI and nothing is billed."
    : !helper.on ? "Drafts words and prepares changes for you to check. While it's off, nothing is sent and nothing is billed."
    : helper.stopped === "unpaid" ? "Waiting until your last bill is paid."
    : helper.stopped === "paused" ? "Waiting while your shop is paused."
    : full ? (helper.trial ? "Your trial's share is used up. It starts again next month." : `This month's ${$(limit)} limit is used up.`)
    : `${$(helper.usedCents)} of your ${$(limit)} limit used this month${helper.trial ? ", free during your trial" : ""}.`;
  return (
    <Tile id="paying-for" title="What you're paying for" aside={<span>Turn extras on or off any day</span>}>
      <ul className="pb-rows">
        <Row id="plan" tone="mint" icon={Store} title={both ? "Website and stockroom" : b.planName || "Your plan"} note={both ? `Your whole shop, kept in step. Running costs${b.plusTax ? " and tax" : ""} are added.` : "Get the website and stockroom together for the same fee. It happens by itself overnight if you'd rather wait."}
          amount={b.price} per="a month" side={both ? <span className="pb-soft">Plan</span> : <PrimaryButton size="sm" busy={change.busy === "preview"} onClick={() => askPlan("both")}>Get the website and stockroom</PrimaryButton>} />
        {(helper?.available || helper?.offForAll) && (
          <Row id="helper" tone="lilac" icon={MessageCircle} title="Shop helper"
            note={<>{helperNote}{helper.available && helper.on && <> <button type="button" className="rp-link" onClick={() => onOpen("helper")}>Change limit</button></>}</>}
            meter={helper.available && helper.on && limit > 0 ? Math.min(1, helper.usedCents / limit) : undefined}
            amount={helper.available && helper.on ? $(helper.usedCents) : undefined} per={helper.available && helper.on ? "so far" : undefined}
            side={helper.available ? <Toggle label="Shop helper" checked={helper.on} disabled={busy} onChange={(on) => void switchHelper(on)} /> : undefined} />
        )}
        {bank && (
          <Row id="bank-feed" tone="sky" icon={Landmark} title={<>Bank feed <span className="pb-beta">Beta</span></>}
            note={<>With <PlaidLogo /> {bank.on ? <>{bankFeedBanksWords(bank)}. <a href="#stockroom/reconcile">Open bank feed</a></> : "Brings your bank lines into Bookkeeping"}</>}
            amount={bank.price} per="a month" side={<Toggle label="Bank feed" checked={bank.on} disabled={change.busy === "add-on"} onChange={(on) => { if (on) onOpen("bank"); else void bankOff(); }} />} />
        )}
      </ul>
      {error && <p role="alert" className="rp-error-text">{error}</p>}
      {!!helper?.history?.length && (
        <details className="pb-more"><summary>What the helper cost in earlier months</summary>
          <ul>{helper.history.map((h) => <li key={h.month}><span>{new Date(`${h.month}-15T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", year: "numeric" })}</span><b>{$(h.billedCents)}{h.freeCents > 0 ? ` and ${$(h.freeCents)} free in your trial` : ""}</b></li>)}</ul>
        </details>
      )}
      {dialog}
    </Tile>
  );
}

const ALERTS = [1500, 2500, 5000];
function AlertNote({ data, usage }: { data: PlanBilling; usage: NonNullable<BillingStatus["usage"]> }) {
  const { change, plan, costs, loadCosts } = data;
  const now = usage.alert.cents;
  const [own, setOwn] = useState(false);
  const [typed, setTyped] = useState((now / 100).toFixed(2));
  const cents = alertCents(typed);
  const toast = useRisoToast();
  const save = async (to: number) => {
    if (to === now) { setOwn(false); return; }
    const done = await change.run("cost-alert", () => billingCall(plan, "cost-alert", { cents: to }));
    if (done !== undefined) { setOwn(false); toast("Saved."); void loadCosts(); }
  };
  const watch = costs ? alertWords(costs.alert) : null;
  const known = now === 0 || ALERTS.includes(now);
  return (
    <div className="pb-note" data-pb="alert" data-tone={watch?.tone === "warn" ? "apricot" : undefined}>
      <span><strong>Email me if a bill may pass</strong>{watch && watch.tone !== "off" && <small role="status">{watch.words}</small>}</span>
      <Chips label="Email me if a bill may pass" hideLabel value={own ? "own" : String(now)} onChange={(v) => { if (v === "own") setOwn(true); else void save(Number(v)); }}
        options={[...ALERTS.map((c) => ({ value: String(c), label: moneyLike(usage.fee, c).replace(/\.00$/, "") })), ...(known ? [] : [{ value: String(now), label: usage.alert.text }]), { value: "own", label: "Another amount" }, { value: "0", label: "Never" }]} />
      {own && (
        <form className="pb-own" onSubmit={(e) => { e.preventDefault(); if (cents !== null) void save(cents); }}>
          <TextField label="Amount" inputMode="decimal" value={typed} onChange={(e) => setTyped(e.target.value)} error={cents === null ? "Type an amount, like 25 or 25.50." : undefined} />
          <PrimaryButton type="submit" disabled={cents === null} busy={change.busy === "cost-alert"}>Save amount</PrimaryButton>
        </form>
      )}
    </div>
  );
}

function CostsTile({ data }: { data: PlanBilling }) {
  const { costs, orders, billing } = data;
  const usage = billing!.usage!;
  const measured = !!costs?.measured && !!costs.soFar;
  const count = measured && orders ? ordersIn(orders, costs!.month) : 0;
  const perOrder = measured ? perOrderWords(costs!, count) : "";
  const most = Math.max(1, ...(costs?.groups ?? []).map((g) => g.cents));
  // Months before the shop's first bill aren't drawn as gaps.
  const months = measured ? costs!.trend.slice(Math.max(0, costs!.trend.findIndex((t) => t.cents !== null))) : [];
  const top = Math.max(1, ...months.map((t) => t.cents ?? 0));
  const trend = costs ? trendWords(costs) : "";
  return (
    <Tile id="costs" title="What it costs to run" aside={<span>{measured ? `${costs!.monthName} so far ${costs!.soFar!.text}, at cost` : "At cost, added to your next bill"}</span>}>
      {costs === undefined ? <LoadingState label="Reading what your shop costs…" /> : measured ? (
        <div className="pb-split">
          <div className="pb-groups-wrap">
            <ul className="pb-groups">
              {costs!.groups.map((g) => (
                <li key={g.id}><span className="pb-group-name">{g.words}<small>{g.used || "Nothing yet"}</small></span><b>{g.text}</b>
                  <span className="pb-bar" aria-hidden="true">{g.cents > 0 && <span style={{ width: `${Math.max(3, Math.round((g.cents / most) * 100))}%` }} />}</span></li>
              ))}
            </ul>
            {textsWords(costs!) && <p className="rp-hint">{textsWords(costs!)}</p>}
          </div>
          <div className="pb-months-wrap">
            {months.filter((t) => t.cents !== null).length > 1 && (
              <ol className="pb-months" aria-label="Running cost by month">
                {months.map((t) => (
                  <li key={t.month} data-now={t.now || undefined}><b>{t.cents === null ? "" : t.text}</b><i aria-hidden="true" style={{ height: `${t.cents === null ? 0 : Math.max(3, Math.round((t.cents / top) * 100))}%` }} /><span>{t.words}{t.now && <span className="rp-sr-only"> (estimate)</span>}</span></li>
                ))}
              </ol>
            )}
            <p className="pb-text pb-soft">{costs!.estimate.freeTrial ? "Your trial covers it. " : ""}Heading for {costs!.monthEnd?.text} by the end of {costs!.monthName}{trend ? `, ${trend.replace(/^./, (c) => c.toLowerCase())}` : ""}.{costs!.average ? ` Usually ${costs!.average.text}.` : ""}</p>
            {perOrder && <p className="pb-per"><strong>{perOrder}</strong> so far this month, across {count.toLocaleString("en-CA")} {count === 1 ? "order" : "orders"}</p>}
          </div>
        </div>
      ) : <p className="pb-text">{usage.lastMonth ? `${usage.lastMonth.text} for ${usage.lastMonth.monthWords}. ` : ""}This month shows here within a day of your shop being used.</p>}
      <AlertNote data={data} usage={usage} />
      {measured && costs!.updatedAt && <p className="rp-hint">Counted up to {planDate(costs!.updatedAt)}. Estimates until the month closes.</p>}
    </Tile>
  );
}

/** Prints every bill of a year as one document, each on its own page. */
function printAll(year: string, bills: Bill[]) {
  const frame = document.createElement("iframe");
  frame.title = `Bills ${year}`; frame.style.cssText = "position:fixed;width:1px;height:1px;left:-9999px";
  frame.onload = () => { frame.contentWindow?.addEventListener("afterprint", () => frame.remove(), { once: true }); frame.contentWindow?.focus(); frame.contentWindow?.print(); };
  frame.srcdoc = documentPage(`Bills ${year}`, bills.map(billPaperHtml).filter(Boolean).join('<div style="break-after:page"></div>'));
  document.body.appendChild(frame);
}

function FilingNote({ bills }: { bills: Bill[] }) {
  const toast = useRisoToast();
  const [tc, setTc] = useState<Record<string, any> | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    stockroomApi.load().then((r) => { if (live) setTc((r?.taxCenter as Record<string, any> | null) ?? null); }, () => { /* couldn't be read: no switch, rather than a wrong one */ });
    return () => { live = false; };
  }, []);
  const on = filingOf(tc).file;
  // The switch is on and a bill was paid since: it is filed as the page opens.
  useEffect(() => {
    if (!on || busy) return;
    let live = true;
    void runFiling(tc ?? null, bills).then((r) => { if (live && r?.ok) setTc(r.taxCenter ?? null); });
    return () => { live = false; };
  }, [on, bills]); // eslint-disable-line react-hooks/exhaustive-deps -- once per switch and list of bills
  if (tc === undefined) return null;
  const flip = async (to: boolean) => {
    setBusy(true);
    const r = to ? await runFiling(tc, bills, true) : await stopFiling();
    setBusy(false);
    if (!r) return;
    if (r.ok) setTc(r.taxCenter ?? null);
    const count = "count" in r ? Number(r.count) : 0;
    toast(!r.ok ? r.note.text : !to ? "New bills won't be filed. The ones already there stay." : count ? `${count === 1 ? "One bill is" : `${count} bills are`} in your expenses now.` : "On. Your next bill files itself.", r.ok ? undefined : { tone: "err" });
  };
  return (
    <div className="pb-note" data-switch="" data-pb="filing">
      <span><strong>File each bill in Bookkeeping</strong><small>It lands in your expenses with the tax split out.</small></span>
      <Toggle label="File each bill in Bookkeeping" checked={on} disabled={busy} onChange={(v) => void flip(v)} />
    </div>
  );
}

function BillsTile({ data, onOpen }: { data: PlanBilling; onOpen: (w: Window) => void }) {
  const { bills, failed, billing, older } = data;
  const [open, setOpen] = useState<Bill | null>(null);
  const toast = useRisoToast();
  const list = bills ?? [];
  // A handful first: the rest are one press away, already here or still to be read.
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, 4), hidden = list.length > shown.length;
  const year = billYears(list)[0];
  const real = list.filter((b) => b.status !== "void");
  const why = (b: Bill) => { const i = real.indexOf(b); return i < 0 ? "" : whyChanged(b, real[i + 1], !older.more); };
  const wholeYear = async (then: (rows: Bill[]) => void) => { try { then(await data.yearOf(year)); } catch (e) { toast(e instanceof Error ? e.message : "The bills couldn't be read. Try again in a minute.", { tone: "err" }); } };
  return (
    <Tile id="bills" title="Your bills" aside={list.length > 0 && (
      <div className="pb-acts">
        <SecondaryButton icon={<Mail size={16} aria-hidden />} onClick={() => onOpen("send")}>Send to my bookkeeper</SecondaryButton>
        {year && <ActionMenu label={`Download your ${year} bills`} text={<><Download size={16} aria-hidden /> Download {year}</>} actions={[
          { label: "As a spreadsheet", onSelect: () => void wholeYear((rows) => downloadCsv(billsCsv(rows), `colophon-bills-${year}.csv`)) },
          ...(list.some((b) => b.paper) ? [{ label: "All bills, to print or save", onSelect: () => void wholeYear((rows) => printAll(year, rows)) }] : []),
        ]} />}
      </div>
    )}>
      {failed.bills && bills === null ? <ErrorState title="Bills not loaded" description={failed.bills} onRetry={() => void data.loadParts()} />
        : bills === null ? <LoadingState label="Reading your bills…" />
        : !list.length ? <EmptyState inline icon={<Receipt size={20} aria-hidden />} title="No bills yet" description={billing!.status === "trialing" ? "Your first bill comes when your trial ends." : "Your bills show here."} />
        : (
          <ul className="pb-rows">
            {shown.map((b) => {
              const state = billState(b.status), name = b.number || (b.date ? planDate(b.date) : "");
              return <Row key={b.id} id="bill" tone={b.status === "paid" ? "mint" : "apricot"} icon={Receipt} title={b.date ? planDate(b.date) : name} note={why(b) || billCoversWords(b.covers)} amount={b.amount}
                per={b.status === "paid" ? "Paid" : <StatusBadge tone={state.tone}>{state.word}</StatusBadge>}
                side={b.paper ? <SecondaryButton size="sm" aria-label={`Open bill ${name}`} onClick={() => setOpen(b)}>Open</SecondaryButton>
                  : b.pdfUrl ? <a className="rp-btn rp-btn-secondary rp-btn-sm" href={b.pdfUrl} target="_blank" rel="noopener noreferrer" aria-label={`Download bill ${name} as a PDF from Stripe`}>Download PDF</a>
                  : b.pageUrl ? <a className="rp-btn rp-btn-secondary rp-btn-sm" href={b.pageUrl} target="_blank" rel="noopener noreferrer" aria-label={`View bill ${name}`}>View</a> : undefined} />;
            })}
          </ul>
        )}
      {older.error && <p className="rp-error-text" role="alert">{older.error}</p>}
      {(hidden || older.more) && <div><SecondaryButton onClick={() => { if (hidden) setAll(true); else { setAll(true); void older.load(); } }} disabled={older.busy}>{older.busy ? "Reading older bills…" : "Show older bills"}</SecondaryButton></div>}
      {list.length > 0 && hasStockroom() && <FilingNote bills={list} />}
      {open && <BillWindow bill={open} why={why(open)} onClose={() => setOpen(null)} />}
    </Tile>
  );
}

function DetailsTile({ data, onOpen }: { data: PlanBilling; onOpen: (w: Window) => void }) {
  const { details, failed, billing } = data;
  const language = billing!.emailLanguage;
  const lines = details ? addressLines(details.address) : [];
  return (
    <Tile id="details" title="On your bills" aside={details && <SecondaryButton size="sm" icon={<Pencil size={16} aria-hidden />} aria-label="Edit what's on your bills" onClick={() => onOpen("details")}>Edit</SecondaryButton>}>
      {failed.details && !details ? <ErrorState title="Billing details not loaded" description={failed.details} onRetry={() => void data.loadParts()} />
        : !details ? <LoadingState label="Reading your billing details…" />
        : <>
          <p className="pb-text pb-lines-text"><b>{details.name || "No business name yet"}</b>{lines.map((l) => <span key={l}>{l}</span>)}{!lines.length && <span>No address yet{details.plusTax ? ", so the tax may be off" : ""}</span>}</p>
          <p className="pb-text pb-soft pb-lines-text">{details.taxNumber && <span>Tax number {details.taxNumber}</span>}<span>Sent to {[details.email, details.copyTo].filter(Boolean).join(" and ")}</span>{language && <span>{emailLanguageWords(language)}</span>}</p>
        </>}
    </Tile>
  );
}

/** Things out of the ordinary, above everything: they are why someone opened the page. */
function Notices({ data, cardBack, onAdd, askPlan }: { data: PlanBilling; cardBack: string; onAdd: (backup: boolean) => void; askPlan: (to: PlanId) => void }) {
  const { billing, answer, change, plan } = data;
  const [emailedTo, setEmailedTo] = useState<string | null>(null);
  const [, setTold] = useState(0);
  const b = billing!, problem = b.paymentProblem, ended = b.access === "closed";
  const payNow = () => change.run("pay", async () => {
    const result = await billingCall<{ needsConfirming?: boolean; url?: string | null }>(plan, "pay-now");
    if (result.needsConfirming && result.url) window.location.assign(result.url);
  });
  // Read again each time: the pause window keeps it while this page is already open.
  const unsent = b.seasonPause ? unsentBreakEmail() : null;
  const forget = () => { keepBreakEmail(null); setTold((n) => n + 1); };
  const closedNow = downloadableClosedApps(b);
  return (
    <>
      {cardBack && <Alert tone="info" title={cardBack === "backup" ? "Thanks, your backup card is saved." : "Thanks, your card is saved."} detail="It can take a minute to show here." />}
      {problem && (
        <Alert tone="danger" data-payment-problem={problem.kind} title={problem.kind === "confirm" ? "Your bank wants you to confirm a payment." : `We couldn't take your ${problem.amount} payment.`}
          detail={problem.kind === "confirm" ? "It's a normal safety step some banks take. Your shop stays open meanwhile." : `Your shop stays open while we sort it out.${problem.nextTry ? ` We'll try again on ${planDate(problem.nextTry)}.` : ""} Pay now, or add another card first.`}>
          {problem.kind === "confirm" && problem.pageUrl ? <a className="rp-btn rp-btn-primary rp-btn-sm" href={problem.pageUrl}>Confirm the payment</a>
            : b.canPayNow && <PrimaryButton size="sm" busy={change.busy === "pay"} onClick={() => void payNow()}>Pay now</PrimaryButton>}
        </Alert>
      )}
      {b.cardRunsOut && !problem && (
        <Alert tone="warning" data-card-runs-out="" title={b.cardRunsOut.expired ? `Your ${b.card?.words ?? "card"} has run out.` : `Your ${b.card?.words ?? "card"} runs out on ${planDate(b.cardRunsOut.ends)}.`} detail="Add a new card so your next payment goes through and your shop stays open.">
          <PrimaryButton size="sm" busy={change.busy === "card"} onClick={() => onAdd(false)}>Add a new card</PrimaryButton>
        </Alert>
      )}
      {b.seasonPause && (
        <Alert tone="info" data-on-break="" title={`On a break until ${planDate(b.seasonPause.resumeAt)}`} detail={`You pay ${b.seasonPause.price} a month plus running costs. It opens again by itself.`}>
          <PrimaryButton size="sm" busy={change.busy === "resume"} onClick={() => void change.run("resume", () => billingCall(plan, "resume"))}>Open my shop now</PrimaryButton>
        </Alert>
      )}
      {unsent && (
        <Alert tone="warning" title="Your email to subscribers hasn't gone." detail={`"${unsent.subject}"`}>
          <SecondaryButton size="sm" onClick={forget}>Don't send it</SecondaryButton>
          <PrimaryButton size="sm" busy={change.busy === "break-email"} onClick={() => void change.run("break-email", async () => { await sendBreakEmail(unsent); forget(); })}>Send it</PrimaryButton>
        </Alert>
      )}
      {b.appsClosing && (
        <Alert tone="warning" title={`${cap(appsInWords(b.appsClosing.apps))} closes on ${planDate(b.appsClosing.at)}`}>
          {!ended && <SecondaryButton size="sm" busy={change.busy === "keep-closing"} onClick={() => void change.run("keep-closing", () => billingCall(plan, "keep-closing-apps"))}>{`Keep ${appsInWords(b.appsClosing.apps)}`}</SecondaryButton>}
        </Alert>
      )}
      {closedNow.length > 0 && (
        <Alert tone="warning" title={closedNow.map(({ app }) => `${cap(appsInWords([app]))} is closed.`).join(" ")} detail={emailedTo ? `We're making your copy and will email the link to ${emailedTo} in a few minutes.` : `You can download everything in it until ${planDate(closedNow[0].downloadUntil)}; after that it's deleted.`}>
          {!emailedTo && <SecondaryButton size="sm" busy={change.busy === "download"} onClick={() => void change.run("download", async () => { setEmailedTo((await billingCall<{ emailedTo: string }>(plan, "download")).emailedTo); })}>Download all your data</SecondaryButton>}
          {!ended && closedNow.map(({ app }) => { const to = planAddingBack(b, app); return to && <SecondaryButton key={app} size="sm" busy={change.busy === "preview"} onClick={() => askPlan(to)}>{`Add ${appsInWords([app])} back`}</SecondaryButton>; })}
        </Alert>
      )}
      <Problem error={change.error} />
      {answer!.changesNeedTwoStep && <p className="rp-hint pb-under" data-two-step-note="">Your plan is paid, so changing it, your cards or your billing details needs two-step sign-in. Turn it on under <a href="#settings/security">Settings › Security</a>, then sign in again with your code.</p>}
    </>
  );
}

export function PlanBillingPage({ plan }: { plan: HubPlan }) {
  const data = usePlanBilling(plan);
  const { answer, error, billing, bill, costs, helper, change, way, orders } = data;
  const [open, setOpen] = useState<Window>(null);
  const [preview, setPreview] = useState<PlanPreview | null>(null);
  const [dropReason, setDropReason] = useState("");
  // Back from Stripe's card page: the card can take a moment to arrive.
  const [cardBack] = useState(() => (typeof window !== "undefined" ? /[?&]card=(added|backup)/.exec(window.location.search)?.[1] ?? "" : ""));
  const next = useMemo(() => (bill && billing ? nextBill({ bill, costs, helper, bankFeed: billing.addOns?.bankFeed, plusTax: billing.plusTax }) : null), [bill, billing, costs, helper]);

  if (!answer && error) return <ErrorState title="Plan and billing not loaded" description={error} onRetry={() => void data.reload()} />;
  if (!answer) return <LoadingState label="Reading your plan and billing…" />;
  if (!billing) return <EmptyState title="No plan yet" description="Your plan, card and bills show here once it has started." />;
  // Closed, not just "Stripe's plan ended": a press paying as they sell has no plan running and is open.
  const ended = billing.access === "closed";

  const show = (w: Window) => { change.clear(); setOpen(w); };
  const close = () => { change.clear(); setOpen(null); };
  const addCard = (backup: boolean) => void change.run(backup ? "card-backup" : "card", async () => {
    const { url } = await billingCall<{ url: string }>(plan, "card", backup ? { backup: true } : {});
    if (/^https:\/\//.test(url)) window.location.assign(url);
  });
  const askPlan = (to: PlanId) => void change.run("preview", async () => {
    setDropReason("");
    setPreview((await billingCall<{ preview: PlanPreview }>(plan, "change-plan", { plan: to, preview: true })).preview);
  });
  const confirmPlan = async () => {
    if (!preview) return;
    const done = await change.run("change", () => billingCall(plan, "change-plan", { plan: preview.plan, reason: (preview.closes.length && dropReason) || undefined }));
    if (done !== undefined) setPreview(null);
  };
  const bank = billing.addOns?.bankFeed;

  return (
    <div className="pb" data-billing-hub="">
      <Notices data={data} cardBack={cardBack} onAdd={addCard} askPlan={askPlan} />
      {/* A closed shop has no next bill: the card above says how to open again (PlanParts.tsx), and its card sits by the address. */}
      {!ended && <div className="pb-top"><NextBillTile data={data} next={next} onOpen={show} /><PaidWithTile data={data} onOpen={show} onAdd={addCard} /></div>}
      {!ended && <PayingForTile data={data} onOpen={show} askPlan={askPlan} />}
      {/* Shown when the control room lets shops choose how they pay; with one way there is nothing to say. */}
      {way && (way.button || way.note) && (
        <Tile id="way" title={way.title}>
          <div className="pb-rowish">{way.lines.map((line) => <p key={line} className="pb-text">{line}</p>)}{way.note && <p className="rp-hint">{way.note}</p>}
            {way.button && <div><SecondaryButton busy={change.busy === "way"} onClick={() => void change.run("way", async () => { await billingCall(plan, "payment-way/switch", { to: way.button!.to }); await data.loadWay(); })}>{way.button.label}</SecondaryButton></div>}</div>
        </Tile>
      )}
      {billing.usage && !ended && <CostsTile data={data} />}
      <BillsTile data={data} onOpen={show} />
      <div className="pb-half">
        <DetailsTile data={data} onOpen={show} />
        {ended && <PaidWithTile data={data} onOpen={show} onAdd={addCard} />}
        {!ended && !billing.seasonPause && !billing.cancelAtPeriodEnd && (
          <Tile id="quiet" title={billing.pauseOffer ? "Need a quiet month?" : "Leaving?"} tone="sky">
            <p className="pb-text">{billing.pauseOffer ? `Pause for ${billing.pauseOffer.price} a month plus running costs. Your address, products and orders all stay.` : "Download everything, then close. You have 90 days to change your mind."}</p>
            <div className="pb-acts">
              {billing.pauseOffer && <PrimaryButton icon={<Coffee size={16} aria-hidden />} onClick={() => show("pause")}>Pause my shop</PrimaryButton>}
              <a className="rp-btn rp-btn-secondary" href="#settings/close">{billing.pauseOffer ? "Close it" : "Close your shop"}</a>
            </div>
          </Tile>
        )}
      </div>

      {next && (open === "bill" || open === "busier") && <NextBillWindow next={next} costs={costs} helper={helper} orders={costs?.month && orders ? ordersIn(orders, costs.month) : 0} cardWords={billing.card?.words ?? ""} canPause={!!billing.pauseOffer} busier={open === "busier"} onClose={close} onHelper={() => show("helper")} onPause={() => show("pause")} />}
      {open === "bank" && bank && <BankFeedWindow plan={plan} addOn={bank} next={next} change={change} onClose={close} />}
      {open === "details" && data.details && <DetailsWindow data={data} details={data.details} next={next} onClose={close} />}
      {open === "pause" && billing.pauseOffer && <PauseWindow plan={plan} offer={billing.pauseOffer} change={change} onClose={close} />}
      {open === "cards" && <CardsWindow data={data} onAdd={addCard} onClose={close} />}
      {open === "helper" && helper && <HelperLimitWindow helper={helper} onSaved={data.setHelper} onClose={close} />}
      {open === "send" && <SendBillsWindow data={data} onClose={close} />}

      <Dialog open={!!preview} onClose={() => setPreview(null)} title={preview ? `Switch to ${preview.planName}?` : ""}
        footer={<><SecondaryButton onClick={() => setPreview(null)}>Not now</SecondaryButton><PrimaryButton busy={change.busy === "change"} onClick={() => void confirmPlan()}>Switch plan</PrimaryButton></>}>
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
