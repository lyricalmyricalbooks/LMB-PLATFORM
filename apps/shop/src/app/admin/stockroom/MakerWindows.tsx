// Tax & Bookkeeping › Shares and royalties: its windows (round two, 24 December 2026). Paying one maker or several, sending
// statements, the year-end slips, and adding a maker. The money is never sent from here: the owner pays their usual way
// and this writes it down on every product it covers. Sums and save steps: makers.ts and yearSlips.ts.
import { CalendarCheck, HandCoins, Mail, Printer, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { fmt } from "@stockroom/money.js";
import { downloadCsv } from "@stockroom/download.js";

import { dateFormat } from "../../../shared/dateFormats";
import { documentFrame, documentPage, documentTable } from "../../../shared/documentKit";
import { Photo } from "../riso/board";
import { Checkbox, Dialog, EmptyState, GhostButton, PrimaryButton, SearchField, SecondaryButton } from "../riso/components";
import { FormChoice, FormField, FormRow, FormToggle } from "../riso/FormKit";
import type { PhotoFinder } from "../productPhotos";
import { useShopWords } from "../shopWords";
import { aheadOnly, amountSteps, makerStatement, PAY_WAYS, paySteps, type Maker } from "./makers";
import { printPage } from "./printPage";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import { stockistReceiptApi } from "./stockistReceipt";
import { EMAIL, PAY_KINDS, slipsCsv, type MakerDetails, type PayKind, type Slip } from "./yearSlips";
import { AmountInput } from "../riso/AmountInput";

type Row = Record<string, any>;
export type SaveState = (bookId: string, state: Row) => void;
export const longDay = (day: string) => dateFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
const lower = (way: string) => (way === "e-Transfer" ? way : way.charAt(0).toLowerCase() + way.slice(1));

type Left = { maker: Maker; bookId: string; title: string; step: (state: Row) => Row; why: string };

/** Pay one maker, or everyone owed at once. `back`: they paid the shop. Each product is saved in turn, and says so if it isn't. */
export function PayDialog({ makers, back = false, books, emailOf, shop, today, onState, onDone, onClose }: {
  makers: Maker[]; back?: boolean; books: Row[]; emailOf: (m: Maker) => string; shop: string; today: string; onState: SaveState; onDone: (text: string) => void; onClose: () => void;
}) {
  const one = makers.length === 1 ? makers[0] : null;
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [part, setPart] = useState<"all" | "other">(one && one.owed <= 0 && !back ? "other" : "all"), [amount, setAmount] = useState("");
  const [date, setDate] = useState(today), [way, setWay] = useState<string>(PAY_WAYS[0]), [own, setOwn] = useState(""), [notes, setNotes] = useState("");
  const [email, setEmail] = useState(false);
  const [busy, setBusy] = useState(""), [left, setLeft] = useState<Left[] | null>(null);
  const picked = makers.filter((m) => !off.has(m.id)), method = way === "Something else" ? own.trim() : lower(way), other = part === "other" && !!one;
  const typed = Math.round((parseFloat(amount) || 0) * 100) / 100;
  const sums = useMemo(() => { const by = new Map<string, number>(); for (const m of picked) by.set(m.currency, (by.get(m.currency) || 0) + Math.abs(other ? typed : m.owed)); return [...by].map(([c, n]) => fmt(n, c)).join(" + "); }, [picked, other, typed]);
  const mailable = picked.filter((m) => EMAIL.test(emailOf(m)));
  const blocked = !picked.length || !date || (other && !(typed > 0));

  async function save() {
    if (blocked || busy) return;
    const id = `mp${Date.now().toString(36)}`, opts = { date, method, notes: notes.trim() };
    const steps: Left[] = left || picked.flatMap((m) => (other ? amountSteps(m, books, typed, { ...opts, id }) : paySteps(m, books, opts)).map((s) => ({ ...s, maker: m, why: "" })));
    const failed: Left[] = [];
    for (const [i, s] of steps.entries()) {
      setBusy(steps.length > 1 ? `Writing it down, ${i + 1} of ${steps.length}…` : "Writing it down…");
      let why = "";
      try {
        const r = await stockroomWriteApi.saveBookState(s.bookId, s.step as any), said = describeResult(r);
        if (r.status === "saved" || r.status === "unchanged") onState(s.bookId, r.state as Row); else why = said.text;
      } catch (e) { why = e instanceof Error ? e.message : "Nothing was changed. Try again."; }
      if (why) failed.push({ ...s, why });
    }
    if (failed.length) { setLeft(failed); setBusy(""); return; }
    let mailed = 0;
    const to = email ? mailable : [];
    for (const m of to) {
      setBusy(`Emailing ${m.name}…`);
      try { await stockistReceiptApi.sendNote({ to: emailOf(m), subject: `Your statement${shop ? ` from ${shop}` : ""}`, text: other ? `Hi ${m.name},\n\nWe paid you ${fmt(typed, m.currency)}${method ? ` by ${method}` : ""} on ${longDay(date)}.\n\nIf something looks wrong, reply to this email.` : makerStatement(m, { shop, day: longDay(date), paid: method }) }); mailed++; }
      catch { /* counted below */ }
    }
    setBusy("");
    const who = picked.length === 1 ? picked[0].name || "This maker" : `${picked.length} makers`;
    onDone(`${back ? `Written down: ${who} paid you ${sums}.` : `Written down: ${who} paid ${sums}.`}${to.length > mailed ? ` ${to.length - mailed === 1 ? "One statement" : `${to.length - mailed} statements`} didn’t send. Use Send statements to try again.` : mailed ? ` ${mailed === 1 ? "Statement sent." : `${mailed} statements sent.`}` : ""}`);
  }

  const title = back ? `${one?.name || "They"} paid you` : one ? `Pay ${one.name || "this maker"}` : "Pay your makers";
  return (
    <Dialog open onClose={busy ? () => {} : onClose} title={title} mark={{ icon: <HandCoins size={20} />, tone: "lilac" }}
      description={back ? "Once the money has reached you, write it down here." : "Send the money the way you usually do, then write it down here."}
      footer={<><SecondaryButton disabled={!!busy} onClick={onClose}>{left ? "Close" : "Cancel"}</SecondaryButton><PrimaryButton disabled={blocked} busy={!!busy} onClick={() => void save()}>{left ? "Try again" : blocked ? "Mark as paid" : `Mark ${sums} as paid`}</PrimaryButton></>}>
      <div className="rp-mk-form">
        {left ? <div role="alert">
          <p className="rp-ov-say">{left.length === 1 ? "One product wasn’t written down." : `${left.length} products weren’t written down.`} Everything else is saved.</p>
          <ul className="rp-mk-left">{left.map((l) => <li key={l.bookId}><b>{l.title}</b><span>{l.why}</span></li>)}</ul>
        </div> : <>
          {!one && <ul className="rp-mk-pick">{makers.map((m) => (
            <li key={m.id}><Checkbox label={m.name || m.products[0].title} checked={!off.has(m.id)} onChange={(e) => { const on = e.target.checked; setOff((s) => { const next = new Set(s); if (on) next.delete(m.id); else next.add(m.id); return next; }); }} /><b>{fmt(m.owed, m.currency)}</b></li>
          ))}</ul>}
          {one && !back && one.owed > 0 && <FormChoice<"all" | "other"> label="How much" value={part} onChange={setPart} options={[{ value: "all", label: `All of it, ${fmt(one.owed, one.currency)}` }, { value: "other", label: "Another amount" }]} />}
          {other && <FormField label="How much you paid" suffix={one!.currency} hint={typed > Math.max(0, one!.owed) ? "That is more than you owe, so the rest is paid ahead. Their next sales earn it back." : "The rest stays owed."}>{(p) => <AmountInput {...p} type="number" inputMode="decimal" min={0} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} />}</FormField>}
          <FormRow>
            <FormField label="Day" required empty={!date}>{(p) => <input {...p} className="rp-input" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />}</FormField>
            <FormField label="How">{(p) => <select {...p} className="rp-input" value={way} onChange={(e) => setWay(e.target.value)}>{PAY_WAYS.map((x) => <option key={x}>{x}</option>)}</select>}</FormField>
          </FormRow>
          {way === "Something else" && <FormField label="How was it paid?">{(p) => <input {...p} className="rp-input" value={own} onChange={(e) => setOwn(e.target.value)} />}</FormField>}
          <FormField label="Note for yourself">{(p) => <input {...p} className="rp-input" value={notes} placeholder="Optional" onChange={(e) => setNotes(e.target.value)} />}</FormField>
          {!back && mailable.length > 0 && <FormToggle label={mailable.length === 1 ? `Email ${mailable[0].name} a statement` : `Email ${mailable.length} statements`} hint={mailable.length < picked.length ? `${picked.length - mailable.length} ${picked.length - mailable.length === 1 ? "has" : "have"} no email saved.` : "What sold, their share and what you paid."} checked={email} onChange={setEmail} />}
        </>}
        {busy && <p className="rp-sr-save" data-tone="busy" role="status">{busy}</p>}
      </div>
    </Dialog>
  );
}

/** Every maker's statement at once, each to their own email. An address typed here is kept for next time. */
export function StatementsDialog({ makers, emailOf, shop, today, onEmails, onDone, onClose }: {
  makers: Maker[]; emailOf: (m: Maker) => string; shop: string; today: string; onEmails: (emails: Array<{ key: string; email: string }>) => Promise<void>; onDone: (text: string) => void; onClose: () => void;
}) {
  const [emails, setEmails] = useState<Record<string, string>>(() => Object.fromEntries(makers.map((m) => [m.id, emailOf(m)])));
  const [off, setOff] = useState<ReadonlySet<string>>(new Set()), [sent, setSent] = useState<ReadonlySet<string>>(new Set()), [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false), [look, setLook] = useState("");
  const ready = makers.filter((m) => !off.has(m.id) && !sent.has(m.id) && !m.clash && EMAIL.test((emails[m.id] || "").trim()));
  const shown = makers.find((m) => m.id === look);
  async function send() {
    setBusy(true);
    const typed = ready.filter((m) => m.key && emails[m.id].trim() !== emailOf(m)).map((m) => ({ key: m.key, email: emails[m.id].trim() }));
    if (typed.length) await onEmails(typed);
    const good = new Set(sent), bad = new Set<string>();
    for (const m of ready) {
      try { await stockistReceiptApi.sendNote({ to: emails[m.id].trim(), subject: `Your statement${shop ? ` from ${shop}` : ""}`, text: makerStatement(m, { shop, day: longDay(today) }) }); good.add(m.id); }
      catch { bad.add(m.id); }
      setSent(new Set(good));
    }
    setFailed(bad); setBusy(false);
    if (!bad.size) onDone(good.size === 1 ? "Statement sent." : `${good.size} statements sent.`);
  }
  return (
    <Dialog open onClose={onClose} title="Send statements" mark={{ icon: <Mail size={20} />, tone: "lilac" }} description="What sold, their share, what you’ve paid and what is owed. Nothing about your buyers."
      footer={<><SecondaryButton onClick={onClose}>{sent.size ? "Close" : "Cancel"}</SecondaryButton><PrimaryButton busy={busy} disabled={!ready.length} onClick={() => void send()}>{ready.length > 1 ? `Send ${ready.length} statements` : "Send statement"}</PrimaryButton></>}>
      <ul className="rp-mk-send">{makers.map((m) => {
        const mail = emails[m.id] || "";
        return (
          <li key={m.id}>
            <Checkbox label={<span><b>{m.name || m.products[0].title}</b><small data-tone={failed.has(m.id) ? "error" : undefined}>{sent.has(m.id) ? "Sent" : failed.has(m.id) ? "Didn’t send. Try again in a minute." : m.clash ? "Two payments overlap, so check those first" : m.owed > 0 ? `${fmt(m.owed, m.currency)} owed` : m.owed < 0 ? aheadOnly(m) ? `${fmt(-m.owed, m.currency)} paid ahead` : `Owes you ${fmt(-m.owed, m.currency)}` : "Nothing owed"}</small></span>}
              checked={!off.has(m.id) && !m.clash} disabled={m.clash || sent.has(m.id)} onChange={(e) => { const on = e.target.checked; setOff((s) => { const next = new Set(s); if (on) next.delete(m.id); else next.add(m.id); return next; }); }} />
            <input className="rp-input" type="email" aria-label={`Email for ${m.name}`} placeholder="Add their email" value={mail} disabled={sent.has(m.id)} onChange={(e) => { const v = e.target.value; setEmails((s) => ({ ...s, [m.id]: v })); }} />
            <button type="button" className="rp-mo-link" aria-expanded={look === m.id} onClick={() => setLook((v) => (v === m.id ? "" : m.id))} aria-label={`${look === m.id ? "Hide" : "Read"} ${m.name}'s statement`}>{look === m.id ? "Hide" : "Read it"}</button>
            {shown?.id === m.id && <pre className="rp-mk-letter">{makerStatement(m, { shop, day: longDay(today) })}</pre>}
          </li>
        );
      })}</ul>
    </Dialog>
  );
}

const kindWords = (d: MakerDetails) => (d.kind === "other" && d.kindName ? d.kindName : PAY_KINDS.find((k) => k.value === d.kind)?.label || "");
export const slipWords = (s: Slip) => (s.state === "slip" ? `${s.form}${s.box ? `, box ${s.box}` : ""}` : s.state === "ask" ? "Not known yet" : "No slip");

/** The year's slips: what each maker was paid for, the form and box, and the amount. The app keeps no tax numbers. */
export function SlipsDialog({ slips, year, due, done, currency, country, shop, busy, onKind, onOpen, onSent, onClose }: {
  slips: Slip[]; year: string; /** "March 1, 2027" */ due: string; done: boolean; currency: string; country: "CA" | "US"; shop: string; busy: boolean;
  onKind?: (key: string, kind: PayKind) => void; onOpen: (key: string) => void; onSent?: (sent: boolean) => void; onClose: () => void;
}) {
  const money = (n: number) => fmt(n, currency), going = slips.filter((s) => s.state === "slip");
  const print = () => printPage(documentPage(`Year-end slips ${year}`, documentFrame({ press: { name: shop }, title: "Year-end slips", reference: `Paid in ${year}, in ${currency}`,
    body: documentTable([{ label: "Maker" }, { label: "Paid for" }, { label: "Form" }, { label: "Address" }, { label: "Amount", align: "right" }], slips.map((s) => [s.name, kindWords(s.details) || "Not said", slipWords(s), s.details.address.replace(/\s*\n\s*/g, ", "), money(s.state === "slip" ? s.amount : s.paid)])),
    footer: "Add each person’s tax number on the tax office’s own form. It is not kept here." })), `Year-end slips ${year}`);
  return (
    <Dialog open onClose={onClose} size="lg" title={`Year-end slips for ${year}`} mark={{ icon: <CalendarCheck size={20} />, tone: "lilac" }}
      description={slips.length ? `${done ? "Marked as sent." : `Send them by ${due}.`} Fill them in on the tax office’s own site; the amounts are here.` : undefined}
      footerStart={slips.length ? <span className="rp-mk-heads"><SecondaryButton onClick={() => { const f = slipsCsv(slips, year, currency); downloadCsv(f.text, f.name); }}>Spreadsheet</SecondaryButton><SecondaryButton icon={<Printer size={16} aria-hidden />} onClick={print}>Print</SecondaryButton></span> : undefined}
      footer={onSent && going.length ? done ? <GhostButton disabled={busy} onClick={() => onSent(false)}>Not sent after all</GhostButton> : <PrimaryButton busy={busy} onClick={() => onSent(true)}>I sent them</PrimaryButton> : <SecondaryButton onClick={onClose}>Close</SecondaryButton>}>
      {!slips.length ? <EmptyState inline title={`Nobody was paid in ${year}`} description="Once you mark a maker as paid, their total for the year shows here." /> : <>
        <ul className="rp-mk-slips">{slips.map((s) => (
          <li key={s.key} data-ask={s.state === "ask" || undefined}>
            <span className="rp-ex-what"><button type="button" className="rp-tc-link" onClick={() => onOpen(s.key)}>{s.name || "No name"}</button><small>{onKind && s.state === "slip" && !s.details.address ? "Address missing" : s.why || s.details.address.split("\n")[0]}</small></span>
            {onKind ? <select className="rp-select" aria-label={`What ${s.name} is paid for`} value={s.details.kind} disabled={busy} onChange={(e) => { const v = e.target.value as PayKind; if (v === "other") onOpen(s.key); if (v) onKind(s.key, v); }}>{!s.details.kind && <option value="">What for?</option>}{PAY_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select>
              : <span className="rp-ex-mid">{kindWords(s.details) || "Not said"}</span>}
            <span className="rp-mk-box" data-on={s.state === "slip" || undefined}>{slipWords(s)}</span>
            <span className="rp-ex-sum"><b>{money(s.state === "slip" ? s.amount : s.paid)}</b></span>
          </li>
        ))}</ul>
        <p className="rp-money-note">{country === "US" ? "What you paid by card or a payment app is left out: that company reports it." : "Quebec also wants its own slip for people who live there."} Ask each person for their tax number yourself. It’s never kept in this app.</p>
      </>}
    </Dialog>
  );
}

/** A new maker: who they are, what they made, and their part of each sale. */
export function AddMakerDialog({ books, makers, photoOf, onSave, onClose, start }: {
  books: Row[]; makers: Maker[]; photoOf: PhotoFinder; /** Adding to someone already here. */ start?: { name: string; percent: number | null };
  onSave: (ids: string[], name: string, percent: number, more: Partial<MakerDetails>) => Promise<string>; onClose: () => void;
}) {
  const w = useShopWords();
  const [name, setName] = useState(start?.name || ""), [percent, setPercent] = useState(start?.percent ? String(start.percent) : ""), [email, setEmail] = useState(""), [kind, setKind] = useState<PayKind | "">("");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set()), [query, setQuery] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const taken = useMemo(() => new Map(makers.flatMap((m) => m.products.map((p) => [p.bookId, m.name || "someone"] as const))), [makers]);
  const rows = useMemo(() => { const q = query.trim().toLowerCase(); return books.filter((b) => !q || String(b.title || b.id).toLowerCase().includes(q)).sort((a, b) => Number(taken.has(a.id)) - Number(taken.has(b.id)) || String(a.title || a.id).localeCompare(String(b.title || b.id))); }, [books, query, taken]);
  const n = parseFloat(percent), ready = !!name.trim() && n > 0 && n <= 100 && picked.size > 0 && (!email.trim() || EMAIL.test(email.trim()));
  async function save() {
    if (!ready || busy) return;
    setBusy(true); setError("");
    const why = await onSave([...picked], name.trim(), n, { ...(email.trim() ? { email: email.trim() } : {}), ...(kind ? { kind } : {}) });
    setBusy(false);
    if (why) setError(why);
  }
  return (
    <Dialog open onClose={onClose} title={start ? `Add to ${start.name}` : "Add a maker"} mark={{ icon: <UserPlus size={20} />, tone: "lilac" }} description={start ? undefined : "Someone whose work you sell and who gets a part of each sale."}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton busy={busy} disabled={!ready} onClick={() => void save()}>{start ? "Add" : "Add maker"}</PrimaryButton></>}>
      <div className="rp-mk-form">
        {!start && <FormField label="Their name" required empty={!name.trim()}>{(p) => <input {...p} className="rp-input" value={name} onChange={(e) => setName(e.target.value)} />}</FormField>}
        <FormField label="Their part of each sale" required empty={!(n > 0)} suffix="%" hint={n > 0 && n <= 100 ? `Of a $100 sale, they get $${Math.round(n * 100) / 100}. It counts for every sale, the ones already made too.` : "It counts for every sale, the ones already made too."}>{(p) => <AmountInput {...p} type="number" inputMode="decimal" min={1} max={100} step="any" value={percent} onChange={(e) => setPercent(e.target.value)} />}</FormField>
        <div className="rp-fk-field"><span className="rp-fk-label">What they made</span>
          {books.length > 6 && <SearchField label="Find a product" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />}
          <ul className="rp-mk-products">{rows.map((b) => { const by = taken.get(b.id); return (
            <li key={b.id} data-off={by || undefined}><Checkbox disabled={!!by} checked={picked.has(b.id)} onChange={(e) => { const on = e.target.checked; setPicked((s) => { const next = new Set(s); if (on) next.add(b.id); else next.delete(b.id); return next; }); }}
              label={<><Photo src={photoOf({ id: b.id, title: b.title })} name={String(b.title || b.id)} size={36} /><span><b>{String(b.title || b.id)}</b>{by && <small>Shared with {by}</small>}</span></>} /></li>
          ); })}{!rows.length && <li className="rp-money-note">{books.length ? "Nothing with that name." : w("Add a book to your stockroom first.")}</li>}</ul>
        </div>
        {!start && <>
          <FormField label="What you pay them for" hint={PAY_KINDS.find((k) => k.value === kind)?.hint || "It decides which year-end slip they get. You can say later."}>{(p) => <select {...p} className="rp-input" value={kind} onChange={(e) => setKind(e.target.value as PayKind | "")}><option value="">Not sure yet</option>{PAY_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select>}</FormField>
          <FormField label="Email" hint="For their statements. Optional.">{(p) => <input {...p} className="rp-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</FormField>
        </>}
        {error && <p className="rp-sr-save" data-tone="error" role="alert">{error}</p>}
      </div>
    </Dialog>
  );
}
