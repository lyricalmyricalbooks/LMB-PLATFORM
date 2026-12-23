import "./taxes.css";
import { US_LOCAL_COVERED, US_NO_LOCAL, usStateCode } from "../../shared/usLocalTax";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { COUNTRIES } from "../features/site/shippingZones";
import { regionsFor } from "../features/site/postalRegion";
import { taxCollectionOn, uncoveredTaxRegions } from "../features/site/taxRate";
import {
  ActionMenu, DataTable, Dialog, EmptyState, PrimaryButton, SaveBar, SecondaryButton, SectionCard, SelectField, StatusBadge, TextArea, TextField, Toggle, useConfirm, type Column,
} from "./riso/components";
import { cleanBookName, cleanTaxRate, taxRateProblem, type TaxRate } from "./taxRatesEdit";
import { TAX_BOOK_NAMES, TAX_BOOK_NAME_MAX, suggestedTaxBookName } from "../../shared/taxBooks";
export { isTaxRegistered, taxModeOf, shouldUseStripeAutomaticTax } from "../../shared/taxMode";
import { useSettingsDirty } from "./settingsDirty";
import { SettingsAnchor, jumpTo } from "./settingsLayout";
import { SalesTaxSetup } from "./SalesTaxSetup";
import { SalesTaxSummary } from "./SalesTaxSummary";
import { salesTaxSetupOf } from "../../shared/salesTaxSetup";
import { SHOP_COUNTRY, US_SHOP } from "./moneySign";
import { TAX_GROUPS, taxGroupKey } from "../../shared/taxByKind";
import { PRODUCT_TYPES, type TaxGroup } from "../../shared/productTypes";
import { useShopWords } from "./shopWords";

// Settings › Taxes. Edits settings.taxes.rates in place (same shape the server matches on);
// nothing is live until Save. settings.taxes.collect === false switches all tax off (server + checkout).
// Each rate's "name in your books" (bookName, plan 7.11) is what orders and the bookkeeping file call that tax.
const KIND_LABELS: Record<string, string> = { book: "Printed books", ebook: "E-books", clothing: "Clothing", shoes: "Shoes", jewelry: "Jewelry", art: "Art and prints", music: "Music", other: "Other items" };
// Tax groups come from each product's type (product types round 2): a group's rate wins over its kind's.
const GROUP_LABELS: Record<string, string> = Object.fromEntries((Object.keys(TAX_GROUPS) as TaxGroup[]).map((g) => [taxGroupKey(g), TAX_GROUPS[g]]));
// Tax follows the kind (products round two, step 4): the kinds each group takes, in words (shared KIND_TAX_GROUPS).
const GROUP_KINDS_WORDS: Record<TaxGroup, string> = {
  "kids-clothing": "Kinds: baby and children's clothing, accessories and shoes, and any clothing with a children's age group.",
  grocery: "Kinds: food items, plus coffee, tea, milk and hot chocolate.",
  books: "Kinds: printed books and audiobooks.",
  digital: "Kinds: e-books, music, video and sheet music downloads, and other digital goods.",
};
const appliesLabel = (kind: string) => GROUP_LABELS[kind] || KIND_LABELS[kind] || kind;

export function TaxesSettings({ settings, setSettings, originalSettings, hasChanges, saveSection, savingSection }: any) {
  const w = useShopWords();
  const [ask, confirmNode] = useConfirm();
  const [country, setCountry] = useState(US_SHOP ? "United States" : "Canada");
  const [region, setRegion] = useState("");
  const [rate, setRate] = useState("");
  const [bookName, setBookName] = useState("");
  const [kind, setKind] = useState("");
  const [tried, setTried] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const setup = salesTaxSetupOf(settings);
  const rates: TaxRate[] = settings.taxes?.rates || [];
  const savedRates: TaxRate[] = originalSettings?.taxes?.rates || [];
  const collecting = taxCollectionOn(settings);
  const dirty = hasChanges("taxes");
  useSettingsDirty("taxes", dirty);

  const regionChoices = regionsFor(country);
  const problem = taxRateProblem({ country, region, rate, kind }, rates);
  // With answers saved, the rates cover every place they should; a place left out (a US state with no permit) is on purpose.
  const gaps = useMemo(() => (collecting && rates.length && !setup ? uncoveredTaxRegions(rates, SHOP_COUNTRY) : []), [collecting, rates, setup]);
  // The setup saves straight away: its answers turn collection on or off everywhere (plan step 1).
  const saveSetup = async (taxes: any) => {
    const ok = await saveSection("taxes", { taxes });
    if (ok === false) return false;
    setSettings({ ...settings, taxes });
    toast.success(taxes.collect ? "Saved. Your checkout charges these rates now." : "Saved. Your checkout won't charge tax.");
    return true;
  };
  const setDuties = (patch: Record<string, unknown>) => setSettings({ ...settings, taxes: { ...(settings.taxes || {}), duties: { ...(settings.taxes?.duties || {}), ...patch } } });
  const setRates = (next: TaxRate[]) => setSettings({ ...settings, taxes: { ...(settings.taxes || {}), rates: next } });
  const savedKey = (r: TaxRate) => `${r.country}|${r.region}|${r.rate}|${r.bookName || ""}|${(r.kinds || []).join(",")}`.toLowerCase();
  const saved = new Set(savedRates.map(savedKey));

  const add = () => {
    setTried(true);
    if (problem) return;
    setRates([...rates, cleanTaxRate({ country, region, rate, kind, bookName: bookName || suggestedTaxBookName({ country, region, rate }) })]);
    setRegion(""); setRate(""); setBookName(""); setKind(""); setTried(false);
  };
  const rename = (index: number, name: string) => setRates(rates.map((r, i) => {
    if (i !== index) return r;
    const { bookName: _old, ...rest } = r;
    return name ? { ...rest, bookName: name } : rest;
  }));
  // Change a rate, with the reason (plan step 2): it stops following the answers and says why in the table.
  const [changing, setChanging] = useState<{ index: number; rate: string; reason: string; tried: boolean } | null>(null);
  const changeProblem = changing ? (taxRateProblem({ ...rates[changing.index], kind: rates[changing.index]?.kinds?.[0], rate: changing.rate }, rates.filter((_, i) => i !== changing.index))
    || (changing.reason.trim().length < 3 ? "Say why, so you remember later." : "")) : "";
  const saveChange = () => {
    if (!changing) return;
    if (changeProblem) { setChanging({ ...changing, tried: true }); return; }
    setRates(rates.map((r, i) => {
      if (i !== changing.index) return r;
      const { auto: _auto, ...rest } = r;
      return { ...rest, rate: String(Number(changing.rate)), reason: changing.reason.trim().slice(0, 140) };
    }));
    setChanging(null);
  };
  const remove = async (index: number) => {
    const r = rates[index];
    if (!(await ask({ title: "Remove this tax rate?", message: `${r.country}${r.region ? ` · ${r.region}` : " (whole country)"} at ${r.rate}% will stop applying once you save.`, confirmLabel: "Remove rate" }))) return;
    setRates(rates.filter((_, i) => i !== index));
  };

  const columns: Column<TaxRate & { index: number }>[] = [
    { key: "place", header: "Where", lead: true, render: (r) => <>{r.country}{r.region ? ` · ${r.region}` : <span className="rp-hint"> · whole country</span>}</> },
    { key: "kinds", header: "Applies to", render: (r) => (r.kinds?.length ? appliesLabel(r.kinds[0]) : <span className="rp-hint">Everything else</span>) },
    { key: "rate", header: "Rate", numeric: true, render: (r) => {
      // A US state rate the answers made: checkout adds the city, county and district rate for each address where the
      // states publish it (shared/usLocalTax.ts); elsewhere it is the state's part only.
      const local = r.auto && /^united states$/i.test(String(r.country)) && !r.kinds?.length ? usStateCode(r.region) : "";
      const note = !local || US_NO_LOCAL.has(local) || Number(r.rate) === 0 ? "" : US_LOCAL_COVERED.has(local) ? "+ local" : "state only";
      return <span style={{ display: "grid", gap: 2, justifyItems: "end" }}><span className="rp-mono">{r.rate}%</span>{note && <span className="rp-hint" style={{ whiteSpace: "nowrap" }}>{note}</span>}</span>;
    } },
    { key: "book", header: "In your books", render: (r) => (
      <TextField label={`Name in your books for ${r.country}${r.region ? ` ${r.region}` : ""}`} hideLabel list="tax-book-names" maxLength={TAX_BOOK_NAME_MAX}
        value={r.bookName ?? ""} placeholder={suggestedTaxBookName(r)}
        onChange={(e) => rename(r.index, e.target.value)} onBlur={(e) => rename(r.index, cleanBookName(e.target.value))} />
    ) },
    { key: "status", header: "Status", render: (r) => !saved.has(savedKey(r)) ? <StatusBadge tone="warning">Not saved yet</StatusBadge>
      : r.auto ? null : <span style={{ display: "grid", gap: 2 }}><StatusBadge tone="neutral">Set by you</StatusBadge>{r.reason && <span className="rp-hint">{r.reason}</span>}</span> },
    { key: "actions", header: "Actions", render: (r) => <ActionMenu label={`Actions for the rate in ${r.region || r.country}`} size="sm" actions={[
      { label: "Change rate", onSelect: () => setChanging({ index: r.index, rate: String(r.rate), reason: r.reason || "", tried: false }) },
      { label: "Remove", tone: "danger", onSelect: () => void remove(r.index) },
    ]} /> },
  ];

  return (
    <div className="rp-stack">
      <SalesTaxSummary settings={settings} onOpen={() => setSetupOpen(true)} onUpdate={saveSetup} />
      <SalesTaxSetup key={setupOpen ? "open" : "closed"} open={setupOpen} onClose={() => setSetupOpen(false)} settings={originalSettings || settings} onSave={saveSetup} />

      {gaps.length > 0 && (
        <SectionCard title="Places with no tax rate" description="These pay no tax yet.">
          <ul className="rp-list" style={{ margin: 0 }}>
            {gaps.map((g) => (
              <li key={g.country} style={{ padding: "8px 0" }}>
                <strong>{g.country}:</strong> <span className="rp-hint">{g.regions.join(", ")}</span>{" "}
                <SecondaryButton size="sm" onClick={() => {
                  setCountry(g.country); setRegion(regionsFor(g.country)?.find(([, n]) => n === g.regions[0])?.[1] || "");
                  // Take the owner to the form with the place filled in, ready for the rate.
                  requestAnimationFrame(() => { jumpTo("tax-add"); document.querySelector<HTMLInputElement>("[data-tax-rate]")?.focus({ preventScroll: true }); });
                }}>Add a rate for {g.regions[0]}</SecondaryButton>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <SectionCard title="Tax rates" description={collecting ? (setup ? "Worked out from your answers. Gift cards never taxed." : `${US_SHOP ? "State" : "Province"} beats country. Gift cards never taxed.`) : "Not charged while you don't collect tax."}>
        <datalist id="tax-book-names">{TAX_BOOK_NAMES.map((name) => <option key={name} value={name} />)}</datalist>
        {rates.length === 0
          ? <EmptyState icon="%" title="No tax rates yet" description="Set up sales tax above and your rates appear here." />
          : <>
            <DataTable caption="Tax rates" rows={rates.map((r, index) => ({ ...r, index }))} rowKey={(r) => `${r.index}`} columns={columns} />
            <p className="rp-hint" style={{ margin: "12px 0 0" }}>{w("\"In your books\" is what your bookkeeper calls each tax. Orders and the bookkeeping file split tax by it.")}</p>
          </>}
      </SectionCard>


      <SettingsAnchor id="tax-add">
      <SectionCard title="Add your own rate" description="For a place or product the answers above don't cover.">
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", alignItems: "end" }}>
          <SelectField label="Country" value={country} onChange={(e) => { setCountry(e.target.value); setRegion(""); }}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.name}>{c.name}</option>)}
          </SelectField>
          {regionChoices ? (
            <SelectField label="Province / state" value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="">Whole country</option>
              {regionChoices.map(([code, name]) => <option key={code} value={name}>{name}</option>)}
            </SelectField>
          ) : (
            <TextField label="Region (optional)" value={region} placeholder="Blank = whole country" onChange={(e) => setRegion(e.target.value)} />
          )}
          <SelectField label="Applies to" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">{w("Everything (all products)")}</option>
            <optgroup label="Kinds of product">
              {Object.entries(KIND_LABELS).map(([id, name]) => <option key={id} value={id}>{name} only</option>)}
            </optgroup>
            <optgroup label="Tax groups (from each product's type or kind)">
              {Object.entries(GROUP_LABELS).map(([id, name]) => <option key={id} value={id}>{name} only</option>)}
            </optgroup>
          </SelectField>
          <TextField label="Rate (%)" inputMode="decimal" data-tax-rate value={rate} placeholder="13" error={tried && problem ? problem : undefined}
            onChange={(e) => setRate(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
          <TextField label={w("Name in your books")} list="tax-book-names" maxLength={TAX_BOOK_NAME_MAX} value={bookName}
            placeholder={suggestedTaxBookName({ country, region, rate })} onChange={(e) => setBookName(e.target.value)} />
          <div style={{ paddingBottom: 4 }}><SecondaryButton onClick={add}>Add rate</SecondaryButton></div>
        </div>
        <p className="rp-hint" style={{ margin: "12px 0 0" }}>Applies on save. Not tax advice.</p>
      </SectionCard>
      </SettingsAnchor>

      <SectionCard title="What's in each tax group" description="A product's type or kind puts it in a group. You can change it.">
        <dl className="tx-groups">
          {(Object.keys(TAX_GROUPS) as TaxGroup[]).map((g) => (
            <div key={g} className="tx-group">
              <dt>{TAX_GROUPS[g]}</dt>
              <dd>
                <span>{GROUP_KINDS_WORDS[g]}</span>
                <span className="rp-hint">Types: {PRODUCT_TYPES.filter((t) => t.traits.taxGroup === g).map((t) => t.name).join(", ") || "none"}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="rp-hint" style={{ margin: "12px 0 0" }}>To move one product, open it and change Tax group under its price.</p>
      </SectionCard>

      <SectionCard title="Duties on parcels abroad" description="Tells buyers abroad they may owe import tax on arrival.">
        <div style={{ display: "grid", gap: 12 }}>
          <Toggle label="Warn buyers abroad about duties and import tax" checked={settings.taxes?.duties?.on === true} onChange={(on: boolean) => setDuties({ on })} />
          {settings.taxes?.duties?.on === true && (
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", alignItems: "start" }}>
              <TextField label="Your country" value={settings.taxes?.duties?.home ?? (US_SHOP ? "United States" : "Canada")} onChange={(e) => setDuties({ home: e.target.value })} hint="Parcels staying here show no note." />
              <TextField label="Estimate to show (percent, optional)" inputMode="decimal" value={String(settings.taxes?.duties?.estimateRate ?? "")} onChange={(e) => setDuties({ estimateRate: e.target.value.replace(/[^0-9.]/g, "").slice(0, 5) })} hint="Leave empty to show the note without a number." />
            </div>
          )}
          {settings.taxes?.duties?.on === true && (
            <TextArea label="Estimates for particular countries (optional)" rows={3} value={settings.taxes?.duties?.countryRates ?? ""} onChange={(e) => setDuties({ countryRates: e.target.value.slice(0, 1000) })} placeholder={"Germany 19\nUnited States 10"} hint="One country per line with a percent. Other countries use the estimate above." />
          )}
        </div>
      </SectionCard>

      <SaveBar dirty={dirty} saving={savingSection === "taxes"} message="You have unsaved tax settings."
        onSave={async () => { if (await saveSection("taxes", { taxes: settings.taxes })) toast.success("Tax settings saved"); }}
        onDiscard={() => setSettings({ ...settings, taxes: JSON.parse(JSON.stringify(originalSettings?.taxes ?? { rates: [] })) })} />
      <Dialog open={!!changing} onClose={() => setChanging(null)} title="Change this rate"
        description={changing ? `${rates[changing.index]?.region || rates[changing.index]?.country}, ${appliesLabel(rates[changing.index]?.kinds?.[0] || "") || "everything"}` : ""}
        footer={<><SecondaryButton onClick={() => setChanging(null)}>Cancel</SecondaryButton><PrimaryButton onClick={saveChange}>Use this rate</PrimaryButton></>}>
        {changing && <div className="rp-stack">
          <TextField label="Rate (%)" inputMode="decimal" value={changing.rate} onChange={(e) => setChanging({ ...changing, rate: e.target.value })} />
          <TextField label="Why are you changing it?" value={changing.reason} maxLength={140} placeholder="This product is exempt here"
            onChange={(e) => setChanging({ ...changing, reason: e.target.value })} error={changing.tried && changeProblem ? changeProblem : undefined}
            hint="It stays as you set it when your answers or the rates change." />
        </div>}
      </Dialog>
      {confirmNode}
    </div>
  );
}
