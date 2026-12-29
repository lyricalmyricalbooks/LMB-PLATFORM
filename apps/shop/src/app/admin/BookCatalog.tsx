// Products. Since the full restyle (23 December 2026) the page opens on photos: a grid of cards with the filters, the
// search and the view switch in one white bar above it. The list and the type-in table are one press away. The older catalog's
// filters, exports and drag-to-arrange left with the redesign; each row keeps a ⋯ menu (edit, duplicate, view, post,
// delete) because nothing else on the page deletes a product. v4 (12 November 2026): tick boxes and a bulk bar with Set
// as draft. The mockup's Mark sold out is left out: sold out comes from stock counts, which the stockroom owns.
import { shopNameFromSettings } from "../features/site/shopIdentity";
import { usePublicSettings } from "./stockroom/shopSettingsHook";
import { lineSheetRows, printLineSheet } from "./lineSheet";
import { isBookKind, productKind } from "../../shared/productOptions";
import { isExampleProduct } from "./exampleProducts";
import { notSoldIn, REPORT_DAYS } from "./productReport";
import { reportData } from "./ProductReportCard";
import { useState, useEffect, useMemo, type ReactNode } from "react";
import { LayoutGrid, List, Plus, Rows3, Table2, Upload } from "lucide-react";
import "./books.css";
import { useShopSells, useShopWords } from "./shopWords";
import { sellsBooks } from "./sells";
import { compareShopOrder } from "../features/site/shopOrder";
import { BookImportDialog } from "./BookImportDialog";
import { AddSeveralDialog } from "./AddSeveralDialog";
import { useProductGroups } from "./productGroups";
import { sellsGroups } from "../../shared/productTypes";
import { draftsWord } from "./addSeveral";
import { BulkSaleDialog } from "./BulkSaleDialog";
import { KindReviewDialog, kindsToCheck } from "./KindReviewDialog";
import { planEndSale } from "./bulkPricing";
import { ProductTable } from "./ProductTable";
import { QuickEditDialog } from "./QuickEditDialog";
import { AddToCollectionDialog } from "./AddToCollectionDialog";
import { tableProducts } from "./tableEdit";
import { BulkChangeDialog, type BulkKind } from "./BulkChangeDialog";
import { shopTags } from "./productTags";
import { applyKindFields, undoPlan, type BulkChange, type BulkPlan } from "./bulkChanges";
import { isStockLinked } from "./inventoryLink";
import { CATEGORIES } from "../features/site/constants";
import { normalizeCategories } from "../features/site/navItems";
import { adminApi } from "./api";
import { useHandOver } from "./helper/handOver";
import { lowStockThreshold } from "./inventoryInsights";
import toast from "react-hot-toast";
import { ActionMenu, PageActions, ConfirmDialog, EmptyState, ErrorState, LoadingState, PrimaryButton, SearchField, SecondaryButton, SectionCard, StatusBadge } from "./riso/components";
import { FilterTabs, Photo } from "./riso/board";
import { productPhoto } from "./productPhoto";
import { catalogFilterCounts, filterCatalogBooks, type CatalogViewFilter } from "./catalogFilter";
import { LOW_STOCK, bookAuthor, bookReferences, listStatus, priceInfo, publicationState, stockInfo, stockroomCount } from "./catalogList";
import { attentionReasons } from "./needsAttention";
import { combinedAdmin } from "./combined";
import { inventoryLinkApi } from "./inventoryLinkApi";
import type { InventoryLinks } from "./inventoryLink";
import { productHref } from "../lib/productHref";
import { isLiveBook } from "../features/site/liveBook";
import { useAdminFeatures } from "./featuresApi";
import { DeleteProductDialog } from "./DeleteProductDialog";
import { deleteProductAndSend, hadAnAddress } from "./deleteProduct";
import { putOnLinkPage, useLinkPageOn } from "./putOnLinkPage";
import { stockText } from "../../shared/soldByAmount";

interface BookCatalogProps {
  onEdit: (book: any, opts?: { rename?: boolean }) => void;
  onAdd: () => void;
  refreshTrigger?: number;
}

// Shop + stockroom: the Stockroom column shows the stockroom's own count beside the copies online.
const COMBINED = combinedAdmin();

type ProductsView = "photos" | "list" | "table";
/** Photos or the list, remembered on this computer. The table is never remembered: it is a job, not a way to look. */
const VIEW_KEY = "adminProductsView";
const savedView = (): ProductsView => { try { return localStorage.getItem(VIEW_KEY) === "list" ? "list" : "photos"; } catch { return "photos"; } };

const slugOf = (b: any) => b.slug || (b.title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** Sub-path safe public URL (the site can be served under a sub-path). */
const listingUrl = (b: any) =>
  `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}${productHref(slugOf(b))}`;

/** Two letters for a book with no photo, as on Home's best sellers. */
export const initialsOf = (title: string) =>
  title.split(/\s+/).filter((t) => /^[\p{L}\p{N}]/u.test(t) && !/^(the|a|an|of|and)$/i.test(t)).slice(0, 2).map((t) => t[0]!.toUpperCase()).join("") || "•";

export function BookCatalog({ onEdit, onAdd, refreshTrigger }: BookCatalogProps) {
  // Plan 10.23: "Products" for a shop that doesn't sell books (sells.ts).
  const w = useShopWords();
  const sells = useShopSells();
  const shop = usePublicSettings();
  const printProducts = (products: any[]) => {
    if (!shop) { toast("Shop details are still loading. Try again in a moment."); return; }
    const { rows, skipped } = lineSheetRows(products);
    if (skipped.length) toast(`${skipped.length} left out. They need both a retail and a wholesale price.`);
    if (!products.length) toast("There are no products in this view.");
    if (rows.length) printLineSheet(rows, { name: shopNameFromSettings(shop), location: shop.location, terms: shop.wholesale?.terms });
  };
  const [books, setBooks] = useState<any[]>([]);
  const [authors, setAuthors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [kindsOpen, setKindsOpen] = useState(false);
  const [severalOpen, setSeveralOpen] = useState(false);
  const groups = useProductGroups(sellsGroups(sells));
  const [deleting, setDeleting] = useState<any | null>(null);
  /** Rows ticked on the list (v4 bulk bar). */
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [drafting, setDrafting] = useState(false);
  /** Bulk bar › Put on sale is open. */
  const [saleOpen, setSaleOpen] = useState(false);
  /** Products round two, step 7: the bulk bar's other actions open one preview dialog; the last one can be undone. */
  const [bulkKind, setBulkKind] = useState<BulkKind | null>(null);
  const [collecting, setCollecting] = useState(false);
  /** Step 8: the product whose price or stock is being changed right from the list. */
  const [quick, setQuick] = useState<any | null>(null);
  const [lastBulk, setLastBulk] = useState<{ label: string; undo: BulkChange[] } | null>(null);
  // Inventory's low-stock line, so "Running low" here matches Inventory, Home and the 8am email.
  const [lowLine, setLowLine] = useState(LOW_STOCK);
  // Photos, the list, or the same products as a table to type into (products round two, step 6).
  const [view, setViewNow] = useState<ProductsView>(savedView);
  const setView = (v: ProductsView) => { setViewNow(v); if (v !== "table") { try { localStorage.setItem(VIEW_KEY, v); } catch { /* not remembered */ } } };
  /** Where Leave without saving goes: the view that was pressed. */
  const [leavingTo, setLeavingTo] = useState<ProductsView>("photos");
  const [tableDirty, setTableDirty] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [siteCategories, setSiteCategories] = useState<string[]>([]);
  // The stockroom's counts (its published feed, read by the server) and which stockroom book each edition is matched to.
  const [links, setLinks] = useState<InventoryLinks>({});
  const [onHand, setOnHand] = useState<Map<string, number | null> | null>(null);

  useEffect(() => { loadBooks(); }, [refreshTrigger]);
  useEffect(() => {
    adminApi.getAuthors().then((list: any[]) => setAuthors(Object.fromEntries(list.map(a => [a.id, a.name || ""])))).catch(() => {});
    adminApi.getPublicSettings().then((s: any) => {
      setLowLine(lowStockThreshold(s));
      const cats = s?.design?.categories || CATEGORIES;
      setSiteCategories(normalizeCategories(Array.isArray(cats) ? cats : [...CATEGORIES]).map((c: any) => c?.name).filter((n: any) => n && n !== "PUBLICATIONS"));
    }).catch(() => {});
    if (COMBINED) {
      inventoryLinkApi.links().then(setLinks).catch(() => {});
      inventoryLinkApi.catalog().then((r) => setOnHand(new Map((r.books || []).map((b) => [b.id, b.onHand])))).catch(() => setOnHand(new Map()));
    }
  }, []);

  async function loadBooks() {
    setFailed(false);
    try {
      setBooks(await adminApi.getAllBooks());
    } catch (err) {
      console.error(err);
      setFailed(true);
      toast.error(w("Failed to load books"));
    } finally {
      setLoading(false);
    }
  }

  const byId = useMemo(() => new Map(books.map(b => [b.id, b])), [books]);
  const stockOf = useMemo(() => {
    const cache = new Map<any, ReturnType<typeof stockInfo>>();
    return (b: any) => { let s = cache.get(b); if (!s) { s = stockInfo(b, id => byId.get(id), lowLine); cache.set(b, s); } return s; };
  }, [byId, lowLine]);
  // The storefront's "Featured" order: arranged books first, then newest.
  const rows = useMemo(() => [...books].sort((a, b) => compareShopOrder(a, b) || String(b.createdAt || "").localeCompare(String(a.createdAt || ""))), [books]);
  // Round 3, "Needs attention": live products shoppers can see with no photo, weight or stock, or a blank legal fact.
  const reasons = useMemo(() => new Map(books.map((b) => [b.id, attentionReasons(b, stockOf(b), publicationState(b) === "published")])), [books, stockOf]);
  // Live products shoppers see without a photo (they show the filler tile in the website's colours until one is added).
  const [viewFilter, setViewFilter] = useState<CatalogViewFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  useHandOver("newProduct", onAdd);
  useHandOver<{ find: string }>("products", (p) => { setSearchQuery(p.find); setViewFilter("all"); setTagFilter(""); });
  // Products round two, step 15: live products with no real sale in 90 days (null while the orders load).
  const [orders, setOrders] = useState<any[] | null>(null);
  useEffect(() => { reportData().then((d) => setOrders(d.orders)).catch(() => setOrders(null)); }, []);
  const unsold = useMemo(() => (orders ? new Map(notSoldIn(books, orders).map((r) => [r.id, r.lastSaleDays])) : null), [books, orders]);
  const unsoldWhy = (id: string) => { const d = unsold?.get(id); return d === null || d === undefined ? "Never sold" : `Last sale ${d} days ago`; };
  // Products round two, step 11: show only the products with one tag.
  const tagList = useMemo(() => shopTags(books), [books]);
  const [tagFilter, setTagFilter] = useState("");
  const filterCounts = useMemo(() => catalogFilterCounts(books, { reasons, stockOf, unsold }), [books, reasons, stockOf, unsold]);
  const attentionCount = filterCounts.attention;
  const noPhotoCount = filterCounts.noPhoto;
  const shownRows = useMemo(
    () => filterCatalogBooks(rows, { view: viewFilter, query: searchQuery, tag: tagFilter, reasons, stockOf, unsold }),
    [rows, viewFilter, searchQuery, tagFilter, reasons, stockOf, unsold],
  );
  const showFormat = shownRows.some((b) => b.format || b.isbn || b.sku);
  const showOnline = shownRows.some((b) => Number.isFinite(stockOf(b).count));
  const showRoom = COMBINED && (!onHand || shownRows.some((b) => stockroomCount(b.id, links, onHand) != null));
  const attentionOnly = viewFilter === "attention";
  const unsoldOnly = viewFilter === "unsold";

  const linkedStock = useMemo(() => (COMBINED ? (bookId: string, variantId: string | null) => isStockLinked(links, bookId, variantId) : undefined), [links]);

  const references = useMemo(() => (deleting ? bookReferences([deleting.id], books) : []), [deleting, books]);
  const referenceText = references.length
    ? `${w(" Still used by other books: ")}${references.map(r => `“${r.title}” (in ${r.usedBy.join(", ")})`).join("; ")}. Those box sets / recommendations will lose it.`
    : "";

  const askWhere = !useAdminFeatures().off.includes("searchfind") && !!deleting && hadAnAddress(deleting);
  const deleteOne = async (book: any, to = "") => {
    try {
      const problem = await deleteProductAndSend(book, to);
      if (problem) toast.error(problem); else toast.success(to ? "Deleted. Its old link leads to the new page." : "Title deleted");
      loadBooks();
    } catch { toast.error("Failed to delete"); }
  };

  const duplicate = async (b: any) => {
    try {
      const copy = await adminApi.duplicateBook(b.id);
      toast.success(isBookKind(productKind(b)) ? "Copy made as a draft. Give it its own name, ISBN, photos and stock." : "Copy made as a draft. Give it its own name, photos and stock.");
      loadBooks();
      onEdit(copy, { rename: true });
    } catch { toast.error("Couldn't make the copy. Check your connection and try again."); }
  };

  const quickable = (b: any) => tableProducts([b]).length > 0;
  const quickCell = (b: any, text: string, what: string) => quickable(b)
    ? <button type="button" className="bk-quick" title={`Change the ${what.toLowerCase()}`} aria-label={`${what} of ${b.title || "Untitled"}: ${text}. Change it`} onClick={(e) => { e.stopPropagation(); setQuick(b); }}>{text}</button>
    : text;
  const linkPageOn = useLinkPageOn();
  const actionsOf = (b: any) => (
    <ActionMenu label={`Actions for ${b.title}`} actions={[
      { label: "Edit", onSelect: () => onEdit(b) },
      ...(quickable(b) ? [{ label: "Change price or stock", onSelect: () => setQuick(b) }] : []),
      ...(view === "photos" && !picked.has(b.id) ? [{ label: "Select", onSelect: () => setPicked((p) => new Set(p).add(b.id)) }] : []),
      { label: "Make a copy", onSelect: () => duplicate(b) },
      { label: "View listing", onSelect: () => window.open(listingUrl(b), "_blank", "noopener") },
      // Social posts' composer, started with this product (plan 27.6).
      ...(b.slug ? [{ label: "Post to social", onSelect: () => { window.location.hash = `#social-posts/book/${encodeURIComponent(b.id)}`; } }] : []),
      ...(linkPageOn && b.slug && isLiveBook(b) ? [{ label: "Put on link page", onSelect: () => { void putOnLinkPage(b); } }] : []),
      { label: "Delete", tone: "danger", onSelect: () => setDeleting(b) },
    ]} />
  );

  // Bulk bar › Put on sale / End sale (gap list item 5): writes only the four sale fields through the editor's
  // transactional save, one product at a time; failed rows stay ticked.
  const savePatches = async (changes: { kindChange?: boolean; id: string; patch: Record<string, any> }[], done: (n: number) => string): Promise<string[]> => {
    const failedIds: string[] = [];
    for (const c of changes) {
      const b = books.find((x) => x.id === c.id);
      try {
        if (!b) { failedIds.push(c.id); continue; }
        if (c.kindChange) await adminApi.updateBook(c.id, applyKindFields(b, c.patch), b, { removeMissing: true });
        else await adminApi.updateBook(c.id, { title: b.title, ...c.patch }, b);
      }
      catch { failedIds.push(c.id); }
    }
    setPicked(new Set(failedIds));
    await loadBooks();
    const ok = changes.length - failedIds.length;
    if (failedIds.length) toast.error(`${ok ? `${done(ok)} ` : ""}Couldn't change ${failedIds.length}: try again.`);
    else toast.success(done(ok));
    return failedIds;
  };
  // Step 7: any bulk plan, then an Undo that writes each product's old values back.
  const runBulk = async (plan: BulkPlan, said: (products: string) => string) => {
    const label = (n: number) => said(`${n} product${n === 1 ? "" : "s"}`);
    const before = books;
    setDrafting(true);
    try {
      const failed = await savePatches(plan.changes, label);
      const undo = undoPlan(before, { ...plan, changes: plan.changes.filter((c) => !failed.includes(c.id)) });
      setLastBulk(undo.length ? { label: label(undo.length), undo } : null);
    } finally { setDrafting(false); }
  };
  const undoBulk = async () => {
    if (!lastBulk) return;
    const { undo } = lastBulk;
    setLastBulk(null);
    setDrafting(true);
    try { await savePatches(undo, (n) => `Put back ${n} product${n === 1 ? "" : "s"} as they were.`); } finally { setDrafting(false); }
  };
  const endSale = async () => {
    const changes = planEndSale(books.filter((b) => picked.has(b.id)));
    if (!changes.length) { toast("None of those are on sale"); return; }
    await runBulk({ changes: changes.map((c) => ({ ...c, from: "On sale", to: "Regular price" })), skipped: [] }, (n) => `Sale ended on ${n}. Shoppers see the regular price.`);
  };

  const importDialog = importOpen && <BookImportDialog books={books} onClose={() => setImportOpen(false)} onDone={() => loadBooks()} />;
  const severalDialog = severalOpen && <AddSeveralDialog groups={groups} onClose={() => { setSeveralOpen(false); void loadBooks(); }}
    onDone={(made, finished) => { if (!finished) return; setSeveralOpen(false); toast.success(`${draftsWord(made)} added. Finish each one when you're ready.`); setLoading(true); void loadBooks(); }} />;

  if (loading) return <LoadingState label={w("Loading books…")} />;
  if (failed) return <ErrorState description={w("Your books could not be loaded.")} onRetry={() => { setLoading(true); loadBooks(); }} />;

  if (books.length === 0) {
    return (
      <SectionCard>
        <EmptyState sketch="cards" icon="📚" title={w("No books yet")} description={w("Add your first book to start selling. It shows on your website as soon as it's published.")}
          action={<div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
            <PrimaryButton icon={<Plus size={16} aria-hidden />} onClick={onAdd}>{w("Add book")}</PrimaryButton>
            <SecondaryButton icon={<Rows3 size={16} aria-hidden />} onClick={() => setSeveralOpen(true)}>{w("Add several books")}</SecondaryButton>
            <SecondaryButton icon={<Upload size={16} aria-hidden />} onClick={() => setImportOpen(true)}>Import spreadsheet</SecondaryButton>
            <SecondaryButton onClick={async () => {
              try { await adminApi.addExampleProducts(sells); toast.success("Example products added. They disappear when you add your first real product."); setLoading(true); await loadBooks(); }
              catch { toast.error("Couldn't add the examples. Try again."); }
            }}>Show example products</SecondaryButton>
          </div>} />
        {importDialog}
        {severalDialog}
      </SectionCard>
    );
  }

  const kindCheck = kindsToCheck(books);
  // The everyday filters are the tabs in the bar; the rarer ones and the tags sit in one Filter menu.
  const pickFilter = (target: CatalogViewFilter) => { setViewFilter((cur) => (cur === target && target !== "all" ? "all" : target)); setPicked(new Set()); };
  const pickTag = (tag: string) => { setTagFilter((cur) => (cur === tag ? "" : tag)); setPicked(new Set()); };
  const show = (v: ProductsView) => {
    if (v === view) return;
    if (tableDirty) { setLeavingTo(v); setLeaving(true); return; }
    if (v === "table") { setViewFilter("all"); setTagFilter(""); setSearchQuery(""); setPicked(new Set()); }
    setView(v);
  };
  const menuFilters: { id: CatalogViewFilter; label: string; count: number | undefined }[] = [
    { id: "draft", label: "Drafts", count: filterCounts.draft },
    { id: "noPhoto", label: "No photos", count: noPhotoCount },
    { id: "unsold", label: `Not sold in ${REPORT_DAYS} days`, count: unsold ? unsold.size : undefined },
  ];
  const menuPick = menuFilters.find((f) => f.id === viewFilter);
  const menuText = [menuPick?.label, tagFilter].filter(Boolean).join(", ");
  const viewButton = (v: ProductsView, label: string, icon: ReactNode) => (
    <button type="button" className="bk-view" aria-pressed={view === v} aria-label={label} title={label} onClick={() => show(v)}>{icon}</button>
  );
  const tickedHere = shownRows.filter((b) => picked.has(b.id)).length;
  const allTicked = shownRows.length > 0 && tickedHere === shownRows.length;
  const tick = (id: string, on: boolean) => setPicked((p) => { const next = new Set(p); if (on) next.add(id); else next.delete(id); return next; });

  return (
    <div className="bk-list-page">
      <PageActions>
        <ActionMenu label={w("More ways to add books")} text="More" actions={[
          { label: w("Add several at once"), onSelect: () => setSeveralOpen(true) },
          { label: "Print line sheet", onSelect: () => printProducts(shownRows) },
          { label: "Import a spreadsheet", onSelect: () => setImportOpen(true) },
          ...(COMBINED ? [{ label: "Count stock", hint: "Stockroom", onSelect: () => { window.location.hash = "#inventory"; } }] : []),
        ]} />
        <PrimaryButton icon={<Plus size={16} aria-hidden />} onClick={onAdd}>{w("Add book")}</PrimaryButton>
      </PageActions>
      {books.some(isExampleProduct) && <p className="rp-hint" role="status" style={{ margin: 0 }}>Some of these are examples so your shop isn't empty. They disappear when you add your first real product.</p>}
      <div className="bk-bar" role="search" aria-label={w("Search and filter books")}>
        {view === "table" ? <strong className="bk-bar-note">Edit in a table</strong> : <>
          <FilterTabs label={w("Which books to show")} value={menuPick ? "" : viewFilter} onChange={pickFilter} tabs={[
            { id: "all", label: "All", count: filterCounts.all },
            { id: "published", label: "On sale online", count: filterCounts.published },
            { id: "low", label: "Running low", count: filterCounts.low },
            { id: "soldOut", label: "Sold out", count: filterCounts.soldOut },
            { id: "attention", label: "To tidy up", count: attentionCount },
          ]} />
          <SearchField label={w("Search books")} placeholder="Search" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setPicked(new Set()); }} />
          <ActionMenu label={menuText ? `Filter: ${menuText}` : "More filters"} text={menuText || "Filter"} pressed={!!menuText} actions={[
            ...menuFilters.map((f) => ({ label: f.label, hint: f.count === undefined ? "…" : String(f.count), checked: viewFilter === f.id, onSelect: () => pickFilter(f.id) })),
            ...tagList.map((t) => ({ label: `Tag: ${t.tag}`, hint: String(t.count), checked: tagFilter === t.tag, onSelect: () => pickTag(t.tag) })),
            ...(menuText ? [{ label: "Show everything", onSelect: () => { pickFilter("all"); setTagFilter(""); } }] : []),
          ]} />
        </>}
        <div className="bk-view-switch" role="group" aria-label="How to show your products">
          {viewButton("photos", "Photos", <LayoutGrid size={17} aria-hidden />)}
          {viewButton("list", "List", <List size={17} aria-hidden />)}
          {viewButton("table", "Edit in a table", <Table2 size={17} aria-hidden />)}
        </div>
      </div>
      {view === "table" && <ProductTable books={books} categories={siteCategories} linked={linkedStock} onSaved={loadBooks} onDirty={setTableDirty} />}
      {view !== "table" && <>
      {unsoldOnly && <p className="bk-views-note">{w(`Live books with no paid order in the last ${REPORT_DAYS} days, longest wait first. Try a sale, a collection or a new photo.`)}</p>}
      {attentionOnly && <p className="bk-views-note">{w("Live books shoppers can see that are missing a photo, a weight, stock, a fact the law asks for, or what Google needs to show them well.")}</p>}
      {attentionOnly && attentionCount === 0 && <p className="rp-hint" role="status" style={{ margin: 0 }}>Nothing needs attention now.</p>}
      {attentionOnly && kindCheck.length > 0 && (
        <p className="rp-hint bk-photo-nudge" role="status" style={{ margin: 0 }}>
          {kindCheck.length === 1 ? "1 product has a suggested kind to check." : `${kindCheck.length} products have a suggested kind to check.`}{" "}
          {"Kinds help shoppers filter, Google list them and tax follow them."}{" "}
          <button type="button" className="rp-link" onClick={() => setKindsOpen(true)}>Check kinds</button>
        </p>
      )}
      {(tagFilter || searchQuery || (viewFilter !== "all" && !attentionOnly)) && shownRows.length === 0 && (
        <p className="rp-hint" role="status" style={{ margin: 0 }}>{w("No books match these filters.")} <button type="button" className="rp-link" onClick={() => { setTagFilter(""); setSearchQuery(""); setViewFilter("all"); }}>Clear filters</button></p>
      )}
        {lastBulk && picked.size === 0 && (
          <div className="bk-bulk" role="status">
            <strong>{lastBulk.label}</strong>
            <button type="button" className="bk-bulk-btn" onClick={() => void undoBulk()} disabled={drafting}>Undo</button>
            <button type="button" className="bk-bulk-clear" onClick={() => setLastBulk(null)}>Done</button>
          </div>
        )}
        {picked.size > 0 && (
          <div className="bk-bulk" role="region" aria-label={w("Selected books")}>
            <strong>{picked.size} selected</strong>
            <button type="button" className="bk-bulk-btn" onClick={() => setBulkKind("publish")} disabled={drafting}>Publish</button>
            <button type="button" className="bk-bulk-btn" onClick={() => setBulkKind("draft")} disabled={drafting}>{drafting ? "Saving…" : "Set as draft"}</button>
            <button type="button" className="bk-bulk-btn" onClick={() => setBulkKind("price")} disabled={drafting}>Change price</button>
            <button type="button" className="bk-bulk-btn" onClick={() => setSaleOpen(true)} disabled={drafting}>Put on sale</button>
            <ActionMenu label="More actions for the selected products" actions={[
              { label: "Add to collection", onSelect: () => setCollecting(true) },
              { label: "Add a tag", onSelect: () => setBulkKind("tagAdd") },
              { label: "Change kind", onSelect: () => setBulkKind("kind") },
              { label: "Print line sheet", onSelect: () => printProducts(books.filter(b => picked.has(b.id))) },
              { label: "Remove a tag", onSelect: () => setBulkKind("tagRemove") },
              { label: "End sale", onSelect: () => void endSale() },
              { label: "Shipping rate", onSelect: () => setBulkKind("shipping") },
              { label: "Archive", onSelect: () => setBulkKind("archive") },
            ]} />
            <button type="button" className="bk-bulk-clear" onClick={() => setPicked(new Set())}>Clear</button>
          </div>
        )}
        {view === "photos" && shownRows.length > 0 && (
          <ul className="bk-cards" aria-label={w("Books")} data-picking={picked.size > 0 || undefined}>
            {shownRows.map((b) => {
              const stock = stockOf(b);
              const st = listStatus(b, stock);
              const low = st.text === "Live" && stock.kind === "low";
              const left = Number.isFinite(stock.count) && stock.kind !== "soldout" ? `${stockText(b, stock.count)} left` : "";
              const why = attentionOnly ? (reasons.get(b.id) || []).join(", ") : unsoldOnly && unsold?.has(b.id) ? unsoldWhy(b.id) : "";
              const name = b.title || "Untitled";
              const by = bookAuthor(b, authors);
              return (
                <li key={b.id} className="bk-card" data-picked={picked.has(b.id) || undefined} onClick={() => onEdit(b)}>
                  <Photo src={productPhoto(b)} name={name} className="bk-card-photo" />
                  {(low || st.text !== "Live") && <span className="bk-card-pill" data-tone={low ? "low" : st.text === "Sold out" ? "out" : undefined}>{low ? "Running low" : st.text}</span>}
                  <label className="bk-card-tick" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${name}`} checked={picked.has(b.id)} onChange={(e) => tick(b.id, e.target.checked)} /></label>
                  <div className="bk-card-words">
                    <button type="button" className="bk-card-name" onClick={(e) => { e.stopPropagation(); onEdit(b); }}>{name}</button>
                    <span className="bk-card-menu" onClick={(e) => e.stopPropagation()}>{actionsOf(b)}</span>
                    {by && <span className="bk-card-by">{by}</span>}
                    <span className="bk-card-price">{quickCell(b, priceInfo(b).text, "Price")}</span>
                    {left && <span className="bk-card-left">{quickCell(b, left, "Stock")}</span>}
                    {why && <span className="bk-card-why">{why}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {view === "list" && shownRows.length > 0 && <div className="bk-table-card">
        {/* A column that is empty on every row is left out (critique, 9 December 2026). */}
        <table className="bk-list">
          <caption className="rp-sr-only">{w("Books")}</caption>
          <thead><tr>
            <th scope="col" className="bk-check"><input type="checkbox" aria-label={w("Select every book")} checked={allTicked}
              ref={(el) => { if (el) el.indeterminate = tickedHere > 0 && !allTicked; }}
              onChange={(e) => setPicked(e.target.checked ? new Set(shownRows.map((b) => b.id)) : new Set())} /></th>
            <th scope="col">{w("Book")}</th>
            {showFormat && <th scope="col" className="bk-wide">{sellsBooks(sells) ? "Format · ISBN" : "Format · item code"}</th>}
            <th scope="col" className="bk-num">Price</th>
            {showOnline && <th scope="col" className="bk-num bk-wide">Online</th>}
            {showRoom && <th scope="col" className="bk-num bk-wide">Stockroom</th>}
            <th scope="col">Status</th>
            <th scope="col"><span className="rp-sr-only">Actions</span></th>
          </tr></thead>
          <tbody>
            {shownRows.map((b) => {
              const stock = stockOf(b);
              const st = listStatus(b, stock);
              const by = bookAuthor(b, authors);
              return (
                <tr key={b.id} onClick={() => onEdit(b)} data-picked={picked.has(b.id) || undefined}>
                  <td className="bk-check" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${b.title || "Untitled"}`} checked={picked.has(b.id)} onChange={(e) => tick(b.id, e.target.checked)} /></td>
                  <td>
                    <span className="bk-list-book">
                      <Photo src={productPhoto(b)} name={b.title || ""} size={48} />
                      <span className="bk-list-who">
                        <button type="button" className="bk-list-title" onClick={(e) => { e.stopPropagation(); onEdit(b); }}>{b.title || "Untitled"}</button>
                        {by && <span className="bk-list-sub">{by}</span>}
                        {attentionOnly && (reasons.get(b.id) || []).length > 0 && <span className="bk-list-why">{(reasons.get(b.id) || []).join(" · ")}</span>}
                        {unsoldOnly && unsold?.has(b.id) && <span className="bk-list-why">{unsoldWhy(b.id)}</span>}
                      </span>
                    </span>
                  </td>
                  {showFormat && <td className="bk-list-mono bk-wide">{[b.format, b.isbn || b.sku].filter(Boolean).join(" · ") || "—"}</td>}
                  <td className="bk-num">{quickCell(b, priceInfo(b).text, "Price")}</td>
                  {showOnline && <td className="bk-num bk-wide">{quickCell(b, Number.isFinite(stock.count) ? stockText(b, stock.count) : "—", "Stock")}</td>}
                  {showRoom && <td className="bk-num bk-wide">{onHand ? stockroomCount(b.id, links, onHand) ?? "—" : "…"}</td>}
                  <td><StatusBadge tone={st.tone} glyph={false}>{st.text}</StatusBadge></td>
                  <td className="bk-list-act" onClick={(e) => e.stopPropagation()}>{actionsOf(b)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>}
      </>}
      {importDialog}
      {severalDialog}
      {kindsOpen && <KindReviewDialog books={kindCheck} onClose={() => setKindsOpen(false)}
        onSave={async (changes) => { await savePatches(changes, (n) => `${n} kind${n === 1 ? "" : "s"} confirmed.`); setKindsOpen(false); }} />}
      {bulkKind && <BulkChangeDialog kind={bulkKind} books={books.filter((b) => picked.has(b.id))} allBooks={books} onClose={() => setBulkKind(null)}
        onSave={async (plan) => {
          const said: Record<BulkKind, (n: string) => string> = {
            kind: (n) => `Changed the kind of ${n}.`,
            publish: (n) => `Published ${n}.`, draft: (n) => `Moved ${n} to drafts. They're off the shop until you publish them.`,
            archive: (n) => `Archived ${n}.`, price: (n) => `Changed the price of ${n}.`, shipping: (n) => `Changed the shipping rate of ${n}.`,
            tagAdd: (n) => `Tagged ${n}.`, tagRemove: (n) => `Took the tag off ${n}.`,
          };
          await runBulk(plan, said[bulkKind]); setBulkKind(null);
        }} />}
      {collecting && <AddToCollectionDialog books={books.filter((b) => picked.has(b.id))} onClose={() => setCollecting(false)} />}
      {quick && <QuickEditDialog book={books.find((x) => x.id === quick.id) || quick} linked={linkedStock} onClose={() => setQuick(null)} onSaved={loadBooks} />}
      {saleOpen && <BulkSaleDialog books={books.filter((b) => picked.has(b.id))} onClose={() => setSaleOpen(false)}
        onSave={async (changes) => {
          await runBulk({ changes: changes.map((c: any) => ({ id: c.id, title: c.title || "", patch: c.patch, from: String(c.from ?? ""), to: String(c.to ?? "") })), skipped: [] }, (n) => `Put ${n} on sale.`);
          setSaleOpen(false);
        }} />}
      <ConfirmDialog open={leaving} title="Leave without saving?" confirmLabel="Leave without saving"
        message="Your changes in the table aren't saved yet. They'll be lost." tone="danger"
        onConfirm={() => { setLeaving(false); setTableDirty(false); setView(leavingTo); }} onCancel={() => setLeaving(false)} />
      {askWhere && <DeleteProductDialog book={deleting} books={books} title={`Delete ${deleting.title || "this product"}?`} note={referenceText.trim() || undefined}
        onDelete={(to) => { const b = deleting; setDeleting(null); void deleteOne(b, to); }} onClose={() => setDeleting(null)} />}
      <ConfirmDialog open={!!deleting && !askWhere} title={w("book") === "book" ? "Delete this title?" : "Delete this product?"} confirmLabel={w("book") === "book" ? "Delete title" : "Delete product"}
        message={deleting ? `Are you sure you want to delete “${deleting.title}”? This cannot be undone.${referenceText}` : ""}
        onConfirm={() => { const b = deleting; setDeleting(null); deleteOne(b); }} onCancel={() => setDeleting(null)} />
    </div>
  );
}
