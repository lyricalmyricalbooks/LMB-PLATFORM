import { useEffect, useId, useRef, useState } from "react";
import { homeCountryName } from "../../lib/shopProfile";
import { functionFetch } from "../lib/functionsBase";
import { getCopy } from "../features/site/storeCopy";
import { COUNTRIES } from "../features/site/shippingZones";
import { guessCountryName } from "../features/site/countryPicker";
import { clearCartDestination, preferredShipping, parcelSignature, readCartDestination, saveCartDestination } from "../features/site/cartDestination";
import { bestFirst } from "../features/site/FulfillmentMethodPicker";
import type { ShippingQuote } from "../features/site/shippingEngine";

const defaultCountry = () => [guessCountryName()].find(name => name && COUNTRIES.some(value => value.name === name)) || homeCountryName();

export function CartShippingPreview({ cart, design, formatPrice, onEstimate }: { cart: any[]; design: any; formatPrice: (price: number) => string; onEstimate: (price: number | null) => void }) {
  const id = useId();
  const [saved] = useState(readCartDestination);
  const [remembered, setRemembered] = useState(Boolean(saved));
  // Same first guess checkout makes (browser language), not a fixed country.
  const [country, setCountry] = useState(() => saved?.country || defaultCountry());
  const [postalCode, setPostalCode] = useState(saved?.postalCode || "");
  const [quotes, setQuotes] = useState<ShippingQuote[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error" | "digital" | "fresh">("idle");
  const [selected, setSelected] = useState("");
  const request = useRef(0);
  const signature = parcelSignature(cart);
  useEffect(() => { request.current++; setQuotes([]); setSelected(""); setStatus("idle"); onEstimate(null); return () => { request.current++; }; }, [signature, country, postalCode]);
  // The destination is handed to checkout only when the shopper asks for an estimate: a half-typed
  // postcode, or one typed against the default country, must not override checkout's own address.
  const estimate = async () => {
    const id = ++request.current;
    setStatus("loading"); onEstimate(null);
    const previous = readCartDestination();
    try {
      const response = await functionFetch("cartShippingPreview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: JSON.parse(signature), country, postalCode: postalCode.trim() }) });
      const body = await response.json();
      if (id !== request.current) return;
      if (!response.ok) throw new Error();
      const rates: ShippingQuote[] = body.digitalOnly ? [] : [...(body.quotes || [])].sort(bestFirst);
      const preferred = preferredShipping(previous, signature, { country, zip: postalCode }, rates);
      const choice = preferred === null ? rates[0] : rates.find(rate => rate.id === preferred);
      // Keep a superseded quote as a comparison only until the shopper picks a replacement.
      const sameDestination = previous?.country === country && previous.postalCode === postalCode.trim();
      if (!sameDestination || preferred === null || body.digitalOnly) saveCartDestination({ country, postalCode });
      setRemembered(true);
      setQuotes(rates);
      setStatus(body.digitalOnly ? "digital" : body.perishable ? "fresh" : "ready");
      setSelected(choice?.id || "");
      onEstimate(body.digitalOnly ? 0 : choice?.price ?? null);
    } catch { if (id === request.current) { setStatus("error"); setQuotes([]); onEstimate(null); } }
  };
  const c = (key: string) => getCopy(design, key);
  // Style › Bag › Shipping cost preview: show "Behind one link" keeps the bag calm: one line until the shopper asks.
  // A shopper who already estimated (their place is remembered) sees the form straight away.
  const behindLink = design.cartDrawerShippingPreviewLayout === "link";
  const [opened, setOpened] = useState(() => Boolean(saved?.postalCode));
  const open = !behindLink || opened;
  const countryBox = useRef<HTMLSelectElement>(null);
  const asked = useRef(false);
  useEffect(() => { if (opened && asked.current) countryBox.current?.focus(); }, [opened]);
  if (!open) return <div data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Cart shipping preview" className="fm-bag-pad fm-bag-rule border-t py-3">
    <button type="button" aria-expanded={false} aria-controls={`${id}-form`} onClick={() => { asked.current = true; setOpened(true); }} className="fm-bag-estimate-link fm-bag-meta min-h-[44px] underline underline-offset-4">{c("cartEstimateOpen")}</button>
  </div>;
  return <section id={`${id}-form`} data-studio-target="style:cartDrawer|copy:Cart" data-studio-label="Cart shipping preview" className="fm-bag-pad fm-bag-rule border-t py-5 flex flex-col gap-3">
    <h3 className="fm-bag-name">{c("cartEstimateHeading")}</h3>
    <form className="flex flex-col items-start gap-3 [&>div]:w-full" data-clarity-mask="true" onSubmit={event => { event.preventDefault(); estimate(); }}>
      <div><label className="block fm-bag-meta" htmlFor={`${id}-country`}>{c("cartEstimateCountry")}</label><select ref={countryBox} id={`${id}-country`} className="fm-bag-input w-full mt-2" value={country} onChange={event => setCountry(event.target.value)} autoComplete="country-name">{COUNTRIES.map(value => <option key={value.code} value={value.name}>{value.name}</option>)}</select></div>
      <div><label className="block fm-bag-meta" htmlFor={`${id}-postal`}>{c("cartEstimatePostal")}</label><input id={`${id}-postal`} className="fm-bag-input w-full mt-2" autoComplete="postal-code" maxLength={20} required value={postalCode} onChange={event => setPostalCode(event.target.value)} /></div>
      <div className="flex flex-wrap items-center gap-3">
      <button type="submit" className="fm-bag-upsell-btn min-h-[44px] px-4" disabled={status === "loading" || !postalCode.trim()}>{c(status === "loading" ? "cartEstimateLoading" : "cartEstimateButton")}</button>
      {(remembered || postalCode) && <button type="button" className="fm-bag-meta min-h-[44px] underline underline-offset-4" onClick={() => {
        request.current++;
        clearCartDestination();
        setRemembered(false);
        setCountry(defaultCountry());
        setPostalCode("");
        countryBox.current?.focus();
      }}>{c("cartEstimateClear")}</button>}
      </div>
    </form>
    {status === "ready" && <fieldset className="space-y-2"><legend className="fm-bag-meta">{c("cartEstimateOptions")}</legend>{quotes.length > 0 && !selected && <p role="status">{c("coDeliveryReviewEstimate")}</p>}{quotes.map(quote => <label key={quote.id} className="fm-bag-row fm-bag-meta min-h-[44px]"><span><input type="radio" name="cart-shipping-preview" checked={selected === quote.id} onChange={() => { setSelected(quote.id); saveCartDestination({ country, postalCode, rate: { id: quote.id, name: quote.name, price: quote.price, signature, deliveryDays: String(quote.deliveryDays ?? "") } }); onEstimate(quote.price); }} /> {quote.name}
        {quote.deliveryDays && <span className="block text-sm" data-delivery-estimate>{c("coEstimated").replace("{days}", String(quote.deliveryDays))}</span>}
      </span><span>{formatPrice(quote.price)}</span></label>)}{!quotes.length && <p role="status" className="fm-bag-meta">{c("cartEstimateNone")}</p>}</fieldset>}
    {status === "fresh" && <p role="status" className="fm-bag-meta">{c("coPerishableNote")}</p>}
    {status === "digital" && <p role="status" className="fm-bag-meta">{c("cartEstimateDigital")}</p>}
    {status === "error" && <p role="alert" className="fm-bag-meta fm-bag-warn">{c("cartEstimateError")}</p>}
    <p className="fm-bag-meta" style={{ textTransform: "none", letterSpacing: "0.02em" }}>{c("cartEstimateNotice")}</p>
  </section>;
}
