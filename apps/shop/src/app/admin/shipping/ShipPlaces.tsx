// The places one delivery price covers: quick picks, a search, then every continent, country and province. A place has one
// price, so picking one another price holds moves it here; a province picked alone wins over its country at checkout.
import { useState } from "react";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { CONTINENTS } from "../../features/site/shippingZones";
import { regionNoun } from "../../features/site/postalRegion";
import { Dialog, PrimaryButton, SearchField, SecondaryButton } from "../riso/components";
import { FootSum } from "../riso/popup";
import { Amount } from "./shipParts";
import { countryName, listed, many, flipRegion, newZone, ownPicks, quickPlaces, regionOn, takenIn, usePicks, zoneName, type Draft } from "./shipWork";
import { continentState, countriesOf, countryState, findPlaces, hasStates, placeCount, regionCount, statesOf, suggestName, toggleContinent, toggleCountry, type Picks, type Tri } from "./zonePlaces";

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const nounsOf = (code: string) => regionNoun(countryName(code), true).split(" ")[0];

function Tick({ state, label, note, onToggle }: { state: Tri; label: string; note?: string; onToggle: () => void }) {
  return <label className="shn-tick"><input type="checkbox" checked={state === "all"} ref={(el) => { if (el) el.indeterminate = state === "some"; }} onChange={onToggle} /><span>{label}</span>{note && <small>{note}</small>}</label>;
}

export function ShipPlaces({ draft, zone, profiles, home, onUse, onClose }: { draft: Draft; /** The place being changed; none for a new one. */ zone?: any; profiles: any[]; home: string; onUse: (zones: any[], id: string) => void; onClose: () => void }) {
  const zones: any[] = draft.p.zones || [], taken = takenIn(zones, zone?.id), start = zone ? ownPicks(zone, zones) : { countries: [], regions: [], restOfWorld: false };
  const [picks, setPicks] = useState<Picks>(start), [typedName, setName] = useState(zone ? zoneName(zone) : ""), [find, setFind] = useState("");
  const [open, setOpen] = useState<string[]>([...new Set(start.regions.map((r) => r.split("-")[0]))]);
  const name = typedName.trim() ? typedName : suggestName(picks), q = find.trim(), total = placeCount(picks);
  const flip = (id: string) => setOpen(open.includes(id) ? open.filter((x) => x !== id) : [...open, id]);
  const held = (map: Map<string, string>, code: string, label: string, on: boolean) => { const at = map.get(code); return !at ? undefined : on ? `Moves from ${at}` : at === label ? "Has a price already" : `In ${at}`; };

  const region = (code: string, label: string) => { const on = regionOn(picks, code, taken); return <Tick state={on ? "all" : "none"} label={label} note={held(taken.regions, code, label, on)} onToggle={() => setPicks(flipRegion(picks, code, taken))} />; };
  const country = (code: string) => {
    const label = countryName(code), state = countryState(picks, code), n = regionCount(picks, code), more = open.includes(code);
    return <li key={code}><div className="shn-crow"><Tick state={state} label={label} note={state === "some" ? `${n.on} of ${n.of}` : held(taken.countries, code, label, state === "all")} onToggle={() => setPicks(toggleCountry(picks, code))} />
      {hasStates(code) && <button type="button" className="shn-link" aria-expanded={more} aria-label={`${more ? "Hide" : "Show"} ${nounsOf(code)} in ${label}`} onClick={() => flip(code)}>{capital(nounsOf(code))} <ChevronDown size={14} aria-hidden /></button>}</div>
      {hasStates(code) && more && <ul className="shn-regs">{statesOf(code).map((s) => <li key={s.code}>{region(s.code, s.name)}</li>)}</ul>}</li>;
  };
  const cc = home.split("-")[0], near = [cc, ...(cc === "US" ? ["CA"] : cc === "CA" ? ["US"] : [])];
  const quick = quickPlaces(home).filter((g) => ![...g.countries, ...g.regions].some((c) => taken.countries.has(c) || taken.regions.has(c)));
  const has = (g: (typeof quick)[number]) => g.countries.every((c) => picks.countries.includes(c)) && g.regions.every((r) => regionOn(picks, r, taken));
  const pickQuick = (g: (typeof quick)[number]) => setPicks(has(g)
    ? { ...picks, countries: picks.countries.filter((c) => !g.countries.includes(c)), regions: picks.regions.filter((r) => !g.regions.includes(r)) }
    : { ...picks, countries: [...new Set([...picks.countries.filter((c) => !g.regions.some((r) => r.startsWith(`${c}-`))), ...g.countries])], regions: [...new Set([...picks.regions.filter((r) => !g.countries.includes(r.split("-")[0])), ...g.regions])] });
  const moved = [...new Set([...picks.countries.map((c) => taken.countries.get(c)), ...picks.regions.map((r) => taken.regions.get(r))].filter((x): x is string => !!x))];
  const wins = [...new Set(picks.regions.map((r) => r.split("-")[0]).filter((c) => taken.countries.has(c)))];
  const stay = [...taken.regions.keys()].filter((r) => picks.countries.includes(r.split("-")[0]) && !picks.regions.includes(r)), stayAt = [...new Set(stay.map((r) => taken.regions.get(r)!))];
  const found = q ? findPlaces(q, 12) : [];

  const use = () => {
    const as = name.trim() || "New place";
    const at = zone || newZone(picks, as, draft, profiles, home);
    onUse(usePicks(zones, at, picks, as), at.id);
  };
  return (
    <Dialog open onClose={onClose} size="lg" title={zone ? "Change the places" : "Add a place"} unsaved={JSON.stringify(picks) !== JSON.stringify(start)}
      footerStart={<FootSum title={total ? many(total, "place") : "Nothing picked yet"} />}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={!total} onClick={use}>{zone ? "Use these" : "Add it"}</PrimaryButton></>}>
      <div className="shn-win">
        {quick.length > 0 && <div className="rp-pop-chips" role="group" aria-label="Usual picks">{quick.map((g) => <button key={g.label} type="button" className="rp-pop-chip" aria-pressed={has(g)} onClick={() => pickQuick(g)}>{has(g) && <Check size={16} aria-hidden />}{g.label}</button>)}</div>}
        <SearchField label="Find a country or province" placeholder="Find a country or province" value={find} onChange={(e) => setFind(e.target.value)} />
        {q ? <ul className="shn-tree">{found.map((h) => (h.kind === "country" ? country(h.code) : <li key={h.code}><div className="shn-crow">{region(h.code, `${h.name}, ${h.country}`)}</div></li>))}{!found.length && <li className="shn-blank">No place by that name.</li>}</ul>
          : <ul className="shn-tree">{near.map(country)}
            {CONTINENTS.map((k) => { const codes = countriesOf(k).map((c) => c.code).filter((c) => !near.includes(c)), s = continentState(picks, k, taken), more = open.includes(k), n = codes.filter((c) => picks.countries.includes(c)).length; return codes.length > 0 && (
              <li key={k}><div className="shn-crow" data-cont><Tick state={s.state} label={k} note={n ? `${n} of ${codes.length}` : String(codes.length)} onToggle={() => setPicks(toggleContinent(picks, k, taken))} />
                <button type="button" className="shn-link" aria-expanded={more} aria-label={`${more ? "Hide" : "Show"} countries in ${k}`} onClick={() => flip(k)}>{more ? "Hide" : "Show"} <ChevronDown size={14} aria-hidden /></button></div>
                {more && <ul className="shn-deep">{codes.map(country)}</ul>}</li>); })}</ul>}
        {moved.length > 0 && <p className="shn-moves"><ArrowRight size={16} aria-hidden /><span>A place has one price, so {total === 1 ? "it moves" : "these move"} here from {listed(moved)}.</span></p>}
        {stay.length > 0 && <p className="shn-moves"><Check size={16} aria-hidden /><span>{listed(stayAt)} {stayAt.length === 1 ? "keeps its" : "keep their"} own price.</span></p>}
        {wins.length > 0 && <p className="shn-moves"><Check size={16} aria-hidden /><span>These {nounsOf(wins[0])} get this price. The rest of {listed(wins.map(countryName))} keeps its own.</span></p>}
        <Amount wide unit="words" label="Name, only you see it" value={typedName || suggestName(picks)} placeholder="Names itself from what you pick" onChange={setName} />
      </div>
    </Dialog>
  );
}