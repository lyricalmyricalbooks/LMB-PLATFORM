// Products › Collections page (products round two, step 9, 3 December 2026). Extra groups of products beside the categories
// ("Summer", "Gifts under $40", "Staff picks"): each has a name, a picture, a short description, its own search words
// and its products in the owner's order, and its own page on the website at /collections/<address>.
// Rules in collections.ts; saved through adminApi.changeCollections (settings/website.collections).
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, ExternalLink, GripVertical, Link2, Palette, Plus, X } from "lucide-react";
import toast from "react-hot-toast";
import "./collections.css";
import "./lists.css";
import { Board, BoardTile, Photo, RankBars, TileList, TileRow } from "./riso/board";
import { MoreMenu } from "./riso/calm";
import { openInDesigner } from "./studioBridge";
import { collectionOnWebsite } from "./connections";
import { WebsiteLinks } from "./OnYourWebsite";
import { menuLines, menuPlaces, type MenuPlace } from "./studio/menuPlaces";
import { copyText } from "./clipboard";
import { getOrdersCached } from "./ordersCache";
import { inNoCollection, putInOrder, soldFrom, soldLately, type ShelfOrder } from "./collectionSales";
import { adminApi } from "./api";
import { useHandOver } from "./helper/handOver";
import { useReplaceForm, useTellUnsaved, type Unsaved } from "./helper/replaceForm";
import { CATEGORIES } from "../features/site/constants";
import { slugOfName } from "../features/site/categoryMembership.mjs";
import {
  ActionMenu, ConfirmDialog, Dialog, EmptyState, ErrorState, LoadingState, PageActions, PageHead, PrimaryButton, SaveBar,
  SecondaryButton, SectionCard, StatusBadge, TextArea, TextField, Toggle,
} from "./riso/components";
import { ImageUploadButton } from "./studio/ImageUploadButton";
import { ProductPicker } from "./ProductPicker";
import { productPhoto as photoOf } from "./productPhoto";
import { NewCollectionWindow } from "./NewCollectionWindow";
import { CollectionRulesCard } from "./CollectionRulesCard";
import { cleanRules, describeRules, matchesRules, ruleProblem, sortByRules, type CollectionRule } from "../features/site/collectionRules";
import { shopTags } from "./productTags";
import { normalizeCategories } from "../features/site/categoryMembership.mjs";
import { amountText, MONEY_SIGN } from "./moneySign";
import { collectionProblem, moveItem, newCollection, productCount, setProductCollections, withoutMissing, type ShopCollection } from "./collections";
import { priceInfo } from "./catalogList";
import { useShopWords } from "./shopWords";
import { isExampleProduct } from "./exampleProducts";

const IDEAS = ["Staff picks", "Gifts under $40", "New this month"];
const siteLink = (slug: string) => `${import.meta.env.BASE_URL || "/"}collections/${slug}`;
/** The page's whole address, to paste in a post or an email. */
const fullLink = (slug: string) => new URL(siteLink(slug), window.location.origin).href;
const money = (n: number) => `${MONEY_SIGN}${amountText(n)}`;

/** `onOpened`: which collection is open, or null for the list. `back`: where its Back goes when it was opened from the designer. */
export default function Collections({ onOpened, back }: { onOpened?: (id: string | null) => void; back?: { id: string; label: string; onClick: () => void } | null }) {
  const w = useShopWords();
  const [list, setList] = useState<ShopCollection[] | null>(null);
  const [books, setBooks] = useState<any[]>([]);
  const [categories, setCategories] = useState<unknown[]>([]);
  const [menus, setMenus] = useState<MenuPlace[]>([]);
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  // Copies sold in 90 days, from the orders the admin already shares. Null: not read, so nothing about sales shows.
  const [sold, setSold] = useState<Map<string, number> | null>(null);
  useEffect(() => { let on = true; getOrdersCached().then((o) => on && setSold(soldLately(o)), () => {}); return () => { on = false; }; }, []);
  const replace = useReplaceForm("The changes to this collection haven't been saved. Leaving discards them.");
  useHandOver<{ id: string }>("collection", (c) => { if (c.id !== openId) void replace.mayReplace().then((ok) => { if (ok) setOpenId(c.id); }); });
  // "Make a collection" in the search box: back to the list, with the form for a new one open.
  const [naming, setNaming] = useState(false);
  useHandOver("newCollection", () => { void replace.mayReplace().then((ok) => { if (ok) { setOpenId(null); setNaming(true); } }); });
  useEffect(() => { onOpened?.(openId); }, [openId]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = async () => {
    setFailed(false);
    try {
      const [cols, all, settings] = await Promise.all([adminApi.getCollections(), adminApi.getAllBooks(), adminApi.getPublicSettings().catch(() => null)]);
      setBooks((all || []).filter((b: any) => !isExampleProduct(b)));
      const cats = (settings as any)?.design?.categories;
      setCategories(Array.isArray(cats) ? cats : [...CATEGORIES]);
      setMenus(settings ? menuPlaces({ design: (settings as any).design, settings, pages: [] }) : []);
      setList(cols);
    } catch { setFailed(true); }
  };
  useEffect(() => { void load(); }, []);

  const create = async (name: string, start: Pick<ShopCollection, "productIds" | "rules"> = { productIds: [], rules: null }) => {
    const id = `col-${crypto.randomUUID().slice(0, 8)}`;
    try {
      const saved = await adminApi.changeCollections((live) => [...live, { ...newCollection(name, live, categories, id), ...start }], `Added collection "${name}"`);
      setList(saved);
      setOpenId(id);
    } catch { toast.error("Couldn't add the collection. Check your connection and try again."); }
  };

  if (failed) return <ErrorState title="Couldn't load your collections" description="Check your connection and try again." onRetry={() => void load()} />;
  if (!list) return <LoadingState label="Loading collections…" />;

  const open = openId ? list.find((c) => c.id === openId) : null;
  if (open) {
    return <><CollectionEditor key={open.id} menus={menus} unsaved={replace.unsaved} collection={open} list={list} books={books} categories={categories} sold={sold}
      backLabel={back?.id === open.id ? back.label : undefined} onBack={() => { if (back?.id === open.id) back.onClick(); else setOpenId(null); }} onSaved={setList} onDeleted={(next) => { setList(next); setOpenId(null); }} />{replace.node}</>;
  }
  return <CollectionList naming={naming} setNaming={setNaming} list={list} books={books} categories={categories} sold={sold} onList={setList} onOpen={setOpenId} onCreate={create} w={w} />;
}

function CollectionList({ naming, setNaming, list, books, categories, sold, onList, onOpen, onCreate, w }: {
  naming: boolean; setNaming: (on: boolean) => void; list: ShopCollection[]; books: any[]; categories: unknown[]; sold: Map<string, number> | null; onList: (list: ShopCollection[]) => void; onOpen: (id: string) => void; onCreate: (name: string, start?: Pick<ShopCollection, "productIds" | "rules">) => Promise<void>; w: (t: string) => string;
}) {
  const [placing, setPlacing] = useState<any | null>(null);
  const selling = useMemo(() => (sold ? list.map((c) => ({ c, n: soldFrom(c, books, categories, sold) })) : []), [list, books, categories, sold]);
  const alone = useMemo(() => inNoCollection(list, books, categories, sold || new Map()), [list, books, categories, sold]);
  const best = selling.filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 4);
  const [busy, setBusy] = useState(false);
  const add = async (n: string, start?: Pick<ShopCollection, "productIds" | "rules">) => { setBusy(true); try { await onCreate(n.trim(), start); setNaming(false); } finally { setBusy(false); } };
  const thumbs = (c: ShopCollection) => {
    const auto = cleanRules(c.rules);
    if (auto) return sortByRules(books.filter((b) => b.status === "published" && matchesRules(b, auto, categories)), auto.sort).slice(0, 3);
    return withoutMissing(c, books).slice(0, 3).map((id) => books.find((b) => b.id === id)).filter(Boolean);
  };

  return (
    <div className="col-page">
      <PageActions>
        <MoreMenu actions={[{ label: "Design collection page", icon: <Palette size={16} aria-hidden />, onSelect: () => openInDesigner({ templateId: "collectionPage", leftTab: "sections" }) }]} />
        <PrimaryButton onClick={() => setNaming(true)}><Plus size={16} aria-hidden /> New collection</PrimaryButton>
      </PageActions>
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
        <>
        {(best.length > 0 || alone.length > 0) && (
          <Board label="Your collections at a glance" wide>
            {best.length > 0 ? (
              <BoardTile title="What sells from each one" aside="Last 90 days" chart="sky">
                <RankBars label="Sold from each collection" rows={best.map(({ c, n }) => ({ key: c.id, name: c.name, value: n, text: `${n} sold`, tone: "sky" }))} />
              </BoardTile>
            ) : <BoardTile title="What sells from each one" tone="sky" art="shelf"><p className="rp-btile-line">Sales from each collection show here after your first orders.</p></BoardTile>}
            {alone.length > 0 ? (
              <BoardTile title="In no collection" tone="apricot" aside={alone.length} phone>
                <TileList label={w("Books in no collection")}>{alone.slice(0, 3).map((b) => <TileRow key={b.id} media={<Photo src={photoOf(b)} name={b.title} size={46} />} name={b.title || "Untitled"} note={sold?.get(b.id) ? `${sold.get(b.id)} sold lately` : "Pick where it goes"} onOpen={() => setPlacing(b)} />)}</TileList>
              </BoardTile>
            ) : <BoardTile title="In no collection" tone="mint"><p className="rp-btile-big" data-size="words">Everything has a place</p></BoardTile>}
          </Board>
        )}
        <ul className="cvt-list" aria-label="Your collections">
          {list.map((c) => {
            const auto = cleanRules(c.rules);
            const count = auto ? books.filter((b) => b.status === "published" && matchesRules(b, auto, categories)).length : withoutMissing(c, books).length;
            const inside = thumbs(c);
            return (
              <li key={c.id}>
                <button type="button" className="cvt" onClick={() => onOpen(c.id)}>
                  <span className="cvt-art" data-n={c.photoUrl ? 1 : inside.length || 1}>
                    {c.photoUrl ? <Photo src={c.photoUrl} name={c.name} />
                      : inside.length ? inside.map((b: any) => <Photo key={b.id} src={photoOf(b)} name={b.title} />)
                        : <span className="cvt-none">{w("Add books to fill this page")}</span>}
                    {c.hidden ? <StatusBadge tone="neutral" glyph={false}>Hidden</StatusBadge> : count ? null : <StatusBadge tone="warning" glyph={false}>Empty</StatusBadge>}
                  </span>
                  <span className="cvt-words">
                    <span className="cvt-name">{c.name}</span>
                    <span className="cvt-count">{productCount(count, w("book"))}</span>
                    <span className="cvt-sub">{auto ? `Fills itself: ${describeRules(auto, money)}` : "Picked by hand"}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        </>
      )}
      {placing && <PlaceProduct key={placing.id} book={placing} list={list} onClose={() => setPlacing(null)} onSaved={(next) => { onList(next); setPlacing(null); }} onNew={() => { setPlacing(null); setNaming(true); }} />}
      {naming && <NewCollectionWindow books={books} categories={categories} busy={busy} onClose={() => setNaming(false)} onAdd={(name, start) => void add(name, start)} />}
    </div>
  );
}

/** Puts one product in the collections picked by hand. The ones that fill themselves go by their own rules. */
function PlaceProduct({ book, list, onClose, onSaved, onNew }: { book: any; list: ShopCollection[]; onClose: () => void; onSaved: (list: ShopCollection[]) => void; onNew: () => void }) {
  const open = list.filter((c) => !cleanRules(c.rules));
  const [ids, setIds] = useState<string[]>(() => open.filter((c) => c.productIds.includes(book.id)).map((c) => c.id));
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      onSaved(await adminApi.changeCollections((live) => setProductCollections(live, book.id, ids), `Put "${book.title}" in ${ids.length === 1 ? "a collection" : "collections"}`));
      toast.success(`${book.title} is in ${ids.map((id) => list.find((c) => c.id === id)?.name).join(" and ")}.`);
    } catch { toast.error("Couldn't save. Check your connection and try again."); setSaving(false); }
  };
  return (
    <Dialog open onClose={onClose} title="Where does it go?" description={book.title}
      footerStart={<SecondaryButton onClick={onNew}>New collection</SecondaryButton>}
      footer={open.length ? <PrimaryButton disabled={saving || !ids.length} onClick={() => void save()}>{saving ? "Saving…" : "Add it"}</PrimaryButton> : undefined}>
      {open.length ? (
        <ul className="col-place" aria-label="Collections">{open.map((c) => {
          const on = ids.includes(c.id);
          return <li key={c.id}><button type="button" aria-pressed={on} onClick={() => setIds(on ? ids.filter((x) => x !== c.id) : [...ids, c.id])}>
            <span><strong>{c.name}</strong>{c.hidden ? <span>Hidden from your website</span> : null}</span><i aria-hidden="true">{on ? <Check size={16} /> : null}</i>
          </button></li>;
        })}</ul>
      ) : <p className="rp-hint">Your collections fill themselves by their rules. Make one you pick by hand to put this in.</p>}
    </Dialog>
  );
}

function CollectionEditor({ menus, unsaved, collection, list, books, categories, sold, backLabel = "Collections", onBack, onSaved, onDeleted }: {
  menus: MenuPlace[]; unsaved?: Unsaved; collection: ShopCollection; list: ShopCollection[]; books: any[]; categories: unknown[]; sold: Map<string, number> | null;
  backLabel?: string; onBack: () => void; onSaved: (list: ShopCollection[]) => void; onDeleted: (list: ShopCollection[]) => void;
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
  useTellUnsaved(unsaved, dirty);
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
  const order = (by: ShelfOrder) => { set({ productIds: putInOrder(draft.productIds, by, books, sold || new Map()) }); toast.success("New order. Save to put it on your website."); };
  const back = () => { if (dirty) setLeaving(true); else onBack(); };

  const snippetTitle = draft.seoTitle.trim() || draft.name;
  const snippetText = draft.seoDescription.trim() || draft.description.trim() || `${draft.name}: ${productCount(items.length, w("book")).toLowerCase()}.`;

  return (
    <div className="col-page">
      <PageHead title={draft.name || "Untitled collection"} description={`Collection · ${productCount(items.length, w("book"))}`} back={{ label: backLabel, onClick: back }} />
      <PageActions>
        {!draft.hidden && items.length > 0 && <SecondaryButton icon={<Link2 size={16} aria-hidden />} onClick={() => void copyText(fullLink(start.slug), "Link")}>Copy link</SecondaryButton>}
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
            actions={<>
              {items.length > 1 && <ActionMenu label="Put them in order" text="Sort" actions={[
                ...(sold ? [{ label: "Best sellers first", onSelect: () => order("best") }] : []),
                { label: "Newest first", onSelect: () => order("newest") }, { label: "Sold out ones last", onSelect: () => order("soldOutLast") },
              ]} />}
              <SecondaryButton onClick={() => setPicking(true)}><Plus size={16} aria-hidden /> {w("Add books")}</SecondaryButton>
            </>}>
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
                      <span className="col-sub">{priceInfo(b).text}{sold?.get(b.id) ? ` · ${sold.get(b.id)} sold lately` : ""}{b.status && b.status !== "published" ? ` · ${b.status === "draft" ? "Draft, not on your website" : "Archived, not on your website"}` : ""}</span>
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
            <WebsiteLinks inside name="collection" says="Change how it looks in the designer." links={[...collectionOnWebsite(start), ...(start.hidden ? [] : menuLines(menus, `/collections/${start.slug}`, { offer: true }))]} onOpen={(to) => {
              if (dirty) { toast.error("Save the collection first, so the designer shows what you changed."); return; }
              openInDesigner(to);
            }} />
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
