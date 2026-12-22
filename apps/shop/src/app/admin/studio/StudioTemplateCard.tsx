// Page › Book page / Collection page template (Studio 2.8): which layout is being edited (the default or an
// alternate), who uses it, and Create / Rename / Delete. Alternates: features/site/templateAlternates.ts.
import { useShopWords } from "../shopWords";
import { ChevronDown, Copy, Pencil, Trash2 } from "lucide-react";
import { ALT_BASE_LABELS, alternatesFor, altSurface, bookTemplateSurface, parseAltSurface, type AltBase } from "../../features/site/templateAlternates";

type Props = {
  design: any;
  /** The template being edited: "productPage", "storefront", "collectionPage" or an alternate surface. */
  templateId: string;
  books: { slug: string; title: string; templateId?: string }[];
  previewBookSlug?: string;
  onSwitch: (templateId: string) => void;
  onPreviewBook: (slug: string) => void;
  onCreate: (base: AltBase, from: string) => void;
  onRename: (base: AltBase, id: string, name: string) => void;
  onDelete: (base: AltBase, id: string, name: string) => void;
};

export function templateBaseOf(templateId: string): AltBase | null {
  // The shop page and the category pages are one design (22 December 2026).
  if (templateId === "storefront") return "collectionPage";
  if (templateId === "productPage" || templateId === "collectionPage") return templateId;
  return parseAltSurface(templateId)?.base || null;
}

export function StudioTemplateCard(p: Props) {
  const w = useShopWords();
  const base = templateBaseOf(p.templateId);
  if (!base) return null;
  const alt = parseAltSurface(p.templateId);
  const list = alternatesFor(p.design, base);
  const current = alt ? list.find(t => t.id === alt.id) : null;
  const kind = w(ALT_BASE_LABELS[base]);
  const categories: any[] = (Array.isArray(p.design?.categories) ? p.design.categories : []).filter((c: any) => c && typeof c === "object");
  const users = base === "productPage"
    // A book uses a layout it picked itself or one its category gives it (bookTemplateSurface).
    ? p.books.filter(b => { const surface = bookTemplateSurface(p.design, b); return alt ? surface === `productPage~${alt.id}` : surface !== "productPage"; }).map(b => b.title)
    : categories.filter(c => (alt ? c.templateId === alt.id : c.templateId && list.some(t => t.id === c.templateId))).map(c => c.name);
  const noun = base === "productPage" ? w("book") : "category";
  const assignHint = base === "productPage"
    ? w("Choose a book's template in Books › edit › Categories & tags › Book page template, or give a whole category one in Menus › Shop categories › Edit › Product page layout.")
    : "Choose a category's template in Menus › Shop categories › Edit › Collection page template.";

  return (
    // One quiet row says which products (or categories) this page is for; the rest opens under it.
    <details key={p.templateId} className="studio-template-card" data-studio-panel="template">
      <summary><span><small>{base === "productPage" ? w("Books using this page") : "Pages using this design"}</small>
        <strong>{alt ? current?.name || "Its own page" : `${base === "collectionPage" ? "Shop and every" : "Every"} ${noun}${users.length ? ` but ${users.length}` : ""}`}</strong></span>
        <ChevronDown size={18} aria-hidden="true" /></summary>
      <div className="studio-template-body">
      <label className="studio-scheme-field">{kind} template
        <select value={p.templateId} onChange={e => p.onSwitch(e.target.value)} aria-label={`${kind} template to edit`}>
          <option value={alt || base === "productPage" ? (base === "collectionPage" ? "storefront" : base) : p.templateId}>Default ({base === "collectionPage" ? "the shop page and every" : "every"} {noun} unless chosen otherwise)</option>
          {list.map(t => <option key={t.id} value={altSurface(base, t.id)}>{t.name}</option>)}
        </select>
      </label>
      <p className="studio-hint">
        {alt
          ? users.length ? `Used by ${users.length} ${noun}${users.length === 1 ? "" : "s"}: ${users.slice(0, 4).join(", ")}${users.length > 4 ? "…" : ""}.` : `No ${noun} uses this template yet.`
          : users.length ? `${users.length} ${noun}${users.length === 1 ? " uses" : "s use"} another template; every other ${noun} uses this one.` : `Every ${noun} uses this layout.`}
        {" "}{assignHint}
        {alt && base === "productPage" && " Its sections are its own; colours and fonts follow the default unless you set them for this page."}
        {alt && base === "collectionPage" && " It has its own sections; page styles follow the default collection page."}
      </p>
      {alt && base === "productPage" && p.books.length > 0 && (
        <label className="studio-scheme-field">Preview with
          <select value={p.previewBookSlug || ""} onChange={e => p.onPreviewBook(e.target.value)}>
            {p.books.map(b => <option key={b.slug} value={b.slug}>{b.title}</option>)}
          </select>
        </label>
      )}
      <div className="studio-scheme-actions">
        <button type="button" className="studio-link-button" onClick={() => p.onCreate(base, alt ? p.templateId : base)}><Copy size={13} aria-hidden /> New template from this one</button>
        {alt && current && <>
          <button type="button" className="studio-link-button" onClick={() => p.onRename(base, alt.id, current.name)}><Pencil size={13} aria-hidden /> Rename</button>
          <button type="button" className="studio-link-button" onClick={() => p.onDelete(base, alt.id, current.name)}><Trash2 size={13} aria-hidden /> Delete template</button>
        </>}
      </div>
      </div>
    </details>
  );
}
