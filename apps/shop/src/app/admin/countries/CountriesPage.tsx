// Products › Prices by country (24 December 2026): what shoppers pay in US dollars, euros, pounds and Australian dollars.
// The rule is shared/countryPrices, the same one checkout charges by; everything saved is settings/website countryPrices.
import { useEffect, useMemo, useState } from "react";
import { Globe, Palette, Pencil, Plus } from "lucide-react";
import toast from "react-hot-toast";
import { cleanCountryPrice, MAX_OWN_PRICES, MAX_PERCENT, MIN_PERCENT, PRICE_ENDINGS, conversionPercent, endPrice, reachesYou, type CountryCurrency, type CountryPrice, type PriceEnding } from "../../../shared/countryPrices";
import { loadRates, type Rates } from "../../features/site/exchangeRates";
import { adminApi } from "../api";
import { openInDesigner } from "../studioBridge";
import { amountText, MONEY_NAME, MONEY_SIGN, SHOP_CURRENCY } from "../moneySign";
import { plainError } from "../plainError";
import { usePhotoFinder } from "../productPhotos";
import { Photo } from "../riso/board";
import { Dialog, ErrorState, LoadingState, PageActions, PrimaryButton, SearchField, SecondaryButton } from "../riso/components";
import { Chips } from "../riso/popup";
import { abroad, compared, COUNTRY, local, ownLine, priceRows, rowPrice, ruleLine, typedPrice, type PriceRow } from "./countriesView";
import "./countries.css";

const PAGE = 12;
const FRESH: CountryPrice = { on: true, percent: 0, ending: "none", own: {} };
const home = (n: number) => `${MONEY_SIGN}${amountText(n)}`;
type PhotoOf = ReturnType<typeof usePhotoFinder>;

function Sample({ row, price, photo }: { row?: PriceRow; price: string; photo: PhotoOf }) {
  if (!row) return <p>Your products show here once they have a price.</p>;
  return <><Photo src={photo(row.book)} name={row.title} size={60} /><p>{row.title}<b>{price}</b></p></>;
}

export function CountriesPage({ settings, onSaved }: { settings: any; onSaved: (patch: any) => void }) {
  const [books, setBooks] = useState<any[] | null>(null);
  const [rates, setRates] = useState<Rates | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<CountryCurrency | "add" | null>(null);
  const [busy, setBusy] = useState<CountryCurrency | null>(null);
  const photo = usePhotoFinder();
  const load = () => {
    setFailed(false);
    Promise.all([adminApi.getAllBooks({ includePrivate: false }), loadRates()]).then(([b, r]) => { setBooks(b); setRates(r.rates); }, () => setFailed(true));
  };
  useEffect(load, []);
  const rows = useMemo(() => priceRows(books || []), [books]);
  // One product with a photo on each tile, a different one where there are enough.
  const samples = useMemo(() => {
    const first = rows.filter((r, i) => rows.findIndex((o) => o.book === r.book) === i);
    const shown = first.filter((r) => photo(r.book));
    return shown.length ? shown : first;
  }, [rows, photo]);
  if (failed) return <ErrorState title="Your prices couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={load} />;
  if (!books || !rates) return <LoadingState label="Loading…" />;

  const saved = (code: CountryCurrency) => (settings?.countryPrices?.[code] ? cleanCountryPrice(settings.countryPrices[code]) : null);
  const added = abroad(SHOP_CURRENCY).filter(saved), left = abroad(SHOP_CURRENCY).filter((c) => !saved(c));
  const save = async (code: CountryCurrency, rule: CountryPrice) => {
    await adminApi.setCountryPrice(code, rule);
    onSaved({ countryPrices: { ...settings?.countryPrices, [code]: rule } });
  };
  const flip = async (code: CountryCurrency, rule: CountryPrice) => {
    setBusy(code);
    try { await save(code, { ...rule, on: !rule.on }); toast.success(rule.on ? `${COUNTRY[code].name} is off. Your home prices show at the day's rate.` : `${COUNTRY[code].name} is on`); }
    catch (err) { toast.error(plainError(err, "That didn't save")); } finally { setBusy(null); }
  };

  return (
    <div className="cp-page rp-board" data-n={added.length}>
      <PageActions>
        <SecondaryButton size="sm" icon={<Palette size={15} aria-hidden />} onClick={() => openInDesigner({ templateId: "heroPage", leftTab: "sections" })}>Design shop header</SecondaryButton>
      </PageActions>
      <section className="cp-home" aria-labelledby="cp-home">
        <span>Home</span><h2 id="cp-home">{COUNTRY[SHOP_CURRENCY].name}</h2><p>The prices you type on each product.</p>
        <div><Sample photo={photo} row={samples[0]} price={samples[0] ? home(samples[0].home) : ""} /></div>
      </section>
      {!added.length && (
        <section className="cp-first" aria-labelledby="cp-first">
          <h2 id="cp-first">Where else do people buy from you?</h2>
          <p>Pick a place and decide what they pay there. Until you do, they see your home prices at the day's rate.</p>
          <div>{left.map((c) => <button key={c} type="button" onClick={() => setOpen(c)}><b aria-hidden="true">{COUNTRY[c].sign}</b>{COUNTRY[c].name}</button>)}</div>
        </section>
      )}
      {added.map((code, i) => {
        const rule = saved(code)!, sample = samples[samples.length ? i % samples.length : 0], own = ownLine(rule);
        return (
          <section key={code} className="cp-country" data-code={code} data-off={!rule.on || undefined} aria-labelledby={`cp-${code}`}>
            <header><i aria-hidden="true">{COUNTRY[code].sign}</i>
              <button type="button" role="switch" aria-checked={rule.on} aria-labelledby={`cp-${code}`} disabled={busy === code} className="rp-fk-switch" onClick={() => { void flip(code, rule); }} /></header>
            <h2 id={`cp-${code}`}>{COUNTRY[code].name}</h2>
            <p>{rule.on ? <>{ruleLine(rule)}{own && <><br />{own}</>}</> : "Off. They see your home prices at the day's rate."}</p>
            <div>
              <Sample photo={photo} row={sample} price={sample ? local(code, rule.on ? rowPrice(sample, rates[code], rule) : sample.home * rates[code]) : ""} />
              <button type="button" className="cp-edit" aria-label={`Change prices in ${COUNTRY[code].money}`} onClick={() => setOpen(code)}><Pencil size={18} aria-hidden /></button>
            </div>
          </section>
        );
      })}
      <section className="cp-rest" aria-labelledby="cp-rest">
        <Globe size={30} strokeWidth={1.7} aria-hidden />
        <div><h2 id="cp-rest">Everywhere else</h2><p>Sees your home prices at the day's exchange rate.</p></div>
        {added.length > 0 && left.length > 0 && <SecondaryButton onClick={() => setOpen("add")}><Plus size={17} aria-hidden /> Add a country</SecondaryButton>}
      </section>
      {open === "add" && (
        <Dialog open size="sm" onClose={() => setOpen(null)} title="Add a country" description="Anywhere not listed sees your home prices at the day's rate." mark={{ icon: <Globe size={20} aria-hidden />, tone: "lilac" }}>
          <div className="cp-pick">{left.map((c) => <button key={c} type="button" onClick={() => setOpen(c)}><b aria-hidden="true">{COUNTRY[c].sign}</b><span>{COUNTRY[c].name}</span></button>)}</div>
        </Dialog>
      )}
      {open && open !== "add" && <CountryWindow key={open} code={open} saved={saved(open)} rows={rows} rate={rates[open]} photo={photo} onClose={() => setOpen(null)}
        onSave={async (rule) => { await save(open, rule); setOpen(null); toast.success(`${COUNTRY[open].name}: prices saved`); }} />}
    </div>
  );
}

function CountryWindow({ code, saved, rows, rate, photo, onSave, onClose }: { code: CountryCurrency; saved: CountryPrice | null; rows: PriceRow[]; rate: number; photo: PhotoOf; onSave: (rule: CountryPrice) => Promise<void>; onClose: () => void }) {
  const [rule, setRule] = useState<CountryPrice>(saved ?? FRESH);
  /** What is in a box while it is being typed in; the rest show the price worked out. */
  const [text, setText] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [busy, setBusy] = useState(false);
  const { name, sign, money } = COUNTRY[code];
  const found = useMemo(() => { const q = search.trim().toLowerCase(); return q ? rows.filter((r) => `${r.title} ${r.size}`.toLowerCase().includes(q)) : rows; }, [rows, search]);
  const bare: CountryPrice = { ...rule, own: {} };
  const example = rows[0] ? rowPrice(rows[0], rate, rule) : 20;
  const wrong = Object.entries(text).filter(([key, t]) => { const row = rows.find((r) => r.key === key); return !!row && typedPrice(t, rowPrice(row, rate, bare)) === "wrong"; });
  const full = Object.keys(rule.own).length > MAX_OWN_PRICES;
  const step = (by: number) => { setRule({ ...rule, percent: Math.max(MIN_PERCENT, Math.min(MAX_PERCENT, rule.percent + by)) }); };
  const type = (row: PriceRow, value: string) => {
    setText({ ...text, [row.key]: value });
    const next = typedPrice(value, rowPrice(row, rate, bare));
    if (next === "wrong") return;
    const own = { ...rule.own };
    if (next === null) delete own[row.key]; else own[row.key] = next;
    setRule({ ...rule, own });
  };
  const settle = (key: string) => { if (!wrong.some(([k]) => k === key)) setText(({ [key]: _done, ...rest }) => rest); };
  const endings = PRICE_ENDINGS.map((e: PriceEnding) => { const n = Math.max(1, Math.ceil(example)); return { value: e, label: e === "none" ? "Don't round" : amountText(endPrice(e === "whole" ? n : n - 0.5, e)), says: e === "none" ? "Don't round" : e === "whole" ? "Whole prices" : `Ends in .${e}` }; });
  const run = async () => {
    setBusy(true);
    try { await onSave({ ...rule, on: saved ? rule.on : true }); } catch (err) { toast.error(plainError(err, "That didn't save. Your prices are still on screen")); setBusy(false); }
  };
  return (
    <Dialog open size="lg" onClose={onClose} title={name} description={`Prices in ${money}. Shoppers pay exactly what they see.`} mark={{ node: <b className="cp-mark">{sign}</b> }}
      footer={<>{full && <span className="cp-full" role="status">Up to {MAX_OWN_PRICES} prices of your own</span>}<SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy || wrong.length > 0 || full} onClick={() => { void run(); }}>{busy ? "Saving…" : "Save prices"}</PrimaryButton></>}>
      <div className="cp-window">
        <div className="cp-set">
          <h3 id="cp-compared">Compared with home</h3>
          <div className="cp-step" role="group" aria-labelledby="cp-compared">
            <button type="button" aria-label="1% less" disabled={rule.percent <= MIN_PERCENT} onClick={() => step(-1)}>−</button>
            <strong aria-live="polite">{compared(rule.percent)}</strong>
            <button type="button" aria-label="1% more" disabled={rule.percent >= MAX_PERCENT} onClick={() => step(1)}>+</button>
          </div>
          <Chips label="Round to" options={endings} value={rule.ending} onChange={(ending) => setRule({ ...rule, ending })} />
          <div className="cp-keep" aria-live="polite">
            <p>From a {local(code, example)} sale</p><strong>{home(reachesYou(example, rate, SHOP_CURRENCY))}</strong>
            <p>reaches you, after the {conversionPercent(SHOP_CURRENCY)}% Stripe takes to change {money}. Its usual card fee comes off too.</p>
          </div>
        </div>
        <div className="cp-list">
          {rows.length > 8 && <SearchField label="Find a product" placeholder="Find a product" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE); }} />}
          {found.length ? <ul>{found.slice(0, shown).map((row) => {
            const own = rule.own[row.key] !== undefined, bad = wrong.some(([k]) => k === row.key), label = [row.title, row.size].filter(Boolean).join(", ");
            return (
              <li key={row.key}>
                <Photo src={photo(row.book)} name={row.title} size={54} />
                <div><strong>{row.title}</strong><em>{[row.size, bad ? "Type a price" : own ? "Your own price" : `${home(row.home)} at home`].filter(Boolean).join(" · ")}</em></div>
                <label data-own={own || undefined} data-bad={bad || undefined}><small>{sign}</small>
                  <input inputMode="decimal" aria-label={`${label} in ${money}`} aria-invalid={bad || undefined} value={text[row.key] ?? amountText(rowPrice(row, rate, rule))} onFocus={(e) => e.target.select()} onChange={(e) => type(row, e.target.value)} onBlur={() => settle(row.key)} /></label>
              </li>
            );
          })}</ul> : <p className="cp-none">{search ? "Nothing matches that." : `Your products show here once they have a price in ${MONEY_NAME}.`}</p>}
          {found.length > shown && <SecondaryButton onClick={() => setShown(shown + PAGE)}>Show more</SecondaryButton>}
          {rows.length > 0 && <p className="cp-none">Empty a price to go back to the worked-out one.</p>}
        </div>
      </div>
    </Dialog>
  );
}
