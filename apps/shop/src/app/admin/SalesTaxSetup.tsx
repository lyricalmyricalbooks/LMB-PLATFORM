import "./taxes.css";
import { useMemo, useState } from "react";
import { Checkbox, Drawer, PrimaryButton, SecondaryButton, SelectField, TextField } from "./riso/components";
import { StepTrack } from "./riso/board";
import { FormChoice } from "./riso/FormKit";
import { US_LOCAL_COVERED, US_NO_LOCAL } from "../../shared/usLocalTax";
import { regionsFor } from "../../shared/postalRegion";
import {
  FREQUENCY_WORDS, PROVINCIAL_CODES, US_SHIPPING_TAXED, US_STATE_RATES, applySalesTaxSetup, differingOwnRates,
  ratesFromSetup, startingSetup, type FilingFrequency, type ProvincialCode, type SalesTaxSetup as Setup, type StatePermit,
} from "../../shared/salesTaxSetup";
import { US_SHOP } from "./moneySign";

// Sales tax setup (Sales tax + Tax centre plan, step 1, 5 December 2026): one question a screen, each saying why it asks,
// then what the checkout will charge. The one place a shop turns tax collection on and gets its rates; Settings › Sales
// tax, the Get started step and the Tax centre all open it. `onSave` gets the new settings.taxes and saves it.

const PROVINCE_WORDS: Record<ProvincialCode, string> = {
  BC: "British Columbia (PST)", SK: "Saskatchewan (PST)", MB: "Manitoba (RST)", QC: "Quebec (QST)",
};
const FREQUENCIES = (Object.keys(FREQUENCY_WORDS) as FilingFrequency[]).map((value) => ({ value, label: FREQUENCY_WORDS[value] }));
const STATES = (regionsFor("United States") || []).filter(([code]) => US_STATE_RATES[code] != null);
const stateName = (code: string) => STATES.find(([c]) => c === code)?.[1] || code;
const pct = (n: number | string) => `${Number(n)}%`;

type Step = "registered" | "number" | "filing" | "method" | "provinces" | "home" | "permits" | "permitDetails" | "review";

export function SalesTaxSetup({ open, onClose, settings, onSave }: {
  open: boolean; onClose: () => void; settings: any; onSave: (taxes: any) => Promise<boolean | void>;
}) {
  return (
    <SalesTaxQuestions settings={settings} onSave={onSave} onDone={onClose}
      frame={({ description, body, footer }) => <Drawer open={open} onClose={onClose} title="Sales tax" description={description} footer={footer}>{body}</Drawer>} />
  );
}

/** The questions inside the page itself, with their buttons under them (the Get started step). */
export function SalesTaxInline({ settings, onSave, onDone }: { settings: any; onSave: (taxes: any) => Promise<boolean | void>; onDone: () => void }) {
  return (
    <SalesTaxQuestions settings={settings} onSave={onSave} onDone={onDone}
      frame={({ description, body, footer }) => (
        <div className="tx-inline">
          <p className="tx-why">{description}</p>
          {body}
          <div className="tx-inline-foot">{footer}</div>
        </div>
      )} />
  );
}

type Frame = (parts: { description: string; body: React.ReactNode; footer: React.ReactNode }) => React.ReactNode;

function SalesTaxQuestions({ settings, onSave, onDone, frame }: { settings: any; onSave: (taxes: any) => Promise<boolean | void>; onDone: () => void; frame: Frame }) {
  const country = US_SHOP ? "US" : "CA";
  const [setup, setSetup] = useState<Setup>(() => startingSetup(settings, country));
  const [at, setAt] = useState(0);
  const [replace, setReplace] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const patch = (p: Partial<Setup>) => setSetup((s) => ({ ...s, ...p }));

  const steps: Step[] = !setup.registered
    ? ["registered", "review"]
    : country === "CA" ? ["registered", "number", "filing", "method", "provinces", "review"] : ["registered", "home", "permits", "permitDetails", "review"];
  const step = steps[Math.min(at, steps.length - 1)];
  const questions = steps.length - 1;
  const differing = useMemo(() => differingOwnRates(settings?.taxes, setup), [settings, setup]);

  const stepProblem = (): string => {
    if (step === "home" && !setup.homeState) return "Choose the state you ship from.";
    if (step === "permits" && !(setup.permits || []).length) return "Tick at least one state, or go back and answer Not yet.";
    if (step === "filing" && setup.frequency === "other" && !setup.frequencyOther?.trim()) return "Say how often you file.";
    return "";
  };
  const next = () => {
    const p = stepProblem();
    setProblem(p);
    if (!p) setAt((i) => Math.min(i + 1, steps.length - 1));
  };
  const back = () => { setProblem(""); setAt((i) => Math.max(0, i - 1)); };
  const save = async () => {
    setBusy(true);
    try {
      const ok = await onSave(applySalesTaxSetup(settings?.taxes, setup, { replace }));
      if (ok !== false) { setAt(0); onDone(); }
    } finally { setBusy(false); }
  };

  const togglePermit = (code: string, on: boolean) => {
    const permits = setup.permits || [];
    const nextPermits: StatePermit[] = on ? [...permits, { code, frequency: "quarterly" }] : permits.filter((p) => p.code !== code);
    patch({ permits: nextPermits });
  };
  const setPermit = (code: string, p: Partial<StatePermit>) =>
    patch({ permits: (setup.permits || []).map((x) => (x.code === code ? { ...x, ...p } : x)) });

  const footer = (
    <>
      {at > 0 && <SecondaryButton onClick={back} disabled={busy}>Back</SecondaryButton>}
      {step === "review"
        ? <PrimaryButton busy={busy} onClick={() => void save()}>{setup.registered ? "Save and start collecting" : "Save"}</PrimaryButton>
        : <PrimaryButton onClick={next}>Next</PrimaryButton>}
    </>
  );

  return (
    <>{frame({ description: step === "review" ? "Check what your checkout will charge." : `Question ${at + 1} of ${questions}`, footer, body: (
      <div className="tx-setup">
        <StepTrack step={step === "review" ? questions : at + 1} of={questions} text={step === "review" ? "Ready to save" : ""} />
        {step === "registered" && (
          <Question title={country === "CA" ? "Are you registered for GST/HST?" : "Do you collect sales tax?"}
            why={country === "CA"
              ? "Only registered businesses charge GST/HST. Most small shops register once their sales pass $30,000 in a year."
              : "You collect sales tax in the states where you hold a sales tax permit."}>
            <FormChoice label={country === "CA" ? "Registered for GST/HST" : "Collect sales tax"} value={setup.registered ? "yes" : "no"}
              onChange={(v) => { patch({ registered: v === "yes", ...(v === "yes" && country === "US" && !setup.permits?.length ? { permits: [] } : {}) }); }}
              options={[{ value: "yes", label: "Yes" }, { value: "no", label: "Not yet" }]} />
          </Question>
        )}
        {step === "number" && (
          <Question title="What's your business number?" why="It goes on your receipts and invoices, and on the returns in your Tax centre. You can leave it for later.">
            <TextField label="Business number (optional)" value={setup.businessNumber || ""} placeholder="123456789 RT0001" maxLength={20}
              onChange={(e) => patch({ businessNumber: e.target.value.toUpperCase().replace(/[^0-9A-Z ]/g, "") })} />
          </Question>
        )}
        {step === "filing" && (
          <Question title="How often does the CRA have you file?" why="Your Tax centre shows each return when it is due. It's on the letter the CRA sent when you registered.">
            <FormChoice label="Filing" value={setup.frequency || "quarterly"} onChange={(v) => patch({ frequency: v })} options={FREQUENCIES} />
            {setup.frequency === "other" && (
              <TextField label="How often, in your words" value={setup.frequencyOther || ""} maxLength={60} onChange={(e) => patch({ frequencyOther: e.target.value })} />
            )}
            <TextField label="When did your current period start? (optional)" type="date" value={setup.periodStart || ""} onChange={(e) => patch({ periodStart: e.target.value })}
              hint="Leave it empty if your periods follow the calendar." />
          </Question>
        )}
        {step === "method" && (
          <Question title="How do you work out what you owe?" why="Most shops use the regular method. The Quick Method is something you chose with the CRA; your Tax centre works the return out either way.">
            <FormChoice label="Method" value={setup.method || "regular"} onChange={(v) => patch({ method: v })}
              options={[{ value: "regular", label: "Regular" }, { value: "quick", label: "Quick Method" }]} />
          </Question>
        )}
        {step === "provinces" && (
          <Question title="Are you also registered for a province's own sales tax?" why="Then your checkout adds that tax for orders going there. Leave all unticked if you aren't.">
            <div className="tx-checks">
              {PROVINCIAL_CODES.map((code) => (
                <Checkbox key={code} label={PROVINCE_WORDS[code]} checked={(setup.provinces || []).includes(code)}
                  onChange={(e) => patch({ provinces: e.target.checked ? [...(setup.provinces || []), code] : (setup.provinces || []).filter((p) => p !== code) })} />
              ))}
            </div>
          </Question>
        )}
        {step === "home" && (
          <Question title="Which state do you ship from?" why="Some states charge tax by the seller's address for orders inside the state.">
            <SelectField label="State" value={setup.homeState || ""} onChange={(e) => {
              const code = e.target.value;
              const permits = setup.permits || [];
              patch({ homeState: code, permits: code && !permits.some((p) => p.code === code) ? [{ code, frequency: "quarterly" }, ...permits] : permits });
            }}>
              <option value="">Choose a state</option>
              {STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </SelectField>
          </Question>
        )}
        {step === "permits" && (
          <Question title="Where do you hold a sales tax permit?" why="Your checkout charges tax only for orders going to these states. Your Tax centre tells you if you need another one.">
            <div className="tx-checks tx-checks-states">
              {STATES.filter(([code]) => US_STATE_RATES[code] > 0).map(([code, name]) => (
                <Checkbox key={code} label={name} checked={(setup.permits || []).some((p) => p.code === code)} onChange={(e) => togglePermit(code, e.target.checked)} />
              ))}
            </div>
          </Question>
        )}
        {step === "permitDetails" && (
          <Question title="How often do you file in each state?" why="It's on each state's permit. Your Tax centre shows each return when it is due.">
            <div className="tx-permits">
              {(setup.permits || []).map((p) => (
                <div key={p.code} className="tx-permit">
                  <strong>{stateName(p.code)}</strong>
                  <SelectField label={`How often you file in ${stateName(p.code)}`} value={p.frequency || "quarterly"} onChange={(e) => setPermit(p.code, { frequency: e.target.value as FilingFrequency })}>
                    {FREQUENCIES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                  </SelectField>
                  <TextField label="Permit number (optional)" value={p.number || ""} maxLength={30} onChange={(e) => setPermit(p.code, { number: e.target.value })} />
                </div>
              ))}
            </div>
          </Question>
        )}
        {step === "review" && <Review setup={setup} differing={differing.length} replace={replace} setReplace={setReplace} />}
        {problem && <p className="rp-fk-hint" data-error="" role="alert">{problem}</p>}
      </div>
    ) })}</>
  );
}

function Question({ title, why, children }: { title: string; why: string; children: React.ReactNode }) {
  return (
    <section className="tx-question">
      <h3>{title}</h3>
      <p className="tx-why">{why}</p>
      <div className="tx-answer">{children}</div>
    </section>
  );
}

/** What the answers mean for the checkout, in a few lines. */
function Review({ setup, differing, replace, setReplace }: { setup: Setup; differing: number; replace: boolean; setReplace: (v: boolean) => void }) {
  const lines = reviewLines(setup);
  return (
    <section className="tx-question">
      <h3>{setup.registered ? "Here's what your checkout will charge" : "Your checkout won't charge tax"}</h3>
      {!setup.registered && <p className="tx-why">{setup.country === "CA"
        ? "Your Tax centre keeps an eye on your sales and tells you when you get close to $30,000 in a year."
        : "Your Tax centre keeps an eye on your sales in each state and tells you when you may need a permit."}</p>}
      {lines.length > 0 && (
        <dl className="tx-review">
          {lines.map(([where, what]) => <div key={where}><dt>{where}</dt><dd>{what}</dd></div>)}
        </dl>
      )}
      {setup.registered && differing > 0 && (
        <div className="tx-answer">
          <FormChoice label={`${differing} of your own rates ${differing === 1 ? "differs" : "differ"} from these`} value={replace ? "correct" : "mine"} onChange={(v) => setReplace(v === "correct")}
            options={[{ value: "correct", label: "Use the correct rates" }, { value: "mine", label: "Keep mine" }]} />
        </div>
      )}
      {setup.registered && <p className="tx-why">Rates checked 5 December 2026. You collect and file the tax, so check each rate fits your shop. You can change any rate later.</p>}
    </section>
  );
}

export function reviewLines(setup: Setup): [string, string][] {
  if (!setup.registered) return [];
  const rates = ratesFromSetup(setup);
  if (setup.country === "US") {
    return rates.map((r) => {
      const code = STATES.find(([, name]) => name === r.region)?.[0] || "";
      const shipping = US_SHIPPING_TAXED.has(code) ? ", shipping taxed" : "";
      if (US_LOCAL_COVERED.has(code)) return [r.region, `${pct(r.rate)} + city and county rate for each address${shipping}`];
      if (US_NO_LOCAL.has(code) || Number(r.rate) === 0) return [r.region, `${pct(r.rate)} everywhere${shipping}`];
      return [r.region, `${pct(r.rate)} state rate only${shipping}. Change it in Tax rates to add city and county tax`];
    });
  }
  const general = rates.filter((r) => !r.kinds?.length);
  const byRate = new Map<string, string[]>();
  for (const r of general) byRate.set(r.rate, [...(byRate.get(r.rate) || []), r.region]);
  const out: [string, string][] = [...byRate.entries()].sort((a, b) => Number(b[0]) - Number(a[0])).map(([rate, places]) => [
    pct(rate), places.length > 6 ? `Everywhere else (${places.length} provinces and territories)` : places.join(", "),
  ]);
  out.push(["Printed books", "5% everywhere"], ["Basic groceries", "No tax"]);
  if (rates.some((r) => r.kinds?.[0] === "group:kids-clothing")) out.push(["Children's clothing", "5% in Ontario, Nova Scotia and PEI"]);
  return out;
}
