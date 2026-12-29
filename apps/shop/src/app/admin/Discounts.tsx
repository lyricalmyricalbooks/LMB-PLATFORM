import { useAdminFeatures } from "./featuresApi";
import { priceNote, ProductPicks } from "./ProductPicks";
import { productPhoto } from "./productPhoto";
import { Photo } from "./riso/board";
import { Pan } from "./riso/popup";
import { plainError } from "./plainError";
import { NEW_DISCOUNT_KEY } from "./searchActions";
import { useState, useEffect, useMemo } from "react";
import { Clock, Link2, Palette, Plus, Tag, Trash2, Upload } from "lucide-react";
import { DiscountMoveDialog } from "./DiscountMoveDialog";
import { MoreMenu } from "./riso/calm";
import { openInDesigner } from "./studioBridge";
import { BigFigure, Bars, Board, BoardTile, FilterTabs, Meter, RankBars, TileList, TileRow, RowPic } from "./riso/board";
import { DiscountStory } from "./DiscountStory";
import { averageWithout, discountNudges, discountResults, discountWeeks } from "./discountResults";
import { getOrdersCached } from "./ordersCache";
import { discountTicket, ticketTone } from "./discountTicket";
import { shopNameFromSettings } from "../features/site/shopIdentity";
import { SetOfferForm } from "./SetOfferForm";
import "./marketing.css";
import { adminApi } from "./api";
import toast from "react-hot-toast";
import { discountCategoryChoices } from "../features/site/discountCategories";
import { discountState as state, today } from "./discountState";
import { duplicateDiscount } from "./discountPerformance";
import { validateDiscountDraft, draftFrom } from "./discountValidation";
import { describeDiscount, shopDayLabel } from "./discountDescribe";
import { FormMore, FormChoice, FormField, FormPage, FormReadOnly, FormRow, FormSection, FormToggle, StatusBar, SummaryRail, formStatus } from "./riso/FormKit";
import { copyText } from "./clipboard";
import { discountShareLink } from "../features/site/sharedDiscount";
import { MAX_BATCH, batchCodes, cleanPrefix, codesCsv, randomCode } from "./discountCodes";
import { useShopWords } from "./shopWords";
import { saveCsv } from "./xlsxWriter";
import { cleanTags, shopTags, tagKey } from "./productTags";
import {
  ActionMenu, PageActions, Checkbox, ConfirmDialog, Dialog, EmptyState, ErrorState, GhostButton, IconButton, LoadingState,
  PageHead, PrimaryButton, SecondaryButton, SectionCard, StatusBadge, TextField, useConfirm,
} from "./riso/components";
import { MONEY_SIGN } from "./moneySign";
import { useBookingsOn } from "./bookingsApi";
import { useWaysOn } from "./waysApi";
import { AmountInput } from "./riso/AmountInput";

// ─── helpers ────────────────────────────────────────────────────────────────

const TYPE_OPTIONS = [
  { id: "percentage", label: "Percentage", desc: "e.g. 20% off" },
  { id: "fixed", label: "Money off", desc: "e.g. $10 off" },
  { id: "freeship", label: "Free shipping", desc: "Waive shipping cost" },
  { id: "bogo", label: "Buy some, get some", desc: "Buy two, get one free" },
  { id: "tiered", label: "Spend more, save more", desc: "Bigger spend, bigger discount" },
  { id: "set", label: "Pick any three", desc: "One price for a set they pick" },
  { id: "gift", label: "Free gift with purchase", desc: "Adds a free book to the order", automaticOnly: true },
];


const wholeMoney = (n: number) => `${MONEY_SIGN}${Math.round(n).toLocaleString("en-US")}`;
const isAutomatic = (d: any) => d?.method === "automatic";
/** The name the owner knows a discount by: its code, or an automatic offer's title. */
const discountName = (d: any) => (isAutomatic(d) ? d.title || "Automatic offer" : d.code);

const EMPTY: any = {
  code: "", type: "percentage", value: 10, isActive: true, startDate: "", expiryDate: "", minOrderAmount: "", minQuantity: "", maxDiscountAmount: "",
  usageLimit: "", onePerCustomer: false, appliesTo: "all", selectedCategories: [], selectedProducts: [], selectedTags: [],
  allowedEmailDomains: "", allowedCustomerEmails: "", description: "", buyQuantity: 1, getQuantity: 1,
  getDiscountValue: 100, tiers: [{ minSpend: 0, value: 0, type: "percentage" }],
  method: "code", title: "", giftBookId: "", giftVariantId: "",
};

// ─── Create / edit dialog ─────────────────────────────────────────────────────


function DiscountForm({ onPickSet, initial, otherCodes = [], books, shopCategories, onClose, onSave, onSaveBatch }: { onPickSet: () => void; initial?: any; otherCodes?: string[]; books: any[] | null; shopCategories: any[] | null; onClose: () => void; onSave: (data: any) => Promise<void>; onSaveBatch: (data: any, codes: string[]) => Promise<void> }) {
  const w = useShopWords();
  const isEdit = !!initial?.id;
  const [form, setForm] = useState<any>(initial ? draftFrom(initial, EMPTY) : EMPTY);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [bookSearch, setBookSearch] = useState("");
  // Step 11, "Products with a tag": a tag nobody uses yet can be typed in ("Other").
  const [otherTag, setOtherTag] = useState("");
  // "Create several single-use codes": N codes PREFIX-XXXXXX with the same rules, one use each.
  const [batch, setBatch] = useState({ on: false, count: "10", prefix: "" });
  // Closing with typed changes asks first, so a half-made discount isn't lost to a stray Escape or click outside.
  const [startForm] = useState(() => JSON.stringify(form));
  // Simpler admin, change 8: a new discount is the code and what it takes off; the optional limits wait behind one button.
  const [rulesOpen, setRulesOpen] = useState(false);
  const [ask, confirmNode] = useConfirm();
  const close = async () => {
    const changed = JSON.stringify(form) !== startForm || batch.on;
    if (changed && !saving && !(await ask({ title: isEdit ? "Discard your changes?" : "Discard this discount?", message: isEdit ? "Your changes to this discount aren't saved yet." : "This discount hasn't been created yet.", confirmLabel: "Discard" }))) return;
    onClose();
  };
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const automatic = form.method === "automatic";
  // Discount codes on bookings: a plain % or amount off everything, shown only while the shop takes bookings.
  const bookingsOn = useBookingsOn(true);
  const eventsOn = useWaysOn(true).includes("events");
  const bookable = !automatic && (form.type === "percentage" || form.type === "fixed") && (form.appliesTo || "all") === "all";
  const giftable = (books || []).filter(b => b.productType !== "giftCard" && !(Array.isArray(b.bundleItems) && b.bundleItems.length));
  const giftBook = (books || []).find(b => b.id === form.giftBookId);
  const setMethod = (method: "code" | "automatic") => setForm((f: any) => ({
    ...f, method,
    // A free gift is automatic-only: switching back to a code picks an ordinary type.
    ...(method === "code" && f.type === "gift" ? { type: "percentage" } : {}),
  }));

  const validate = () => {
    const batching = batch.on && !isEdit && !automatic;
    const e = validateDiscountDraft(batching ? { ...form, code: randomCode(batch.prefix), usageLimit: "" } : form, undefined, otherCodes, giftBook, isEdit ? String(initial?.expiryDate || "") : "", w);
    const n = Number(batch.count);
    if (batching && !(Number.isInteger(n) && n >= 1 && n <= MAX_BATCH)) e.batch = `Choose between 1 and ${MAX_BATCH} codes.`;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) { toast.error("Fix the highlighted fields first"); return; }
    setSaving(true);
    try {
      const save = batch.on && !isEdit && !automatic
        ? (data: any) => onSaveBatch({ ...data, usageLimit: 1 }, batchCodes(batch.prefix, Number(batch.count), otherCodes))
        : onSave;
      await save({
        ...form,
        method: automatic ? "automatic" : "code",
        // Automatic offers have no code, so they can never be typed in at checkout.
        code: automatic ? "" : String(form.code || "").toUpperCase().trim(),
        title: automatic ? String(form.title || "").trim() : "",
        giftBookId: form.type === "gift" ? form.giftBookId || null : null,
        giftVariantId: form.type === "gift" ? form.giftVariantId || null : null,
        onePerCustomer: automatic ? false : !!form.onePerCustomer,
        forBookings: bookable && !!form.forBookings,
        forTickets: bookable && !!form.forTickets,
        value: form.type === "freeship" || form.type === "gift" ? 0 : Number(form.value) || 0,
        minOrderAmount: form.minOrderAmount !== "" ? Number(form.minOrderAmount) : null,
        minQuantity: form.minQuantity !== "" ? Number(form.minQuantity) : null,
        maxDiscountAmount: form.maxDiscountAmount !== "" && form.maxDiscountAmount != null && form.type !== "freeship" && form.type !== "gift" ? Number(form.maxDiscountAmount) : null,
        usageLimit: form.usageLimit !== "" ? Number(form.usageLimit) : null,
        selectedCategories: form.appliesTo === "categories" ? (form.selectedCategories || []) : [],
        selectedProducts: form.appliesTo === "products" ? (form.selectedProducts || []) : [],
        selectedTags: form.appliesTo === "tags" ? cleanTags(form.selectedTags || []) : [],
        allowedEmailDomains: automatic ? "" : form.allowedEmailDomains || "",
        allowedCustomerEmails: automatic ? "" : form.allowedCustomerEmails || "",
        buyQuantity: form.type === "bogo" ? (Number(form.buyQuantity) || 1) : null,
        getQuantity: form.type === "bogo" ? (Number(form.getQuantity) || 1) : null,
        getDiscountValue: form.type === "bogo" ? Number(form.getDiscountValue ?? 100) : null,
        tiers: form.type === "tiered" ? (form.tiers || []) : null,
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleIn = (key: "selectedCategories" | "selectedProducts" | "selectedTags", id: string) => {
    const cur: string[] = form[key] || [];
    set(key, cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]);
  };
  const setTier = (i: number, patch: any) => set("tiers", (form.tiers || []).map((t: any, idx: number) => (idx === i ? { ...t, ...patch } : t)));

  // v4 New discount page (mockup 1i): Code · What they get · Rules on the left, "What it does" in a sky rail, one
  // status bar. Real fields the mockup leaves out (automatic offers, buy X get Y, tiers, a free gift, email lists)
  // stay, in the section they belong to.
  const batching = batch.on && !isEdit && !automatic;
  const needsValue = form.type === "percentage" || form.type === "fixed";
  const missing = [
    !automatic && !batching && !String(form.code || "").trim(),
    automatic && !String(form.title || "").trim(),
    needsValue && !(Number(form.value) > 0),
    form.type === "gift" && !form.giftBookId,
  ].filter(Boolean).length;
  const dirty = JSON.stringify(form) !== startForm || batch.on;
  const status = formStatus({ missing, create: !isEdit, verb: "create", dirty });
  const primaryLabel = isEdit ? "Save changes" : automatic ? "Create offer" : batching ? `Create ${Number(batch.count) || 0} codes` : "Create discount";
  const day = today();
  const runs = !form.isActive ? "Paused" : form.startDate && form.startDate > day ? `Starts ${shopDayLabel(form.startDate, false)}`
    : form.expiryDate && form.expiryDate < day ? "Ended" : form.expiryDate ? `Until ${shopDayLabel(form.expiryDate, false)}` : "Active";
  const pageTitle = isEdit ? `Edit ${discountName(initial) || "discount"}` : "New discount";
  const pageLine = automatic ? "An offer that applies by itself when the order qualifies" : "A code shoppers type at checkout";
  const setsOff = useAdminFeatures().off.includes("pickthree");
  const typeOptions = TYPE_OPTIONS.filter(t => !(t.id === "set" && setsOff) && (!t.automaticOnly || automatic) && !(t.id === "set" && isEdit)).map(t => ({ value: t.id, label: t.label }));

  // The offer itself leads the card; its limits and dates follow on the line under it.
  const [offer, ...conditions] = w(describeDiscount(form, books || [])).split(" · ");
  return (
    <>
    <PageHead title={pageTitle} description={pageLine} back={{ label: "Discounts", onClick: () => { void close(); } }} />
    <form onSubmit={e => { e.preventDefault(); if (missing) { validate(); toast.error("Fill in the highlighted fields."); } else void handleSave(); }}>
    <FormPage rail={
      <SummaryRail art="tag" tone="sky" title="What it does" value={offer} sub={conditions.join(", ")}
        rows={[
          { label: automatic ? "Offer" : "Code", value: automatic ? (String(form.title || "").trim() || "No name yet") : batching ? `${Number(batch.count) || 0} single-use codes` : (String(form.code || "").trim().toUpperCase() || "Not typed yet") },
          { label: "Status", value: runs },
        ]} />
    }>
      <FormSection title="What they get" description="Pick the kind, then the amount.">
        <FormChoice label="Type" value={form.type} onChange={v => (v === "set" ? onPickSet() : set("type", v))} options={typeOptions} />
        {needsValue && (
          <FormField label={form.type === "percentage" ? "Percent" : "Amount"} required empty={!(Number(form.value) > 0)} error={errors.value}
            prefix={form.type === "fixed" ? MONEY_SIGN : undefined} suffix={form.type === "percentage" ? "%" : undefined}>
            {a => <AmountInput {...a} type="number" inputMode="decimal" min={0} max={form.type === "percentage" ? 100 : undefined} value={form.value} onChange={e => set("value", e.target.value)} />}
          </FormField>
        )}
        {form.type === "freeship" && <FormReadOnly label="Amount" value="Postage is free" />}
        {form.type === "bogo" && (
          <>
            <FormRow>
              <FormField label="Buy">{a => <input {...a} type="number" min={1} value={form.buyQuantity ?? 1} onChange={e => set("buyQuantity", parseInt(e.target.value) || 1)} />}</FormField>
              <FormField label="Get">{a => <input {...a} type="number" min={1} value={form.getQuantity ?? 1} onChange={e => set("getQuantity", parseInt(e.target.value) || 1)} />}</FormField>
              <FormField label="Off the items they get" suffix="%">{a => <input {...a} type="number" min={0} max={100} value={form.getDiscountValue ?? 100} onChange={e => set("getDiscountValue", parseInt(e.target.value) || 0)} />}</FormField>
            </FormRow>
            {errors.bogo && <p role="alert" className="rp-fk-hint" data-error="">{errors.bogo}</p>}
          </>
        )}
        {form.type === "tiered" && (
          <>
            {(form.tiers || []).map((tier: any, i: number) => (
              <div key={i} className="rp-fk-row" style={{ alignItems: "flex-end" }}>
                <FormField label={`Tier ${i + 1}: spend at least`} prefix={MONEY_SIGN}>{a => <AmountInput {...a} type="number" min={0} value={tier.minSpend} onChange={e => setTier(i, { minSpend: parseFloat(e.target.value) || 0 })} />}</FormField>
                <FormField label="Discount">{a => <AmountInput {...a} type="number" min={0} value={tier.value} onChange={e => setTier(i, { value: parseFloat(e.target.value) || 0 })} />}</FormField>
                <FormField label="As">{a => <select {...a} value={tier.type} onChange={e => setTier(i, { type: e.target.value })}><option value="percentage">Percent (%)</option><option value="fixed">Amount ({MONEY_SIGN})</option></select>}</FormField>
                {(form.tiers || []).length > 1 && <span style={{ flex: "0 0 auto", marginBottom: 2 }}><IconButton tone="danger" label={`Remove tier ${i + 1}`} onClick={() => set("tiers", form.tiers.filter((_: any, x: number) => x !== i))}><Trash2 size={16} aria-hidden /></IconButton></span>}
              </div>
            ))}
            {(form.tiers || []).length < 3 && <button type="button" className="rp-fk-pill" style={{ alignSelf: "flex-start" }} onClick={() => set("tiers", [...(form.tiers || []), { minSpend: 0, value: 0, type: "percentage" }])}><Plus size={14} aria-hidden /> Add a tier</button>}
            {errors.tiers && <p role="alert" className="rp-fk-hint" data-error="">{errors.tiers}</p>}
          </>
        )}
        {form.type === "gift" && (books === null ? <p className="rp-fk-hint">Loading catalog…</p> : (
          <>
            <div className="rp-pop"><Pan title={w("Book to give away")}>
              {giftBook ? <div className="rp-pop-person"><Photo src={productPhoto(giftBook)} name={String(giftBook.title || "")} size={52} /><div><strong>{giftBook.title}</strong><span>{priceNote(giftBook)}</span></div>
                <GhostButton size="sm" onClick={() => setForm((f: any) => ({ ...f, giftBookId: "", giftVariantId: "" }))}>Change</GhostButton></div>
                : <ProductPicks books={giftable} tick where="picked" inIt={() => 0} onPick={(b) => setForm((f: any) => ({ ...f, giftBookId: b.id, giftVariantId: "" }))}
                  note={(b) => <>{priceNote(b)}{b.status !== "published" && <em>Not published</em>}</>} />}
              {errors.gift && !form.giftBookId ? <p role="alert" className="rp-error-text">{errors.gift}</p> : <p className="rp-hint">{w("Added free when the order qualifies. It uses the book's stock.")}</p>}
            </Pan></div>
            {giftBook && (giftBook.variants || []).length > 0 && (
              <FormField label="Edition" error={errors.gift && form.giftBookId ? errors.gift : undefined}>
                {a => <select {...a} value={form.giftVariantId || ""} onChange={e => set("giftVariantId", e.target.value)}>
                  <option value="">Choose an edition</option>
                  {(giftBook.variants || []).map((v: any) => <option key={v.id} value={v.id}>{v.name || "Edition"}</option>)}
                </select>}
              </FormField>
            )}
            {errors.gift && form.giftBookId && !(giftBook && (giftBook.variants || []).length) && <p role="alert" className="rp-fk-hint" data-error="">{errors.gift}</p>}
            {giftBook && giftBook.status !== "published" && <p className="rp-fk-hint" role="status">{w("This book isn't published, so shoppers won't get it until it is.")}</p>}
          </>
        ))}
        <FormChoice label="Applies to" value={form.appliesTo} onChange={v => set("appliesTo", v)}
          options={[{ value: "all", label: "Everything" }, { value: "products", label: w("Selected books") }, { value: "categories", label: "Categories" }, { value: "tags", label: w("Books with a tag") }]} />
        {errors.applies && <p role="alert" className="rp-fk-hint" data-error="">{errors.applies}</p>}
        {form.appliesTo === "categories" && (
          <div style={{ display: "grid", gap: 4, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
            {shopCategories === null ? <p className="rp-fk-hint">Loading shop categories…</p>
              : discountCategoryChoices(shopCategories, form.selectedCategories || []).map(cat => (
                <Checkbox key={cat.name} checked={(form.selectedCategories || []).includes(cat.name)} onChange={() => toggleIn("selectedCategories", cat.name)}
                  label={cat.parent ? `${cat.parent} › ${cat.name}` : cat.missing ? `${cat.name} (no longer a shop category)` : cat.renamedTo ? `${cat.name} (old name of ${cat.renamedTo})` : cat.name} />
              ))}
            {shopCategories !== null && <p className="rp-fk-hint" style={{ gridColumn: "1 / -1", margin: "4px 0 0" }}>{w("Categories come from the designer › Menus › Shop categories. A parent category also covers its sub-categories’ books, just like the shop’s category pages.")}</p>}
          </div>
        )}
        {form.appliesTo === "tags" && (() => {
          const chosen: string[] = form.selectedTags || [];
          const used = shopTags(books || []);
          const extra = chosen.filter((t) => !used.some((u) => tagKey(u.tag) === tagKey(t)));
          const isOn = (t: string) => chosen.some((c) => tagKey(c) === tagKey(t));
          const flip = (t: string) => set("selectedTags", isOn(t) ? chosen.filter((c) => tagKey(c) !== tagKey(t)) : cleanTags([...chosen, t]));
          const addOther = () => { if (otherTag.trim()) { set("selectedTags", cleanTags([...chosen, otherTag])); setOtherTag(""); } };
          return (
            <>
              {books === null ? <p className="rp-fk-hint">Loading your tags…</p> : (
                <div style={{ display: "grid", gap: 4, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
                  {used.map((t) => <Checkbox key={t.tag} label={`${t.tag} (${t.count})`} checked={isOn(t.tag)} onChange={() => flip(t.tag)} />)}
                  {extra.map((t) => <Checkbox key={t} label={w(`${t} (no book has it yet)`)} checked onChange={() => flip(t)} />)}
                  {!used.length && !extra.length && <p className="rp-fk-hint" style={{ gridColumn: "1 / -1", margin: 0 }}>{w("None of your books has a tag yet. Type one below, then add it to books from Products.")}</p>}
                </div>
              )}
              <FormField label="Other tag" hint={w("A tag you'll add to books later. Shoppers never see tags.")}>
                {a => <input {...a} value={otherTag} maxLength={40} placeholder="back to school" onChange={e => setOtherTag(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addOther(); } }} onBlur={addOther} />}
              </FormField>
            </>
          );
        })()}
        {form.appliesTo === "products" && (() => {
          const chosen: string[] = form.selectedProducts || [];
          const q = bookSearch.trim().toLowerCase();
          const shown = (books || []).filter(b => !q || `${b.title || ""} ${b.isbn || ""}`.toLowerCase().includes(q));
          return (
            <>
              <FormField label={w("Find books")} hint={`${chosen.length} selected`}>
                {a => <input {...a} type="search" placeholder={w("Search by title or ISBN…")} value={bookSearch} onChange={e => setBookSearch(e.target.value)} />}
              </FormField>
              <div className="rp-fk-picklist">
                {books === null ? <p className="rp-fk-hint">Loading catalog…</p>
                  : books.length === 0 ? <p className="rp-fk-hint">{w("No books in the catalog yet.")}</p>
                  : shown.length === 0 ? <p className="rp-fk-hint">{w("No books match “")}{bookSearch}”.</p>
                  : shown.map(b => <Checkbox key={b.id} label={b.title} checked={chosen.includes(b.id)} onChange={() => toggleIn("selectedProducts", b.id)} />)}
              </div>
            </>
          );
        })()}
      </FormSection>

      <FormSection title={automatic ? "Offer" : "Code"} description={automatic ? "What shoppers see in the bag." : "What shoppers type."}>
        <FormChoice label="How shoppers get it" value={form.method} onChange={v => setMethod(v as "code" | "automatic")}
          options={[{ value: "code", label: "Discount code" }, { value: "automatic", label: "Automatic (no code)" }]} />
        <p className="rp-fk-hint" style={{ margin: "-8px 0 0" }}>One discount per order: a typed code replaces automatic offers.</p>
        {automatic ? (
          <FormField label="Title shown to shoppers" required empty={!String(form.title || "").trim()} error={errors.title} hint="Shown in the bag and at checkout next to the saving.">
            {a => <input {...a} value={form.title || ""} maxLength={60} onChange={e => set("title", e.target.value)} placeholder="e.g. Spring sale" />}
          </FormField>
        ) : batching ? (
          <FormRow>
            <FormField label="How many codes" required empty={!batch.count} error={errors.batch} hint={`Up to ${MAX_BATCH}. Each works once.`}>
              {a => <input {...a} type="number" min={1} max={MAX_BATCH} step={1} value={batch.count} onChange={e => setBatch(b => ({ ...b, count: e.target.value }))} />}
            </FormField>
            <FormField label="Code prefix" hint={`Codes look like ${cleanPrefix(batch.prefix) ? `${cleanPrefix(batch.prefix)}-XXXXXX` : "XXXXXXXX"}. A spreadsheet of them downloads.`}>
              {a => <input {...a} value={batch.prefix} maxLength={20} onChange={e => setBatch(b => ({ ...b, prefix: e.target.value.toUpperCase() }))} placeholder="e.g. FAIR" style={{ fontFamily: "var(--rp-font-mono)" }} />}
            </FormField>
          </FormRow>
        ) : (
          <div className="rp-fk-row" style={{ alignItems: "flex-end" }}>
            <FormField label="Code" required empty={!String(form.code || "").trim()} error={errors.code} hint="Capitals or not, it works the same.">
              {a => <input {...a} value={form.code} onChange={e => set("code", e.target.value.toUpperCase())} placeholder="AUTUMN10" data-autofocus
                style={{ fontFamily: "var(--rp-font-mono)", textTransform: "uppercase" }} />}
            </FormField>
            <button type="button" className="rp-fk-pill" style={{ flex: "0 0 auto", marginBottom: 22 }} onClick={() => set("code", randomCode())}>Generate</button>
          </div>
        )}
        <FormMore label={automatic || isEdit ? "Add a note to yourself" : "Make several codes, or add a note"} openWhen={!!form.description || batch.on}>
          {!automatic && !isEdit && <FormToggle label="Several single-use codes" hint="Same rules, one use each. Good for a fair or a mailing." checked={batch.on} onChange={v => setBatch(b => ({ ...b, on: v }))} />}
          <FormField label="A note to yourself" hint="Only you and your team see this.">
            {a => <input {...a} value={form.description || ""} onChange={e => set("description", e.target.value)} placeholder="e.g. Autumn sale 2026" />}
          </FormField>
        </FormMore>
      </FormSection>

      {!isEdit && !rulesOpen && !["minOrderAmount", "expiryDate", "minQuantity", "maxDiscountAmount", "usageLimit"].some(k => errors[k]) ? (
      <FormSection title="Rules" description="Optional limits.">
        <button type="button" className="rp-fk-pill" style={{ alignSelf: "flex-start" }} onClick={() => setRulesOpen(true)}>Add dates, a minimum spend or a use limit</button>
        <p className="rp-fk-hint" style={{ margin: 0 }}>Without any, it works on every order until you turn it off.</p>
      </FormSection>
      ) : (
      <FormSection title="Rules" description="Optional limits.">
        <FormRow>
          <FormField label="Minimum spend" prefix={MONEY_SIGN} error={errors.minOrderAmount} hint="Leave empty for none.">
            {a => <AmountInput {...a} type="number" min={0} value={form.minOrderAmount} onChange={e => set("minOrderAmount", e.target.value)} />}
          </FormField>
          <FormField label="Starts" hint={automatic ? "The offer stays off until this day." : "The code stays off until this day."}>
            {a => <input {...a} type="date" value={form.startDate || ""} onChange={e => set("startDate", e.target.value)} />}
          </FormField>
          <FormField label="Ends" error={errors.expiryDate} hint="The last day it works.">
            {a => <input {...a} type="date" min={isEdit && initial?.expiryDate ? undefined : day} value={form.expiryDate || ""} onChange={e => set("expiryDate", e.target.value)} />}
          </FormField>
        </FormRow>
        <FormRow>
          <FormField label="Minimum items" error={errors.minQuantity} hint="Leave empty for none.">
            {a => <input {...a} type="number" min={0} step={1} value={form.minQuantity} onChange={e => set("minQuantity", e.target.value)} />}
          </FormField>
          {form.type !== "freeship" && form.type !== "gift" && <FormField label="Most it takes off" prefix={MONEY_SIGN} error={errors.maxDiscountAmount} hint="Per order, e.g. 20% off up to $15.">
            {a => <AmountInput {...a} type="number" min={0} value={form.maxDiscountAmount ?? ""} onChange={e => set("maxDiscountAmount", e.target.value)} placeholder="No cap" />}
          </FormField>}
          {!batching && <FormField label="Limit total uses" suffix="orders" error={errors.usageLimit} hint="Stops working after this many orders.">
            {a => <input {...a} type="number" min={1} step={1} value={form.usageLimit} onChange={e => set("usageLimit", e.target.value)} placeholder="No limit" />}
          </FormField>}
        </FormRow>
        {!automatic && <FormToggle label="One use per customer" hint="Checked by email address." checked={!!form.onePerCustomer} onChange={v => set("onePerCustomer", v)} />}
        {bookingsOn && bookable && <FormToggle label="Works on bookings too" hint="Customers can type it on your booking page." checked={!!form.forBookings} onChange={v => set("forBookings", v)} />}
        {eventsOn && bookable && <FormToggle label="Works on event tickets too" hint="Customers can type it when they get tickets on your Events page." checked={!!form.forTickets} onChange={v => set("forTickets", v)} />}
        <FormToggle label={automatic ? "Offer is on" : "Code is on"} hint="Turn off to pause it without deleting it." checked={!!form.isActive} onChange={v => set("isActive", v)} />
        {!automatic && <FormRow>
          <FormField label="Only these email endings" hint="Comma separated, e.g. .edu. Empty means everyone.">
            {a => <textarea {...a} rows={2} value={form.allowedEmailDomains || ""} onChange={e => set("allowedEmailDomains", e.target.value)} placeholder="e.g. .edu, student.ca" />}
          </FormField>
          <FormField label="Only these customers" hint="Comma separated email addresses.">
            {a => <textarea {...a} rows={2} value={form.allowedCustomerEmails || ""} onChange={e => set("allowedCustomerEmails", e.target.value)} placeholder="e.g. friend@example.com" />}
          </FormField>
        </FormRow>}
      </FormSection>
      )}
    </FormPage>
    <StatusBar status={status} primaryLabel={primaryLabel} busy={saving} blocked={missing > 0}
      onBlocked={() => { validate(); toast.error("Fill in the highlighted fields."); }}
      onPrimary={() => { void handleSave(); }} onCancel={() => { void close(); }} cancelLabel={isEdit ? "Discard" : "Cancel"} />
    </form>
    {confirmNode}
    </>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

const shareLinkFor = (code: string) => discountShareLink(code, window.location.origin, import.meta.env.BASE_URL);

// The link a shopper opens to get the code filled in at checkout (sharedDiscount.ts). Checkout checks
// it with the server like a typed code, so a paused, expired or used-up code is simply refused there.
function ShareDiscountDialog({ code, discount, onClose }: { code: string; discount?: any; onClose: () => void }) {
  const link = shareLinkFor(code);
  const s = discount ? state(discount) : null;
  return (
    <Dialog open onClose={onClose} title={`Share ${code}`}
      description="Send this link by email, in a newsletter or on social media. Anyone who opens it gets the code filled in at checkout."
      footer={<>
        <SecondaryButton onClick={() => { void copyText(code); }}>Copy code</SecondaryButton>
        <PrimaryButton icon={<Link2 size={16} aria-hidden />} onClick={() => { void copyText(link, "Share link"); }}>Copy link</PrimaryButton>
      </>}>
      <div className="rp-stack">
        <TextField label="Share link" value={link} readOnly onFocus={e => e.currentTarget.select()} />
        {s && s.key !== "active" && (
          <p className="rp-hint" role="status" style={{ margin: 0 }}>
            <StatusBadge tone={s.tone}>{s.label}</StatusBadge>{" "}
            {s.key === "scheduled" ? "The link works from the code's start date. Before then checkout says the code isn't valid yet."
              : "Checkout won't accept this code right now, so the link won't take anything off until you activate or edit the code."}
          </p>
        )}
        <p className="rp-hint" style={{ margin: 0 }}>The link opens the shop's home page. The code is applied when the shopper reaches checkout, and checkout still checks every rule you set (dates, minimum spend, usage limits).</p>
      </div>
    </Dialog>
  );
}

export function Discounts() {
  const w = useShopWords();
  const [discounts, setDiscounts] = useState<any[]>([]);
  // Bring codes over from the old shop (plan 23.30).
  const [moving, setMoving] = useState(false);
  const bringButton = <SecondaryButton icon={<Upload size={16} aria-hidden />} onClick={() => setMoving(true)}>Bring codes over</SecondaryButton>;
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  // "Any three for $60" has its own page (SetOfferForm.tsx).
  const [newSet, setNewSet] = useState(false);
  const [shopName, setShopName] = useState("");
  // "make a discount" typed in the admin search opens the new discount page straight away (simpler admin, change 10).
  useEffect(() => {
    try { if (sessionStorage.getItem(NEW_DISCOUNT_KEY)) { sessionStorage.removeItem(NEW_DISCOUNT_KEY); setEditing(null); setFormOpen(true); } } catch { /* the list shows */ }
  }, []);
  const [deleting, setDeleting] = useState<any | null>(null);
  const [books, setBooks] = useState<any[] | null>(null);
  const [shopCategories, setShopCategories] = useState<any[] | null>(null);
  // The code just created: its share link opens straight away so it can be sent by email etc.
  const [sharing, setSharing] = useState<string | null>(null);
  // What each discount brought in, from the orders the admin already shares. Without them the page is as before.
  const [orders, setOrders] = useState<any[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => { let on = true; getOrdersCached().then((o) => on && setOrders(o), () => {}); return () => { on = false; }; }, []);

  useEffect(() => { load(); }, []);
  // The whole catalog (drafts too) for the book pickers and free-gift names. Best-effort.
  useEffect(() => { adminApi.getAllBooks().then(setBooks).catch(() => setBooks([])); }, []);
  // The published shop categories (Studio › Menus › Shop categories), the names checkout matches.
  useEffect(() => { adminApi.getPublicSettings().then((st: any) => { setShopCategories(Array.isArray(st?.design?.categories) ? st.design.categories : []); setShopName(shopNameFromSettings(st)); }).catch(() => setShopCategories([])); }, []);

  async function load() {
    setLoading(true); setFailed(false);
    try { setDiscounts(await adminApi.getDiscounts()); } catch { setFailed(true); toast.error("Failed to load discounts"); } finally { setLoading(false); }
  }

  const handleSave = async (data: any) => {
    try {
      if (data.id) { await adminApi.updateDiscount(data.id, data); toast.success("Discount updated"); }
      else {
        await adminApi.saveDiscount(data);
        toast.success(data.type === "set" ? "It's in the shop" : isAutomatic(data) ? "Automatic offer created" : "Discount code created");
        if (!isAutomatic(data) && data.code) setSharing(String(data.code).toUpperCase());
      }
      setFormOpen(false); setNewSet(false); setEditing(null); load();
    } catch (err: any) {
      toast.error(plainError(err, "Save failed"));
    }
  };

  // Single-use batch: one createDiscount per code; reports what worked and downloads those codes.
  const handleSaveBatch = async (data: any, codes: string[]) => {
    const results = await Promise.allSettled(codes.map(code => adminApi.saveDiscount({ ...data, code })));
    const created = codes.filter((_, i) => results[i].status === "fulfilled");
    const failed = codes.length - created.length;
    if (created.length) {
      try {
        saveCsv(`discount-codes-${today()}.csv`, codesCsv(created, describeDiscount(data, books || [])));
      } catch { /* the codes are still in the list */ }
    }
    if (!failed) toast.success(`${created.length} single-use codes created`);
    else if (created.length) toast.error(`${created.length} codes created; ${failed} failed. Create the rest again.`);
    else toast.error(plainError((results.find(r => r.status === "rejected") as PromiseRejectedResult | undefined)?.reason, "No codes could be created"));
    // Nothing created: keep the dialog (and what was typed) as it is for another try.
    if (created.length) { setFormOpen(false); setEditing(null); load(); }
  };

  const handleDelete = async (d: any) => {
    try { await adminApi.deleteDiscount(d.id); toast.success("Discount deleted"); load(); } catch { toast.error("Delete failed"); }
  };

  const handleToggle = async (d: any) => {
    try { await adminApi.updateDiscount(d.id, { isActive: !d.isActive }); toast.success(`${isAutomatic(d) ? "Offer" : "Code"} ${d.isActive ? "paused" : "activated"}`); load(); } catch { toast.error("Toggle failed"); }
  };

  // The mockup's order: live offers first, then scheduled, paused, used up and ended; by name within each.
  const rows = useMemo(() => {
    const rank = { active: 0, scheduled: 1, paused: 2, exhausted: 3, expired: 4 } as const;
    return [...discounts].sort((a, b) => rank[state(a).key] - rank[state(b).key] || String(discountName(a) || "").localeCompare(String(discountName(b) || "")));
  }, [discounts]);

  // Live, scheduled, paused, ended: the tabs above the tickets.
  const [show, setShow] = useState<"all" | "active" | "scheduled" | "paused" | "ended">("all");
  const kindOf = (d: any) => { const k = state(d).key; return k === "expired" || k === "exhausted" ? "ended" : k; };
  const countOf = (k: string) => discounts.filter((d) => kindOf(d) === k).length;
  const shownRows = show === "all" ? rows : rows.filter((d) => kindOf(d) === show);

  const results = useMemo(() => (orders ? discountResults(discounts, orders) : null), [discounts, orders]);
  const weeks = useMemo(() => (orders ? discountWeeks(orders, wholeMoney) : null), [orders]);
  const nudges = useMemo(() => discountNudges(discounts), [discounts]);
  const best = useMemo(() => discounts.map((d) => ({ d, revenue: results?.get(d.id)?.revenue || 0 })).filter((x) => x.revenue > 0).sort((a, b) => b.revenue - a.revenue).slice(0, 4), [discounts, results]);
  const byId = (id: string | null) => discounts.find((d) => d.id === id);
  const opened = byId(openId);
  const keep = async (d: any, patch: Record<string, unknown>, done: string) => {
    try { await adminApi.updateDiscount(d.id, patch); setDiscounts((list) => list.map((x) => (x.id === d.id ? { ...x, ...patch } : x))); toast.success(done); }
    catch (err: any) { toast.error(plainError(err, "It couldn't be changed")); }
  };

  const edit = (d: any) => { setOpenId(null); setEditing(d); setFormOpen(true); };
  const choicesOf = (d: any) => [
      { label: d.isActive ? "Pause" : "Activate", onSelect: () => handleToggle(d) },
      { label: "Duplicate", onSelect: () => { setOpenId(null); setEditing(duplicateDiscount(d, discounts.filter(x => !isAutomatic(x)).map(x => x.code))); setFormOpen(true); } },
      ...(isAutomatic(d) ? [] : [
        { label: "Share link", onSelect: () => setSharing(d.code) },
        { label: "Copy code", onSelect: () => { void copyText(d.code); } },
      ]),
      { label: "Delete", tone: "danger" as const, onSelect: () => { setOpenId(null); setDeleting(d); } },
  ];
  const actionsOf = (d: any) => <ActionMenu label={`Actions for ${discountName(d)}`} actions={[{ label: "Edit", onSelect: () => edit(d) }, ...choicesOf(d)]} />;

  if (loading) return <LoadingState label="Loading discounts…" />;
  if (failed) return <ErrorState description="Discount codes could not be loaded." onRetry={load} />;
  // v4: New discount and editing one are their own page (Back returns to the list).
  const closeForm = () => { setFormOpen(false); setNewSet(false); setEditing(null); };
  if (newSet || (formOpen && editing?.type === "set")) return <SetOfferForm initial={editing} books={books} shopName={shopName} onClose={closeForm} onSave={handleSave} />;
  if (formOpen) return <DiscountForm onPickSet={() => { setEditing(null); setNewSet(true); }} initial={editing} books={books} shopCategories={shopCategories} otherCodes={discounts.filter(d => d.id !== editing?.id && !isAutomatic(d)).map(d => d.code)} onClose={() => { setFormOpen(false); setEditing(null); }} onSave={handleSave} onSaveBatch={handleSaveBatch} />;

  return (
    <div className="rp-stack">
      <PageActions>
        <MoreMenu actions={[
          ...(discounts.length > 0 ? [
            { label: "New “Pick any three” offer", onSelect: () => { setEditing(null); setNewSet(true); } },
            { label: "Bring codes over", onSelect: () => setMoving(true) },
          ] : []),
          { label: "Design Pick a set page", icon: <Palette size={16} aria-hidden />, onSelect: () => openInDesigner({ templateId: "setsPage", leftTab: "sections" }) },
        ]} />
        {discounts.length > 0 && <PrimaryButton onClick={() => { setEditing(null); setFormOpen(true); }}>New discount</PrimaryButton>}
      </PageActions>

      {discounts.length === 0 ? (
        <SectionCard>
          <EmptyState sketch="rows" icon="🏷️" title="No discounts yet" description="Create a code shoppers type at checkout, or an offer that applies on its own."
            action={<div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
              <PrimaryButton icon={<Plus size={16} aria-hidden />} onClick={() => { setEditing(null); setFormOpen(true); }}>New discount</PrimaryButton>
              {bringButton}
            </div>} />
        </SectionCard>
      ) : (
        <>
        {weeks && best.length > 0 && (
          <Board label="What your discounts bring in">
            <BoardTile title="Sales with a discount" tone="mint" aside="Last 12 weeks">
              <BigFigure text={wholeMoney(weeks.revenue)} />
              <p className="rp-btile-line">{weeks.orders} {weeks.orders === 1 ? "order" : "orders"}, {wholeMoney(weeks.given)} taken off</p>
              <Bars bars={weeks.bars} label="Sales with a discount each week" ends />
            </BoardTile>
            {nudges.length ? (
              <BoardTile title="Worth a look" tone="apricot" phone>
                <TileList label="Discounts worth a look">{nudges.slice(0, 3).map((n) => { const d = byId(n.id); return <TileRow key={n.id} media={<RowPic icon={n.why === "ending" ? Clock : Tag} />} name={discountName(d)} note={n.note} onOpen={() => setOpenId(n.id)} />; })}</TileList>
              </BoardTile>
            ) : <BoardTile title="Worth a look" tone="lilac" art="tag"><p className="rp-btile-line">Nothing is about to end or run out.</p></BoardTile>}
            <BoardTile title="What brings in the most">
              <RankBars label="Sales by discount" rows={best.map(({ d, revenue }) => ({ key: d.id, name: discountName(d), value: revenue, text: wholeMoney(revenue) }))} />
            </BoardTile>
          </Board>
        )}
        <div className="rp-ftabs-bar">
          <FilterTabs label="Which discounts" value={show} onChange={setShow} tabs={[
            { id: "all", label: "All", count: discounts.length },
            { id: "active", label: "Live", count: countOf("active") },
            { id: "scheduled", label: "Scheduled", count: countOf("scheduled") },
            { id: "paused", label: "Paused", count: countOf("paused") },
            { id: "ended", label: "Ended", count: countOf("ended") },
          ]} />
        </div>
        {shownRows.length === 0 ? <SectionCard><EmptyState icon="🏷️" title="None like that" description="Pick another filter to see your other discounts." /></SectionCard> :
        <ul className="dt-list" aria-label="Discounts">
          {shownRows.map(d => {
            const t = discountTicket(d, books || []);
            const auto = isAutomatic(d);
            return (
              <li key={d.id} className="dt" data-tone={t.live ? ticketTone(d.type) : undefined} onClick={() => setOpenId(d.id)}>
                <div className="dt-main">
                  <h2 className="dt-offer">{t.offer}</h2>
                  <p className="dt-who">{w(t.who)}{auto && t.live ? ", applies by itself" : ""}</p>
                  <button type="button" className={auto ? "dt-name" : "dt-name is-code"} aria-label={`Open ${discountName(d)}`} onClick={(e) => { e.stopPropagation(); setOpenId(d.id); }}>{discountName(d)}</button>
                  {results?.get(d.id)?.revenue ? <span className="dt-made">{wholeMoney(results.get(d.id)!.revenue)} brought in</span> : null}
                </div>
                <div className="dt-stub">
                  <div className="dt-top"><strong className="dt-used">{t.used.toLocaleString("en-US")}</strong><span onClick={(e) => e.stopPropagation()}>{actionsOf(d)}</span></div>
                  <span className="dt-of">{t.limit ? `of ${t.limit.toLocaleString("en-US")} used` : "used"}</span>
                  {t.limit > 0 && <Meter value={t.used} of={t.limit} label={`${t.used} of ${t.limit} used`} />}
                  <span className="dt-when">{t.when}</span>
                </div>
              </li>
            );
          })}
        </ul>}
        </>
      )}


      {opened && <DiscountStory discount={opened} name={discountName(opened)} books={books || []} results={results?.get(opened.id) || null} usual={orders ? averageWithout(orders) : null}
        link={isAutomatic(opened) ? undefined : shareLinkFor(opened.code)} actions={choicesOf(opened)} onEdit={() => edit(opened)} onKeep={(patch, done) => keep(opened, patch, done)} onClose={() => setOpenId(null)} />}

      {moving && <DiscountMoveDialog existing={discounts.filter(d => !isAutomatic(d)).map(d => String(d.code || ""))}
        onClose={() => setMoving(false)} onDone={() => { void load(); }} />}

      {sharing && <ShareDiscountDialog code={sharing} discount={discounts.find(d => !isAutomatic(d) && String(d.code || "").toUpperCase() === sharing)} onClose={() => setSharing(null)} />}

      <ConfirmDialog open={!!deleting} title={isAutomatic(deleting) ? "Delete this automatic offer?" : "Delete this discount code?"} confirmLabel={isAutomatic(deleting) ? "Delete offer" : "Delete code"}
        message={deleting ? `“${discountName(deleting)}” will stop working immediately. Pause it instead if you may reuse it.` : ""}
        onConfirm={() => { const d = deleting; setDeleting(null); handleDelete(d); }} onCancel={() => setDeleting(null)} />
    </div>
  );
}
