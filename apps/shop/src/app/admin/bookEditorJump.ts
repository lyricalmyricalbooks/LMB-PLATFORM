// The editor's side list (sizes and colours plan step 11): the parts of the one-page product editor in the order an
// owner thinks, each with a tick once it's done. On a computer it sits at the top of the rail and jumps to its part; on
// a phone the parts fold instead (BookEditorParts.tsx), so the list is hidden there.

export type JumpItem = {
  id: string;
  label: string;
  /** Where it jumps: a section (`data-be-section`) or a part that may be folded (`data-part`). */
  section?: string;
  part?: string;
  /** A field to put the cursor in when there is one. */
  field?: string;
  /** Done, missing, or optional with nothing filled in (null: shown without a tick or a gap). */
  ok: boolean | null;
};

const num = (v: unknown) => Number(v) || 0;
const filled = (v: unknown) => String(v ?? "").trim().length > 0;

export function editorJumpList(form: any, opts: { giftCard?: boolean; parcel?: boolean; words?: (s: string) => string } = {}): JumpItem[] {
  const w = opts.words || ((s: string) => s);
  const photos = Array.isArray(form?.photos) ? form.photos : [];
  const variants = Array.isArray(form?.variants) ? form.variants : [];
  const options = Array.isArray(form?.options) ? form.options.filter((o: any) => o && Array.isArray(o.values) && o.values.length) : [];
  const priced = num(form?.retailPrice) > 0 || variants.some((v: any) => num(v?.price) > 0);
  const tracked = form?.trackInventory === true && form?.allowBackorder !== true;
  const inStock = num(form?.stockLevel) > 0 || variants.some((v: any) => num(v?.stockLevel ?? v?.stock) > 0);
  const weighed = filled(form?.weight) || (variants.length > 0 && variants.every((v: any) => v?.notMade === true || filled(v?.weight)));
  const list: JumpItem[] = [
    { id: "photos", label: "Photos", section: "media", ok: photos.length > 0 },
    { id: "name", label: "Name and description", field: "title", ok: filled(form?.title) && String(form?.description || "").trim().length >= 40 },
    { id: "price", label: "Price", section: "pricing", ok: opts.giftCard ? true : priced },
  ];
  if (!opts.giftCard) list.push({ id: "choices", label: w("Sizes and colours"), part: "options", section: "options", ok: options.length ? true : null });
  if (!opts.giftCard) list.push({ id: "stock", label: "Stock", section: "stock-level", ok: !tracked || inStock });
  if (!opts.giftCard && opts.parcel) list.push({ id: "shipping", label: "Shipping", part: "shipping", ok: weighed });
  list.push({ id: "where", label: "Where it shows", part: "organize", ok: Array.isArray(form?.categories) && form.categories.length > 0 });
  list.push({ id: "search", label: "Search and sharing", part: "seo", ok: filled(form?.metaDescription) });
  return list;
}
