// Marketing › Discounts › Pick any three (improvements plan item 41): the page behind an "Any three for $60" offer. It is an
// ordinary automatic discount of type "set" (shared/pickSet.ts has the price rule), so the list, pausing and dates work as
// for any other. The shelf and the preview use the shop page's own rule for what can be picked (features/site/pickSets.ts).
import { useMemo, useState } from "react";
import { Check, Plus } from "lucide-react";
import { CardMark } from "./riso/cardMark";
import toast from "react-hot-toast";
import { SET_SIZES, canBeInSet, inSetEdition, setRange, setSize } from "../../shared/pickSet";
import { choicePhoto } from "../../shared/productOptions";
import { catalogUnitPrice } from "../CartContext";
import { setShelf } from "../features/site/pickSets";
import { smallPhotoUrl } from "../features/site/photoSources";
import { validateDiscountDraft } from "./discountValidation";
import { MONEY_SIGN } from "./moneySign";
import { FormChoice, FormField, FormRow } from "./riso/FormKit";
import { Dialog, PageActions, PageHead, PrimaryButton, SecondaryButton, useConfirm } from "./riso/components";
import { FootSum, Pan } from "./riso/popup";
import { PickedRow, ProductPicks } from "./ProductPicks";
import { useShopWords } from "./shopWords";
import { AmountInput } from "./riso/AmountInput";

const NUMBERS: Record<number, string> = { 2: "two", 3: "three", 4: "four", 5: "five" };
const money = (n: number) => `${MONEY_SIGN}${Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(2)}`;
const span = (a: number, b: number) => (a === b ? money(a) : `${money(a)} to ${money(b)}`);
const setTitle = (size: number, value: unknown) => (Number(value) > 0 ? `Any ${NUMBERS[size]} for ${money(Number(value))}` : `Any ${NUMBERS[size]}`);

/** What one costs on its own: the lowest-priced edition, the one a set can hold. */
function ownPrice(book: any): number {
  const edition = (book.variants || []).find((v: any) => v?.notMade !== true && inSetEdition(book, v.id));
  return catalogUnitPrice(book, edition);
}

function Cover({ book, width }: { book: any; width: number }) {
  const src = smallPhotoUrl(choicePhoto(book, null), width * 2);
  return src ? <img className="p3-cover" src={src} alt="" loading="lazy" /> : <span className="p3-cover is-blank" aria-hidden="true">{String(book.title || "").slice(0, 1)}</span>;
}

export function SetOfferForm({ initial, books, shopName, onClose, onSave }: {
  initial?: any; books: any[] | null; shopName?: string; onClose: () => void; onSave: (data: any) => Promise<void>;
}) {
  const w = useShopWords();
  const isEdit = !!initial?.id;
  const [size, setSizeOf] = useState<number>(initial?.type === "set" ? setSize(initial) : 3);
  const [value, setValue] = useState<string>(initial?.type === "set" && Number(initial.value) > 0 ? String(initial.value) : "");
  const [shelf, setShelfIds] = useState<string[]>(initial?.type === "set" ? initial.selectedProducts || [] : []);
  // The name follows the number and the price until the owner types one of their own.
  const [ownTitle, setOwnTitle] = useState<string | null>(initial?.type === "set" && initial.title ? initial.title : null);
  const title = ownTitle ?? setTitle(size, value);
  const [choosing, setChoosing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [ask, confirmNode] = useConfirm();
  const draft = { ...initial, type: "set", method: "automatic", code: "", title: title.trim(), buyQuantity: size, value: Number(value) || 0, appliesTo: "products", selectedProducts: shelf };
  const now = JSON.stringify([size, value, shelf, ownTitle]);
  const [start] = useState(now);

  const byId = useMemo(() => new Map((books || []).map((b) => [b.id, b])), [books]);
  const chosen = shelf.flatMap((id) => (byId.has(id) ? [byId.get(id)] : []));
  const prices = chosen.map(ownPrice);
  const range = setRange(prices, size);
  const price = Number(value) || 0;
  const shown = useMemo(() => setShelf({ selectedProducts: shelf }, books || []), [shelf, books]);
  const away = chosen.length - shown.length;
  const words = NUMBERS[size];

  const close = async () => {
    if (now !== start && !saving && !(await ask({ title: "Discard your changes?", message: "This offer isn't saved yet.", confirmLabel: "Discard" }))) return;
    onClose();
  };
  const save = async () => {
    const e = validateDiscountDraft({ usageLimit: "", minOrderAmount: "", maxDiscountAmount: "", minQuantity: "", ...Object.fromEntries(Object.entries(draft).filter(([, v]) => v != null)) }, undefined, [], undefined, String(initial?.expiryDate || ""), w);
    setErrors(e);
    if (Object.keys(e).length) { toast.error(Object.values(e)[0]); return; }
    setSaving(true);
    try { await onSave({ isActive: true, ...draft, description: initial?.description || "" }); } finally { setSaving(false); }
  };

  return (
    <>
      <PageHead title={isEdit ? initial.title || "Pick any three" : `Pick any ${words}`} description="Shoppers pick from a shelf and pay one price for the set." back={{ label: "Discounts", onClick: () => { void close(); } }} />
      <PageActions><PrimaryButton disabled={saving} onClick={() => { void save(); }}>{saving ? "Saving…" : isEdit ? "Save changes" : "Put it in the shop"}</PrimaryButton></PageActions>
      <div className="p3">
        <div className="p3-main">
          <section className="p3-card" aria-labelledby="p3-offer">
            <div className="p3-card-head"><CardMark title="The offer" /><h2 id="p3-offer">The offer</h2></div>
            <FormChoice label="How many they pick" value={String(size)} onChange={(v) => setSizeOf(Number(v))} options={SET_SIZES.map((n) => ({ value: String(n), label: String(n) }))} />
            <FormRow>
              <FormField label="Price for the set" required empty={!(price > 0)} prefix={MONEY_SIGN} error={errors.value}>
                {(a) => <AmountInput {...a} type="number" inputMode="decimal" min={0} step="0.01" value={value} placeholder="60" onChange={(e) => setValue(e.target.value)} />}
              </FormField>
              <FormField label="Name shoppers see" required empty={!title.trim()} error={errors.title}>
                {(a) => <input {...a} value={title} maxLength={60} onChange={(e) => setOwnTitle(e.target.value)} />}
              </FormField>
            </FormRow>
          </section>

          <section className="p3-card" aria-labelledby="p3-shelf">
            <div className="p3-card-top">
              <div className="p3-card-head"><CardMark title="What's on the shelf" /><h2 id="p3-shelf">What's on the shelf</h2></div>
              {shelf.length > 0 && <SecondaryButton onClick={() => setChoosing(true)}>Choose items</SecondaryButton>}
            </div>
            {!shelf.length ? (
              <button type="button" className="p3-empty" onClick={() => setChoosing(true)} disabled={books === null}>
                <Plus size={22} aria-hidden /><strong>{books === null ? "Loading your products…" : "Choose items"}</strong>
                <span>Pick {size} or more, close in price.</span>
              </button>
            ) : (
              <>
                <ul className="p3-covers">
                  {chosen.slice(0, 12).map((b) => <li key={b.id} title={b.title}><Cover book={b} width={110} /></li>)}
                  {chosen.length > 12 && <li className="p3-more">+{chosen.length - 12}</li>}
                </ul>
                <p className="p3-line">
                  {w(chosen.length === 1 ? "1 book" : `${chosen.length} books`)}{prices.length > 0 && `, ${span(Math.min(...prices), Math.max(...prices))}${chosen.length > 1 ? " each" : ""}`}.{" "}
                  {away > 0 ? `${away} can't be bought right now, so shoppers don't see ${away === 1 ? "it" : "them"}.` : "Anything sold out leaves the shelf by itself."}
                </p>
              </>
            )}
            {errors.applies && <p role="alert" className="rp-fk-hint" data-error="">{errors.applies}</p>}
          </section>

          {range && price > 0 && (
            <section className="p3-figures" aria-label="What you take">
              <div><span>You take at least</span><strong>{money(Math.min(price, range.least))}</strong></div>
              <dl>
                <div><dt>Cheapest {words}, one by one</dt><dd>{money(range.least)}</dd></div>
                <div><dt>Dearest {words}, one by one</dt><dd>{money(range.most)}</dd></div>
                <div><dt>Shoppers save</dt><dd>{range.most <= price ? "Nothing" : span(Math.max(0, range.least - price), range.most - price)}</dd></div>
              </dl>
              {range.most <= price && <p role="status">Any {words} already cost less than this. Lower the price so the set saves them something.</p>}
            </section>
          )}
        </div>

        <figure className="p3-side">
          <div className="p3-phone" aria-hidden="true">
            <div className="p3-phone-top"><b>{shopName || "Your shop"}</b><span>Bag</span></div>
            <p className="p3-phone-title">{title || "Your offer"}</p>
            <div className="p3-phone-shelf">
              {(shown.length ? shown.slice(0, 4) : [null, null, null, null]).map((s, i) => (
                <div key={s?.book.id || i} data-in={(s && i === 0) || undefined}>
                  <span className="p3-phone-photo">{s ? <Cover book={s.book} width={120} /> : <span className="p3-cover is-blank" />}{s && i === 0 && <i><Check size={14} strokeWidth={3} /></i>}</span>
                  <b>{s?.book.title || " "}</b>
                  <small>{s ? `${money(s.editions[0].price)} on its own` : " "}</small>
                  <em>{s && i === 0 ? "In your set" : "Add to set"}</em>
                </div>
              ))}
            </div>
          </div>
          <figcaption>What shoppers see</figcaption>
        </figure>
      </div>
      {choosing && <ShelfDialog books={books || []} chosen={shelf} size={size} onClose={() => setChoosing(false)} onDone={(ids) => { setShelfIds(ids); setChoosing(false); setErrors(({ applies: _gone, ...rest }) => rest); }} />}
      {confirmNode}
    </>
  );
}

function ShelfDialog({ books, chosen, size, onClose, onDone }: { books: any[]; chosen: string[]; size: number; onClose: () => void; onDone: (ids: string[]) => void }) {
  const [ids, setIds] = useState(chosen);
  const can = useMemo(() => books.filter((b) => canBeInSet(b)), [books]);
  const flip = (id: string) => setIds((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]));
  const inOrder = ids.map((id) => can.find((b) => b.id === id)).filter(Boolean);
  const prices = inOrder.map(ownPrice);
  const low = Math.min(...prices), high = Math.max(...prices);
  return (
    <Dialog open onClose={onClose} title="What's on the shelf" size="lg" unsaved={ids.join() !== chosen.join()}
      description="Pick things close in price. When something comes in several editions, the lowest-priced ones can go in a set."
      footerStart={<FootSum title={`${ids.length} chosen${ids.length < size ? `, ${size - ids.length} more to go` : ""}`}>{prices.length ? `${span(low, high)} on their own` : undefined}</FootSum>}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={() => onDone(ids)}>{ids.length ? `Use these ${ids.length}` : "Done"}</PrimaryButton></>}>
      <div className="rp-pop">
        <Pan>
          <ProductPicks books={can} tick where="on the shelf" inIt={(id) => (ids.includes(id) ? 1 : 0)} onPick={(b) => flip(b.id)} note={(b) => money(ownPrice(b))}
            onMany={(list, on) => setIds((all) => (on ? [...new Set([...all, ...list.map((b) => b.id)])] : all.filter((id) => !list.some((b) => b.id === id))))} />
        </Pan>
        {ids.length > 0 && <Pan title="On the shelf"><PickedRow books={inOrder} onTake={flip} empty="" /></Pan>}
      </div>
    </Dialog>
  );
}
