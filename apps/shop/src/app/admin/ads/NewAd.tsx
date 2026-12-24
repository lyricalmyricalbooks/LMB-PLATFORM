// Marketing › Ads › New ad: where, what, the words, who and how much, with the ad drawn beside it. The owner sees the most
// it can cost before starting, and the platform never lets an ad pass that amount.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ExternalLink, Plus, X } from "lucide-react";
import toast from "react-hot-toast";
import { typeById } from "../../../shared/productTypes";
import { BrandLogo } from "../../components/brand/BrandLogo";
import { shopNameFromSettings } from "../../features/site/shopIdentity";
import { AD_FIELDS, adIdsOf, type AdCompany } from "../../lib/adPixels";
import { productSegment } from "../../lib/productHref";
import { adminApi } from "../api";
import { priceInfo } from "../catalogList";
import { checkPlace, listedProducts, placeById } from "../channels/places";
import { usePhotoSides } from "../channels/usePhotoSides";
import { SHOP_COUNTRY, SHOP_CURRENCY } from "../moneySign";
import { addDays, shopDayKey } from "../overview/overviewInsights";
import { plainError } from "../plainError";
import { ProductPicker } from "../ProductPicker";
import { productPhoto as photoOf } from "../productPhoto";
import { Photo } from "../riso/board";
import { PageActions, PageHead, PrimaryButton, SecondaryButton, SelectField, TextArea, TextField, useConfirm } from "../riso/components";
import { useSettingsDirty } from "../settingsDirty";
import { useShopWords } from "../shopWords";
import { AUDIENCE_WORDS, MAX_DAYS, RUNS, WORDS_MAX, adLogo, adMoney, adName, dayName, daysTo, mostOf, newAdId, takeSeed, wordIdeas, type AdPlace, type AdPlaceId, type AdReady, type Audience, type ShopAd } from "./adsView";

type Props = {
  places: AdPlace[]; books: any[]; shopName: string; settings?: any;
  onBack: () => void; onChannels: (place?: string) => void; onStarted: (ad: ShopAd) => void;
};

export function NewAd({ places, books, shopName, settings, onBack, onChannels, onStarted }: Props) {
  const w = useShopWords();
  const [seed] = useState(() => takeSeed());
  // The same press again is the same ad, so a lost answer never makes two. Once anything is changed it is another ad.
  const sent = useRef({ adId: newAdId(), as: "" });
  // A place can be switched off while the form is open; the first one left takes over.
  const [asked, setWhere] = useState<AdPlaceId | undefined>(seed?.place);
  const where = places.some((p) => p.place === asked) ? asked! : places[0].place;
  const [picks, setPicks] = useState<string[]>(seed?.productIds || []);
  const [words, setWords] = useState(seed?.words || "");
  const [audience, setAudience] = useState<Audience | "">(seed?.audience || "");
  const [typed, setTyped] = useState<string | null>(seed?.daily ? String(seed.daily) : null);
  const [run, setRun] = useState("14");
  const [end, setEnd] = useState("");
  const [ready, setReady] = useState<Partial<Record<AdPlaceId, AdReady | "failed">>>({});
  const [picking, setPicking] = useState(false);
  const [errors, setErrors] = useState<{ picks?: string; words?: string; who?: string; daily?: string; end?: string }>({});
  const [starting, setStarting] = useState(false);
  const [refused, setRefused] = useState<{ text: string; link?: string } | null>(null);
  const [confirm, confirmNode] = useConfirm();
  const sides = usePhotoSides(books);
  const dirty = picks.length > 0 || !!words || typed !== null;
  useSettingsDirty("newAd", dirty && !starting);

  const place = places.find((p) => p.place === where)!;
  const name = placeById(where)?.name || place.name;
  // Who takes the money, by the name on the card statement.
  const charger = where === "meta" ? "Facebook" : name;
  const can = ready[where];
  const ask = (id: AdPlaceId) => {
    setReady((r) => ({ ...r, [id]: undefined }));
    adminApi.ads("ready", { place: id }).then((answer) => setReady((r) => ({ ...r, [id]: answer })), () => setReady((r) => ({ ...r, [id]: "failed" })));
  };
  useEffect(() => { if (!ready[where]) ask(where); setRefused(null); }, [where]);

  /** Straight to the company's sign-in page: a shop connected before it could make ads there has to say yes once more. */
  const connect = async () => {
    const network = placeById(where)?.network;
    if (!network) { onChannels(where); return; }
    setStarting(true);
    try {
      const { url } = await adminApi.social("connect", { network, returnUrl: `${window.location.origin}${window.location.pathname}#channels/${where}` });
      if (!url) throw new Error("no address");
      window.location.assign(url);
    } catch (err) { setRefused({ text: plainError(err, `${name} didn't open`) }); setStarting(false); }
  };

  const site = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}`;
  const listed = useMemo(() => listedProducts(site, books, {
    productBase: productSegment(), shopName: shopNameFromSettings(settings), currency: SHOP_CURRENCY, typeCategory: (id: string) => typeById(id)?.google || "",
  }), [books, settings, site]);
  const why = useMemo(() => {
    const check = checkPlace(placeById(where)!, listed, { measured: sides });
    const inStock = new Set(listed.items.filter((i: any) => i.availability !== "out_of_stock").map((i: any) => i.groupId || i.id));
    const out = new Map<string, string>([...check.fix, ...check.left].map((r) => [r.id, r.why || `${name} can't take it`]));
    for (const r of check.ready) if (!inStock.has(r.id.slice(0, 50))) out.set(r.id, "Sold out");
    const seen = new Set([...check.ready.map((r) => r.id), ...out.keys()]);
    return (id: string) => out.get(id) || (seen.has(id) ? "" : "Not on sale");
  }, [where, listed, sides, name]);
  const onSale = useMemo(() => listed.books.filter((b: any) => b.isExample !== true && b.productType !== "giftCard"), [listed]);
  const byId = new Map(books.map((b) => [b.id, b]));
  const chosen = picks.map((id) => byId.get(id)).filter(Boolean);
  const lead = chosen[0];

  const state = can && can !== "failed" ? can : null;
  const open = state?.state === "ready";
  const currency = state?.currency || SHOP_CURRENCY;
  const today = state?.today || shopDayKey(Date.now());
  const last = run === "own" ? end || addDays(today, 13) : addDays(today, Number(run) - 1);
  const wordsMax = place.wordsMax ?? WORDS_MAX;
  const ideas = wordIdeas({ title: lead?.title, shop: shopName, count: picks.length, max: wordsMax });
  const shortest = place.minDays || 1;
  const least = state?.minDaily || 1;
  const daily = typed ?? String(Math.max(10, least));
  const each = Number(daily) || 0;
  const days = daysTo(today, last);
  const fine = each >= least && days >= shortest && days <= MAX_DAYS;
  const most = mostOf(each, days);
  const who = place.audiences.includes(audience as Audience) ? (audience as Audience) : place.audiences[0];
  /** A company knows who visited from the shop's own code there (Settings › Apps). */
  const knowsVisitors = !Object.hasOwn(AD_FIELDS, where) || !!adIdsOf(settings)[where as AdCompany];
  const country = new Intl.DisplayNames(["en"], { type: "region" }).of(SHOP_COUNTRY);

  const leave = async () => { if (!dirty || await confirm({ title: "Leave without starting it?", message: "This ad isn't saved, so you'd begin again.", confirmLabel: "Leave" })) onBack(); };
  const start = async () => {
    const cant = chosen.find((b) => why(b.id));
    const problems = {
      ...(!picks.length ? { picks: w("Pick at least one product.") } : cant ? { picks: `${name} can't show ${cant.title}. ${why(cant.id)}.` } : picks.length > place.maxProducts ? { picks: `${name} takes up to ${place.maxProducts} in one ad.` } : {}),
      ...(place.takesWords && !words.trim() ? { words: "Write a few words for it." } : place.takesWords && words.trim().length > wordsMax ? { words: `${name} takes ${wordsMax} letters at most. Make it a little shorter.` } : {}),
      ...(who === "back" && !knowsVisitors ? { who: `${charger} can't tell who visited yet. Add your ${name} code in Settings, under Apps, or pick new people.` } : {}),
      ...(each < least ? { daily: `The least ${charger} takes is ${adMoney(least, currency)} a day.` } : {}),
      ...(days < 1 ? { end: "Pick a later day." } : days < shortest ? { end: `${charger} runs an ad for at least ${shortest} days.` } : days > MAX_DAYS ? { end: `An ad can run for up to ${MAX_DAYS} days.` } : {}),
    };
    setErrors(problems);
    setRefused(null);
    if (Object.keys(problems).length) return;
    if (!(await confirm({ title: "Start this ad?", message: `${charger} can charge your card up to ${adMoney(most, currency)}, and never more. It ends by itself after ${days} ${days === 1 ? "day" : "days"}.`, confirmLabel: "Start the ad" }))) return;
    setStarting(true);
    try {
      const ask = { place: where, name: adName(chosen.map((b) => String(b.title || ""))), productIds: picks, words: place.takesWords ? words.trim() : "", audience: who, daily: each, end: last, total: most };
      const as = JSON.stringify(ask);
      if (sent.current.as && sent.current.as !== as) sent.current.adId = newAdId();
      sent.current.as = as;
      const { ad } = await adminApi.ads("start", { adId: sent.current.adId, ...ask });
      toast.success(`Your ad is on ${name}`);
      onStarted(ad!);
    } catch (err) {
      if ((err as { code?: string })?.code === "changed") sent.current = { adId: newAdId(), as: "" };
      setRefused({ text: plainError(err, "It didn't start"), link: (err as { link?: string })?.link });
      setStarting(false);
    }
  };

  return (
    <div className="es-page ad-page">
      <PageHead title="New ad" back={{ label: "Ads", onClick: () => { void leave(); } }} />
      <PageActions><PrimaryButton disabled={!open || starting} onClick={() => { void start(); }}>{starting && open ? "Starting…" : "Start the ad"}</PrimaryButton></PageActions>
      {refused && (
        <div role="alert" className="rp-alert" data-tone="danger"><span className="rp-alert-glyph" aria-hidden="true">!</span>
          <div className="rp-alert-text"><span className="rp-alert-detail">{refused.text} {refused.link && <a href={refused.link} target="_blank" rel="noopener noreferrer">Open {name}</a>}</span></div></div>
      )}
      <div className="nl-two ad-make">
        <div className="ad-form">
          <section className="nl-card" aria-labelledby="ad-where"><h2 id="ad-where">Where should it show?</h2>
            <div className="ad-where" role="radiogroup" aria-labelledby="ad-where" data-n={places.length}>{places.map((p) => (
              <button key={p.place} type="button" role="radio" aria-checked={where === p.place} disabled={starting} onClick={() => setWhere(p.place)}>
                <BrandLogo id={adLogo(p.place)} /><span>{placeById(p.place)?.name || p.name}</span>{where === p.place && <Check size={17} aria-hidden />}</button>))}</div>
            {!can ? <p className="ad-note" role="status">Asking {name} if your shop is ready…</p>
              : can === "failed" ? <div className="ad-need"><p>{name} didn't answer.</p><SecondaryButton size="sm" onClick={() => ask(where)}>Try again</SecondaryButton></div>
              : !open && <div className="ad-need"><p>{state?.words}</p>
                  {state?.state === "connect" ? <SecondaryButton size="sm" disabled={starting} onClick={() => { void connect(); }}>Connect {name}</SecondaryButton>
                    : state?.state === "products" ? <SecondaryButton size="sm" onClick={() => onChannels(where)}>Open {name} in Channels</SecondaryButton>
                    : <>{state?.link && <a className="rp-btn rp-btn-secondary" data-size="sm" href={state.link} target="_blank" rel="noopener noreferrer">Open {name} <ExternalLink size={15} aria-hidden /></a>}
                      <SecondaryButton size="sm" onClick={() => ask(where)}>Check again</SecondaryButton></>}
                </div>}
          </section>
          <section className="nl-card" aria-label="What it shows"><h2>What should it show?</h2>
            <div className="ad-picks">{chosen.map((b) => (
              <span key={b.id} data-no={why(b.id) ? "" : undefined}><Photo src={photoOf(b)} name={b.title} size={84} />
                <button type="button" aria-label={`Take out ${b.title}`} disabled={starting} onClick={() => { setPicks(picks.filter((id) => id !== b.id)); setErrors({}); }}><X size={14} aria-hidden /></button></span>))}
              <button type="button" className="ad-add" disabled={starting || !books.length} onClick={() => setPicking(true)}><Plus size={20} aria-hidden /><span>Add</span></button></div>
            {errors.picks && <p className="rp-error-text" role="alert">{errors.picks}</p>}
            {place.takesWords ? <div className="ad-words"><TextArea label="Your words" rows={2} maxLength={Math.max(wordsMax, words.length)} value={words} disabled={starting} placeholder="Small gifts, made by hand. Ready to post this week." error={errors.words}
              hint={`${words.length} of ${wordsMax}`} onChange={(e) => { setWords(e.target.value); setErrors({}); }} />
              <button type="button" className="rp-link" disabled={starting} onClick={() => { setWords(ideas[(ideas.indexOf(words) + 1) % ideas.length]); setErrors({}); }}>{ideas.includes(words) ? "Another idea" : "Give me an idea"}</button></div>
              : <p className="ad-note">{name} shows them to people in {country}{place.audiences[0] === "looking" ? " searching for things like yours" : ""}, with your own photos and prices.</p>}
          </section>
          <section className="nl-card" aria-label="Who and how much"><h2>{place.audiences.length > 1 ? "Who sees it, and how much?" : "How much?"}</h2>
            {place.audiences.length > 1 && <SelectField label="Who sees it" value={who} disabled={starting} error={errors.who} onChange={(e) => { setAudience(e.target.value as Audience); setErrors({}); }}>
              {place.audiences.map((a) => <option key={a} value={a}>{AUDIENCE_WORDS[a]}</option>)}</SelectField>}
            <div className="ad-two">
              <TextField label={`Each day, ${currency}`} type="number" inputMode="decimal" min={least} step="any" value={daily} disabled={starting} error={errors.daily} onChange={(e) => { setTyped(e.target.value); setErrors({}); }} />
              <SelectField label="How long" value={run} disabled={starting} onChange={(e) => { setRun(e.target.value); setEnd(last); setErrors({}); }}>
                {RUNS.map((r) => <option key={r.days} value={r.days}>{r.label}</option>)}<option value="own">Something else</option></SelectField>
              {run === "own" && <TextField className="ad-until" label="Last day" type="date" min={addDays(today, shortest - 1)} max={addDays(today, MAX_DAYS - 1)} value={last} disabled={starting} error={errors.end} onChange={(e) => { setEnd(e.target.value); setErrors({}); }} />}
            </div>
          </section>
        </div>
        <aside className="ad-stage" data-of={where} aria-label="How it looks and what it costs">
          <figure className="ad-look" data-shop={place.takesWords ? undefined : ""}>
            {place.takesWords && <figcaption><span className="ad-ava" aria-hidden="true">{shopName.trim().charAt(0).toUpperCase() || "S"}</span><span><b>{shopName}</b><em>Sponsored</em></span></figcaption>}
            {lead && photoOf(lead) ? <img src={photoOf(lead)} alt="" /> : <span className="ad-blank" aria-hidden="true"><BrandLogo id={adLogo(where)} size="lg" /></span>}
            {place.takesWords ? <>
              <div className="ad-buy"><span><b>{lead ? lead.title : w("Your product")}</b><em>{lead ? priceInfo(lead).text : ""}</em></span><span>Shop now</span></div>
              <p>{words.trim() || "Your words go here."}</p>
            </> : <div className="ad-shopping"><b>{lead ? lead.title : w("Your product")}</b><strong>{lead ? priceInfo(lead).text : ""}</strong><em>{shopName}</em></div>}
          </figure>
          <div className="ad-sum" aria-live="polite">{fine
            ? <><strong>{adMoney(most, currency)} at most</strong><span>{adMoney(each, currency)} a day until {dayName(last)}. {charger} charges your card, not Colophon. Pause it whenever you like.</span></>
            : <strong>Pick a day and an amount</strong>}</div>
        </aside>
      </div>
      {picking && <ProductPicker books={onSale} chosen={picks} most={place.maxProducts} notHere={why} description={w("Pick the ones to show. The first one leads.")} onClose={() => setPicking(false)}
        onAdd={(ids) => { setPicks([...picks, ...ids.filter((id) => !picks.includes(id))]); setErrors({}); setPicking(false); }} />}
      {confirmNode}
    </div>
  );
}
