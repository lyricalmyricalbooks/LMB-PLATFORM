// Customers › Trade accounts: the two pop-ups. One changes what every shop pays and the smallest order; the other adds a
// shop, or changes how one pays.
import { useState } from "react";
import type { TradeRules } from "../../../shared/tradeRules";
import { MONEY_SIGN } from "../moneySign";
import { Dialog, PrimaryButton, SecondaryButton, SelectField, TextField, Toggle } from "../riso/components";
import { formOf, readRules, validEmail, type TradeShop } from "./tradeView";

export function TradeRulesDialog({ rules, onClose, onSave }: { rules: TradeRules; onClose: () => void; onSave: (rules: TradeRules) => Promise<boolean> }) {
  const [form, setForm] = useState(() => formOf(rules));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const read = readRules(form), wrong = (key: string) => (tried ? read.problems[key] : undefined);
  const step = (i: number, change: Partial<{ minQty: string; percentOff: string }>) => setForm({ ...form, steps: form.steps.map((s, n) => (n === i ? { ...s, ...change } : s)) });
  const save = async () => {
    setTried(true);
    if (Object.keys(read.problems).length) return;
    setBusy(true);
    if (!(await onSave(read.rules))) setBusy(false);
  };
  return (
    <Dialog open onClose={onClose} title="Trade prices" description="Off your normal price. A product with its own wholesale price keeps that one."
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={() => { void save(); }} disabled={busy}>{busy ? "Saving…" : "Save"}</PrimaryButton></>}>
      <div className="ta-form">
        <section aria-label="What they pay"><h3>What they pay</h3>
          <div className="ta-pair">
            <p>Any amount</p>
            <TextField label="Percent off" inputMode="numeric" placeholder="40" value={form.percentOff} error={wrong("percentOff")} onChange={(e) => setForm({ ...form, percentOff: e.target.value })} />
          </div>
          {form.steps.map((s, i) => (
            <div className="ta-pair" key={i}>
              <TextField label="This many or more" inputMode="numeric" placeholder={i ? "36" : "12"} value={s.minQty} error={wrong(`qty${i}`)} onChange={(e) => step(i, { minQty: e.target.value })} />
              <TextField label="Percent off" inputMode="numeric" placeholder={i ? "50" : "45"} value={s.percentOff} error={wrong(`off${i}`)} onChange={(e) => step(i, { percentOff: e.target.value })} />
            </div>
          ))}
        </section>
        <section aria-label="Smallest order"><h3>Smallest order</h3>
          <div className="ta-pair">
            <TextField label={`The first time (${MONEY_SIGN})`} inputMode="decimal" placeholder="250" value={form.minFirst} error={wrong("minFirst")} onChange={(e) => setForm({ ...form, minFirst: e.target.value })} />
            <TextField label={`After that (${MONEY_SIGN})`} inputMode="decimal" placeholder="100" value={form.minNext} error={wrong("minNext")} onChange={(e) => setForm({ ...form, minNext: e.target.value })} />
          </div>
        </section>
        <Toggle label="Shops can ask to join from your website" checked={form.asks} onChange={(asks) => setForm({ ...form, asks })} />
      </div>
    </Dialog>
  );
}

const TERMS = [0, 15, 30, 60];
/** Adds a shop (no `shop`), or says yes to one that asked, or changes its name and how it pays. */
export function TradeShopDialog({ shop, taken, onClose, onSave, onNo }: {
  shop?: TradeShop; taken: (email: string) => boolean; onClose: () => void;
  onSave: (id: string, change: { name: string; terms: number }) => Promise<boolean>; /** Say no to a shop that asked. */ onNo: () => void;
}) {
  const was = Math.max(0, Number(shop?.terms) || 0);
  const [name, setName] = useState(shop?.name || "");
  const [email, setEmail] = useState(shop?.id || "");
  const [terms, setTerms] = useState(TERMS.includes(was) ? String(was) : "other");
  const [days, setDays] = useState(TERMS.includes(was) ? "" : String(was));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const id = email.trim().toLowerCase(), asking = shop?.status === "asked";
  const nameWrong = name.trim() ? "" : "Give the shop a name";
  const emailWrong = shop ? "" : !validEmail(id) ? "Type their full email address" : taken(id) ? "This shop is already on your list" : "";
  const other = Number(days), daysWrong = terms !== "other" || (Number.isInteger(other) && other >= 1 && other <= 365) ? "" : "From 1 to 365 days";
  const save = async () => {
    setTried(true);
    if (nameWrong || emailWrong || daysWrong) return;
    setBusy(true);
    if (!(await onSave(id, { name: name.trim().slice(0, 200), terms: terms === "other" ? other : Number(terms) }))) setBusy(false);
  };
  const go = asking ? "Say yes" : shop ? "Save" : "Add this shop";
  return (
    <Dialog open onClose={onClose} title={asking ? `Say yes to ${shop!.name}?` : shop ? shop.name : "Add a shop"} mark={shop ? null : undefined}
      description={shop && !asking ? shop.id : "They get an email that says where to order, and see your trade prices once they sign in."}
      footerStart={asking ? <SecondaryButton onClick={onNo} disabled={busy}>Say no</SecondaryButton> : undefined}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={() => { void save(); }} disabled={busy}>{busy ? "Saving…" : go}</PrimaryButton></>}>
      <div className="ta-form">
        {asking && shop!.note && <blockquote>{shop!.note}</blockquote>}
        <TextField label="Shop name" placeholder="Harbour Goods" value={name} error={tried ? nameWrong : ""} onChange={(e) => setName(e.target.value)} />
        {!shop && <TextField label="Email they sign in with" type="email" placeholder="orders@harbourgoods.example" value={email} error={tried ? emailWrong : ""} onChange={(e) => setEmail(e.target.value)} />}
        <SelectField label="How they pay" value={terms} onChange={(e) => setTerms(e.target.value)}>
          <option value="0">By card when they order</option>
          <option value="15">Later, within 15 days</option><option value="30">Later, within 30 days</option><option value="60">Later, within 60 days</option>
          <option value="other">Later, another number of days</option>
        </SelectField>
        {terms === "other" && <TextField label="Days to pay" inputMode="numeric" value={days} error={tried ? daysWrong : ""} onChange={(e) => setDays(e.target.value)} />}
      </div>
    </Dialog>
  );
}
