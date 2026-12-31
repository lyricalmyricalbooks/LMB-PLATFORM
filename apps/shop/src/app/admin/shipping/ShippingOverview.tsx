// Settings › Shipping › Overview (Julian's shipping handoff, frame 1a): what stops customers buying first, with a Fix for
// each, then three figures and every profile at a glance. Problems come from summarizeShipping and carrierIssues.
import { useState } from "react";
import { Plus } from "lucide-react";
import { MONEY_SIGN } from "../moneySign";
import { useShopWords } from "../shopWords";
import { isFlatPriced, type ShippingIssue } from "../shippingHealth";
import { GENERAL, zoneRate } from "./profilesWorkspace";
import { lacksEverywhereElse } from "./zonePlaces";
import { productPhoto } from "../productPhoto";
import { SecondaryButton } from "../riso/components";
import { Board, BoardTile, Meter, PhotoStack } from "../riso/board";
import { TileArt } from "../riso/tileArt";
import { PriceChecker } from "../PriceChecker";
import "./shippingOverview.css";

const money = (n: number) => `${MONEY_SIGN}${n.toFixed(2)}`;
const priced = (zone: any) => (zone?.rates || []).some((r: any) => r?.enabled !== false && (r?.type || "flat") !== "pickup");

/** The cheapest first price a profile offers anywhere, or null when no zone has a price yet. */
export function fromPrice(profile: any): number | null {
  const prices = (profile?.zones || []).flatMap((z: any) => (z.rates || [])
    .filter((r: any) => r?.enabled !== false && (r?.type || "flat") !== "pickup" && String(r?.base ?? "").trim() !== "")
    .map((r: any) => ((r.type || "flat") === "free" ? 0 : Number(r.base) || 0)));
  return prices.length ? Math.min(...prices) : null;
}

/** "Canada, United States and 3 more places". */
export function placesWords(places: string[]): string {
  if (places.length <= 3) return places.length > 1 ? `${places.slice(0, -1).join(", ")} and ${places[places.length - 1]}` : places[0] || "";
  return `${places.slice(0, 2).join(", ")} and ${places.length - 2} more places`;
}

export function ShippingOverview({ profiles, books, issues, liveRates, onFix, onOpenProfile, onNewProfile, onOpenProfiles, onOpenCarrier }: {
  profiles: any[]; books: any[]; issues: ShippingIssue[]; liveRates: boolean;
  onFix: (issue: ShippingIssue) => void; onOpenProfile: (profile: any) => void; onNewProfile: () => void;
  onOpenProfiles: () => void; onOpenCarrier: () => void;
}) {
  const w = useShopWords();
  const [checking, setChecking] = useState(false);
  const nameOf = (id?: string) => profiles.find((p) => p.id === id)?.name || "General";
  const profileOf = (b: any) => (profiles.some((p) => p.id === b.shippingProfileId) ? b.shippingProfileId : GENERAL);
  const booksOn = (id: string) => books.filter((b) => profileOf(b) === id).length;
  const blocking = issues.filter((i) => i.severity !== "warning");
  const shown = blocking.length ? blocking : issues;
  const pricedBooks = books.filter((b) => (profiles.find((p) => p.id === profileOf(b))?.zones || []).some(priced)).length;
  const places = [...new Set(profiles.flatMap((p) => (p.zones || []).filter(priced).map((z: any) => (z.restOfWorld ? "everywhere else" : String(z.name || "").trim())).filter(Boolean)))].sort((a, b) => Number(a === "everywhere else") - Number(b === "everywhere else")) as string[];
  const prices = profiles.map(fromPrice).filter((n): n is number => n !== null);
  const from = prices.length ? Math.min(...prices) : null;
  const issueProfiles = new Set(blocking.map((i) => i.profileId).filter(Boolean));

  return (
    <div className="shp-ov">
      {shown.length > 0 && (
        <section className="shp-issues" data-tone={blocking.length ? "stop" : "look"} aria-labelledby="shp-issues-title">
          <h2 id="shp-issues-title">{blocking.length
            ? `${blocking.length} thing${blocking.length === 1 ? "" : "s"} stop${blocking.length === 1 ? "s" : ""} customers buying`
            : `${shown.length} thing${shown.length === 1 ? "" : "s"} worth a look`}</h2>
          <ul>
            {shown.map((issue) => (
              <li key={issue.id}>
                <span>{issue.profileId && profiles.length > 1 && !issue.label.includes(nameOf(issue.profileId)) && <><b>{nameOf(issue.profileId)}</b> · </>}{issue.label}. <small>{issue.detail}</small></span>
                <button type="button" className="spw-pill ink" onClick={() => onFix(issue)} aria-label={`Fix: ${issue.label}`}>Fix</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Board label="Shipping at a glance">
        <BoardTile title="Where you ship" tone="mint" media={<TileArt name="globe" />} aside={from === null ? undefined : from === 0 ? "from free" : `from ${money(from)}`}>
          <p className="rp-btile-big" data-size="words">{!places.length ? "Nowhere yet" : places.join() === "everywhere else" ? "Everywhere" : placesWords(places)}</p>
          <div className="rp-btile-foot"><SecondaryButton onClick={onOpenProfiles}>Prices and places</SecondaryButton>{places.length > 0 && <SecondaryButton onClick={() => setChecking(true)}>What would they pay?</SecondaryButton>}</div>
        </BoardTile>
        <BoardTile title={w("Books with a price")} art="parcel" tone="sky">
          <p className="rp-btile-big">{pricedBooks} <small>of {books.length}</small></p>
          <Meter value={pricedBooks} of={books.length} label={w(`${pricedBooks} of ${books.length} books have a shipping price`)} />
        </BoardTile>
        <BoardTile title="Live carrier rates" chart="lilac" art="truck">
          <p className="rp-btile-big" data-size="name">{liveRates ? "On" : "Off"}</p>
          <p className="rp-btile-note">{liveRates ? "Shoppers see the carrier's own price." : "Shoppers pay your own prices."}</p>
          <div className="rp-btile-foot"><SecondaryButton onClick={onOpenCarrier}>Change</SecondaryButton></div>
        </BoardTile>
      </Board>

      <div className="shp-head">
        <h2>Profiles</h2>
        <button type="button" className={shown.length ? "spw-pill" : "spw-pill ink"} onClick={onNewProfile}><Plus size={16} aria-hidden /> New profile</button>
      </div>
      {profiles.length === 0 ? (
        <div className="spw-empty">No shipping profiles yet. Press New profile to set where you ship and what it costs.</div>
      ) : (
        <div className="shp-cards">
          {profiles.map((p) => {
            const zones = p.zones || [];
            const flat = isFlatPriced(p, profiles);
            const from = fromPrice(p);
            const n = booksOn(p.id);
            const warn = !flat && (issueProfiles.has(p.id) || zones.length === 0 || lacksEverywhereElse(zones));
            const first = zoneRate(zones[0]);
            return (
              <button key={p.id} type="button" className="shp-card" onClick={() => onOpenProfile(p)} aria-label={`Open ${p.name || "profile"}`}>
                {n > 0 && <PhotoStack size={96} items={books.filter((b) => profileOf(b) === p.id).slice(0, 3).map((b) => ({ src: productPhoto(b), name: b.title }))} />}
                <b>{p.name || "Untitled profile"}{warn && <i className="spw-dot" aria-label="Some customers can't buy" />}</b>
                <small>{w(`${n} book${n === 1 ? "" : "s"}`)}{p.id === GENERAL ? " · default" : ""}</small>
                <span>{zones.length ? zones.map((z: any) => z.name || "Zone").join(", ") : flat ? "Ships everywhere" : "Ships nowhere yet"}</span>
                <strong>{flat ? "one flat price" : from === null ? (first ? "no prices yet" : "no zones yet") : from === 0 ? "free" : `from ${money(from)}`}</strong>
              </button>
            );
          })}
        </div>
      )}
      {checking && <PriceChecker liveRates={liveRates} onClose={() => setChecking(false)} />}
    </div>
  );
}
