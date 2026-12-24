// Orders › New order to pay (code plan 21.2): the owner builds an order for a customer at prices they set. The server
// makes the order and its link (functions/paymentLinks.js); the order page then shows the link to copy or email.
import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { amountText, MONEY_SIGN, US_SHOP } from "./moneySign";
import { PersonFinder } from "./PersonFinder";
import { productPhoto } from "./productPhoto";
import { Photo } from "./riso/board";
import { Dialog, GhostButton, IconButton, LoadingState, PrimaryButton, SearchField, SecondaryButton, TextArea, TextField } from "./riso/components";
import { Chips, FootSum, Heads, Pan, Stepper, TwoCols } from "./riso/popup";
import { emptyLinkForm, LINK_DAYS, linkFormForAddOn, linkableBooks, linkFormFromQuote, MAX_LINE_QUANTITY, type QuoteRequest, linkFormProblems, linkRequest, linkSubtotal, shopPriceOf, withPicked, type LinkForm, type LinkRow } from "./paymentLinks";
import { useShopWords } from "./shopWords";

const cash = (n: number) => `${MONEY_SIGN}${amountText(n)}`;
/** Products shown before anything is typed. */
const FIRST = 9;

export function PaymentLinkDialog({ open, onClose, loadBooks, makeLink, onMade, start = null, addTo = null }: {
  open: boolean;
  onClose: () => void;
  /** The catalog (public fields are enough). */
  loadBooks: () => Promise<any[] | null>;
  /** Sends the request; resolves with the new order's id or throws with the owner's words. */
  makeLink: (link: ReturnType<typeof linkRequest>) => Promise<{ orderId: string }>;
  onMade: (orderId: string) => void;
  /** A bulk-price request from Messages (code plan 21.4): the form starts with its customer, product and copies. */
  start?: QuoteRequest | null;
  /** A paid order to add items to (code plan 24.6): the form starts with its customer and address, and the new order ships with it. */
  addTo?: any;
}) {
  const w = useShopWords();
  const [books, setBooks] = useState<any[] | null>(null);
  const [form, setForm] = useState<LinkForm>(() => emptyLinkForm());
  const [find, setFind] = useState("");
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [all, setAll] = useState(false);
  // A window opened again, or a request read in after it opened, starts the finder afresh.
  const [round, setRound] = useState(0);
  // The address was filled in from their last order, and nobody has changed it.
  const [sentBefore, setSentBefore] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(addTo ? linkFormForAddOn(addTo) : emptyLinkForm());
    setShown(false);
    setFailure("");
    setFind("");
    setAll(false);
    setSentBefore(false);
    setRound((n) => n + 1);
    let alive = true;
    setBooks(null);
    setCatalogFailed(false);
    loadBooks().then(list => list, () => null).then(list => {
      if (!alive) return;
      setCatalogFailed(list === null);
      const usable = linkableBooks(list || []);
      setBooks(usable);
      // The customer fields work while the catalog loads: keep anything typed there.
      if (start && list !== null) {
        const started = linkFormFromQuote(start, usable);
        setForm(f => ({ ...f, name: f.name || started.name, email: f.email || started.email, phone: f.phone || started.phone, rows: started.rows }));
        setRound((n) => n + 1);
      }
    });
    return () => { alive = false; };
  }, [open]);

  const problems = useMemo(() => linkFormProblems(form, books || []), [form, books]);
  const show = (key: string) => (shown ? problems[key] : undefined);
  const set = <K extends keyof LinkForm>(key: K, value: LinkForm[K]) => setForm(f => ({ ...f, [key]: value }));
  const setRow = (key: string, patch: Partial<LinkRow>) => setForm(f => ({ ...f, rows: f.rows.map(row => (row.key === key ? { ...row, ...patch } : row)) }));
  const byId = useMemo(() => new Map((books || []).map(book => [book.id, book])), [books]);
  const sorted = useMemo(() => [...(books || [])].sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""))), [books]);
  const typed = find.trim().toLowerCase();
  const found = typed ? sorted.filter((b) => String(b.title || "").toLowerCase().includes(typed)).slice(0, 12) : all ? sorted : sorted.slice(0, FIRST);
  const used = form.rows.filter((r) => r.bookId);
  const count = used.reduce((n, r) => n + (Number(r.quantity) || 0), 0);
  const pick = (book: any) => { setForm((f) => ({ ...f, rows: withPicked(f.rows, book) })); setFind(""); };
  const place = (key: "street" | "unit" | "city" | "state" | "zip" | "country", value: string) => { setSentBefore(false); set(key, value); };

  const submit = async () => {
    setShown(true);
    setFailure("");
    if (Object.keys(problems).length) return;
    setSaving(true);
    try {
      const made = await makeLink(linkRequest(form, addTo?.id || ""));
      onMade(made.orderId);
    } catch (err: any) {
      setFailure(String(err?.message || "We couldn't make this payment link. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="wide"
      unsaved={!!used.length || !!form.name || !!form.email}
      title={addTo ? `Add items to order ${addTo.orderId || addTo.id}` : "New order to pay"}
      description={addTo
        ? "They pay for just these items from a private link, and you pack them with the order they already paid for."
        : "Build an order at the prices you agreed. They pay by card from a private link."}
      footerStart={<FootSum title={used.length ? `${count} ${count === 1 ? "item" : "items"}, ${cash(linkSubtotal(form, books || []))} before tax` : "Nothing in this order yet"}>Tax is added as at checkout. Discount codes don't apply.</FootSum>}
      footer={
        <>
          <SecondaryButton onClick={onClose} disabled={saving}>Cancel</SecondaryButton>
          <PrimaryButton onClick={submit} busy={saving} disabled={saving || books === null || catalogFailed}>{saving ? "Making the link…" : "Make the payment link"}</PrimaryButton>
        </>
      }
    >
      <div className="rp-pop">
        {catalogFailed && <p role="alert" className="rp-error-text">{w("The catalog didn't load. Close this and try again.")}</p>}
        {start && books !== null && !catalogFailed && (
          <Heads tone="mint" title={`${start.name || "A customer"} asked for ${start.quantity} of “${start.title}”${start.edition ? ` (${start.edition})` : ""}`}>
            {used.length ? "Set the price you're offering." : w("That product wasn't found, so choose it below.")}
            {start.quantity > MAX_LINE_QUANTITY && ` One line holds up to ${MAX_LINE_QUANTITY} copies, so the quantity starts at ${MAX_LINE_QUANTITY}.`}
          </Heads>
        )}
        {failure && <p role="alert" className="rp-error-text">{failure}</p>}
        <TwoCols
          left={<>
            <Pan title={w("Products")}>
              {books === null ? <LoadingState label="Loading the catalog…" /> : !catalogFailed && <>
                <SearchField label={w("Find a product")} placeholder="Type part of the name" value={find} autoComplete="off" onChange={(e) => setFind(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (typed && found[0]) pick(found[0]); } }} />
                {found.length ? (
                  <ul className="rp-pop-picks" aria-label={typed ? "Found" : w("Products")}>
                    {found.map((b) => {
                      const inOrder = form.rows.filter((r) => r.bookId === b.id).reduce((n, r) => n + (Number(r.quantity) || 0), 0);
                      const price = shopPriceOf(b, "") ?? shopPriceOf(b, b.variants?.[0]?.id || "");
                      return (
                        <li key={b.id}><button type="button" aria-pressed={inOrder > 0} onClick={() => pick(b)} aria-label={`Add ${b.title}${inOrder ? `, ${inOrder} in this order` : ""}`}>
                          <Photo src={productPhoto(b)} name={String(b.title || "")} />
                          <span>{b.title}</span>
                          <small>{b.status !== "published" ? "Not on your site" : price != null ? cash(price) : ""}</small>
                          {inOrder > 0 && <b aria-hidden="true">{inOrder}</b>}
                        </button></li>
                      );
                    })}
                  </ul>
                ) : <p className="rp-hint">{typed ? `Nothing here matches “${find.trim()}”.` : w("There are no products to sell yet.")}</p>}
                {!typed && sorted.length > FIRST && <GhostButton size="sm" className="rp-pop-more" onClick={() => setAll((v) => !v)}>{all ? "Show fewer" : `Show all ${sorted.length}`}</GhostButton>}
              </>}
            </Pan>
            <Pan title="Customer">
              <PersonFinder key={round} value={form} needs="email" onChange={(who) => setForm((f) => ({ ...f, ...who }))}
                onPerson={(p) => {
                  if (!p?.address || addTo) return;
                  const { address } = p;
                  setForm((f) => ({ ...f, ...address, country: address.country || f.country }));
                  setSentBefore(true);
                }} />
              {(show("name") || show("email")) && <p role="alert" className="rp-error-text">{show("name") || show("email")}</p>}
            </Pan>
            <Pan title="The link">
              <Chips label="Open for" value={form.days} onChange={(days) => set("days", days)} options={LINK_DAYS.map((d) => ({ value: String(d), label: `${d} days` }))} />
              <TextArea label="Note to the customer (optional)" rows={2} maxLength={500} value={form.note} onChange={(e) => set("note", e.target.value)} hint="Shown on the page they pay from." />
            </Pan>
          </>}
          right={<>
            <Pan title="This order">
              {used.length ? (
                <ul className="rp-pop-things">
                  {used.map((row) => {
                    const book = byId.get(row.bookId);
                    const variants = Array.isArray(book?.variants) ? book.variants : [];
                    const shopPrice = shopPriceOf(book, row.variantId);
                    const name = String(book?.title || "This product");
                    const wrong = show(`row-${row.key}`);
                    return (
                      <li key={row.key}>
                        <Photo src={productPhoto(book)} name={name} size={48} />
                        <span className="rp-pop-named"><strong>{name}</strong><small>{shopPrice != null ? `${cash(shopPrice)} in your shop` : ""}</small></span>
                        <IconButton label={`Take ${name} out`} onClick={() => set("rows", form.rows.filter((r) => r.key !== row.key))}><X size={16} aria-hidden /></IconButton>
                        <div className="rp-pop-nums">
                          {variants.length > 0 && (
                            <select className="rp-select" aria-label={`Edition of ${name}`} aria-invalid={!!wrong && !row.variantId ? true : undefined} value={row.variantId} onChange={(e) => setRow(row.key, { variantId: e.target.value })}>
                              <option value="">Choose an edition</option>
                              {variants.map((v: any) => <option key={v.id} value={v.id}>{v.name || "Edition"}</option>)}
                            </select>
                          )}
                          <Stepper of={name} value={row.quantity} max={MAX_LINE_QUANTITY} onChange={(quantity) => setRow(row.key, { quantity })} />
                          <label className="rp-pop-each"><span>{MONEY_SIGN}</span>
                            <input inputMode="decimal" aria-label={`Price each, ${name}`} value={row.price} placeholder={shopPrice != null ? shopPrice.toFixed(2) : "0.00"} onChange={(e) => setRow(row.key, { price: e.target.value })} />
                            <span>each</span></label>
                        </div>
                        {wrong && <p role="alert" className="rp-error-text">{wrong}</p>}
                      </li>
                    );
                  })}
                </ul>
              ) : <p className={show("rows") ? "rp-error-text" : "rp-hint"} role={show("rows") ? "alert" : undefined}>{show("rows") || w("Tap a product to add it. Set any price you like once it's here.")}</p>}
            </Pan>
            <Pan title="Delivery">
              <Chips label="Delivery" hideLabel value={form.ship ? "ship" : "none"} onChange={(v) => set("ship", v === "ship")}
                options={[{ value: "ship", label: "Ship it" }, { value: "none", label: "Nothing to ship" }]} />
              {form.ship && <TextField label="Shipping charge" inputMode="decimal" value={form.shipping} onChange={(e) => set("shipping", e.target.value)} error={show("shipping")} hint="Enter 0 for free shipping." />}
              {sentBefore && form.ship && <Heads tone="mint" title="Same address as their last order">Check it's still right.</Heads>}
              {form.ship && <TextField label="Street address" value={form.street} onChange={(e) => place("street", e.target.value)} error={show("street")} />}
              <div className="rp-pop-pair">
                {form.ship && <TextField label="Apartment or unit (optional)" value={form.unit} onChange={(e) => place("unit", e.target.value)} />}
                {form.ship && <TextField label="City" value={form.city} onChange={(e) => place("city", e.target.value)} error={show("city")} />}
                <TextField label={US_SHOP ? "State" : "Province or state"} value={form.state} onChange={(e) => place("state", e.target.value)} error={show("state")} hint={form.ship ? undefined : "Tax follows where the customer is."} />
                {form.ship && <TextField label={US_SHOP ? "ZIP code" : "Postal code"} value={form.zip} onChange={(e) => place("zip", e.target.value)} error={show("zip")} />}
                <TextField label="Country" value={form.country} onChange={(e) => place("country", e.target.value)} error={show("country")} />
              </div>
            </Pan>
          </>} />
      </div>
    </Dialog>
  );
}
