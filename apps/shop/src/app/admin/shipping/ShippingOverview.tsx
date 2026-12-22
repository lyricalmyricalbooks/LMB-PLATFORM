// Settings › Shipping › Overview (Julian's shipping handoff, frame 1a): what stops customers buying first, with a Fix for
// each, then three figures and every profile at a glance. Problems come from summarizeShipping and carrierIssues.
import { useShopWords } from "../shopWords";
import type { ShippingIssue } from "../shippingHealth";
import { GENERAL, zoneRate } from "./profilesWorkspace";
import { lacksEverywhereElse } from "./zonePlaces";
import "./shippingOverview.css";

const money = (n: number) => `$${n.toFixed(2)}`;
const priced = (zone: any) => (zone?.rates || []).some((r: any) => r?.enabled !== false && (r?.type || "flat") !== "pickup");

/** The cheapest first price a profile offers anywhere, or null when no zone has a price yet. */
export function fromPrice(profile: any): number | null {
  const prices = (profile?.zones || []).flatMap((z: any) => (z.rates || [])
    .filter((r: any) => r?.enabled !== false && (r?.type || "flat") !== "pickup" && String(r?.base ?? "").trim() !== "")
    .map((r: any) => ((r.type || "flat") === "free" ? 0 : Number(r.base) || 0)));
  return prices.length ? Math.min(...prices) : null;
}

export function ShippingOverview({ profiles, books, issues, liveRates, onFix, onOpenProfile, onNewProfile, onOpenProfiles, onOpenCarrier }: {
  profiles: any[]; books: any[]; issues: ShippingIssue[]; liveRates: boolean;
  onFix: (issue: ShippingIssue) => void; onOpenProfile: (profile: any) => void; onNewProfile: () => void;
  onOpenProfiles: () => void; onOpenCarrier: () => void;
}) {
  const w = useShopWords();
  const nameOf = (id?: string) => profiles.find((p) => p.id === id)?.name || "General";
  const profileOf = (b: any) => (profiles.some((p) => p.id === b.shippingProfileId) ? b.shippingProfileId : GENERAL);
  const booksOn = (id: string) => books.filter((b) => profileOf(b) === id).length;
  const blocking = issues.filter((i) => i.severity !== "warning");
  const shown = blocking.length ? blocking : issues;
  const pricedBooks = books.filter((b) => (profiles.find((p) => p.id === profileOf(b))?.zones || []).some(priced)).length;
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

      <section className="shp-tiles" data-swipe aria-label="Shipping in numbers">
        <button type="button" className="shp-tile" data-tone="mint" onClick={onOpenProfiles}>
          <b>{profiles.length}</b><span>profile{profiles.length === 1 ? "" : "s"}</span>
        </button>
        <button type="button" className="shp-tile" data-tone="sky" onClick={onOpenProfiles}>
          <b>{pricedBooks}</b><span>{w(`book${pricedBooks === 1 ? "" : "s"} priced`)}{pricedBooks < books.length ? ` of ${books.length}` : ""}</span>
        </button>
        <button type="button" className="shp-tile" onClick={onOpenCarrier}>
          <b>{liveRates ? "On" : "Off"}</b><span>live carrier rates · <u>change</u></span>
        </button>
      </section>

      <div className="shp-head">
        <h2>Profiles</h2>
        <button type="button" className="spw-pill ink" onClick={onNewProfile}>+ New profile</button>
      </div>
      {profiles.length === 0 ? (
        <div className="spw-empty">No shipping profiles yet. Press New profile to set where you ship and what it costs.</div>
      ) : (
        <div className="shp-cards">
          {profiles.map((p) => {
            const zones = p.zones || [];
            // With no zones anywhere, checkout charges every country the profile's one flat price (shared/shippingEngine).
            const flat = !profiles.some((other) => other.zones?.length);
            const from = fromPrice(p);
            const n = booksOn(p.id);
            const warn = !flat && (issueProfiles.has(p.id) || zones.length === 0 || lacksEverywhereElse(zones));
            const first = zoneRate(zones[0]);
            return (
              <button key={p.id} type="button" className="shp-card" onClick={() => onOpenProfile(p)} aria-label={`Open ${p.name || "profile"}`}>
                <b>{p.name || "Untitled profile"}{warn && <i className="spw-dot" aria-label="Some customers can't buy" />}</b>
                <small>{w(`${n} book${n === 1 ? "" : "s"}`)}{p.id === GENERAL ? " · default" : ""}</small>
                <span>{zones.length ? zones.map((z: any) => z.name || "Zone").join(", ") : flat ? "Ships everywhere" : "Ships nowhere yet"}</span>
                <strong>{flat ? "one flat price" : from === null ? (first ? "no prices yet" : "no zones yet") : from === 0 ? "free" : `from ${money(from)}`}</strong>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
