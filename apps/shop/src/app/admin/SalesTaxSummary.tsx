import { useState } from "react";
import { PrimaryButton, SecondaryButton, SectionCard, StatusBadge } from "./riso/components";
import {
  FREQUENCY_WORDS, RATES_CHECKED, applySalesTaxSetup, salesTaxSetupOf, setupRatesOutOfDate, taxOffices, type SalesTaxSetup,
} from "../../shared/salesTaxSetup";
import { taxCollectionOn } from "../features/site/taxRate";
import { regionsFor } from "../../shared/postalRegion";

// The top of Settings › Sales tax (plan step 1): the owner's answers in a few rows, one button to change them, and a note
// when newer rates have come out since they answered. Everything about turning tax on lives behind that one button.

const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-CA", { day: "numeric", month: "long", year: "numeric" });
const stateName = (code: string) => (regionsFor("United States") || []).find(([c]) => c === code)?.[1] || code;

export function summaryRows(setup: SalesTaxSetup): [string, string][] {
  if (!setup.registered) return [];
  const often = setup.frequency === "other" ? (setup.frequencyOther || "Something else") : FREQUENCY_WORDS[setup.frequency || "quarterly"];
  if (setup.country === "US") {
    return [
      ["Ships from", setup.homeState ? stateName(setup.homeState) : "Not answered"],
      ["Permits", (setup.permits || []).map((p) => `${stateName(p.code)} (${FREQUENCY_WORDS[p.frequency || "quarterly"].toLowerCase()})`).join(", ")],
    ];
  }
  const offices = taxOffices(setup);
  return [
    ["Files with", offices.map((o) => `${o.name} (${o.tax})`).join(", ")],
    ["How often", often],
    ["Method", setup.method === "quick" ? "Quick Method" : "Regular"],
    ...(setup.businessNumber ? [["Business number", setup.businessNumber] as [string, string]] : []),
  ];
}

export function SalesTaxSummary({ settings, onOpen, onUpdate }: { settings: any; onOpen: () => void; onUpdate: (taxes: any) => Promise<boolean | void> }) {
  const setup = salesTaxSetupOf(settings);
  const collecting = taxCollectionOn(settings) && (settings?.taxes?.rates || []).length > 0;
  const [busy, setBusy] = useState(false);
  const update = async () => {
    if (!setup) return;
    setBusy(true);
    try { await onUpdate(applySalesTaxSetup(settings.taxes, setup)); } finally { setBusy(false); }
  };

  if (!setup) {
    return (
      <SectionCard title="Sales tax" description="Answer a few questions and we fill in the right rates.">
        <div className="tx-summary-head">
          {collecting ? <StatusBadge tone="success">Collecting tax</StatusBadge> : <StatusBadge tone="neutral">Not collecting tax</StatusBadge>}
          <PrimaryButton onClick={onOpen}>Set up sales tax</PrimaryButton>
        </div>
      </SectionCard>
    );
  }
  const rows = summaryRows(setup);
  return (
    <SectionCard title="Sales tax" description="Your answers set every rate below.">
      <div className="tx-summary-head">
        {setup.registered ? <StatusBadge tone="success">Collecting tax</StatusBadge> : <StatusBadge tone="neutral">Not collecting tax</StatusBadge>}
        <SecondaryButton onClick={onOpen}>Change answers</SecondaryButton>
      </div>
      {rows.length > 0 && (
        <dl className="tx-review">
          {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}
      {!setup.registered && <p className="tx-why">Your Tax centre tells you when your sales get close to the point where you need to register.</p>}
      {setupRatesOutOfDate(setup) ? (
        <div className="tx-update" role="status">
          <span>Rates changed since you answered. Your own rates stay as they are.</span>
          <PrimaryButton size="sm" busy={busy} onClick={() => void update()}>Use the new rates</PrimaryButton>
        </div>
      ) : setup.registered && <p className="tx-why">Rates checked {day(RATES_CHECKED)}.</p>}
    </SectionCard>
  );
}
