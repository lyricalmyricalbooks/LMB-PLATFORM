// Settings › Google › In stock near you (improvements plan, item 25): what is on the shop's shelf, sent to Google each day
// so people nearby can find it. This page saves the owner's choice (`settings/website.shelf`), publishes nothing itself
// (scripts/generate-sitemap.mjs writes the file) and asks the platform to do Google's side (google/shelf.js). While it is
// on, opening the page asks again, which picks up answers that take days: the listing's link and Google's own check.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import toast from "react-hot-toast";
import type { PickupLocation } from "../../shared/localFulfillment";
import { typeById } from "../../shared/productTypes";
import { merchantFeedItems, shelfItems, shelfSettings, type MerchantFeedItem, type ShelfSettings } from "../features/site/merchantFeed.mjs";
import { adminApi } from "./api";
import { googleConnectApi, useGoogleConnect, type ShelfStatus } from "./googleConnect";
import { MONEY_SIGN, SHOP_CURRENCY } from "./moneySign";
import { FormField, FormPage, FormSection, FormToggle } from "./riso/FormKit";
import { ErrorState, GhostButton, LoadingState, PageHead, SaveBar } from "./riso/components";
import { useShopWords } from "./shopWords";
import "./nearbyShelf.css";

/** "MOTH-PRESS-1": a short code for the shop's Maps listing; the owner can type the one the listing already has. */
export function suggestedCode(name: string): string {
  const plain = name.normalize("NFD").replace(/[^A-Za-z0-9 ]/g, "").trim().toUpperCase().split(/\s+/).filter(Boolean).slice(0, 2).join("-").slice(0, 24);
  return `${plain || "SHOP"}-1`;
}

/** The places people can walk into: pick-up spots with a street address (Settings › Shipping). */
export const counters = (settings: any): PickupLocation[] =>
  (settings?.localFulfillment?.pickupLocations ?? []).filter((l: any) => typeof l?.address?.street === "string" && l.address.street.trim());

const readsAs = (l: PickupLocation) => [l.address.street, l.address.city].map((x) => x.trim()).filter(Boolean).join(", ");

type StepState = "done" | "now" | "later";
function Step({ state, title, children }: { state: StepState; title: string; children?: ReactNode }) {
  return (
    <li className="ns-step" data-state={state}>
      <span className="ns-dot" aria-hidden="true">{state === "done" && <Check size={14} strokeWidth={3} />}</span>
      <div>
        <strong>{title}<span className="rp-sr-only">{state === "done" ? ", done" : ", not done yet"}</span></strong>
        {state !== "done" && children}
      </div>
    </li>
  );
}

function Preview({ item, shop, hours }: { item?: MerchantFeedItem; shop: string; hours: string }) {
  const amount = item ? (item.salePrice || item.price).split(" ")[0] : "24.00";
  return (
    <figure className="ns-preview">
      <div className="ns-phone" aria-hidden="true">
        <span className="ns-search">{item ? item.title.replace(/ by .*$/, "").toLowerCase() : "your product"}</span>
        <span className="ns-near">In stock nearby</span>
        <div className="ns-result">
          {item?.image ? <img src={item.image} alt="" /> : <span className="ns-photo" />}
          <div>
            <strong>{item?.title ?? "Your product"}</strong>
            <b>{MONEY_SIGN}{amount}</b>
            <span>{shop}</span>
            <em>In stock</em>
            {hours && <span className="ns-hours">{hours}</span>}
          </div>
        </div>
        <svg className="ns-map" viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice">
          <path d="M75 0v150M205 0v150M0 48h300M0 112h300M0 142 300 40" />
          <circle cx="162" cy="78" r="13" />
        </svg>
        <span className="ns-actions"><span data-main="">Directions</span><span>Call</span></span>
      </div>
      <figcaption>What a shopper nearby can see</figcaption>
    </figure>
  );
}

export function NearbyShelf({ settings, onSaved, onBack }: { settings: any; onSaved: (shelf: ShelfSettings) => void; onBack: () => void }) {
  const w = useShopWords();
  const google = useGoogleConnect();
  const shopName = settings?.info?.name || "Your shop";
  const places = counters(settings);
  const saved = useMemo<ShelfSettings>(() => {
    const kept = shelfSettings(settings?.shelf);
    return { ...kept, code: kept.code || suggestedCode(shopName) };
  }, [settings?.shelf, shopName]);
  const [draft, setDraft] = useState(saved);
  useEffect(() => setDraft(saved), [saved]);
  const [saving, setSaving] = useState(false);
  const [books, setBooks] = useState<any[] | null | "error">(null);
  const loadBooks = useCallback(() => {
    setBooks(null);
    adminApi.getAllBooks({ includePrivate: false }).then(setBooks, () => setBooks("error"));
  }, []);
  useEffect(loadBooks, [loadBooks]);

  const shoppingOn = google.status?.connected === true && !google.status.needsReconnect && (google.status.steps ?? []).some((s) => s.step === "merchantCenter" && s.state === "done");
  // Google's side while it is on: null while asking, "error" when the platform didn't answer.
  const [shelf, setShelf] = useState<ShelfStatus | null | "error">(null);
  const ask = useCallback(async (on: boolean, codeDone: boolean) => {
    setShelf(null);
    try { setShelf(await googleConnectApi.shelf(on, codeDone)); } catch { setShelf("error"); }
  }, []);
  useEffect(() => { if (shoppingOn && saved.on) void ask(true, saved.codeDone); }, [shoppingOn, saved.on, saved.codeDone, ask]);

  const items = useMemo(() => (Array.isArray(books) ? shelfItems(merchantFeedItems(window.location.origin, books, { shopName, currency: SHOP_CURRENCY, typeCategory: (id) => typeById(id)?.google || "" }).items) : []), [books, shopName]);
  const inStock = items.filter((i) => i.shelf !== "out_of_stock");

  if (google.mode === "loading" || books === null) return <><PageHead title="In stock near you" back={{ label: "Google", onClick: onBack }} /><LoadingState label="Looking at your shelf…" /></>;
  if (google.mode === "error" || books === "error") {
    return <><PageHead title="In stock near you" back={{ label: "Google", onClick: onBack }} />
      <ErrorState title="This page couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={() => { google.reload(); loadBooks(); }} /></>;
  }

  const place = places.find((p) => p.id === draft.locationId) ?? places[0];
  const hours = place?.hours?.trim() ?? "";
  const ready = shoppingOn && !!place && !!hours;
  const codeOk = shelfSettings({ on: true, code: draft.code }).on;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const live = saved.on && shelf && shelf !== "error" ? shelf : null;
  const mapsDone = live?.maps === "linked";
  const codeDone = saved.on && saved.codeDone;

  const save = async () => {
    if (!codeOk) { toast.error("Check the shop code first."); return; }
    setSaving(true);
    try {
      const next = await adminApi.setShelf({ ...draft, code: draft.code.trim(), locationId: place?.id ?? "" });
      // Google stops reading the file; the shop has stopped publishing it either way.
      if (!next.on && saved.on && shoppingOn) await googleConnectApi.shelf(false).catch((err) => console.warn("Google keeps the shelf file for now:", err));
      onSaved(next);
      toast.success(!next.on ? "Saved. Your shelf is no longer sent to Google." : saved.on ? "Saved." : "Saved. Your shelf goes to Google once a day.");
    } catch {
      toast.error("That didn't save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };
  const copyCode = async () => {
    try { await navigator.clipboard.writeText(draft.code.trim()); toast.success("Shop code copied"); }
    catch { toast.error("Couldn't copy. Select the code and copy it instead."); }
  };

  return (
    <>
      <PageHead title="In stock near you" back={{ label: "Google", onClick: onBack }} />
      <FormPage rail={<Preview item={inStock[0]} shop={shopName} hours={hours} />}>
        <FormSection title="Your shelf" description="Free. For shops people can walk into.">
          <FormToggle label="Tell Google what is on your shelf" disabled={!draft.on && !ready}
            hint={ready || draft.on ? "People searching nearby can see what you have." : "Finish the first two steps below to switch this on."}
            checked={draft.on} onChange={(on) => setDraft({ ...draft, on })} />
        </FormSection>
        <FormSection title="Your counter">
          <dl className="ns-facts">
            {places.length > 1 && (
              <div><dt><label htmlFor="ns-place">Shop</label></dt><dd>
                <select id="ns-place" className="rp-select" value={place?.id} onChange={(e) => setDraft({ ...draft, locationId: e.target.value })}>
                  {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select></dd></div>
            )}
            <div><dt>Address</dt><dd>{place ? readsAs(place) : "Not filled in"}</dd></div>
            <div><dt>Open</dt><dd>{hours || "Not filled in"}</dd></div>
            <div><dt>Stock sent</dt><dd>{items.length ? `${inStock.length} of ${items.length} ${items.length === 1 ? "item" : "items"} in stock, once a day` : "Nothing yet"}</dd></div>
          </dl>
          {items.length === 0 && <p className="rp-hint ns-note">{w("Only books whose copies you count are sent. Turn on stock counting in a book to add it.")}</p>}
          <a className="gg-link" href="#settings/shipping/local">Change address and hours</a>
        </FormSection>
        <FormSection title="Before it can show" description="Google decides when it shows, and to whom.">
          <ol className="ns-steps">
            <Step state={shoppingOn ? "done" : "now"} title="Google is connected">
              <p>{google.status?.connected ? "Google Shopping needs a look first." : "One sign-in on the Google page."} <a href="#settings/google">Open Google</a></p>
            </Step>
            <Step state={place && hours ? "done" : "now"} title="Your counter has an address and hours">
              <p>Add them where you set up pick-up. <a href="#settings/shipping/local">Open Pick-up</a></p>
            </Step>
            <Step state={mapsDone ? "done" : live ? "now" : "later"} title="Your Google Maps listing is linked">
              <p>{live?.maps === "asked" ? <>Google emailed <b>{google.status?.accountEmail}</b>. Open that email and accept.</> : "Google emails you to say yes once this is switched on."}</p>
              {live && <p className="ns-muted">No listing yet? <a href="https://business.google.com/create" target="_blank" rel="noreferrer noopener">Make one, it's free<span className="rp-sr-only"> (opens a new tab)</span></a></p>}
            </Step>
            <Step state={codeDone && !dirty ? "done" : saved.on || draft.on ? "now" : "later"} title="Your listing has your shop code">
              {(saved.on || draft.on) ? <>
                <p>In your Google Maps listing, open Advanced settings and paste this as the store code. If it already has one, type that here instead.</p>
                <div className="ns-code">
                  <FormField label="Shop code" error={codeOk ? undefined : "Letters, numbers and dashes only."}>
                    {(p) => <input {...p} className="rp-input" value={draft.code} maxLength={64} autoComplete="off" spellCheck={false} onChange={(e) => setDraft({ ...draft, code: e.target.value, codeDone: false })} />}
                  </FormField>
                  <GhostButton icon={<Copy size={15} aria-hidden />} onClick={() => void copyCode()}>Copy</GhostButton>
                  <a className="gg-link" href="https://business.google.com/locations" target="_blank" rel="noreferrer noopener">Open my listing<ExternalLink size={13} aria-hidden="true" /><span className="rp-sr-only"> (opens a new tab)</span></a>
                </div>
                <label className="ns-tick"><input type="checkbox" checked={draft.codeDone} disabled={!codeOk} onChange={(e) => setDraft({ ...draft, codeDone: e.target.checked })} /> The code is on my listing</label>
              </> : <p>You get a short code to paste in.</p>}
            </Step>
            <Step state={live?.check === "done" ? "done" : mapsDone && codeDone ? "now" : "later"} title="Google checks your shelf">
              <p>{live?.check === "checking" ? "Google is checking. It can take a few days, and they may email you."
                : live?.check === "paused" ? "Google paused its checks for about 30 days. Make sure your counts match your shelf."
                : "This starts by itself after the steps above."}</p>
            </Step>
          </ol>
          {saved.on && shoppingOn && shelf === null && <p className="ns-muted" role="status">Asking Google how it's going…</p>}
          {(shelf === "error" || live?.problem) && (
            <p className="ns-problem" role="alert">{live?.problem || "Google couldn't be reached just now. Your choice is saved."} <button type="button" onClick={() => void ask(true, saved.codeDone)}>Try again</button></p>
          )}
        </FormSection>
      </FormPage>
      <SaveBar dirty={dirty} saving={saving} onSave={() => void save()} onDiscard={() => setDraft(saved)} />
    </>
  );
}
