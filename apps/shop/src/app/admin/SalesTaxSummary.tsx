import { useState } from "react";
import { PriceChecker } from "./PriceChecker";
import { PrimaryButton, SecondaryButton } from "./riso/components";
import { Board, BoardTile } from "./riso/board";
import { TileArt } from "./riso/tileArt";
import { TaxBars, topRates } from "./settingsBoards";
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
  const [checking, setChecking] = useState(false);
  const checker = checking && <PriceChecker onClose={() => setChecking(false)} />;
  const update = async () => {
    if (!setup) return;
    setBusy(true);
    try { await onUpdate(applySalesTaxSetup(settings.taxes, setup)); } finally { setBusy(false); }
  };

  const rates = settings?.taxes?.rates || [];
  if (!setup) {
    return (
      <Board label="Sales tax at a glance" wide>
        <BoardTile title="Sales tax" media={<TileArt name="receipt" />} tone={collecting ? "mint" : "apricot"}>
          <p className="rp-btile-big" data-size="words">{collecting ? "Collecting tax" : "Not collecting tax"}</p>
          <p className="rp-btile-line">Answer a few questions and we fill in the right rates.</p>
          <div className="rp-btile-foot"><PrimaryButton onClick={onOpen}>Set up sales tax</PrimaryButton>{collecting && <SecondaryButton onClick={() => setChecking(true)}>What would they pay?</SecondaryButton>}</div>
          {checker}
        </BoardTile>
        {topRates(rates).length > 0 && <BoardTile title="Highest rates" chart="apricot"><TaxBars rates={rates} /></BoardTile>}
      </Board>
    );
  }
  const rows = summaryRows(setup);
  const old = setupRatesOutOfDate(setup);
  return (
    <Board label="Sales tax at a glance" wide>
      <BoardTile title="Sales tax" media={<TileArt name="receipt" />} tone={old ? "apricot" : setup.registered ? "mint" : undefined}>
        <p className="rp-btile-big" data-size="words">{setup.registered ? "Collecting tax" : "Not collecting tax"}</p>
        {rows.length > 0 && <dl className="st-dl tx-review-tile">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        {!setup.registered && <p className="rp-btile-line">Your Tax centre tells you when your sales get close to the point where you need to register.</p>}
        {old && <p className="rp-btile-line" role="status">Rates changed since you answered. Your own rates stay as they are.</p>}
        <div className="rp-btile-foot">
          {old && <PrimaryButton busy={busy} onClick={() => void update()}>Use the new rates</PrimaryButton>}
          <SecondaryButton onClick={onOpen}>Change answers</SecondaryButton>
          {collecting && <SecondaryButton onClick={() => setChecking(true)}>What would they pay?</SecondaryButton>}
          {!old && setup.registered && <span className="rp-btile-note">Rates checked {day(RATES_CHECKED)}.</span>}
        </div>
        {checker}
      </BoardTile>
      {setup.registered && topRates(rates).length > 0 && <BoardTile title="Highest rates" chart="apricot"><TaxBars rates={rates} /></BoardTile>}
    </Board>
  );
}
