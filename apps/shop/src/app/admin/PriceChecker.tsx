// "What would they pay?" (Settings › Shipping and Sales tax): pick products and a place, and see each way to post it with
// its tax and total, by the rules checkout uses (priceCheck.ts). Read only. It reads what is saved, so it never shows a
// price a shopper wouldn't get yet.
import { useEffect, useMemo, useState } from "react";
import { homeCountryName } from "../../lib/shopProfile";
import { COUNTRIES } from "../../shared/shippingZones";
import { regionNoun, regionsFor } from "../../shared/postalRegion";
import { adminApi } from "./api";
import { MONEY_SIGN, POSTAL_LABEL } from "./moneySign";
import { ProductPicks, priceNote } from "./ProductPicks";
import { checkPrice, placesToCompare, unitOf, type CheckLine } from "./priceCheck";
import { productPhoto } from "./productPhoto";
import { Photo } from "./riso/board";
import { Dialog, ErrorState, LoadingState, SecondaryButton, SelectField, TextField } from "./riso/components";
import { FootSum, Heads, Pan, Stepper, TwoCols } from "./riso/popup";
import { useShopWords } from "./shopWords";
import "./priceChecker.css";

const money = (n: number) => `${MONEY_SIGN}${n.toFixed(2)}`;
const SORTED = [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name));
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

export function PriceChecker({ onClose, liveRates, start }: { onClose: () => void; /** What was being tried before this opened: a product, how many, and where to ("CA" or "CA-NT"). */ start?: { id: string; quantity: number; dest: string }; /** Carrier prices shown at checkout: said, not worked out. */ liveRates?: boolean }) {
  const w = useShopWords();
  const [data, setData] = useState<{ books: any[]; profiles: any[]; settings: any; live: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [lines, setLines] = useState<CheckLine[]>([]);
  const home = homeCountryName();
  const [place, setPlace] = useState(() => { const [cc, region = ""] = (start?.dest || "").split("-"); const country = COUNTRIES.find((c) => c.code === cc)?.name || home; return { country, region: region || (country !== home && regionsFor(country)?.[0]?.[1]) || "", postal: "" }; });
  const [picked, setPicked] = useState("");

  const load = () => {
    setFailed(false);
    Promise.all([
      adminApi.getAllBooks(), adminApi.getShippingProfiles(), adminApi.getSettings(),
      liveRates === undefined ? Promise.resolve(adminApi.getShippoConfig()).catch(() => null) : null,
    ]).then(([books, profiles, settings, carrier]: any[]) => {
      setPlace((p) => (p.region || p.country !== home ? p : { ...p, region: settings?.location?.state || regionsFor(home)?.[0]?.[1] || "" }));
      // What was being tried stays priced here even while it is a draft.
      const sold = start && books.find((b: any) => b.id === start.id);
      if (sold) setLines((all) => (all.length ? all : [{ id: sold.id, variantId: sold.variants?.[0]?.id, quantity: start.quantity }]));
      setData({ books: books.filter((b: any) => b === sold || (b.status !== "draft" && b.status !== "archived")), profiles, settings, live: liveRates ?? !!(carrier?.configured && carrier?.dynamicRatesEnabled) });
    }, () => setFailed(true));
  };
  useEffect(load, []);

  const change = (i: number, next: Partial<CheckLine>) => setLines((all) => all.map((l, k) => (k === i ? { ...l, ...next } : l)).filter((l) => l.quantity > 0));
  const add = (book: any) => setLines((all) => {
    const at = all.findIndex((l) => l.id === book.id);
    if (at >= 0) return all.map((l, i) => (i === at ? { ...l, quantity: l.quantity + 1 } : l));
    return [...all, { id: book.id, variantId: book.variants?.[0]?.id, quantity: 1 }];
  });

  const result = useMemo(() => (data ? checkPrice({ ...data, lines, place }) : null), [data, lines, place]);
  const elsewhere = useMemo(() => (!data || !lines.length ? [] : placesToCompare(lines, data.books, data.profiles).filter((p) => p.country !== place.country)
    .map((p) => ({ ...p, best: checkPrice({ ...data, lines, place: { country: p.country, region: "", postal: "" } }).options[0] }))), [data, lines, place.country]);
  const chosen = result?.options.find((o) => o.id === picked) || result?.options[0];
  const regions = regionsFor(place.country);
  const regionName = (code: string) => regions?.find(([c, n]) => c === code || n === code)?.[1] || code;
  const where = [regionName(place.region), place.country].filter(Boolean).join(", ");
  const count = lines.reduce((n, l) => n + l.quantity, 0);

  return (
    <Dialog open onClose={onClose} size="lg" title="What would they pay?" description="Shipping and tax as checkout works them out, from what you've saved."
      footerStart={chosen && lines.length > 0 ? <FootSum title={`${money(chosen.total)} in all`}>{`${count} ${count === 1 ? "item" : "items"} to ${where}`}</FootSum> : undefined}
      footer={<SecondaryButton onClick={onClose}>Close</SecondaryButton>}>
      {failed ? <ErrorState title="Your prices didn't load" description="Check your connection, then try again." onRetry={load} />
        : !data || !result ? <LoadingState label="Reading your prices…" />
        : <TwoCols
          left={<>
            {lines.length > 0 && <Pan title="They buy">
              <ul className="rp-pop-things pc-things">
                {lines.map((l, i) => {
                  const book = data.books.find((b) => b.id === l.id);
                  const name = String(book?.title || "No name yet");
                  return (
                    <li key={l.id}>
                      <Photo src={productPhoto(book)} name={name} size={48} />
                      <span className="rp-pop-named"><strong>{name}</strong><small>{money(unitOf(book, l.variantId))} each</small></span>
                      <Stepper of={name} min={0} value={String(l.quantity)} onChange={(v) => change(i, { quantity: Math.max(0, Math.min(999, Math.floor(Number(v)) || 0)) })} />
                      {book?.variants?.length > 1 && <SelectField label={`Which ${name}`} hideLabel value={l.variantId} onChange={(e) => change(i, { variantId: e.target.value })}>
                        {book.variants.map((v: any) => <option key={v.id} value={v.id}>{v.name || v.format || "No name yet"}</option>)}
                      </SelectField>}
                    </li>
                  );
                })}
              </ul>
            </Pan>}
            <Pan title={lines.length ? "Add something else" : "What do they buy?"}>
              <ProductPicks books={data.books} where="in the order" inIt={(id) => lines.find((l) => l.id === id)?.quantity || 0} note={priceNote} onPick={add} />
            </Pan>
          </>}
          right={<>
            <Pan title="Where is it going?">
              <SelectField label="Country" value={place.country} onChange={(e) => setPlace({ country: e.target.value, region: regionsFor(e.target.value)?.[0]?.[1] || "", postal: "" })}>
                {SORTED.map((c) => <option key={c.code} value={c.name}>{c.name}</option>)}
              </SelectField>
              <div className="rp-pop-pair">
                {regions && <SelectField label={capital(regionNoun(place.country))} value={regionName(place.region)} onChange={(e) => setPlace({ ...place, region: e.target.value })}>
                  {regions.map(([code, name]) => <option key={code} value={name}>{name}</option>)}
                </SelectField>}
                <TextField label={`${place.country === home ? POSTAL_LABEL : "Postal code"} (optional)`} value={place.postal} autoComplete="off" maxLength={12} onChange={(e) => setPlace({ ...place, postal: e.target.value })} />
              </div>
            </Pan>
            {!lines.length ? <Pan title="They pay"><p className="rp-hint">{w("Pick a product to see its shipping, tax and total.")}</p></Pan> : (
              <section className="pc-pay" aria-label="They pay" aria-live="polite">
                {result.stop === "nowhere" && <Heads title={`You don't ship this to ${place.country} yet`}
                  action={<SecondaryButton size="sm" onClick={() => { onClose(); window.location.hash = "settings/shipping/profiles"; }}>Add a price</SecondaryButton>}>
                  {data.live ? "Only a carrier's live price could offer it." : "A shopper there can't finish checkout."}</Heads>}
                {result.stop === "fresh" && <Heads title="Fresh products are never posted">Shoppers collect them or have them delivered nearby.</Heads>}
                {chosen && <>
                  <p className="pc-total"><span>They pay</span><strong>{money(chosen.total)}</strong></p>
                  <dl className="pc-sums">
                    <div><dt>{count === 1 ? "The item" : `${count} items`}</dt><dd>{money(result.items)}</dd></div>
                    <div><dt>{result.stop === "digital" ? "Nothing to post" : `Shipping, ${chosen.name}`}{chosen.days && <small>{chosen.days} days</small>}</dt><dd>{chosen.shipping ? money(chosen.shipping) : "Free"}</dd></div>
                    <div><dt>Tax{chosen.why.map((l) => <small key={`${l.name}${l.covers}${l.rate}`}>{`${l.rate}% ${l.name} on ${l.covers.toLowerCase()}`}</small>)}{!chosen.why.length && <small>{result.noRate ? "You have no tax rate for this place." : "None charged."}</small>}</dt><dd>{money(chosen.tax)}</dd></div>
                  </dl>
                </>}
              </section>
            )}
            {lines.length > 0 && result.options.length > 1 && (
              <Pan title="Ways to post it">
                <div className="rp-pop-opts" role="group" aria-label="Ways to post it">
                  {result.options.map((o) => <button key={o.id} type="button" className="rp-pop-opt" aria-pressed={o.id === chosen?.id} onClick={() => setPicked(o.id)}><strong>{o.name}</strong><span>{o.days ? `${o.days} days` : ""}</span><b>{o.shipping ? money(o.shipping) : "Free"}</b></button>)}
                </div>
              </Pan>
            )}
            {elsewhere.length > 0 && result.stop !== "digital" && (
              <Pan title="The same order elsewhere">
                <div className="rp-pop-opts" role="group" aria-label="The same order elsewhere">
                  {elsewhere.map((p) => <button key={p.country} type="button" className="rp-pop-opt" onClick={() => setPlace({ country: p.country, region: regionsFor(p.country)?.[0]?.[1] || "", postal: "" })}>
                    <strong>{p.name}</strong><span>{p.best ? `${p.best.shipping ? money(p.best.shipping) : "Free"} shipping` : ""}</span><b>{p.best ? money(cutTax(p.best)) : "Not offered"}</b></button>)}
                </div>
                <p className="rp-hint">Before tax. Press one to see it in full.</p>
              </Pan>
            )}
            {lines.length > 0 && <p className="rp-hint pc-left">Discounts aren't counted.{data.live ? " Live carrier prices show only at checkout." : ""}{result.localTax ? " City and county tax is added once the full address is known." : ""}</p>}
          </>} />}
    </Dialog>
  );
}

const cutTax = (o: { total: number; tax: number }) => o.total - o.tax;
