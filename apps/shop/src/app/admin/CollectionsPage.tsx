// Products › Collections page (products round two, step 9, 3 December 2026). Extra groups of products beside the categories
// ("Summer", "Gifts under $40", "Staff picks"): each has a name, a picture, a short description, its own search words
// and its products in the owner's order, and its own page on the website at /collections/<address>.
// Rules in collections.ts; saved through adminApi.changeCollections (settings/website.collections).
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, GripVertical, Plus, X } from "lucide-react";
import toast from "react-hot-toast";
import "./collections.css";
import { adminApi } from "./api";
import { CATEGORIES } from "../features/site/constants";
import { slugOfName } from "../features/site/categoryMembership.mjs";
import {
  ConfirmDialog, Dialog, EmptyState, ErrorState, LoadingState, PageActions, PageHead, PrimaryButton, SaveBar,
  SearchField, SecondaryButton, SectionCard, StatusBadge, TextArea, TextField, Toggle,
} from "./riso/components";
import { ImageUploadButton } from "./studio/ImageUploadButton";
import { CollectionRulesCard } from "./CollectionRulesCard";
import { cleanRules, describeRules, matchesRules, ruleProblem, sortByRules, type CollectionRule } from "../features/site/collectionRules";
import { shopTags } from "./productTags";
import { normalizeCategories } from "../features/site/categoryMembership.mjs";
import { MONEY_SIGN } from "./moneySign";
import { collectionProblem, moveItem, newCollection, productCount, withoutMissing, type ShopCollection } from "./collections";
import { priceInfo } from "./catalogList";
import { useShopWords } from "./shopWords";
import { isExampleProduct } from "./exampleProducts";

const IDEAS = ["Staff picks", "Gifts under $40", "New this month"];
const siteLink = (slug: string) => `${import.meta.env.BASE_URL || "/"}collections/${slug}`;
const photoOf = (b: any) => b?.photoUrl || b?.photos?.[0]?.url || "";
const money = (n: number) => `${MONEY_SIGN}${n.toFixed(2)}`;

export default function Collections() {
  const w = useShopWords();
  const [list, setList] = useState<ShopCollection[] | null>(null);
  const [books, setBooks] = useState<any[]>([]);
  const [categories, setCategories] = useState<unknown[]>([]);
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = async () => {
    setFailed(false);
    try {
      const [cols, all, settings] = await Promise.all([adminApi.getCollections(), adminApi.getAllBooks(), adminApi.getPublicSettings().catch(() => null)]);
      setBooks((all || []).filter((b: any) => !isExampleProduct(b)));
      const cats = (settings as any)?.design?.categories;
      setCategories(Array.isArray(cats) ? cats : [...CATEGORIES]);
      setList(cols);
    } catch { setFailed(true); }
  };
  useEffect(() => { void load(); }, []);

  const create = async (name: string) => {
    const id = `col-${crypto.randomUUID().slice(0, 8)}`;
    try {
      const saved = await adminApi.changeCollections((live) => [...live, newCollection(name, live, categories, id)], `Added collection "${name}"`);
      setList(saved);
      setOpenId(id);
    } catch { toast.error("Couldn't add the collection. Check your connection and try again."); }
  };

  if (failed) return <ErrorState title="Couldn't load your collections" description="Check your connection and try again." onRetry={() => void load()} />;
  if (!list) return <LoadingState label="Loading collections…" />;

  const open = openId ? list.find((c) => c.id === openId) : null;
  if (open) {
    return <CollectionEditor key={open.id} collection={open} list={list} books={books} categories={categories}
      onBack={() => setOpenId(null)} onSaved={setList} onDeleted={(next) => { setList(next); setOpenId(null); }} />;
  }
  return <CollectionList list={list} books={books} categories={categories} onOpen={setOpenId} onCreate={create} w={w} />;
}

function CollectionList({ list, books, categories, onOpen, onCreate, w }: {
  list: ShopCollection[]; books: any[]; categories: unknown[]; onOpen: (id: string) => void; onCreate: (name: string) => Promise<void>; w: (t: string) => string;
}) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async (n: string) => { setBusy(true); try { await onCreate(n.trim()); setNaming(false); setName(""); } finally { setBusy(false); } };
  const thumbs = (c: ShopCollection) => {
    const auto = cleanRules(c.rules);
    if (auto) return sortByRules(books.filter((b) => b.status === "published" && matchesRules(b, auto, categories)), auto.sort).slice(0, 3);
    return withoutMissing(c, books).slice(0, 3).map((id) => books.find((b) => b.id === id)).filter(Boolean);
  };

  return (
    <div className="col-page">
      <PageActions><PrimaryButton onClick={() => setNaming(true)}><Plus size={16} aria-hidden /> New collection</PrimaryButton></PageActions>
      {list.length === 0 ? (
        <SectionCard>
          <EmptyState sketch="cards" title="Group your products your way"
            description={w("A collection is an extra page of hand-picked books, like Staff picks or Gifts under $40. Each book keeps its main category.")}
            action={<div className="col-ideas">
              <PrimaryButton onClick={() => setNaming(true)}><Plus size={16} aria-hidden /> New collection</PrimaryButton>
              <span className="col-ideas-or">or start with</span>
              {IDEAS.map((idea) => <SecondaryButton key={idea} disabled={busy} onClick={() => void add(idea)}>{idea}</SecondaryButton>)}
            </div>} />
        </SectionCard>
      ) : (
        <SectionCard flush collapsible={false} title="Your collections" description={`${list.length} collection${list.length === 1 ? "" : "s"}`}>
          <ul className="col-list">
            {list.map((c) => {
              const auto = cleanRules(c.rules);
              const count = auto ? books.filter((b) => b.status === "published" && matchesRules(b, auto, categories)).length : withoutMissing(c, books).length;
              return (
                <li key={c.id}>
                  <button type="button" className="col-row" onClick={() => onOpen(c.id)}>
                    <span className="col-art" aria-hidden>
                      {c.photoUrl ? <img src={c.photoUrl} alt="" loading="lazy" decoding="async" />
                        : thumbs(c).length ? thumbs(c).map((b: any) => photoOf(b) ? <img key={b.id} src={photoOf(b)} alt="" loading="lazy" decoding="async" /> : <span key={b.id} className="col-art-blank" />)
                          : <span className="col-art-blank" />}
                    </span>
                    <span className="col-who">
                      <span className="col-name">{c.name}</span>
                      <span className="col-sub">{auto ? `Automatic: ${describeRules(auto, money)}` : `/collections/${c.slug}`}</span>
                    </span>
                    <span className="col-count">{productCount(count, w("book"))}</span>
                    <span className="col-state">{c.hidden ? <StatusBadge tone="neutral">Hidden</StatusBadge> : count ? <StatusBadge tone="success">On your website</StatusBadge> : <StatusBadge tone="warning">Empty</StatusBadge>}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      )}
      <Dialog open={naming} onClose={() => setNaming(false)} title="New collection" appearance="light"
        description="Name it the way shoppers would. You can change everything later."
        footer={<>
          <SecondaryButton onClick={() => setNaming(false)}>Cancel</SecondaryButton>
          <PrimaryButton disabled={busy || !name.trim()} onClick={() => void add(name)}>{busy ? "Adding…" : "Add collection"}</PrimaryButton>
        </>}>
        <TextField label="Name" value={name} autoFocus placeholder="Summer reads" maxLength={80}
          onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && name.trim()) void add(name); }} />
      </Dialog>
    </div>
  );
}

function CollectionEditor({ collection, list, books, categories, onBack, onSaved, onDeleted }: {
  collection: ShopCollection; list: ShopCollection[]; books: any[]; categories: unknown[];
  onBack: () => void; onSaved: (list: ShopCollection[]) => void; onDeleted: (list: ShopCollection[]) => void;
}) {
  const w = useShopWords();
  const start = useMemo(() => ({ ...collection, productIds: withoutMissing(collection, books) }), [collection, books]);
  const [draft, setDraft] = useState<ShopCollection>(start);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(start);
  const rules = cleanRules(draft.rules);
  const ruleTrouble = draft.rules ? (draft.rules.conditions || []).map((c: CollectionRule) => ruleProblem(c)).find(Boolean) || "" : "";
  const problem = collectionProblem(draft, list, categories) || ruleTrouble;
  const set = (patch: Partial<ShopCollection>) => setDraft((d) => ({ ...d, ...patch }));
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const picked = draft.productIds.map((id) => byId.get(id)).filter(Boolean);
  // A self-filling collection (step 10) holds what matches its rules now: published products only, like the shop page.
  const matches = useMemo(() => (rules ? sortByRules(books.filter((b) => b.status === "published" && matchesRules(b, rules, categories)), rules.sort) : []), [books, rules && JSON.stringify(rules), categories]);
  const items = draft.rules ? matches : picked;
  const categoryNames = useMemo(() => normalizeCategories(categories as any[]).map((c) => c.name || "").filter((n) => n && n !== "PUBLICATIONS"), [categories]);
  const tags = useMemo(() => shopTags(books).map((t) => t.tag), [books]);
  const slugTouched = useRef(collection.slug !== slugOfName(collection.name));

  const save = async () => {
    if (problem) { toast.error(problem); return; }
    setSaving(true);
    try {
      const clean = { ...draft, slug: slugOfName(draft.slug || draft.name), rules: draft.rules ? cleanRules(draft.rules) : null };
      const saved = await adminApi.changeCollections((live) => live.some((c) => c.id === clean.id) ? live.map((c) => (c.id === clean.id ? clean : c)) : [...live, clean], `Saved collection "${clean.name}"`);
      onSaved(saved);
      toast.success(`${clean.name} saved.`);
    } catch { toast.error("Couldn't save the collection. Check your connection and try again."); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    try {
      const saved = await adminApi.changeCollections((live) => live.filter((c) => c.id !== collection.id), `Deleted collection "${collection.name}"`);
      toast.success(`${collection.name} deleted. Its ${w("books")} are still in your shop.`);
      onDeleted(saved);
    } catch { toast.error("Couldn't delete the collection. Check your connection and try again."); }
  };
  const move = (from: number, to: number) => set({ productIds: moveItem(draft.productIds, from, to) });
  const back = () => { if (dirty) setLeaving(true); else onBack(); };

  const snippetTitle = draft.seoTitle.trim() || draft.name;
  const snippetText = draft.seoDescription.trim() || draft.description.trim() || `${draft.name}: ${productCount(items.length, w("book")).toLowerCase()}.`;

  return (
    <div className="col-page">
      <PageHead title={draft.name || "Untitled collection"} description={`Collection · ${productCount(items.length, w("book"))}`} back={{ label: "Collections", onClick: back }} />
      <PageActions>
        {!draft.hidden && items.length > 0 && <a className="rp-btn rp-btn-secondary" href={siteLink(start.slug)} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden /> View on website</a>}
      </PageActions>
      <div className="col-grid">
        <div className="col-main">
          <SectionCard title="Details" description="What shoppers see at the top of the collection's page.">
            <div className="col-fields">
              <TextField label="Name" value={draft.name} maxLength={80} error={!draft.name.trim() ? "Give the collection a name." : undefined}
                onChange={(e) => set({ name: e.target.value, ...(slugTouched.current ? {} : { slug: slugOfName(e.target.value) }) })} />
              <TextArea label="Description (optional)" rows={3} value={draft.description} maxLength={2000}
                placeholder="A line or two about what ties these together." onChange={(e) => set({ description: e.target.value })} />
              <div className="col-photo">
                <span className="col-label">Picture (optional)</span>
                {draft.photoUrl ? (
                  <div className="col-photo-now">
                    <img src={draft.photoUrl} alt="" />
                    <SecondaryButton onClick={() => set({ photoUrl: "" })}>Remove picture</SecondaryButton>
                  </div>
                ) : <p className="rp-hint">Shown above the {w("books")}. Without one, the page starts with the name.</p>}
                <ImageUploadButton label={draft.photoUrl ? "Change picture" : "Upload a picture"} onUploaded={(url) => set({ photoUrl: url })} />
              </div>
            </div>
          </SectionCard>

          <SectionCard title={w("How books get in")}>
            <div className="cr-mode" role="radiogroup" aria-label={w("How books get in")}>
              <label className="cr-mode-opt" data-on={!draft.rules || undefined}>
                <input type="radio" name="col-mode" checked={!draft.rules} onChange={() => set({ rules: null })} />
                <span><strong>I pick them</strong><span className="col-sub">{w("Add books by hand and drag them into order.")}</span></span>
              </label>
              <label className="cr-mode-opt" data-on={!!draft.rules || undefined}>
                <input type="radio" name="col-mode" checked={!!draft.rules} onChange={() => set({ rules: draft.rules || { match: "all", conditions: [{ field: "onSale" }], sort: "newest" } })} />
                <span><strong>Automatically</strong><span className="col-sub">{w("Books that match your rules, like on sale or under $40.")}</span></span>
              </label>
            </div>
          </SectionCard>

          {draft.rules ? (
            <CollectionRulesCard rules={draft.rules} onChange={(r) => set({ rules: r })} matches={matches} categoryNames={categoryNames} tags={tags} />
          ) : (
          <SectionCard flush title={w("Books in this collection")}
            description={items.length > 1 ? "Drag to change the order shoppers see them in." : w("Add the books you want on this page.")}
            actions={<SecondaryButton onClick={() => setPicking(true)}><Plus size={16} aria-hidden /> {w("Add books")}</SecondaryButton>}>
            {items.length === 0 ? (
              <EmptyState inline title={w("No books yet")} description={w("Add books and they show on the collection's page in the order you set here.")}
                action={<PrimaryButton onClick={() => setPicking(true)}><Plus size={16} aria-hidden /> {w("Add books")}</PrimaryButton>} />
            ) : (
              <ol className="col-items">
                {items.map((b: any, i: number) => (
                  <li key={b.id} className="col-item" draggable data-dragging={dragFrom === i || undefined}
                    onDragStart={(e) => { setDragFrom(i); e.dataTransfer.effectAllowed = "move"; }}
                    onDragOver={(e) => { e.preventDefault(); if (dragFrom !== null && dragFrom !== i) { move(dragFrom, i); setDragFrom(i); } }}
                    onDragEnd={() => setDragFrom(null)}>
                    <GripVertical size={18} className="col-grip" aria-hidden />
                    <span className="col-pos" aria-hidden>{i + 1}</span>
                    {photoOf(b) ? <img src={photoOf(b)} alt="" width={36} height={48} loading="lazy" decoding="async" className="col-item-photo" /> : <span className="col-item-photo col-art-blank" />}
                    <span className="col-item-who">
                      <span className="col-item-title">{b.title || "Untitled"}</span>
                      <span className="col-sub">{priceInfo(b).text}{b.status && b.status !== "published" ? ` · ${b.status === "draft" ? "Draft, not on your website" : "Archived, not on your website"}` : ""}</span>
                    </span>
                    <span className="col-item-act">
                      <button type="button" className="col-icon" aria-label={`Move ${b.title || "Untitled"} up`} disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp size={16} aria-hidden /></button>
                      <button type="button" className="col-icon" aria-label={`Move ${b.title || "Untitled"} down`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={16} aria-hidden /></button>
                      <button type="button" className="col-icon" aria-label={`Take ${b.title || "Untitled"} out of the collection`} onClick={() => set({ productIds: draft.productIds.filter((id) => id !== b.id) })}><X size={16} aria-hidden /></button>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </SectionCard>
          )}
        </div>

        <div className="col-side">
          <SectionCard title="On your website">
            <div className="col-fields">
            <div>
              <Toggle label="Show this collection" checked={!draft.hidden} onChange={(on: boolean) => set({ hidden: !on })} />
              <p className="rp-hint col-toggle-hint">{draft.hidden ? "Hidden: its page is closed and it stays out of search." : "Its page is open to shoppers."}</p>
            </div>
            <TextField label="Web address" value={draft.slug} maxLength={80}
              onChange={(e) => { slugTouched.current = true; set({ slug: e.target.value.toLowerCase().replace(/\s+/g, "-") }); }}
              error={problem && draft.name.trim() ? problem : undefined}
              hint={start.slug !== slugOfName(draft.slug || draft.name) ? "Links to the old address stop working once you save." : `Your page: /collections/${slugOfName(draft.slug || draft.name) || "…"}`} />
            </div>
          </SectionCard>
          <SectionCard title="Search words" description="How this page shows on Google. Left empty, the name and description are used.">
            <div className="col-fields">
              <TextField label="Page title" value={draft.seoTitle} maxLength={120} placeholder={draft.name} onChange={(e) => set({ seoTitle: e.target.value })}
                hint={`${snippetTitle.length} of 60 characters`} />
              <TextArea label="Page description" rows={3} value={draft.seoDescription} maxLength={320} placeholder={draft.description || undefined}
                onChange={(e) => set({ seoDescription: e.target.value })} hint={`${draft.seoDescription.trim().length} of 160 characters`} />
              <div className="col-snippet" aria-label="How it may look on Google">
                <span className="col-snippet-url">/collections/{slugOfName(draft.slug || draft.name) || "…"}</span>
                <span className="col-snippet-title">{snippetTitle.slice(0, 60)}{snippetTitle.length > 60 ? "…" : ""}</span>
                <span className="col-snippet-text">{snippetText.slice(0, 160)}{snippetText.length > 160 ? "…" : ""}</span>
              </div>
            </div>
          </SectionCard>
          <SectionCard title="Delete collection" description={w("Its page closes. The books stay in your shop.")}>
            <SecondaryButton onClick={() => setDeleting(true)}>Delete collection</SecondaryButton>
          </SectionCard>
        </div>
      </div>

      <SaveBar dirty={dirty} saving={saving} onSave={() => void save()} onDiscard={() => setDraft(start)} message={problem || undefined} />
      {picking && <ProductPicker books={books} chosen={draft.productIds} onClose={() => setPicking(false)}
        onAdd={(ids) => { set({ productIds: [...draft.productIds, ...ids.filter((id) => !draft.productIds.includes(id))] }); setPicking(false); }} />}
      <ConfirmDialog open={leaving} title="Leave without saving?" message="The changes to this collection haven't been saved. Leaving discards them."
        confirmLabel="Leave without saving" onCancel={() => setLeaving(false)} onConfirm={() => { setLeaving(false); onBack(); }} />
      <ConfirmDialog open={deleting} title={`Delete ${collection.name}?`} message={w("Its page on your website closes. The books in it stay in your shop.")}
        confirmLabel="Delete collection" tone="danger" onCancel={() => setDeleting(false)} onConfirm={() => { setDeleting(false); void remove(); }} />
    </div>
  );
}

function ProductPicker({ books, chosen, onClose, onAdd }: { books: any[]; chosen: string[]; onClose: () => void; onAdd: (ids: string[]) => void }) {
  const w = useShopWords();
  const [q, setQ] = useState("");
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const already = new Set(chosen);
  const shown = books.filter((b) => !q.trim() || `${b.title || ""} ${(b.categories || []).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 200);
  const tick = (id: string, on: boolean) => setTicked((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
  return (
    <Dialog open onClose={onClose} title={w("Add books")} appearance="light" description="Tick the ones to add. They go at the end; drag them into place after."
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton disabled={!ticked.size} onClick={() => onAdd([...ticked])}>{ticked.size ? `Add ${ticked.size}` : "Add"}</PrimaryButton>
      </>}>
      <SearchField label={w("Find a book")} value={q} onChange={(e) => setQ(e.target.value)} placeholder={w("Search your books")} />
      <ul className="col-pick">
        {shown.map((b) => (
          <li key={b.id}>
            <label className="col-pick-row" data-off={already.has(b.id) || undefined}>
              <input type="checkbox" checked={already.has(b.id) || ticked.has(b.id)} disabled={already.has(b.id)} onChange={(e) => tick(b.id, e.target.checked)} />
              {photoOf(b) ? <img src={photoOf(b)} alt="" width={28} height={36} loading="lazy" decoding="async" className="col-item-photo" /> : <span className="col-item-photo col-art-blank" />}
              <span className="col-item-who"><span className="col-item-title">{b.title || "Untitled"}</span>{already.has(b.id) && <span className="col-sub">Already in it</span>}</span>
            </label>
          </li>
        ))}
        {shown.length === 0 && <li className="rp-hint">{w("No books match.")}</li>}
      </ul>
    </Dialog>
  );
}
