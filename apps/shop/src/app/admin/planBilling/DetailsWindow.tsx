// "On your bills": who the bills are made out to and who gets them, beside the bill as it will look.
import { useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { Problem } from "../BillingHub";
import { ADDRESS_COUNTRIES, EMAIL_LANGUAGES, billingCall, emailLanguageWords, type BillingDetails } from "../platformBilling";
import { planDate } from "../platformPlan";
import { Dialog, PrimaryButton, SecondaryButton, SelectField, TextField, useRisoToast } from "../riso/components";
import { Chips, FootSum, Pan, TwoCols } from "../riso/popup";
import { usePublicSettings } from "../stockroom/shopSettingsHook";
import type { NextBill } from "./planBilling";
import type { PlanBilling } from "./usePlanBilling";

type Address = NonNullable<BillingDetails["address"]>;
const EMPTY: Address = { line1: "", line2: "", city: "", state: "", postalCode: "", country: "CA" };

/** The shop's own address as a billing address, or null when it isn't one we can bill (or isn't there). */
export function fromShopAddress(location: any): Address | null {
  const text = (v: unknown) => String(v ?? "").trim();
  if (!text(location?.street)) return null;
  const said = text(location?.country).toUpperCase();
  const country = Object.entries(ADDRESS_COUNTRIES).find(([code, c]) => said === code || said === c.name.toUpperCase())?.[0];
  if (!country) return null;
  const state = text(location?.state);
  const region = ADDRESS_COUNTRIES[country].regions.find(([code, name]) => state.toUpperCase() === code || state.toLowerCase() === name.toLowerCase())?.[0];
  return { line1: text(location.street), line2: text(location.unit), city: text(location.city), state: region ?? ADDRESS_COUNTRIES[country].first, postalCode: text(location.zip), country };
}

/** An address as its lines on a bill. */
export function addressLines(a: BillingDetails["address"]): string[] {
  if (!a) return [];
  return [[a.line1, a.line2].filter(Boolean).join(", "), [a.city, a.state, a.postalCode].filter(Boolean).join(" ")].filter(Boolean);
}

export function DetailsWindow({ data, details, next, onClose }: { data: PlanBilling; details: BillingDetails; next: NextBill | null; onClose: () => void }) {
  const toast = useRisoToast();
  const { plan, change, billing } = data;
  const shop = usePublicSettings();
  // A shop billed in US dollars starts a new address in the United States.
  const startIn = ADDRESS_COUNTRIES[details.country ?? "CA"] ? details.country ?? "CA" : "CA";
  const [name, setName] = useState(details.name);
  const [email, setEmail] = useState(details.email);
  const [copyTo, setCopyTo] = useState(details.copyTo ?? "");
  const [taxNumber, setTaxNumber] = useState(details.taxNumber);
  const [address, setAddress] = useState<Address>(details.address ? { ...EMPTY, ...details.address } : { ...EMPTY, country: startIn, state: ADDRESS_COUNTRIES[startIn].first });
  const language = billing?.emailLanguage;
  const [lang, setLang] = useState(language?.choice ?? "auto");
  const saving = useRef(false);
  const where = ADDRESS_COUNTRIES[address.country] ?? ADDRESS_COUNTRIES.CA;
  const patch = (p: Partial<Address>) => setAddress((a) => ({ ...a, ...p }));
  const ours = fromShopAddress(shop?.location);
  const hasAddress = !!(address.line1 || address.city || address.postalCode);
  const people = [email.trim(), copyTo.trim()].filter((v, i, all) => v && all.indexOf(v) === i).length;
  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    const done = await change.run("details", async () => {
      await billingCall(plan, "details/save", { name, email, taxNumber, copyTo: copyTo.trim(), address: hasAddress ? address : null });
      if (language && lang !== language.choice) await billingCall(plan, "email-language", { language: lang });
      return true;
    });
    saving.current = false;
    if (done) { toast("Saved. Your next bill will say this."); onClose(); }
  };
  const lines = addressLines(hasAddress ? address : null);
  return (
    <Dialog open onClose={onClose} size="wide" title="On your bills" mark={{ icon: <Pencil size={20} />, tone: "lilac" }} description="Past bills stay as they were"
      footerStart={<FootSum title={people > 1 ? `Sent to ${people} people` : "Sent to 1 person"}>each time a bill is paid</FootSum>}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton busy={change.busy === "details"} disabled={!email.trim()} onClick={() => void save()}>Save</PrimaryButton></>}>
      <TwoCols
        left={<>
          <Pan title="Your business">
            <TextField label="Business name" autoComplete="organization" value={name} onChange={(e) => setName(e.target.value)} />
            {ours && <div><SecondaryButton size="sm" onClick={() => setAddress(ours)}>Use my shop address</SecondaryButton></div>}
            <TextField label="Street address" autoComplete="address-line1" value={address.line1} onChange={(e) => patch({ line1: e.target.value })} />
            <TextField label="Apartment, suite (optional)" autoComplete="address-line2" value={address.line2} onChange={(e) => patch({ line2: e.target.value })} />
            <div className="pb-pair">
              <TextField label="City" autoComplete="address-level2" value={address.city} onChange={(e) => patch({ city: e.target.value })} />
              <TextField label={where.postalLabel} autoComplete="postal-code" value={address.postalCode} onChange={(e) => patch({ postalCode: e.target.value })} />
              <SelectField label={where.regionLabel} value={address.state} onChange={(e) => patch({ state: e.target.value })}>
                {where.regions.map(([code, words]) => <option key={code} value={code}>{words}</option>)}
              </SelectField>
              <SelectField label="Country" autoComplete="country" value={address.country} onChange={(e) => patch({ country: e.target.value, state: ADDRESS_COUNTRIES[e.target.value].first })}>
                {Object.entries(ADDRESS_COUNTRIES).map(([code, c]) => <option key={code} value={code}>{c.name}</option>)}
              </SelectField>
            </div>
            {address.country === "CA" && <TextField label="GST/HST or QST number (optional)" hint="So you can claim the tax back. For example 123456789 RT 0001." value={taxNumber} onChange={(e) => setTaxNumber(e.target.value)} />}
            {details.plusTax && <p className="rp-hint">The tax on your bills is worked out from this address.</p>}
          </Pan>
          <Pan title="Who gets them">
            <TextField label="Email for bills" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextField label="Also send to (optional)" type="email" hint="Your bookkeeper, say. They get every bill as it's paid." value={copyTo} onChange={(e) => setCopyTo(e.target.value)} />
            {language && <div className="rp-pop"><Chips label="Language of our emails" value={lang} onChange={setLang} options={EMAIL_LANGUAGES.map((c) => ({ value: c.value, label: <span lang={c.value === "fr" ? "fr" : undefined}>{c.label}</span> }))} />
              <p className="rp-hint">{lang === language.choice ? emailLanguageWords(language) : emailLanguageWords({ choice: lang, sends: lang === "auto" ? "en" : lang })}</p></div>}
          </Pan>
        </>}
        right={<>
          <Pan title="Your next bill will say">
            <div className="pb-paper">
              <div className="pb-paper-top"><strong>Bill</strong><span>{next?.date ? planDate(next.date) : ""}</span></div>
              <div className="pb-paper-to" aria-live="polite"><b>{name.trim() || "Your business name"}</b>{lines.map((l) => <span key={l}>{l}</span>)}{address.country === "CA" && taxNumber.trim() && <span>{details.taxLabel || "GST/HST"} {taxNumber.trim()}</span>}</div>
              {next && <dl>{next.parts.map((p) => <div key={p.id}><dt>{p.label}</dt><dd>{p.text}</dd></div>)}<div data-total=""><dt>Total</dt><dd>{next.total}</dd></div></dl>}
            </div>
          </Pan>
          <Problem error={change.error} />
        </>} />
    </Dialog>
  );
}
