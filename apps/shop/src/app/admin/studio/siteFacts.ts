// "Ask the Helper" in Studio (23 December 2026): the open page written down for the AI, and what each short id in it
// stands for. The AI answers with those ids (functions/shopWebsite.js); helperEdits.ts turns the answer into edits, and
// only an id that is in `refs` can be changed. Pure: it reads the design it is given and changes nothing.
import { DEFAULT_COLOR_SCHEMES } from "../../features/site/colorSchemes";
import { sectionBookQuery, selectBooks } from "../../features/site/merchandising";
import { isPagePart, isProductSurface, isRequiredPart, isShopSurface, partOf } from "../../features/site/pageParts";
import { groupLabel, isGroupSurface, SECTION_GROUP_KEYS } from "../../features/site/sectionGroups";
import { COPY_SCHEMA, getCopy, getCopyTemplate } from "../../features/site/storeCopy";
import { sectionHome } from "../../features/site/templateAlternates";
import { resolveProductDesign } from "../../features/site/surfaceDesign";
import { displayValue } from "../../features/site/dynamicSources";
import { getBlockFields, getBlocksKey, getSectionFields, SECTION_REGISTRY } from "../ThemeEditorExtensions";
import { addableFooterLinks, addableFooterPieces, FOOTER_PIECE_NAMES, FOOTER_TILES, footerGroupRows, footerPieces, footerTile, type FooterLinkRow } from "./footerPanel";
import { addableLinks, addablePieces, HEADER_TILES, headerLook, headerPieces, headerTile, menuRows, PIECE_NAMES } from "./headerPanel";
import { detailsApart, PHOTO_LAYOUTS, PHOTO_WAYS, photoLayout, pieceList, pieceName, pieceRows } from "./productPieces";
import { currentDesignId, designsToTry, sectionDesigns } from "./sectionDesigns";
import { SHOP_LAYOUTS, shopLayout, shopLook, shopPieceHidden, shopPieceList, shopPieceName } from "./shopPagePieces";
import { currentPairing, SITE_FONTS } from "./siteStyles";
import { STYLE_GROUPS, type StyleField } from "./styleSchema";
import { getSections, type Section, type SectionTarget } from "./studioModel";
import { buildStudioIndex, searchStudio, type SearchEntry } from "./studioSearch";
import { isCopyFieldAvailable, isSectionDesignAvailable, isStyleFieldAvailable, type StudioFeatures } from "./studioFeatures";

export type SiteCtx = {
  design: any;
  /** The part the owner has clicked, when there is one ("make this bigger"). */
  selectedId?: string | null;
  /** The page open in Studio, and its name ("Home page"). */
  surface: string; pageName: string;
  templates: { id: string; label: string }[];
  pages: any[]; books: any[]; settings: any;
  /** The shop's own words for things ("product" for "book"). */
  words: (text: string) => string;
  /** Live feature availability so Ask the Helper only sees enabled pages, parts, pieces, and settings. */
  features?: StudioFeatures;
};

export type Field = { key: string; label: string; kind: string; options?: { value: string; label: string }[]; min?: number; max?: number };
export type Ref =
  | { kind: "section"; id: string; type: string; surface: string; cards: Map<string, string> }
  | { kind: "product"; slug: string; title: string; categories: string[] }
  | { kind: "page"; id: string }
  | { kind: "header" | "footer" | "product-page" | "shop-page" | "menu" }
  | { kind: "headerPiece" | "footerPiece"; id: string; name: string }
  | { kind: "piece" | "shopPiece"; id: string; type: string; name: string }
  | { kind: "link"; key: string; label: string }
  | { kind: "footerLink"; id: string; label: string }
  | { kind: "linkToAdd"; key: string; label: string; footer: boolean }
  | { kind: "look"; field: StyleField }
  | { kind: "label"; key: string; label: string };
/** `ask`: the owner's own words. */
export type SiteFacts = { text: string; refs: Map<string, Ref>; ask: string };

const MAX_PRODUCTS = 200;
const LONG = 1200, SHORT = 240;
/** Parts the chat never adds or rewrites: code, an app's own block, and the ones only a starter places. */
export const NOT_BY_CHAT = new Set(["CustomHTMLSection", "AppBlockSection", "EphemeraRowSection", "ProductGridHeaderSection", "PageContentSection", "CompositionSection", "RowSection"]);
/** Fine-tuning, which stays in the settings panel. */
const FINE = /Mobile|Px$|Tracking|LineHeight|letterSpacing|Weight|focal|grain|Blend|Phone|^ownStyle$|^productSource$|^productSort$/i;
const WORD_KINDS = new Set(["text", "textarea", "richtext", "html"]);
const OPTION_KINDS = new Set(["select", "toggle", "range", "number"]);

export const metaOf = (type: string): any => (SECTION_REGISTRY as any[]).find((m) => m.type === type);
const fieldsOf = (type: string): Field[] => getSectionFields(type) as Field[];
export const wordFields = (type: string): Field[] => fieldsOf(type).filter((f) => WORD_KINDS.has(f.kind) || f.kind === "link");
export const cardFields = (type: string): Field[] => (getBlockFields(type) as Field[]).filter((f) => WORD_KINDS.has(f.kind) || f.kind === "link");
export const hasProductList = (type: string) => fieldsOf(type).some((f) => f.key === "manualSlugs");
export const schemesOf = (design: any): { id: string; name: string }[] => (design?.colorSchemes?.length ? design.colorSchemes : DEFAULT_COLOR_SCHEMES);
/** The setting that holds the one product a part shows (Featured product, Book spotlight). */
export const oneProductKey = (type: string): string | undefined => (hasProductList(type) ? undefined : fieldsOf(type).find((f) => f.kind === "book")?.key);
/** What can be set on a kind of part, besides its words: its everyday choices, its colour set and its category. */
export function optionFields(type: string, design: any): Field[] {
  if (isPagePart(type)) return [];
  return [
    ...fieldsOf(type).filter((f) => OPTION_KINDS.has(f.kind) && !FINE.test(f.key)),
    ...fieldsOf(type).filter((f) => f.kind === "category").map((f) => ({ ...f, label: "Category", kind: "select", options: (design?.categories || []).map((c: any) => { const name = typeof c === "string" ? c : c?.name; return { value: name, label: name }; }).filter((o: any) => o.value) })),
    { key: "colorSchemeId", label: "Colours of this part", kind: "select", options: [{ value: "", label: "Same as the page" }, ...schemesOf(design).map((s) => ({ value: s.id, label: s.name }))] },
  ];
}
export const cardsOf = (section: Section): any[] => section.settings?.[getBlocksKey(section.type)] || section.settings?.blocks || [];

const oneLine = (value: unknown, max: number) => { const s = String(displayValue(value) ?? "").replace(/\s+/g, " ").trim(); return s.length > max ? `${s.slice(0, max)}…` : s; };
export const plain = (value: unknown) => String(displayValue(value) ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
/** A part's name as the owner reads it: its own title, else what kind of part it is. */
export function partName(section: Section, words: (t: string) => string = (t) => t): string {
  const s = section.settings || {}, card = cardsOf(section)[0];
  const title = [s.title, s.headline, s.sectionTitle, s.heading, card && section.type === "SlideshowSection" ? card.title : ""].map(plain).find(Boolean);
  // A part with only running words goes by its first ones ("We fire the kiln once…"), not by what kind of part it is.
  const said = !title && !section.label ? plain(s.html || s.body || s.text).replace(/^[“"‘']+/, "") : "";
  if (said && !said.includes("{{")) return said.length > 32 ? `${said.slice(0, 30).trim()}…` : said;
  const kind = section.label || words(partOf(section.type)?.label || metaOf(section.type)?.label || "Part");
  return title && !title.includes("{{") ? (title.length > 44 ? `${title.slice(0, 42)}…` : title) : kind;
}
const choices = (f: Field) => f.kind === "toggle" ? "yes / no" : f.options ? f.options.map((o) => `${o.value || '""'} (${o.label})`).join(", ") : `${f.min ?? 0} to ${f.max ?? 100}`;
const optionNow = (f: Field, value: any) => (f.kind === "toggle" ? (value === undefined ? ((f as any).defaultValue ? "yes" : "no") : value ? "yes" : "no") : String(value ?? "") || '""');

/** The words of the ask worth looking up in Style and Text & labels. */
const SKIP = new Set("the and for with make put change want please that this have more less from into your our can you could would like look looks page website site shop first last them they are not but all add new bit very much too when where what page's just also instead should shows show".split(" "));
const askWords = (ask: string) => [...new Set((ask.toLowerCase().match(/[\p{L}\p{N}-]{3,}/gu) || []).filter((w) => !SKIP.has(w)))].slice(0, 10);
const COMMON_LOOKS = ["buttonStyle", "backgroundColor", "textColor", "primaryColor", "buttonColor", "buttonTextColor", "headerBg", "footerBg", "stickyHeader", "productColumnsDesktop", "imageAspectRatio"];
const LOOK_KINDS = new Set(["text", "textarea", "color", "toggle", "range", "number", "select"]);

const STYLE_BY_KEY = new Map(STYLE_GROUPS.flatMap((g) => g.fields.map((f) => [f.key, { field: f, group: g.title }] as const)));
const COPY_BY_KEY = new Map(COPY_SCHEMA.flatMap((g) => g.fields.map((f) => [f.key, { field: f, group: g.group }] as const)));
let index: SearchEntry[] | null = null;
function settingsFor(ask: string): { looks: string[]; labels: string[] } {
  index ||= buildStudioIndex({ styleGroups: STYLE_GROUPS, copySchema: COPY_SCHEMA, templates: [], pages: [], sectionsByTemplate: {}, sectionLabel: (t) => t, ai: false });
  const looks = new Set<string>(), labels = new Set<string>();
  for (const query of [ask, ...askWords(ask)]) {
    let taken = 0;
    for (const hit of searchStudio(index, query, { limit: 16 })) {
      if (taken >= 6) break;
      if (hit.target.type === "style" && hit.target.key && !/^(regions|elements)\./.test(hit.target.key)) { looks.add(hit.target.key); taken += 1; }
      else if (hit.target.type === "copy" && hit.target.key) { labels.add(hit.target.key); taken += 1; }
    }
  }
  return { looks: [...looks].slice(0, 24), labels: [...labels].slice(0, 24) };
}
export const lookNow = (design: any, key: string) => key.split(".").reduce((n: any, k) => n?.[k], headerLook(design));

/** Everything the AI is shown about the open page, for this ask. */
export function siteFacts(ctx: SiteCtx, ask: string): SiteFacts {
  const { design, surface, pages, books, settings, words: w } = ctx;
  const refs = new Map<string, Ref>(), out: string[] = [];
  const put = (id: string, ref: Ref) => { refs.set(id, ref); return id; };
  const line = (text = "") => { out.push(text); };

  line(`The page open now: ${ctx.pageName}.`);
  const others = ctx.templates.filter((t) => t.id !== surface);
  line(`Other pages: ${others.map((t, i) => `${put(`page${i + 1}`, { kind: "page", id: t.id })} = ${t.label}`).join("; ")}.`);
  line();
  line(`Colours in use on every page: page ${design.backgroundColor || "?"}, words ${design.textColor || "?"}, buttons and links ${design.primaryColor || "?"}, second colour ${design.secondaryColor || "?"}.`);
  line(`Letter styles (one in use: ${currentPairing(design) || `${design.headingFont || "?"} with ${design.bodyFont || "?"}`}): ${SITE_FONTS.map((f) => `${f.id} = ${f.label}: ${f.heading} with ${f.body}`).join("; ")}.`);

  // Products first, so a part can say which ones it shows.
  const idOf = new Map<any, string>();
  books.slice(0, MAX_PRODUCTS).forEach((b, i) => idOf.set(b, put(`p${i + 1}`, { kind: "product", slug: String(b.slug || b.id), title: String(b.title || ""), categories: (Array.isArray(b.categories) ? b.categories : [b.category]).filter(Boolean).map(String) })));

  let budget = 45_000;
  const types = new Set<string>();
  const part = (s: Section, i: string, where: string) => {
    const required = isRequiredPart(s.type), built = isPagePart(s.type), closed = NOT_BY_CHAT.has(s.type) && s.type !== "PageContentSection";
    const cards = new Map<string, string>();
    put(i, { kind: "section", id: s.id, type: s.type, surface: where, cards });
    const max = budget > 0 ? LONG : SHORT, from = out.length;
    line(`${i}: ${w(partOf(s.type)?.label || metaOf(s.type)?.label || s.type)}${s.visible === false ? ", hidden" : ""}${built ? ", stays" : ""}${required ? ", always shown" : ""}`);
    if (built || closed) return;
    types.add(s.type);
    const empty: string[] = [];
    for (const f of wordFields(s.type)) { const v = oneLine(s.settings?.[f.key], max); if (v) line(`  ${f.key} (${f.label}): ${JSON.stringify(v)}`); else empty.push(f.key); }
    if (empty.length) line(`  empty: ${empty.join(", ")}`);
    const options = optionFields(s.type, design);
    line(`  settings now: ${options.map((f) => `${f.key}=${optionNow(f, s.settings?.[f.key])}`).join(", ")}`);
    if (hasProductList(s.type)) {
      const shown = selectBooks(books, sectionBookQuery(s.settings, design.categories));
      line(`  products shown, in order: ${shown.slice(0, 24).map((b) => idOf.get(b)).filter(Boolean).join(", ") || "none"}${shown.length > 24 ? ` and ${shown.length - 24} more` : ""}`);
    }
    const one = oneProductKey(s.type);
    if (one) line(`  the one product it shows: ${idOf.get(books.find((b) => String(b.slug || b.id) === s.settings?.[one])) || "chosen by itself"}`);
    const list = cardsOf(s), fields = cardFields(s.type);
    list.slice(0, 40).forEach((card, n) => {
      const id = `c${n + 1}`; cards.set(id, card.id);
      line(`  card ${id}: ${fields.map((f) => [f.key, oneLine(card[f.key] ?? card.settings?.[f.key], max)]).filter(([, v]) => v).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(", ") || "no words"}`);
    });
    if (metaOf(s.type)?.blockType && fields.length) line(`  card fields: ${fields.map((f) => f.key).join(", ")}`);
    const swaps = designsToTry(s, SECTION_REGISTRY as any[]).filter((d) => !NOT_BY_CHAT.has(d.type)).slice(0, 14);
    if (swaps.length) line(`  other designs: ${swaps.map((d) => d.id).join(", ")}${currentDesignId(s) ? ` (now ${currentDesignId(s)})` : ""}`);
    budget -= out.slice(from).join("").length;
  };
  const target: SectionTarget = { kind: "template", id: sectionHome(surface) };
  let n = 0;
  line(); line(`Parts of this page, top to bottom (between the header and the footer):`);
  for (const s of getSections(design, target)) part(s, `s${++n}`, target.id);
  if (!n) line("none yet");
  for (const key of SECTION_GROUP_KEYS) {
    const list = getSections(design, { kind: "global", group: key });
    if (!list.length) continue;
    line(); line(`Parts on every page, ${groupLabel(key).toLowerCase()}:`);
    for (const s of list) part(s, `s${++n}`, key);
  }
  const clicked = ctx.selectedId && [...refs].find(([, r]) => r.kind === "section" && r.id === ctx.selectedId)?.[0];
  if (clicked) { line(); line(`The owner has clicked on ${clicked}: "this" or "here" means that part.`); }
  if (types.size) {
    line(); line("What each setting can be:");
    for (const type of types) line(`${w(metaOf(type)?.label || type)}: ${optionFields(type, design).filter((f) => f.key !== "colorSchemeId").map((f) => `${f.key} (${f.label}): ${choices(f)}`).join("; ") || "nothing else"}`);
    line(`colorSchemeId on any part: ${[`"" (Same as the page)`, ...schemesOf(design).map((s) => `${s.id} (${s.name})`)].join(", ")}`);
  }

  line(); line("Header, on every page:");
  put("header", { kind: "header" });
  line(`header: layout now ${headerTile(design)}. Swap to: ${HEADER_TILES.map((t) => `${t.id} (${t.label})`).join(", ")}`);
  const menu = menuRows(design, pages, getCopy(design, "navShopLabel"));
  for (const p of headerPieces(design, settings, menu.length, ctx.features)) line(`${put(`header.${p.id}`, { kind: "headerPiece", id: p.id, name: PIECE_NAMES[p.id] })}: ${p.name}, ${p.hidden ? "hidden" : `shown${p.value ? ` (${p.value})` : ""}`}`);
  const morePieces = addablePieces(design, settings, ctx.features);
  if (morePieces.length) line(`Can be shown too: ${morePieces.map((id) => put(`header.${id}`, { kind: "headerPiece", id, name: PIECE_NAMES[id] })).join(", ")}`);
  line(`header.announcement also takes "words" with field "text".`);
  put("menu", { kind: "menu" });
  line(`Menu links, in order, each a part of its own (to rename one: "words", part "menu.1" and so on, field "label"; also "move", "remove"): ${menu.map((r, i) => `${put(`menu.${i + 1}`, { kind: "link", key: r.key, label: r.label })} = ${r.label}`).join("; ") || "none"}`);
  const links = addableLinks(design, pages, getCopy(design, "navShopLabel"));
  if (links.length) line(`Links you can add ("add", part "menu"): ${links.slice(0, 40).map((l, i) => `${put(`link${i + 1}`, { kind: "linkToAdd", key: l.key, label: l.label, footer: false })} = ${l.label}`).join("; ")}`);
  line(`To add a link of the owner's own: "add", part "menu" (or "footer"), value "own", words label and address (an address starting with https://, mailto: or /).`);

  line(); line("Footer, on every page:");
  put("footer", { kind: "footer" });
  const groups = footerGroupRows(design, settings, pages);
  line(`footer: layout now ${footerTile(design) || "columns"}. Swap to: ${FOOTER_TILES.map((t) => `${t.id || "columns"} (${t.label})`).join(", ")}`);
  for (const p of footerPieces(design, settings, groups.reduce((sum, g) => sum + g.links.length, 0), ctx.features)) line(`${put(`footer.${p.id}`, { kind: "footerPiece", id: p.id, name: FOOTER_PIECE_NAMES[p.id] })}: ${p.name}, ${p.hidden ? "hidden" : `shown${p.value ? ` (${p.value})` : ""}`}`);
  const moreFooter = addableFooterPieces(design, settings, ctx.features);
  if (moreFooter.length) line(`Can be shown too: ${moreFooter.map((id) => put(`footer.${id}`, { kind: "footerPiece", id, name: FOOTER_PIECE_NAMES[id] })).join(", ")}`);
  let f = 0;
  const footerLinks = (rows: FooterLinkRow[]): string[] => rows.flatMap((r) => [`${put(`footerlink.${++f}`, { kind: "footerLink", id: r.id, label: r.label })} = ${r.label}`, ...footerLinks(r.children)]);
  line(`Footer links ("words" with field "label", "remove"): ${groups.map((g) => `${g.heading || "Links"}: ${footerLinks(g.links).join("; ") || "none"}`).join(" | ")}`);
  const toFoot = addableFooterLinks(design, settings, pages);
  if (toFoot.length) line(`Links you can add ("add", part "footer"): ${toFoot.slice(0, 40).map((l, i) => `${put(`flink${i + 1}`, { kind: "linkToAdd", key: l.key, label: l.label, footer: true })} = ${l.label}`).join("; ")}`);

  if (isProductSurface(surface)) {
    const look = resolveProductDesign(design, surface);
    line(); line("Photos and buying (the main part of this page):");
    put("product", { kind: "product-page" });
    line(`product: layout now ${photoLayout(look) || "its own"}. Swap to: ${PHOTO_LAYOUTS.map((t) => `${t.id} (${t.label})`).join(", ")}`);
    line(`product, the photos now: ${look?.productImageLayout === "stack" ? "column" : look?.productImageLayout || "slider"}. Swap to: ${PHOTO_WAYS.map((t) => `${t.id} (${t.label})`).join(", ")}`);
    for (const b of pieceRows(pieceList(design, surface), detailsApart(look))) line(`${put(`product.${b.id}`, { kind: "piece", id: b.id, type: b.type, name: pieceName(b.type) })}: ${pieceName(b.type)}${b.hidden ? ", hidden" : ""}${wordKeys(b.type).length ? `, words ${wordKeys(b.type).map((k) => `${k}=${JSON.stringify(oneLine(b.settings?.[k], SHORT))}`).join(", ")}` : ""}`);
    line(`Pieces you can add ("add", part "product"): text (Short note: bold, text), collapsible (Fold-out note: heading, body), badge (label)`);
  }
  if (isShopSurface(surface)) {
    const look = shopLook(design);
    line(); line("Products (the main part of this page):");
    put("shop", { kind: "shop-page" });
    line(`shop: layout now ${shopLayout(look) || "grid"}. Swap to: ${SHOP_LAYOUTS.map((t) => `${t.id || "grid"} (${t.label})`).join(", ")}`);
    for (const b of shopPieceList(design)) line(`${put(`shop.${b.id}`, { kind: "shopPiece", id: b.id, type: b.type, name: shopPieceName(b.type) })}: ${shopPieceName(b.type)}${shopPieceHidden(look, b) ? ", hidden" : ""}${wordKeys(b.type).length ? `, words ${wordKeys(b.type).map((k) => `${k}=${JSON.stringify(oneLine(b.settings?.[k], SHORT))}`).join(", ")}` : ""}`);
    line(`Pieces you can add ("add", part "shop"): text (Short note: text), collapsible (Fold-out note: heading, body)`);
  }

  const found = settingsFor(ask);
  if (ctx.features) {
    found.looks = found.looks.filter(key => isStyleFieldAvailable(ctx.features!, key));
    found.labels = found.labels.filter(key => isCopyFieldAvailable(ctx.features!, key));
  }
  line(); line(`Style settings, for every page ("option" with field "value"; a colour is #rrggbb):`);
  for (const key of new Set([...COMMON_LOOKS, ...found.looks])) {
    const hit = STYLE_BY_KEY.get(key);
    if (!hit || !LOOK_KINDS.has(hit.field.kind)) continue;
    const field = hit.field as Field, now = lookNow(design, key);
    line(`${put(`look.${key}`, { kind: "look", field: hit.field })}: ${w(field.label)} (${w(hit.group)}), now ${field.kind === "toggle" ? optionNow({ ...field, defaultValue: hit.field.defaultValue } as any, now) : JSON.stringify(oneLine(now ?? hit.field.defaultValue, SHORT))}${field.kind === "color" || WORD_KINDS.has(field.kind) ? "" : `, can be ${choices(field)}`}`);
  }
  // The Shop link's word is also a wording; it is offered once, as the menu link above.
  found.labels = found.labels.filter((key) => key !== "navShopLabel");
  if (found.labels.length) {
    line(); line(`Wording used around the website ("words" with field "value"):`);
    for (const key of found.labels) { const hit = COPY_BY_KEY.get(key); if (hit) line(`${put(`label.${key}`, { kind: "label", key, label: w(hit.field.label) })}: ${w(hit.field.label)} (${hit.group}): ${JSON.stringify(oneLine(getCopyTemplate(design, key), SHORT))}`); }
  }

  line(); line("Parts you can add (id = name; the fields to fill, cards in brackets):");
  for (const d of sectionDesigns(SECTION_REGISTRY as any[])) {
    if (NOT_BY_CHAT.has(d.type) || isPagePart(d.type)) continue;
    if (ctx.features ? !isSectionDesignAvailable(ctx.features, d) : (d.kind === "bookings" && settings?.bookingsLive !== true)) continue;
    const fill = d.id.includes("~") ? "" : `; ${fillFields(d.type).map((x) => x.key).join(", ")}${metaOf(d.type)?.blockType && cardFields(d.type).length ? ` [${cardFields(d.type).filter((x) => x.kind !== "link").map((x) => x.key).join(", ")}]` : ""}`;
    line(`${d.id} = ${w(d.label)}: ${w(d.description)}${fill}`);
  }

  line(); line(`The shop: ${getCopy(design, "siteName")}. ${idOf.size ? `Its products (id = name, categories):` : "It has no products yet."}`);
  if (idOf.size) line([...idOf].map(([b, id]) => { const r = refs.get(id) as Extract<Ref, { kind: "product" }>; return `${id} = ${oneLine(b.title, 80)}${r.categories.length ? `, ${r.categories.join("/")}` : ""}`; }).join("; "));
  if (books.length > MAX_PRODUCTS) line(`and ${books.length - MAX_PRODUCTS} more that aren't listed.`);
  line(`Addresses for buttons: / (home), /collections/all (every product)${pages.filter((p) => p?.status === "published").slice(0, 40).map((p) => `, /page/${p.slug} (${p.title || p.slug})`).join("")}`);
  return { text: out.join("\n"), refs, ask };
}

/** The words an added part needs before it can be shown: not the messages and field names it brings itself. */
const ITS_OWN = /aria|placeholder|message|^(name|email|phone|subject|message|labels?|prev|next|dot|sending|other|missing|all|soFar|total|freeAway|freeDone|removeText|inBox|viewText|soldOut|addText|addedText|failed|closeText|step|last|box|empty|noMatch|separator|tagNav|allTags|imageAlt|photo\dAlt|col[A-Z])|(Alt|Label)$/i;
export const fillFields = (type: string): Field[] => wordFields(type).filter((f) => f.kind !== "link" && (f.key === "buttonLabel" || !ITS_OWN.test(f.key)));
/** The words a product or shop piece the owner added carries. */
export const wordKeys = (type: string): string[] => ({ text: ["bold", "text"], collapsible: ["heading", "body"], badge: ["label"] } as Record<string, string[]>)[type] || [];
export { isGroupSurface };
