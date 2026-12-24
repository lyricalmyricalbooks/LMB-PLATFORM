// Tax & Bookkeeping › Tax centre › Income tax (round two, 24 December 2026, Julian's approved drawing): the year in the form's
// own lines, ready to type in; what to sort out first; and what the owner runs, which picks the form and the dates. The app
// lays out figures: it never works out the tax itself. The sums are incomeTax.ts and stockCount.ts.
import { ListChecks } from "lucide-react";
import { useMemo, useState } from "react";

import { BoardTile } from "../riso/board";
import { Dialog, EmptyState, PrimaryButton, SecondaryButton } from "../riso/components";
import { FormField, FormToggle } from "../riso/FormKit";
import { SHOP_COUNTRY } from "../moneySign";
import { incomeTaxSetupOf, type Runs, type TaxCountry } from "../../../shared/taxDates";
import { CheckLine } from "./MoneyOverview";
import { costLinesOf, incomeTaxReturn, LEFT_OUT, returnAsText, withLines, withRuns, type IncomeTaxReturn } from "./incomeTax";
import { StockCountDialog } from "./StockCountDialog";
import { countSheet, stockCountOf, withStockCount } from "./stockCount";
import type { TaxSeasonInput } from "./taxSeason";

type Row = Record<string, any>;
type Save = (mutate: (tc: Row | null) => Row, done: string) => Promise<boolean>;
const RUNS: Array<{ value: Runs; label: string }> = [{ value: "me", label: "Just me" }, { value: "partnership", label: "Partnership" }, { value: "company", label: "Company" }, { value: "other", label: "Something else" }];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function IncomeTaxView({ input, year, today, taxComesBack, sharesWord, money, busy, onSave, onOpen }: {
  input: TaxSeasonInput; year: string; today: string; /** The sales tax on costs comes back on the sales tax return. */ taxComesBack: boolean; sharesWord: string;
  money: (n: number) => string; busy: boolean; /** Missing for the accountant. */ onSave?: Save; onOpen?: (page: string) => void;
}) {
  const [asking, setAsking] = useState<"" | "count" | "lines">(""), [why, setWhy] = useState(false), [copied, setCopied] = useState("");
  const tc = (input.taxCenter || null) as Row | null, country = SHOP_COUNTRY as TaxCountry;
  const setup = useMemo(() => incomeTaxSetupOf(tc), [tc]);
  const r = useMemo(() => incomeTaxReturn(input, year, { taxComesBack, sharesWord }), [input, year, taxComesBack, sharesWord]);
  const sheet = useMemo(() => countSheet(input.books as Row[], input.states as Record<string, Row>, input.fxRateCache || {}), [input.books, input.states, input.fxRateCache]);
  const count = stockCountOf(tc, year);
  const signed = (n: number) => (n < 0 ? `−${money(-n)}` : money(n));
  const running = today.slice(0, 4) === year;
  const copy = async () => { try { await navigator.clipboard.writeText(returnAsText(r, year, (n) => n.toFixed(2))); setCopied("Copied"); } catch { setCopied("Couldn't copy"); } };
  const empty = !r.rows.some((x) => x.amount) && !r.claims.length;
  return (
    <><section className="rp-board rp-tc-top" aria-label="Your income tax">
      <div className="rp-btile rp-tc-paper"><div className="rp-btile-body">
        <div className="rp-tc-paperhead"><div><h2>Your {year} business income</h2><p className="rp-money-note">{setup.runs === "other" ? "Your sales and costs, line by line." : `Laid out like ${r.form}${r.numbered ? ", ready to type in" : ""}.`}{running ? " The year so far." : ""}</p></div>
          {!empty && <SecondaryButton size="sm" onClick={() => void copy()}>{copied || "Copy all"}</SecondaryButton>}</div>
        {empty ? <EmptyState inline title={`Nothing sold or spent in ${year}`} description="Pick another year at the top of the page." /> : <>
          <table className="rp-tc-form" data-codes={r.numbered || undefined}>
            <caption className="rp-sr-only">Your {year} business income</caption>
            <thead><tr>{r.numbered && <th scope="col">Line</th>}<th scope="col">What</th><th scope="col">Amount</th></tr></thead>
            <tbody>
              {r.rows.map((x) => <FormRowLine key={x.id} row={x} codes={r.numbered} signed={signed} />)}
              {r.claims.length > 0 && <tr data-sum=""><>{r.numbered && <td />}</><td>Profit before {beforeWords(r)}</td><td>{signed(r.before)}</td></tr>}
              {r.claims.map((x) => <FormRowLine key={x.id} row={x} codes={r.numbered} signed={signed} />)}
              <tr data-sum="last"><>{r.numbered && <td />}</><td>Profit for your return</td><td>{signed(r.profit)}</td></tr>
            </tbody>
          </table>
          <div className="rp-tc-under">
            {r.bridge.length > 0 && <button type="button" className="rp-tc-link" aria-expanded={why} onClick={() => setWhy((v) => !v)}>Why it isn’t the {signed(r.booksProfit)} on your Overview</button>}
            {onSave && r.kinds.length > 0 && <button type="button" className="rp-tc-link" onClick={() => setAsking("lines")}>Change which line a cost is on</button>}
          </div>
          {why && <dl className="rp-tc-why">
            <div><dt>Profit on your Overview</dt><dd>{signed(r.booksProfit)}</dd></div>
            {r.bridge.map((b) => <div key={b.id}><dt>{b.label}</dt><dd>{b.amount > 0 ? "+" : ""}{signed(b.amount)}</dd></div>)}
            <div data-sum=""><dt>Profit for your return</dt><dd>{signed(r.profit)}</dd></div>
          </dl>}
        </>}
      </div></div>

      <div className="rp-tc-side" data-phone="">
        <BoardTile title="Before you use it" tone="apricot" phone>
          <ul className="rp-ov-checks">
            {!setup.runs && <CheckLine ok={false} text={onSave ? "Say what you run, just below" : "Nobody has said what the shop is run as"} />}
            {sheet.length > 0 && <CheckLine ok={!!count} text={count ? `Stock counted, ${money(count.value)}` : running ? "Count your stock on Dec 31" : `Your ${year} stock isn’t counted`}
              action={onSave ? <SecondaryButton size="sm" onClick={() => setAsking("count")}>{count ? "Change" : running && today < `${year}-12-25` ? "See the list" : "Count"}</SecondaryButton> : undefined} />}
            {r.unsorted.length > 0 && <CheckLine ok={false} text={`${r.unsorted.length === 1 ? `${r.unsorted[0].cat} has` : `${r.unsorted.length} kinds of cost have`} no form line`} action={onSave ? <SecondaryButton size="sm" onClick={() => setAsking("lines")}>Pick</SecondaryButton> : undefined} />}
            {r.madeTwice > 0 && <CheckLine ok={false} text={`${money(r.madeTwice)} of making costs may count twice`} action={onSave ? <SecondaryButton size="sm" onClick={() => setAsking("lines")}>Look</SecondaryButton> : undefined} />}
            {r.waiting > 0 && <CheckLine ok={false} text={`${r.waiting} ${r.waiting === 1 ? "cost waits" : "costs wait"} for an exchange rate and ${r.waiting === 1 ? "isn’t" : "aren’t"} in yet`} />}
            {r.bigNoLoss && <CheckLine ok={false} text="A big purchase claimed all at once can’t make a loss. Claim less of it this year" action={onOpen && onSave ? <SecondaryButton size="sm" onClick={() => onOpen("expenses")}>Open</SecondaryButton> : undefined} />}
            {r.claims.some((x) => x.id === "home" || x.id === "car") && <CheckLine ok text={`${r.claims.some((x) => x.id === "home") ? r.claims.some((x) => x.id === "car") ? "Home and drives" : "Home" : "Drives"} worked out`} />}
            {r.homeLeft > 0 && country === "CA" && <CheckLine ok text={`${money(r.homeLeft)} of your home’s part moves to next year`} />}
            {r.bigCount > 0 && <CheckLine ok text={`${r.bigCount === 1 ? "A big purchase" : "Big purchases"} claimed by its own rule`.replace("purchases claimed by its own rule", "purchases claimed by their own rule")} />}
          </ul>
          {onOpen && !r.claims.some((x) => x.id === "home" || x.id === "car") && setup.runs !== "company" && <p className="rp-tc-hint">Do you work from home or drive for the shop? <button type="button" className="rp-tc-link" onClick={() => onOpen("expenses")}>Add it in Expenses</button></p>}
        </BoardTile>
        <RunsCard key={`${setup.runs}:${setup.runsName}`} setup={setup} country={country} today={today} busy={busy} onSave={onSave} />
      </div>
    </section>
      {/* Outside the board: on a phone a board hides whatever isn't marked for it, a window included. */}
      {asking === "count" && onSave && <StockCountDialog year={year} rows={sheet} saved={count} lastYear={stockCountOf(tc, String(Number(year) - 1))?.value ?? null} today={today} money={money} busy={busy} onClose={() => setAsking("")}
        onSave={async (c) => { if (await onSave((t) => withStockCount(t, year, c), "Count saved.")) setAsking(""); }}
        onClear={async () => { if (await onSave((t) => withStockCount(t, year, null), "Count taken off.")) setAsking(""); }} />}
      {asking === "lines" && onSave && <LinesDialog r={r} country={country} money={money} busy={busy} onClose={() => setAsking("")}
        onSave={async (lines) => { if (await onSave((t) => withLines(t, lines), "Saved. It goes there from now on.")) setAsking(""); }} />}
    </>
  );
}

const CLAIM_WORDS: Record<string, string> = { car: "the car", big: "big purchases", home: "home" };
function beforeWords(r: IncomeTaxReturn) {
  const words = r.claims.map((c) => CLAIM_WORDS[c.id] || c.label.toLowerCase());
  return words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0];
}

function FormRowLine({ row, codes, signed }: { row: IncomeTaxReturn["rows"][number]; codes: boolean; signed: (n: number) => string }) {
  return <tr>{codes && <td><code>{row.code}</code></td>}<td>{row.label}{row.note && <small>{row.note}</small>}</td><td>{signed(row.amount)}</td></tr>;
}

/** What the owner runs. It picks the form, and which dates and reminders they get. */
function RunsCard({ setup, country, today, busy, onSave }: { setup: ReturnType<typeof incomeTaxSetupOf>; country: TaxCountry; today: string; busy: boolean; onSave?: Save }) {
  const [other, setOther] = useState(setup.runs === "other"), [name, setName] = useState(setup.runsName);
  const picked = other ? "other" : setup.runs;
  const save = (change: Parameters<typeof withRuns>[1]) => void onSave?.((tc) => withRuns(tc, change, today), "Saved.");
  return (
    <BoardTile title="What you run" phone className="rp-tc-runs">
      <p className="rp-btile-note">This picks the right form and dates.</p>
      {onSave ? <div className="rp-ov-pills" role="group" aria-label="What you run">
        {RUNS.map((x) => <button key={x.value} type="button" aria-pressed={picked === x.value} disabled={busy} onClick={() => { if (x.value === "other") { setOther(true); save({ runs: "other", runsName: name.trim() }); } else { setOther(false); save({ runs: x.value }); } }}>{x.label}</button>)}
      </div> : <p className="rp-btile-line">{setup.runs === "other" ? setup.runsName || "Something else" : RUNS.find((x) => x.value === setup.runs)?.label || "Not said yet"}</p>}
      {onSave && picked === "other" && <form className="rp-tc-own" onSubmit={(e) => { e.preventDefault(); save({ runs: "other", runsName: name.trim() }); }}>
        <FormField label="In your own words" hint="We lay out the lines, but don’t know your dates.">{(p) => <input {...p} className="rp-input" value={name} placeholder="Co-operative, charity…" onChange={(e) => setName(e.target.value)} />}</FormField>
        <SecondaryButton size="sm" type="submit" disabled={busy || name.trim() === setup.runsName}>Save</SecondaryButton>
      </form>}
      {onSave && setup.runs === "company" && <FormField label="Your year ends in">{(p) => <select {...p} className="rp-select" value={setup.yearEnd} disabled={busy} onChange={(e) => save({ yearEnd: Number(e.target.value) })}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>}</FormField>}
      {setup.runs === "company" && setup.yearEnd !== 12 && <p className="rp-money-note">The lines beside this still add up January to December.</p>}
      {onSave && setup.runs && setup.runs !== "other" && <FormToggle label="I pay income tax in parts" hint={country === "US" ? "Estimated tax, four times a year." : "The tax office told you to pay ahead."} checked={setup.ahead} disabled={busy} onChange={(ahead) => save({ ahead })} />}
    </BoardTile>
  );
}

/** Which line each kind of cost goes on. Picked once; every cost of that kind follows, this year and after. */
function LinesDialog({ r, country, money, busy, onSave, onClose }: { r: IncomeTaxReturn; country: TaxCountry; money: (n: number) => string; busy: boolean; onSave: (lines: Record<string, string>) => void; onClose: () => void }) {
  const [picks, setPicks] = useState<Record<string, string>>({});
  const waiting = new Set(r.unsorted.map((u) => u.cat)), lines = costLinesOf(country);
  // What needs an answer first: no line yet, then making costs that may already be in the products.
  const rank = (k: IncomeTaxReturn["kinds"][number]) => (waiting.has(k.cat) ? 0 : r.madeTwice > 0 && k.line === "goods" ? 1 : 2);
  const kinds = [...r.kinds].sort((a, b) => rank(a) - rank(b));
  return (
    <Dialog open onClose={onClose} title="Where each kind of cost goes" mark={{ icon: <ListChecks size={20} />, tone: "apricot" }} description="Pick a line once. Every cost of that kind follows, this year and after."
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton busy={busy} disabled={!Object.keys(picks).length} onClick={() => onSave(picks)}>Save</PrimaryButton></>}>
      {r.madeTwice > 0 && <p className="rp-money-note">Each product already says what it cost to make. If the materials below are part of that, leave them out here, or they count twice.</p>}
      <ul className="rp-tc-costs" data-lines="">
        {kinds.map((k) => {
          const now = picks[k.cat] ?? (waiting.has(k.cat) ? "" : k.line);
          return <li key={k.cat} data-ask={rank(k) < 2 && picks[k.cat] === undefined ? "" : undefined}><span><b>{k.cat}</b><small>{money(k.amount)}</small></span>
            <select className="rp-select" aria-label={`Line for ${k.cat}`} value={now} onChange={(e) => { const v = e.target.value; setPicks((p) => ({ ...p, [k.cat]: v })); }}>
              {!now && <option value="">Pick a line</option>}
              {now === "home" && <option value="home">Part of your home</option>}
              {lines.map((l) => <option key={l.id} value={l.id}>{r.numbered ? `${l.code}  ${l.label}` : l.label}</option>)}
              <option value={LEFT_OUT}>Leave it out, my products’ cost has it</option>
            </select></li>;
        })}
      </ul>
    </Dialog>
  );
}
