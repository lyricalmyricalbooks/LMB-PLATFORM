import { useShopSells, useShopWords } from "../shopWords";
import { sellsBooks } from "../../../shared/shopSells";
import { alternatesFor } from "../../features/site/templateAlternates";
import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { adminApi } from "../api";
import { Checkbox, Dialog, PrimaryButton, SecondaryButton, SelectField, TextArea, TextField } from "../riso/components";
import { CATEGORIES } from "../../features/site/constants";
import { childCategories, normalizeCategories, parentOf, referenceCategoryLimit, referenceNavCategories, renameCategory, usesReferenceHeader } from "../../features/site/navItems";
import { ImageUploadButton } from "./ImageUploadButton";
import { deleteCategory, directlyAssigned, validateCategoryName, type CategoryAction } from "./categoryManager";
import { StudioSearchInput } from "./StudioSearchInput";

type Props = {
  design: any; published: any; onChange: (cats: any[]) => void; onReorder?: (cats: any[]) => void; onBooksChanged: (books: any[]) => void;
  /** Riso confirmation (Studio's askConfirm), asked before changes that write the live catalog at once. */
  confirm?: (opts: { title: string; message: string; confirmLabel?: string }) => Promise<boolean>;
};
export function StudioCategories({ design, published, onChange, onReorder, onBooksChanged, confirm }: Props) {
  const w = useShopWords();
  const isBookShop = sellsBooks(useShopSells());
  const cats = normalizeCategories(Array.isArray(design.categories) ? design.categories : [...CATEGORIES]);
  const live = normalizeCategories(published.categories ?? [...CATEGORIES]);
  const [books, setBooks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<any>(null);
  const [deleting, setDeleting] = useState<any>(null);
  const [deleteMode, setDeleteMode] = useState("keep");
  const [destination, setDestination] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [bookSearch, setBookSearch] = useState("");
  const [action, setAction] = useState<CategoryAction>("add");
  const [membership, setMembership] = useState("all");

  const load = async () => {
    setLoading(true); setLoaded(false); setError("");
    try { setBooks(await adminApi.getCategoryBooks()); setLoaded(true); }
    catch { setError(w("Could not load the full catalog. Retry before changing book assignments.")); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const updateBooks = (updated: any[]) => {
    const byId = new Map(updated.map(b => [b.id, b]));
    const next = books.map(b => byId.get(b.id) || b);
    setBooks(next); onBooksChanged(next);
  };
  const open = (category: any) => {
    setEditor({ ...category }); setSelected([]); setBookSearch(""); setMembership("all");
    setDestination(""); setAction("add"); setError(""); setNotice("");
  };
  const saveDetails = () => {
    const validation = validateCategoryName(cats, editor.id, editor.name);
    if (validation) { setError(validation); return; }
    const index = cats.findIndex(c => c.id === editor.id);
    const next = index < 0 ? [...cats, { ...editor, name: editor.name.trim() }] : renameCategory(cats, index, editor.name)
      .map(c => {
        if (c.id !== editor.id) return c;
        const { templateId: _old, productTemplateId: _oldProduct, ...rest } = c;
        // No template = the key is left out (never saved as undefined).
        return { ...rest, description: editor.description, imageUrl: editor.imageUrl, showInNav: editor.showInNav, parentId: editor.parentId,
          ...(editor.templateId ? { templateId: editor.templateId } : {}), ...(editor.productTemplateId ? { productTemplateId: editor.productTemplateId } : {}) };
      });
    onChange(next); setEditor(null); setError(""); setNotice("Category details updated in your working design. Publish to update the shop.");
  };
  // Only existing saved-to-the-working-design categories can receive assignments.
  const current = editor && cats.find(c => c.id === editor.id);
  const liveCurrent = current && live.find(c => c.id === current.id);
  const dirtyDetails = editor && (!current || ["name", "description", "imageUrl", "showInNav", "parentId", "templateId", "productTemplateId"].some(k => (editor[k] ?? "") !== (current[k] ?? "")));
  const filteredBooks = books.filter(b => (!bookSearch || `${b.title || ""} ${b.sku || ""} ${b.isbn || ""}`.toLowerCase().includes(bookSearch.toLowerCase()))
    && (membership === "all" || directlyAssigned(b, current) === (membership === "assigned")))
    .sort((a, b) => (a.title || "").localeCompare(b.title || ""));
  const saveAssignments = async () => {
    // Removing or moving books changes the live shop at once and Discard draft can't undo it: ask first.
    if (action !== "add" && confirm) {
      const target = cats.find(c => c.id === destination);
      const ok = await confirm({
        title: w(action === "move" ? "Move books now?" : "Remove books now?"),
        message: `${selected.length} ${w(selected.length === 1 ? "book" : "books")} will be ${action === "move" ? `moved from ${current?.name} to ${target?.name || "the chosen category"}` : `removed from ${current?.name}`}. This changes the live shop now; Discard draft won't undo it.`,
        confirmLabel: w(action === "move" ? "Move books" : "Remove books"),
      });
      if (!ok) return;
    }
    setBusy(true); setError("");
    try {
      const target = cats.find(c => c.id === destination);
      if (!loaded) throw new Error("Reload the full catalog before saving assignments.");
      const updated = await adminApi.updateCategoryBooks(selected, current, action, target);
      updateBooks(updated); setSelected([]);
      setNotice(w(`Saved assignments for ${updated.length} books to the live catalog.`));
    } catch (e: any) { setError(e.message || "Could not save assignments. Try again."); }
    finally { setBusy(false); }
  };
  const confirmDelete = async () => {
    // Removing or moving the books changes the live catalog at once (Discard draft can't undo it), like Save book assignments: ask first.
    if (deleteMode !== "keep" && confirm && deleting) {
      const target = cats.find(c => c.id === destination);
      const ok = await confirm({
        title: w(deleteMode === "move" ? "Move the books now?" : "Remove the books now?"),
        message: `${w("Every book")} in ${deleting.name} will be ${deleteMode === "move" ? `moved to ${target?.name || "the chosen category"}` : `taken out of ${deleting.name}`}. This changes the live shop now; Discard draft won't undo it. The category itself leaves the menu when you Publish.`,
        confirmLabel: w(deleteMode === "move" ? "Move books and delete" : "Remove books and delete"),
      });
      if (!ok) return;
    }
    setBusy(true); setError("");
    try {
      if (deleteMode !== "keep") {
        if (!loaded) throw new Error("Reload the full catalog before changing assignments.");
        // Refresh membership rather than deleting from a potentially old picker snapshot.
        const fresh = await adminApi.getCategoryBooks();
        setBooks(fresh); onBooksChanged(fresh);
        const ids = fresh.filter(b => directlyAssigned(b, deleting)).map(b => b.id);
        if (ids.length) await adminApi.updateCategoryBooks(ids, deleting, deleteMode === "move" ? "move" : "remove", cats.find(c => c.id === destination));
        const after = await adminApi.getCategoryBooks();
        setBooks(after); onBooksChanged(after);
        if (after.some(b => directlyAssigned(b, deleting)))
          throw new Error(w("Assignments were saved, but more books were assigned here during the update. The menu was kept. Retry deletion to include those books."));
      }
      onChange(deleteCategory(cats, deleting.id)); setDeleting(null);
      setNotice(w("Category removed from your working design. Publish to remove it from the shop menu. Books have been preserved."));
    } catch (e: any) { setError(e.message || "Could not delete this category. No menu changes were made."); }
    finally { setBusy(false); }
  };
  const move = (id: string, delta: number) => {
    const i = cats.findIndex(c => c.id === id), j = i + delta;
    if (j < 0 || j >= cats.length) return;
    const next = [...cats]; [next[i], next[j]] = [next[j], next[i]]; (onReorder || onChange)(next);
  };
  // The default (Reference) shop header shows only the first N visible top-level categories: say so per row.
  const refLimit = usesReferenceHeader(design) && design?.navOneList !== true ? referenceCategoryLimit(design) : 0;
  const refShown = new Set(refLimit ? referenceNavCategories(cats, design).map(c => c.id) : []);
  const menuState = (c: any) => c.showInNav === false ? "Hidden from menu"
    : refLimit && !parentOf(c, cats) && !refShown.has(c.id) ? "Not in the shop header" : "Shown in menu";
  const counted = (n: number) => w(n === 1 ? "1 book" : `${n} books`);
  const filteredCats = cats.filter(c => `${c.name} ${c.description || ""}`.toLowerCase().includes(search.toLowerCase()));
  const feedback = <>
    {error && <div role="alert" className="studio-inline-alert">{error}</div>}
    {notice && <div role="status" className="studio-inline-notice">{notice}</div>}
  </>;
  return <section className="studio-categories" data-studio-panel="menus:categories">
    <h3>Shop categories</h3>
    <p>{w("Menu changes wait for Publish. Books you add to a category show on your shop straight away.")}</p>
    {!editor && !deleting && feedback}
    {loading ? <p role="status">Loading full catalog…</p> : error && !editor && !deleting && <SecondaryButton onClick={load}>Retry catalog</SecondaryButton>}
    <StudioSearchInput ariaLabel="Find categories" placeholder="Find categories…" value={search} onChange={setSearch} />
    <SecondaryButton onClick={() => open({ id: `cat-${crypto.randomUUID()}`, name: "", description: "", imageUrl: "", showInNav: true, parentId: null })}>Add category</SecondaryButton>
    {refLimit > 0 && <p className="studio-hint" data-reference-limit={refLimit}>Your shop header shows the first {refLimit === 1 ? "category" : `${refLimit} categories`} in this order. To show more, go to Style › Shop page masthead & covers › Max categories in the nav.</p>}
    {cats.length === 0 ? (
      <div className="studio-list-empty">No categories yet. Add one to organize the shop.</div>
    ) : filteredCats.length === 0 ? (
      <div className="studio-list-empty space-y-2">
        <p>No categories match “{search}”.</p>
        <SecondaryButton size="sm" onClick={() => setSearch("")}>Clear search</SecondaryButton>
      </div>
    ) : filteredCats.map(c => <article key={c.id} className="studio-category-row">
      <button type="button" className="studio-category-open" onClick={() => open(c)} aria-label={`Edit ${c.name}`}>
        <strong>{c.name}</strong>
        <small>{[loading ? "Loading counts…" : !loaded ? "Counts unavailable" : counted(books.filter(b => directlyAssigned(b, c)).length), menuState(c), parentOf(c, cats) && `Under ${cats.find(p => p.id === parentOf(c, cats))?.name}`].filter(Boolean).join(" · ")}</small>
      </button>
      <button type="button" className="studio-icon-btn" disabled={cats[0].id === c.id} onClick={() => move(c.id, -1)} aria-label={`Move ${c.name} up`} title="Move up"><ChevronUp size={16} aria-hidden="true" /></button>
      <button type="button" className="studio-icon-btn" disabled={cats[cats.length - 1].id === c.id} onClick={() => move(c.id, 1)} aria-label={`Move ${c.name} down`} title="Move down"><ChevronDown size={16} aria-hidden="true" /></button>
      <button type="button" className="studio-icon-btn studio-icon-btn-danger" onClick={() => { setDeleting(c); setDeleteMode("keep"); setDestination(""); setError(""); setNotice(""); }} aria-label={`Delete ${c.name}`} title="Delete"><Trash2 size={15} aria-hidden="true" /></button>
    </article>)}
    <Dialog open={!!editor} onClose={() => { if (!busy) setEditor(null); }} title={current ? `Edit ${current.name}` : "Add category"} size="lg"
      footer={<><SecondaryButton disabled={busy} onClick={() => setEditor(null)}>Cancel</SecondaryButton><PrimaryButton disabled={busy} onClick={saveDetails}>Apply category details</PrimaryButton></>}>
      {editor && <div className="studio-category-form">
        {feedback}
        <TextField label="Category name" value={editor.name} disabled={busy} onChange={e => setEditor({ ...editor, name: e.target.value })} />
        <TextArea label="Description" value={editor.description || ""} disabled={busy} onChange={e => setEditor({ ...editor, description: e.target.value })} />
        <TextField label="Category image URL (optional)" value={editor.imageUrl || ""} disabled={busy} onChange={e => setEditor({ ...editor, imageUrl: e.target.value })} />
        <ImageUploadButton label="Upload category image" disabled={busy} onUploaded={url => setEditor((current: any) => current && { ...current, imageUrl: url })} />
        <Checkbox label="Show in the shop menu" checked={editor.showInNav !== false} disabled={busy} onChange={e => setEditor({ ...editor, showInNav: e.target.checked })} />
        <SelectField label="Sits under" value={editor.parentId || ""} disabled={busy || childCategories(editor, cats).length > 0} onChange={e => setEditor({ ...editor, parentId: e.target.value || null })}>
          <option value="">Its own spot in the menu</option>{cats.filter(c => c.id !== editor.id && !parentOf(c, cats)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
        {childCategories(editor, cats).length > 0 && <p>Move this category’s children elsewhere before making it a subcategory.</p>}
        <SelectField label="Collection page template" value={editor.templateId || ""} disabled={busy}
          hint="Which layout this category's collection page uses. Make more in Page › Collection page template › New template from this one."
          onChange={e => { const { templateId: _old, ...rest } = editor; setEditor(e.target.value ? { ...rest, templateId: e.target.value } : rest); }}>
          <option value="">Default collection page</option>
          {alternatesFor(design, "collectionPage").map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </SelectField>
        <SelectField label={w("Product page layout")} value={editor.productTemplateId || ""} disabled={busy} data-category-product-layout
          hint={w("Every product here uses it, unless the product picks its own. Make more in Page › Book page template.")}
          onChange={e => { const { productTemplateId: _old, ...rest } = editor; setEditor(e.target.value ? { ...rest, productTemplateId: e.target.value } : rest); }}>
          <option value="">{w("Default book page")}</option>
          {alternatesFor(design, "productPage").map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </SelectField>
        {current && <>
          <h3>{w("Book assignments")}</h3>
          <p>{w("Counts show direct assignments, including earlier category names. Parent menus also include their children. PUBLICATIONS automatically shows every book on your website.")}</p>
          <p>{w("Assignments save immediately; Publish and Discard Draft do not undo them. They use the published category name so a discarded rename keeps books findable. Apply category details before changing assignments.")}</p>
          {!liveCurrent && <p>{w("Publish this new category before assigning books.")}</p>}
          <TextField label={isBookShop ? "Find books by title, item code or ISBN" : w("Find books by title or item code")} value={bookSearch} onChange={e => setBookSearch(e.target.value)} disabled={busy} />
          <SelectField label={w("Show books")} value={membership} onChange={e => setMembership(e.target.value)} disabled={busy}><option value="all">{w("All books")}</option><option value="assigned">Assigned here</option><option value="unassigned">Not assigned here</option></SelectField>
          <SecondaryButton disabled={busy || !loaded} onClick={() => setSelected(prev => [...new Set([...prev, ...filteredBooks.map(b => b.id)])].slice(0, 400))}>{w("Select matching books (up to 400)")}</SecondaryButton>
          <SecondaryButton disabled={busy} onClick={() => setSelected([])}>Clear selection</SecondaryButton>
          <div className="studio-category-books">{filteredBooks.map(b => <Checkbox key={b.id} label={`${b.title || w("Untitled book")} · ${b.status || "published"}${directlyAssigned(b, current) ? " · assigned" : ""}`} checked={selected.includes(b.id)} disabled={busy || loading} onChange={e => setSelected(e.target.checked ? [...selected, b.id] : selected.filter(id => id !== b.id))} />)}{!loading && !filteredBooks.length && <p>{w("No matching books.")}</p>}</div>
          <p>{selected.length} {w("books selected (maximum 400 per save).")}</p>
          <SelectField label="Assignment action" value={action} onChange={e => setAction(e.target.value as CategoryAction)} disabled={busy}><option value="add">Assign to this category</option><option value="remove">Remove from this category</option><option value="move">Move from this category to…</option></SelectField>
          {action === "move" && <SelectField label="Destination category" value={destination} onChange={e => setDestination(e.target.value)} disabled={busy}><option value="">Choose a category</option>{cats.filter(c => c.id !== current.id && live.some(p => p.id === c.id)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>}
          <PrimaryButton disabled={busy || !loaded || !liveCurrent || dirtyDetails || !selected.length || selected.length > 400 || (action === "move" && !destination)} onClick={saveAssignments}>{busy ? "Saving…" : w("Save book assignments")}</PrimaryButton>
        </>}
      </div>}
    </Dialog>
    <Dialog open={!!deleting} onClose={() => { if (!busy) setDeleting(null); }} title={`Delete ${deleting?.name || "category"}?`}
      footer={<><SecondaryButton disabled={busy} onClick={() => setDeleting(null)}>Cancel</SecondaryButton><PrimaryButton disabled={busy || (deleteMode !== "keep" && (!loaded || (deleteMode === "move" && !destination)))} onClick={confirmDelete}>{busy ? "Saving…" : "Delete category"}</PrimaryButton></>}>
      {deleting && <div className="studio-category-form">
        {feedback}
        <p>{w("Books are never deleted. Child categories become top-level categories. Publish afterward to remove this category from the shop menu.")}</p>
        <p>{loaded ? w(`${books.filter(b => directlyAssigned(b, deleting)).length} directly assigned books.`) : "Counts unavailable until the catalog loads."}</p>
        {books.filter(b => directlyAssigned(b, deleting)).length > 400 && <p>{w("For more than 400 assigned books, use Edit → Assigned here to move or remove up to 400 per save before deleting.")}</p>}
        <SelectField label={w("What happens to assigned books?")} value={deleteMode} disabled={busy || loading} onChange={e => setDeleteMode(e.target.value)}>
          <option value="keep">Keep their existing assignments (menu removal only)</option><option value="remove">Remove this category assignment</option><option value="move">Move them to another category</option>
        </SelectField>
        {deleteMode !== "keep" && <p>{w("Book assignments change immediately in the live catalog. Discard Draft will not undo them.")}</p>}
        {deleteMode === "move" && <SelectField label={w("Move books to")} value={destination} disabled={busy} onChange={e => setDestination(e.target.value)}><option value="">Choose a category</option>{cats.filter(c => c.id !== deleting.id && live.some(p => p.id === c.id)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>}
      </div>}
    </Dialog>
  </section>;
}
