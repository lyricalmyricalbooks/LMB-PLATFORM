// Tax & Bookkeeping › Money in and out › Add a bank file: the file any bank lets its customers download, free and with no bank
// sign-in. The window shows the lines before anything is kept, says which ones are already here, and asks only what the file
// can't say for itself. Reading: bankFile.ts. Also the small window where an account's balance and name are written down.
import { FileSpreadsheet, Landmark } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { US_SHOP } from "../moneySign";
import { Dialog, PrimaryButton, SecondaryButton } from "../riso/components";
import { FormChoice, FormField } from "../riso/FormKit";
import { readProblem } from "../spreadsheetFile";
import type { AccountView } from "./bankAccounts";
import { addOnPriceWords, type AccountKind, type Balance, type BankFeedApi, type BankView, type FileAnswer, type FileTarget } from "./bankFeedApi";
import { BANK_FILE_ACCEPT, NOT_A_BANK_FILE, openBankFile, toCents, type BankFile } from "./bankFile";
import { dayWords, moneyOf } from "./BankHero";
import { PlaidLogo } from "./PlaidLogo";
import { EXPENSE_CURRENCIES } from "./taxExpense";

const KINDS: Array<{ value: AccountKind; label: string }> = [{ value: "everyday", label: "Everyday" }, { value: "savings", label: "Savings" }, { value: "card", label: "Credit card" }, { value: "other", label: "Something else" }];
const NAMES: Record<AccountKind, string> = { everyday: "Everyday account", savings: "Savings", card: "Credit card", other: "" };
const NEW = "new";

/** A balance as typed: a credit card's is what is owed, so it counts below zero. */
const typedBalance = (text: string, card: boolean): number | null => {
  const cents = text.trim() ? toCents(text) : null;
  return cents === null ? null : card ? -Math.abs(cents) : cents;
};

export function BankFileDialog({ api, view, accounts, homeCurrency, today, start, onClose, onAdded, onConnect }: {
  api: BankFeedApi; view: BankView; accounts: AccountView[]; homeCurrency: string; today: string; /** The account the owner was looking at. */ start?: string;
  onClose: () => void; onAdded: (view: BankView, words: string) => void;
  /** The paid live connection, offered at the bottom: opens the bank's window, or the plan page while it is off. */ onConnect?: () => void;
}) {
  const own = accounts.filter((a) => a.file);
  const [file, setFile] = useState<BankFile | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState("");
  const [over, setOver] = useState(false);
  const [target, setTarget] = useState(own.some((a) => a.id === start) ? start! : own[0]?.id || NEW);
  const [kind, setKind] = useState<AccountKind>("everyday");
  const [name, setName] = useState(NAMES.everyday);
  const [currency, setCurrency] = useState(homeCurrency);
  const [dayFirst, setDayFirst] = useState<boolean | undefined>(undefined);
  const [flip, setFlip] = useState<boolean | undefined>(undefined);
  const [said, setSaid] = useState("");
  const [answer, setAnswer] = useState<FileAnswer | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const picked = own.find((a) => a.id === target);
  const card = (picked?.kind || kind) === "card";
  const read = useMemo(() => (file ? file.read({ dayFirst, flip, card, monthFirstHome: US_SHOP, today }) : null), [file, dayFirst, flip, card, today]);
  const lines = read?.lines || [];
  const code = picked?.currency || currency;
  const to: FileTarget | null = picked ? { id: picked.id } : name.trim() ? { name: name.trim(), kind, currency } : null;

  async function take(f: File | undefined) {
    if (!f) return;
    setBusy("read"); setProblem(""); setAnswer(null);
    try {
      const opened = await openBankFile(f);
      const first = opened.read({ card, monthFirstHome: US_SHOP, today });
      if (!first.lines.length) throw Object.assign(new Error(NOT_A_BANK_FILE), { empty: true });
      setDayFirst(undefined); setFlip(undefined); setFile(opened);
      if (!own.length || target === NEW) {
        if (first.card) { setKind("card"); setName(NAMES.card); }
        if (first.currency) setCurrency(first.currency);
      }
    } catch (e) { setFile(null); setProblem((e as { empty?: boolean })?.empty ? NOT_A_BANK_FILE : readProblem(e, NOT_A_BANK_FILE)); } finally { setBusy(""); }
  }

  // Which of the lines are already here: asked for a known account only, a new one has none.
  const known = picked?.id, stamp = lines.length ? `${lines.length}|${lines[0].date}|${lines[0].cents}|${lines.at(-1)!.date}` : "";
  useEffect(() => {
    setAnswer(null);
    if (!known || !lines.length) return;
    let alive = true;
    api.previewFile({ id: known }, lines).then((a) => { if (alive) setAnswer(a); }).catch(() => {});
    return () => { alive = false; };
  }, [known, stamp]); // eslint-disable-line react-hooks/exhaustive-deps

  const typed = typedBalance(said, card), days = lines.map((l) => l.date).sort();
  const balance: Balance | undefined = said.trim() ? (typed === null ? undefined : { date: days.at(-1) && days.at(-1)! > today ? days.at(-1)! : today, cents: typed }) : read?.said || undefined;
  async function add() {
    if (!to || !lines.length || busy) return;
    setBusy("add"); setProblem("");
    try {
      const { view: next, added } = await api.addFile(to, lines, balance);
      onAdded(next, added.fresh ? `${added.fresh} ${added.fresh === 1 ? "line" : "lines"} added${added.already ? `, ${added.already} were already here` : ""}.` : "Every line in this file was already here.");
    } catch (e) { setProblem(e instanceof Error && e.message ? e.message : "That didn't work just now. Try again in a minute."); setBusy(""); }
  }
  const nothingNew = answer?.fresh === 0;
  return (
    <Dialog open onClose={onClose} title={file ? "Check these lines" : "Add a bank file"} mark={{ icon: <FileSpreadsheet size={20} />, tone: "mint" }}
      description={file ? undefined : "The list of transactions your bank lets you download, from any bank. Free, with no bank sign-in."}
      footer={file ? <><SecondaryButton onClick={() => { setFile(null); setAnswer(null); }}>Another file</SecondaryButton>
        <PrimaryButton busy={busy === "add"} disabled={!to || !lines.length || nothingNew || (!!said.trim() && typed === null)} onClick={() => void add()}>{answer ? `Add ${answer.fresh} new ${answer.fresh === 1 ? "line" : "lines"}` : `Add ${lines.length} ${lines.length === 1 ? "line" : "lines"}`}</PrimaryButton></> : undefined}>
      <input ref={input} type="file" hidden accept={BANK_FILE_ACCEPT} onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ""; }} />
      {!file ? <>
        <button type="button" className="rp-mo-drop" data-over={over || undefined} data-autofocus disabled={busy === "read"} onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files?.[0]); }}>
          <strong>{busy === "read" ? "Reading your file…" : "Choose a file"}</strong><span>or drop it here. CSV, Excel, OFX, QFX, QBO or QIF.</span>
        </button>
        {problem && <p className="rp-sr-save" data-tone="error" role="alert">{problem}</p>}
        <p className="rp-mo-hint">On your bank’s website, open the account and look for Download or Export. You see every line before it is added, and the same line is never added twice.</p>
        {onConnect && <div className="rp-mo-live">
          <span className="rp-rowpic" data-tone="sky" aria-hidden="true"><Landmark size={19} strokeWidth={1.8} /></span>
          <div><b>Or let new lines arrive by themselves</b><span>{view.available ? <>Your bank connected through <PlaidLogo />. {view.addOn.on ? "Read-only: no money can move." : addOnPriceWords(view.addOn)}</> : "A live connection to your bank is opening soon."}</span></div>
          {view.available && <SecondaryButton size="sm" onClick={onConnect}>{view.addOn.on ? "Connect" : "See it"}</SecondaryButton>}
        </div>}
      </> : <div className="rp-mo-file">
        <div className="rp-mo-found"><b>{lines.length} {lines.length === 1 ? "line" : "lines"}, {dayWords(days[0])} to {dayWords(days.at(-1)!)}</b>
          <span>{answer ? (nothingNew ? "Every one is already here." : answer.already ? `${answer.already} already here, ${answer.fresh} new.` : "All new.") : file.name}{answer?.tooOld ? ` ${answer.tooOld} are older than we keep.` : ""}</span></div>
        <ul className="rp-mo-peek">{lines.slice(0, 4).map((l, i) => <li key={i}><span>{dayWords(l.date)}</span><b>{l.name || "Bank line"}</b><em data-in={l.cents > 0 ? "" : undefined}>{l.cents > 0 ? "+" : ""}{moneyOf(l.cents, code)}</em></li>)}</ul>
        {read?.askDays && <FormChoice label={`Is the first one ${dayWords(lines[0].date)}?`} value={read.dayFirst ? "day" : "month"} onChange={(v) => setDayFirst(v === "day")}
          options={[{ value: "month", label: "Dates start with the month" }, { value: "day", label: "Dates start with the day" }]} />}
        <button type="button" className="rp-mo-link" onClick={() => setFlip(!read?.flipped)}>Money in and out the wrong way round? Swap them</button>
        {own.length > 0 && <FormField label="Which account is it?">{(p) => <select {...p} className="rp-select" value={target} onChange={(e) => setTarget(e.target.value)}>{own.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}<option value={NEW}>A new account</option></select>}</FormField>}
        {!picked && <>
          <FormChoice label="What kind of account?" options={KINDS} value={kind} onChange={(k) => { setKind(k); if (!name.trim() || Object.values(NAMES).includes(name)) setName(NAMES[k]); }} />
          <div className="rp-money-form-row">
            <FormField label="Name" required empty={!name.trim()}>{(p) => <input {...p} className="rp-input" maxLength={40} value={name} placeholder="PayPal, a loan…" onChange={(e) => setName(e.target.value)} />}</FormField>
            <FormField label="Currency">{(p) => <select {...p} className="rp-select" value={currency} onChange={(e) => setCurrency(e.target.value)}>{[...new Set([homeCurrency, currency, ...EXPENSE_CURRENCIES])].map((c) => <option key={c}>{c}</option>)}</select>}</FormField>
          </div>
        </>}
        {read?.said ? <p className="rp-mo-hint">Your bank says {moneyOf(read.said.cents, code)} was in it on {dayWords(read.said.date)}.</p>
          : <FormField label={card ? "What do you owe on it today? (optional)" : "What’s in it today? (optional)"} hint="From your bank’s app. Then we can tell you if anything is missing." error={said.trim() && typed === null ? "Type an amount, like 1240.50." : undefined}>
            {(p) => <input {...p} className="rp-input" inputMode="decimal" value={said} onChange={(e) => setSaid(e.target.value)} />}</FormField>}
        {problem && <p className="rp-sr-save" data-tone="error" role="alert">{problem}</p>}
      </div>}
    </Dialog>
  );
}

/** What the bank says is in an account, and what to call it. */
export function AccountDialog({ account, today, busy, onSave, onClose }: { account: AccountView; today: string; busy: boolean; onSave: (change: { name?: string; said?: Balance }) => void; onClose: () => void }) {
  const card = account.kind === "card";
  const [name, setName] = useState(account.name);
  const [text, setText] = useState(account.said ? (Math.abs(account.said.cents) / 100).toFixed(2) : "");
  const [date, setDate] = useState(account.said?.date || (account.lines[0]?.date && account.lines[0].date > today ? account.lines[0].date : today));
  const cents = typedBalance(text, card), bad = !!text.trim() && cents === null;
  const change = { ...(name.trim() && name.trim() !== account.name ? { name: name.trim() } : {}), ...(cents !== null && date && (cents !== account.said?.cents || date !== account.said?.date) ? { said: { date, cents } } : {}) };
  return (
    <Dialog open onClose={onClose} size="sm" title={account.name} mark={{ icon: <Landmark size={20} />, tone: "mint" }}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton busy={busy} disabled={bad || !Object.keys(change).length} onClick={() => onSave(change)}>Save</PrimaryButton></>}>
      <div className="rp-mo-file">
        <FormField label={card ? "Your bank says you owe" : "Your bank says it holds"} suffix={account.currency} error={bad ? "Type an amount, like 1240.50." : undefined}>
          {(p) => <input {...p} className="rp-input" data-autofocus inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} />}</FormField>
        <FormField label="At the end of">{(p) => <input {...p} className="rp-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</FormField>
        <FormField label="Call it">{(p) => <input {...p} className="rp-input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />}</FormField>
      </div>
    </Dialog>
  );
}
