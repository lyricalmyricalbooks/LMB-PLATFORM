// "Ask the Helper" in Studio: the AI's answer (functions/shopWebsite.js) as a list of edits, and those edits on a
// design. Every edit is plain data: it survives a reload, can be taken out on its own (Undo), and does nothing when its
// part is gone. Nothing here writes to the draft: Studio shows `applySite(design, edits)` in the preview, and "Keep it"
// puts the same result in the draft as one step. Pure.
import { sectionBookQuery, selectBooks } from "../../features/site/merchandising";
import { isPagePart, isRequiredPart, isShopSurface } from "../../features/site/pageParts";
import { isGroupSurface } from "../../features/site/sectionGroups";
import { newMenuItem, type MenuItem } from "../../features/site/storeMenu";
import { sectionHome } from "../../features/site/templateAlternates";
import { resolveProductDesign } from "../../features/site/surfaceDesign";
import { getCopy, getCopyTemplate } from "../../features/site/storeCopy";
import { isRequired, updateBlock } from "../../features/site/productBlocks";
import { getBlockFields, getBlocksKey, getSectionFields, SECTION_REGISTRY } from "../ThemeEditorExtensions";
import { withContrast } from "./brandKit";
import { addFooterLink, addableFooterLinks, editFooterLink, FOOTER_TILES, footerPieceShown, footerTile, pickFooterTile, removeFooterLink, toggleFooterPiece, footerGroupRows, type FooterPieceId } from "./footerPanel";
import { addableLinks, addOwnLink, editOwnLink, HEADER_TILES, headerLook, headerTile, menuRows, nameLink, pickHeaderTile, pieceShown, removeLink, reorderLinks, togglePiece, type HeaderPieceId, type HeaderTile } from "./headerPanel";
import { addPiece, applyPieceAction, detailsApart, findPiece, layoutSettings, movePieceBefore, PHOTO_LAYOUTS, PHOTO_WAYS, photoLayout, pieceList, pieceName, pieceRows, reorderPieces, writePieces, type PhotoLayout, type PhotoWay } from "./productPieces";
import { sanitizeRichText } from "./richText";
import { designParts, designsToTry, sectionDesigns, withDesign } from "./sectionDesigns";
import { addShopPiece, applyShopPieceAction, reorderShopPieces, SHOP_LAYOUTS, shopLayout, shopLook, shopPieceHidden, shopPieceList, shopPieceName, toggleShopPiece, updateShopPiece, writeShopPieces } from "./shopPagePieces";
import { cardFields, cardsOf, fillFields, hasProductList, metaOf, NOT_BY_CHAT, oneProductKey, optionFields, partName, plain, wordFields, wordKeys, type Field, type Ref, type SiteCtx, type SiteFacts } from "./siteFacts";
import { applyPairing, applyPalette, SITE_FONTS } from "./siteStyles";
import { findBlock, getSections, makeSection, mapBlock, newId, removeBlock, withPageText, isPageTemplateId, type Section } from "./studioModel";
import { findSectionOwner, moveSectionTo, updateSectionsById, writeSections } from "./studioWorkflow";
import { writeDesignValue } from "../../features/site/designModel";
import { isSectionDesignAvailable } from "./studioFeatures";

export type SiteAct =
  | { a: "colours"; label: string; page: string; words: string; accent: string; band: string }
  | { a: "letters"; id: string }
  | { a: "set"; id: string; patch: Record<string, any> }
  | { a: "card"; id: string; card: string; patch: Record<string, string> }
  | { a: "cardAdd"; id: string; card: Record<string, any>; after: string }
  | { a: "cardOut"; id: string; card: string }
  | { a: "cardMove"; id: string; card: string; after: string }
  | { a: "move"; id: string; after: string }
  | { a: "show"; id: string; on: boolean }
  | { a: "add"; surface: string; section: Section; after: string | null }
  | { a: "swap"; id: string; to: string }
  | { a: "out"; id: string }
  | { a: "header"; to: HeaderTile } | { a: "footer"; to: string }
  | { a: "headerPiece"; id: string; on: boolean } | { a: "footerPiece"; id: string; on: boolean }
  | { a: "announce"; text: string }
  | { a: "linkName"; key: string; label: string } | { a: "linkOut"; key: string } | { a: "linkMove"; key: string; after: string }
  | { a: "linkAdd"; key: string } | { a: "linkOwn"; item: MenuItem }
  | { a: "footName"; id: string; label: string } | { a: "footOut"; id: string } | { a: "footAdd"; key: string } | { a: "footOwn"; item: MenuItem }
  | { a: "photos"; surface: string; to: PhotoLayout } | { a: "photoWay"; surface: string; to: PhotoWay }
  | { a: "piece"; surface: string; id: string; do: "show" | "hide" | "delete" | "words" | "move"; patch?: Record<string, string>; after?: string }
  | { a: "pieceAdd"; surface: string; type: string; patch: Record<string, string> }
  | { a: "shop"; to: string }
  | { a: "look"; key: string; value: any } | { a: "label"; key: string; value: string };

export type SiteEdit = {
  /** What it is about: a later edit with the same key takes this one's place. */
  key: string; label: string; where: string;
  /** Page and accent colours, or a product photo, beside the line. */
  swatch?: [string, string]; photo?: string;
  act: SiteAct;
};
export type SiteAnswer = {
  about: "website" | "other"; page?: string;
  colours?: { name: string; page: string; words: string; accent: string; band: string } | null;
  letters?: string;
  edits?: { do: string; part: string; place: string; value: string; items: string[]; words: { field: string; value: string }[] }[];
  publish?: boolean; say?: string;
};

const SAFE_LINK = /^(https:\/\/[^\s]+|mailto:[^\s]+|\/(?!\/)[^\s]*)$/i;
const HEX = /^#[0-9a-f]{6}$/i;
const EVERY = "On every page";
const clip = (text: string, max = 80) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
const quote = (text: string) => `“${text}”`;

/** What the AI wrote for one field, made safe for it; undefined when the field can't take it. */
export function cleanWords(field: Field, value: string): string | undefined {
  const text = value.trim();
  if (field.kind === "link") return SAFE_LINK.test(text) ? text : undefined;
  if (field.kind === "richtext" || field.kind === "html") {
    const html = /<(p|h[1-6]|ul|ol|blockquote)\b/i.test(text) ? text : text ? text.split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("") : "";
    return sanitizeRichText(html);
  }
  return text.replace(/<\/?[a-z][^>]*>/gi, "");
}
/** A setting's value from the AI's words, or undefined when it isn't one it can be. */
export function cleanOption(field: { kind: string; options?: { value: string }[]; min?: number; max?: number }, value: string): any {
  const v = value.trim().replace(/^""$/, "");
  if (field.kind === "toggle") return /^(yes|true|on)$/i.test(v) ? true : /^(no|false|off)$/i.test(v) ? false : undefined;
  if (field.kind === "color") return HEX.test(v) ? v.toLowerCase() : undefined;
  if (field.kind === "range" || field.kind === "number") { const n = Number(v); return v && Number.isFinite(n) ? Math.min(field.max ?? 100, Math.max(field.min ?? 0, n)) : undefined; }
  if (field.kind === "select") { const hit = field.options?.find((o) => String(o.value) === v) || field.options?.find((o) => String(o.value).toLowerCase() === v.toLowerCase()); return hit?.value; }
  return undefined;
}
const shownAs = (field: { kind: string; options?: { value: string; label: string }[] }, value: any): string =>
  field.kind === "toggle" ? (value ? "on" : "off") : field.options?.find((o) => o.value === value)?.label || String(value);

const LAYOUT_KINDS = new Set(["product-page", "shop-page", "header", "footer"]);
/** An edit whose meaning is plain but whose shape is off, put right: a layout sent as a setting, a choice sent without
 *  its setting's name (only when one setting has it), and the menu's only link named by the menu. Never a guess. */
function putRight(e: NonNullable<SiteAnswer["edits"]>[number], facts: SiteFacts, design: any): typeof e {
  const ref = facts.refs.get(e.part);
  if (e.do === "option" && ref && LAYOUT_KINDS.has(ref.kind)) return { ...e, do: "swap", value: e.value || e.words[0]?.value || "" };
  if (e.do === "option" && ref?.kind === "section" && e.value && !e.words.length) {
    const fits = optionFields(ref.type, design).filter((f) => f.options?.some((o) => o.value && String(o.value) === e.value));
    return fits.length === 1 ? { ...e, words: [{ field: fits[0].key, value: e.value }] } : e;
  }
  if (e.do === "words" && ref?.kind === "menu") {
    const links = [...facts.refs].filter(([, r]) => r.kind === "link");
    return links.length === 1 ? { ...e, part: links[0][0] } : e;
  }
  return e;
}

/** Places a new colour set already colours, and the words an owner names each by (English and French). */
const COLOURED_BY_SET: [key: RegExp, named: RegExp][] = [
  [/^footer/, /foot|bottom|pied de page/i], [/^(header|nav)/, /header|menu|en-t[eê]te/i], [/^button/, /button|bouton/i],
  [/^(text|muted|smallPrint)/, /text|words|writing|mots/i], [/^(background|surface)/, /background|fond/i],
  [/^(primary|secondary|link|border)/, /accent|link|line|lien|ligne/i],
];
/** A colour sent beside a whole new set, for a place the set colours and the owner never named: it only undoes the set
 *  ("calmer" came back with a bright footer, 23 December 2026). */
const undoesTheSet = (ref: Ref | undefined, ask: string) => ref?.kind === "look" && ref.field.kind === "color"
  && COLOURED_BY_SET.some(([key, named]) => key.test(ref.field.key) && !named.test(ask));

/** The edits an answer stands for, checked against what was on the page when it was asked, and how many it couldn't use. */
export function readSite(answer: SiteAnswer, facts: SiteFacts, ctx: SiteCtx): { edits: SiteEdit[]; missed: number } {
  const { design, surface, books, words: w } = ctx;
  const out: SiteEdit[] = [];
  let missed = 0;
  const c = answer.colours;
  if (c) out.push({ key: "colours", label: c.name, where: EVERY, swatch: [c.page, c.accent], act: { a: "colours", label: c.name, page: c.page, words: c.words, accent: c.accent, band: c.band } });
  const pair = answer.letters ? SITE_FONTS.find((f) => f.id === answer.letters) : null;
  if (pair) out.push({ key: "letters", label: `${pair.label} letters`, where: `${pair.heading} with ${pair.body}, on every page`, act: { a: "letters", id: pair.id } });
  else if (answer.letters) missed += 1;

  const sectionOf = (id: string) => findSectionOwner(design, id)?.section;
  // Where a part sits: "top" is "", a part's id is itself, "" is undefined (the end).
  const place = (value: string, own: (ref: Ref) => string | undefined): string | undefined => {
    if (/^top$/i.test(value)) return "";
    const ref = facts.refs.get(value);
    return ref ? own(ref) : undefined;
  };
  const pageWord = (where: string) => (isGroupSurface(where) ? EVERY : ctx.pageName);

  for (const said of answer.edits || []) {
    const e = putRight(said, facts, design);
    // The letters said a second time as a setting: already done above.
    if (pair && !facts.refs.has(e.part) && [e.value, ...e.words.map((x) => x.value)].includes(pair.id)) continue;
    const before = out.length;
    const ref = facts.refs.get(e.part);
    if (c && undoesTheSet(ref, facts.ask)) continue;
    const field = (name: string) => e.words.find((x) => x.field === name)?.value;
    const sayWords = (patch: Record<string, any>) => clip(Object.values(patch).map(plain).find((v) => v && !SAFE_LINK.test(v)) || "", 90);

    if (e.do === "add" && !ref && e.value) {
      const made = addedPart(e, facts, ctx);
      if (made) out.push(made);
    } else if (ref?.kind === "section") {
      const section = sectionOf(ref.id);
      const name = section ? partName(section, w) : "", type = ref.type;
      const closed = !section || NOT_BY_CHAT.has(type) && type !== "PageContentSection";
      const built = isPagePart(type);
      const inPart = `In ${quote(name)}`;
      if (e.do === "words" && section && !closed && !built) {
        const patch: Record<string, string> = {}, cards = new Map<string, Record<string, string>>();
        for (const x of e.words) {
          const [head, key] = x.field.split("."), card = key ? ref.cards.get(head) : undefined;
          const f = (card ? cardFields(type) : wordFields(type)).find((q) => q.key === (card ? key : x.field));
          const value = f && cleanWords(f, x.value);
          // Emptying words this part doesn't have asks for nothing, so it isn't something left undone.
          if (!f && !x.value.trim()) continue;
          if (!f || value === undefined || (key && !card)) { missed += 1; continue; }
          if (card) cards.set(card, { ...cards.get(card), [key]: value }); else patch[x.field] = value;
        }
        if (Object.keys(patch).length) out.push({ key: `words:${ref.id}`, label: `New words in ${quote(name)}`, where: sayWords(patch) || pageWord(ref.surface), act: { a: "set", id: ref.id, patch } });
        for (const [card, words] of cards) {
          const now = findBlock(cardsOf(section), card) as any;
          out.push({ key: `card:${card}`, label: `New words in ${quote(clip(plain(now?.title || now?.question || now?.heading || now?.name) || name, 44))}`, where: sayWords(words) || inPart, act: { a: "card", id: ref.id, card, patch: words } });
        }
      } else if (e.do === "option" && section && !closed && !built) {
        for (const x of e.words) {
          const f = optionFields(type, design).find((q) => q.key === x.field), value = f && cleanOption(f, x.value);
          if (!f || value === undefined) { missed += 1; continue; }
          const patch = f.key === "productCategory" ? { productCategory: value, ...(hasProductList(type) ? { productSource: "category" } : {}) } : { [f.key]: value };
          out.push({ key: `option:${ref.id}:${f.key}`, label: `${w(f.label.replace(/\s*\(.*$/, ""))}: ${w(shownAs(f, value))}`, where: inPart, act: { a: "set", id: ref.id, patch } });
        }
      } else if (e.do === "products" && section && hasProductList(type)) {
        const first = productsOf(e.items, facts), only = /^only$/i.test(e.value);
        if (first.length) {
          const what = together(first), photo = photoOf(first[0], books);
          out.push({
            key: `products:${ref.id}`, label: only ? `Only ${what}` : `${what} ${first.length > 1 ? "come" : "comes"} first`,
            where: `${inPart}. ${w("Books you add later won’t show here by themselves.")}`, ...(photo ? { photo } : {}),
            act: { a: "set", id: ref.id, patch: picked(first, only ? [] : selectBooks(books, sectionBookQuery(section.settings, design.categories))) },
          });
        }
      } else if (e.do === "products" && section && oneProductKey(type)) {
        const [first] = productsOf(e.items, facts), photo = first && photoOf(first, books);
        if (first) out.push({ key: `products:${ref.id}`, label: `Shows ${first.title}`, where: inPart, ...(photo ? { photo } : {}), act: { a: "set", id: ref.id, patch: { [oneProductKey(type)!]: first.slug } } });
      } else if (e.do === "move" && section) {
        // "The bottom", or after a shared part above the footer, is the end of this part's own page; after a shared part
        // under the header is its top. On the page that is where the owner sees it.
        const mates = findSectionOwner(design, ref.id)!.sections.filter((s) => s.id !== ref.id), last = mates.at(-1)?.id;
        const after = /^(bottom|end|last)$/i.test(e.place) ? last : place(e.place, (r) => (r.kind !== "section" || r.id === ref.id ? undefined : r.surface === ref.surface ? r.id : r.surface === "globalSections" ? last : r.surface === "headerSections" ? "" : undefined));
        const over = after ? sectionOf(after) : null;
        if (after !== undefined) out.push({ key: `move:${ref.id}`, label: `${quote(name)} moved`, where: over ? `Now after ${quote(partName(over, w))}` : "Now at the top", act: { a: "move", id: ref.id, after } });
      } else if ((e.do === "show" || e.do === "hide") && section && !isRequiredPart(type)) {
        const on = e.do === "show";
        if ((section.visible !== false) !== on) out.push({ key: `show:${ref.id}`, label: `${quote(name)} is ${on ? "showing" : "hidden"}`, where: pageWord(ref.surface), act: { a: "show", id: ref.id, on } });
      } else if (e.do === "remove" && section && !built) {
        const card = ref.cards.get(e.value) || ref.cards.get(e.place);
        if (card) out.push({ key: `card:${card}`, label: `Taken out of ${quote(name)}`, where: clip(plain(Object.values(findBlock(cardsOf(section), card) || {}).filter((v) => typeof v === "string" && v !== card)[0] || ""), 90), act: { a: "cardOut", id: ref.id, card } });
        else if (!e.value) out.push({ key: `out:${ref.id}`, label: `${quote(name)} removed`, where: pageWord(ref.surface), act: { a: "out", id: ref.id } });
      } else if (e.do === "swap" && section && !closed && !built) {
        const to = designsToTry(section, SECTION_REGISTRY as any[]).find((d) => d.id === e.value && !NOT_BY_CHAT.has(d.type));
        if (to) out.push({ key: `swap:${ref.id}`, label: `${quote(name)} has a new design`, where: w(to.label), act: { a: "swap", id: ref.id, to: to.id } });
      } else if (e.do === "add" && section && !closed && metaOf(type)?.blockType && cardFields(type).length) {
        const patch: Record<string, string> = {};
        for (const x of e.words) { const key = x.field.split(".").at(-1)!, f = cardFields(type).find((q) => q.key === key), v = f && cleanWords(f, x.value); if (v) patch[key] = v; }
        if (Object.keys(patch).length) {
          const card = { ...blankCard(type), ...patch, id: newId() };
          const after = ref.cards.get(e.place);
          out.push({ key: `card:${card.id}`, label: `Added to ${quote(name)}`, where: sayWords(patch), act: { a: "cardAdd", id: ref.id, card, after: after ?? (/^top$/i.test(e.place) ? "" : "end") } });
        }
      }
    } else if (ref?.kind === "header" && e.do === "swap") {
      const to = HEADER_TILES.find((t) => t.id === e.value);
      if (to && headerTile(design) !== to.id) out.push({ key: "header", label: `Header: ${to.label.toLowerCase()}`, where: EVERY, act: { a: "header", to: to.id } });
    } else if (ref?.kind === "footer" && e.do === "swap") {
      const to = FOOTER_TILES.find((t) => (t.id || "columns") === e.value);
      if (to && footerTile(design) !== to.id) out.push({ key: "footer", label: `Footer: ${to.label.toLowerCase()}`, where: EVERY, act: { a: "footer", to: to.id } });
    } else if (ref?.kind === "headerPiece") {
      const text = ref.id === "announcement" ? (field("text") || "").replace(/\s+/g, " ").trim().slice(0, 200) : "";
      if (text) out.push({ key: "announce", label: "Announcement", where: clip(text), act: { a: "announce", text } });
      else if (["show", "add", "hide", "remove"].includes(e.do)) {
        const on = e.do === "show" || e.do === "add", id = ref.id as HeaderPieceId;
        if (id !== "logo" && pieceShown(design, ctx.settings, id) !== on) out.push({ key: `header:${id}`, label: `${ref.name} ${on ? "shown" : "hidden"} in the header`, where: EVERY, act: { a: "headerPiece", id, on } });
      }
    } else if (ref?.kind === "footerPiece" && ["show", "add", "hide", "remove"].includes(e.do)) {
      const on = e.do === "show" || e.do === "add", id = ref.id as FooterPieceId;
      if (id !== "small" && footerPieceShown(design, ctx.settings, id) !== on) out.push({ key: `footer:${id}`, label: `${ref.name} ${on ? "shown" : "hidden"} in the footer`, where: EVERY, act: { a: "footerPiece", id, on } });
    } else if ((ref?.kind === "menu" || ref?.kind === "footer") && e.do === "add") {
      const foot = ref.kind === "footer", link = facts.refs.get(e.value), where = foot ? "In the footer, on every page" : "In the menu, on every page";
      if (link?.kind === "linkToAdd" && link.footer === foot) out.push({ key: `${foot ? "foot" : "link"}:${link.key}`, label: `Link added: ${link.label}`, where, act: { a: foot ? "footAdd" : "linkAdd", key: link.key } });
      else if (e.value === "own") {
        const label = plain(field("label") || "").slice(0, 60), address = (field("address") || "").trim();
        if (label && SAFE_LINK.test(address)) out.push({ key: `${foot ? "foot" : "link"}:own:${address}`, label: `Link added: ${label}`, where, act: { a: foot ? "footOwn" : "linkOwn", item: newMenuItem({ label, type: "url", value: address }) } });
      }
    } else if (ref?.kind === "link") {
      const label = plain(field("label") || "").slice(0, 60), where = "In the menu, on every page";
      if (e.do === "words" && label) out.push({ key: `link:${ref.key}`, label: `Menu link: ${label}`, where: `Was ${quote(ref.label)}`, act: { a: "linkName", key: ref.key, label } });
      else if (e.do === "remove" || e.do === "hide") out.push({ key: `link:${ref.key}`, label: `${quote(ref.label)} taken out of the menu`, where, act: { a: "linkOut", key: ref.key } });
      else if (e.do === "move") { const after = place(e.place, (r) => (r.kind === "link" && r.key !== ref.key ? r.key : undefined)); if (after !== undefined) out.push({ key: `linkmove:${ref.key}`, label: `${quote(ref.label)} moved in the menu`, where: after ? `Now after ${quote((facts.refs.get(e.place) as any).label)}` : "Now first", act: { a: "linkMove", key: ref.key, after } }); }
    } else if (ref?.kind === "footerLink") {
      const label = plain(field("label") || "").slice(0, 60);
      if (e.do === "words" && label) out.push({ key: `foot:${ref.id}`, label: `Footer link: ${label}`, where: `Was ${quote(ref.label)}`, act: { a: "footName", id: ref.id, label } });
      else if (e.do === "remove" || e.do === "hide") out.push({ key: `foot:${ref.id}`, label: `${quote(ref.label)} taken out of the footer`, where: EVERY, act: { a: "footOut", id: ref.id } });
    } else if (ref?.kind === "product-page") {
      const to = PHOTO_LAYOUTS.find((t) => t.id === e.value), way = PHOTO_WAYS.find((t) => t.id === e.value), piece = ["text", "collapsible", "badge"].includes(e.value) ? e.value : "";
      if (e.do === "swap" && to) out.push({ key: `photos:${surface}`, label: to.label, where: ctx.pageName, act: { a: "photos", surface, to: to.id } });
      else if (e.do === "swap" && way) out.push({ key: `photos:way:${surface}`, label: way.label, where: ctx.pageName, act: { a: "photoWay", surface, to: way.id } });
      else if (e.do === "add" && piece) { const patch = pieceWords(piece, e.words); if (Object.values(patch).some(Boolean)) out.push({ key: `piece:new:${newId()}`, label: `Added: ${pieceName(piece).toLowerCase()}`, where: sayWords(patch), act: { a: "pieceAdd", surface, type: piece, patch } }); }
    } else if (ref?.kind === "shop-page") {
      const to = SHOP_LAYOUTS.find((t) => (t.id || "grid") === e.value), piece = ["text", "collapsible"].includes(e.value) ? e.value : "";
      if (e.do === "swap" && to && shopLayout(shopLook(design)) !== to.id) out.push({ key: "shop", label: `Products as: ${to.label.toLowerCase()}`, where: "Shop page and categories", act: { a: "shop", to: to.id } });
      else if (e.do === "add" && piece) { const patch = pieceWords(piece, e.words); if (Object.values(patch).some(Boolean)) out.push({ key: `piece:new:${newId()}`, label: `Added: ${shopPieceName(piece).toLowerCase()}`, where: sayWords(patch), act: { a: "pieceAdd", surface: "shop", type: piece, patch } }); }
    } else if (ref?.kind === "piece" || ref?.kind === "shopPiece") {
      const shop = ref.kind === "shopPiece", at = shop ? "shop" : surface, where = shop ? "Shop page and categories" : ctx.pageName, key = `piece:${ref.id}`;
      const own = wordKeys(ref.type).length > 0 || ref.type === "divider";
      if (e.do === "words" && wordKeys(ref.type).length) { const patch = pieceWords(ref.type, e.words); if (Object.keys(patch).length) out.push({ key: `${key}:words`, label: `New words in the ${ref.name.toLowerCase()}`, where: sayWords(patch) || where, act: { a: "piece", surface: at, id: ref.id, do: "words", patch } }); }
      else if (e.do === "show" || e.do === "hide") { if (!(shop ? ref.type === "cards" : isRequired(ref.type))) out.push({ key, label: `${ref.name} ${e.do === "show" ? "shown" : "hidden"}`, where, act: { a: "piece", surface: at, id: ref.id, do: e.do } }); }
      else if (e.do === "remove" && own) out.push({ key, label: `${ref.name} removed`, where, act: { a: "piece", surface: at, id: ref.id, do: "delete" } });
      else if (e.do === "move") { const after = place(e.place, (r) => (r.kind === ref.kind && (r as any).id !== ref.id ? (r as any).id : undefined)); if (after !== undefined) out.push({ key: `${key}:move`, label: `${ref.name} moved`, where: after ? `Now after ${quote((facts.refs.get(e.place) as any).name)}` : "Now first", act: { a: "piece", surface: at, id: ref.id, do: "move", after } }); }
    } else if (ref?.kind === "look") {
      const raw = field("value") ?? e.value, f = ref.field as Field;
      const value = f.kind === "text" || f.kind === "textarea" ? cleanWords(f, raw) : cleanOption(f, raw);
      if (value !== undefined) out.push({ key: `look:${f.key}`, label: `${w(f.label.replace(/\s*\(.*$/, ""))}: ${f.kind === "color" ? value : clip(w(shownAs(f, value)), 40)}`, where: EVERY, ...(f.kind === "color" ? { swatch: [value, value] as [string, string] } : {}), act: { a: "look", key: f.key, value } });
    } else if (ref?.kind === "label") {
      const value = (field("value") ?? "").trim().replace(/<\/?[a-z][^>]*>/gi, "");
      // Words with a gap the shop fills in ("{count} left") must keep it.
      const gaps = getCopyTemplate(design, ref.key).match(/\{[a-zA-Z]+\}/g) || [];
      if (value && gaps.every((g) => value.includes(g))) out.push({ key: `label:${ref.key}`, label: `New words: ${clip(value, 50)}`, where: `Was ${quote(clip(getCopyTemplate(design, ref.key), 50))}, on every page`, act: { a: "label", key: ref.key, value } });
    }
    if (out.length === before) missed += 1;
  }
  return { edits: working(design, out, ctx), missed };
}

type Product = Extract<Ref, { kind: "product" }>;
const productsOf = (items: string[], facts: SiteFacts): Product[] => [...new Set(items)].map((i) => facts.refs.get(i)).filter((r): r is Product => r?.kind === "product");
/** Products in a word or two: their shared category, else the first one's name. */
const together = (list: Product[]): string => list[0].categories.find((cat) => list.length > 1 && list.every((p) => p.categories.includes(cat))) || (list.length > 1 ? `${list[0].title} and ${list.length - 1} more` : list[0].title);
const photoOf = (product: Product, books: any[]): string | undefined => books.find((b) => String(b.slug || b.id) === product.slug)?.photos?.[0]?.url;
/** These products by hand, in this order, then the others the part shows now. */
const picked = (first: Product[], rest: any[]) => {
  const slugs = first.map((p) => p.slug);
  return { productSource: "manual", productSort: "picked", manualSlugs: [...slugs, ...rest.map((b) => String(b.slug || b.id)).filter((s) => !slugs.includes(s))].slice(0, 200).join(", ") };
};

/** An empty card of this kind: its settings, but none of its example words. */
function blankCard(type: string): Record<string, any> {
  const meta = metaOf(type), words = new Set((getBlockFields(type) as Field[]).filter((f) => ["text", "textarea", "richtext", "html"].includes(f.kind)).map((f) => f.key));
  return Object.fromEntries(Object.entries(meta?.blockDefaults || {}).map(([k, v]) => [k, words.has(k) ? "" : v]));
}
const pieceWords = (type: string, words: { field: string; value: string }[]): Record<string, string> =>
  Object.fromEntries(wordKeys(type).flatMap((key) => { const v = words.find((x) => x.field === key)?.value; return v === undefined ? [] : [[key, cleanWords({ key, label: "", kind: "text" }, v)!]]; }));

function addedPart(e: NonNullable<SiteAnswer["edits"]>[number], facts: SiteFacts, ctx: SiteCtx): SiteEdit | null {
  const to = sectionDesigns(SECTION_REGISTRY as any[]).find((d) => d.id === e.value);
  if (!to || NOT_BY_CHAT.has(to.type) || isPagePart(to.type)) return null;
  if (ctx.features && !isSectionDesignAvailable(ctx.features, to)) return null;
  const { type, settings } = designParts(to.id), meta = metaOf(type), key = getBlocksKey(type);
  const section = makeSection(type, { ...(meta?.defaults || {}), ...settings });
  const cards = new Map<string, Record<string, string>>();
  const given = new Set<string>();
  for (const x of e.words) {
    const [head, name] = x.field.split("."), f = (name ? cardFields(type) : wordFields(type)).find((q) => q.key === (name || head)), v = f && cleanWords(f, x.value);
    if (!f || !v) continue;
    if (name) cards.set(head, { ...cards.get(head), [name]: v }); else { section.settings[head] = v; given.add(head); }
  }
  // Example words it brought and the AI didn't replace are taken off: they aren't the shop's.
  for (const f of fillFields(type)) if (!given.has(f.key) && f.key !== "buttonLabel" && plain(section.settings[f.key])) section.settings[f.key] = "";
  const products = productsOf(e.items, facts), one = oneProductKey(type);
  if (products.length && hasProductList(type)) Object.assign(section.settings, picked(products, []));
  else if (products.length && one) section.settings[one] = products[0].slug;
  let sample = false;
  if (meta?.blockType && cardFields(type).length) {
    if (cards.size) section.settings[key] = [...cards.values()].map((card) => ({ ...blankCard(type), ...card, id: newId() }));
    else if (cardsOf(section).length) { sample = true; section.settings[key] = cardsOf(section).map((card) => ({ ...card, id: card.id || newId() })); }
  }
  if (sample) section.sample = true;
  const best = meta?.bestIn;
  const surface = best?.group || (best?.template && ctx.templates.some((t) => t.id === best.template) ? best.template : sectionHome(ctx.surface));
  if (isShopSurface(ctx.surface) && ctx.surface !== "storefront" && surface === "storefront") section.settings.showOn = "all";
  const over = facts.refs.get(e.place);
  const after = /^top$/i.test(e.place) ? "" : over?.kind === "section" && over.surface === surface ? over.id : null;
  const name = partName(section, ctx.words);
  return {
    key: `add:${section.id}`, label: `Added: ${ctx.words(to.label)}`,
    where: sample ? "Its examples aren't yours yet, so I'll ask about it before you publish" : name !== ctx.words(meta?.label || "") ? quote(name) : isGroupSurface(surface) ? EVERY : ctx.pageName,
    act: { a: "add", surface, section, after },
  };
}

const insertAfter = <T extends { id?: string }>(list: T[], item: T, after: string | null): T[] => {
  if (after === "") return [item, ...list];
  const at = after === null ? -1 : list.findIndex((x) => x.id === after);
  return at < 0 ? [...list, item] : [...list.slice(0, at + 1), item, ...list.slice(at + 1)];
};
const own = ({ sample: _sample, ...s }: Section): Section => s;
const reordered = (keys: string[], key: string, after: string) => { const rest = keys.filter((k) => k !== key); const at = after ? rest.indexOf(after) : -1; return after && at < 0 ? keys : [...rest.slice(0, at + 1), key, ...rest.slice(at + 1)]; };

/** One edit on a design. The very same design comes back when there is nothing to change. */
export function applyAct(design: any, act: SiteAct, ctx: Pick<SiteCtx, "pages" | "settings">): any {
  const { pages, settings } = ctx;
  const withCards = (id: string, fn: (cards: any[]) => any[]) => updateSectionsById(design, [id], (s) => {
    const key = getBlocksKey(s.type), now = cardsOf(s), next = fn(now);
    return next === now ? s : own({ ...s, settings: { ...s.settings, [key]: next } });
  });
  switch (act.a) {
    case "colours": return applyPalette(design, { id: "helper", label: act.label, bg: act.page, text: withContrast(act.words, act.page, 7), accent: withContrast(act.accent, act.page, 3), band: act.band });
    case "letters": { const pair = SITE_FONTS.find((f) => f.id === act.id); return pair ? applyPairing(design, pair) : design; }
    case "set": return updateSectionsById(design, [act.id], (s) => own({ ...s, settings: { ...s.settings, ...act.patch } }));
    case "card": return withCards(act.id, (cards) => (findBlock(cards, act.card) ? mapBlock(cards, act.card, (b) => ({ ...b, ...act.patch })) : cards));
    case "cardAdd": return withCards(act.id, (cards) => insertAfter(cards, act.card, act.after === "end" ? null : act.after));
    case "cardOut": return withCards(act.id, (cards) => (findBlock(cards, act.card) ? removeBlock(cards, act.card) : cards));
    case "cardMove": return withCards(act.id, (cards) => { const card = cards.find((b) => b.id === act.card); return card ? insertAfter(cards.filter((b) => b !== card), card, act.after) : cards; });
    case "move": {
      const owner = findSectionOwner(design, act.id);
      if (!owner) return design;
      const rest = owner.sections.filter((s) => s.id !== act.id), at = act.after ? rest.findIndex((s) => s.id === act.after) : -1;
      return act.after && at < 0 ? design : moveSectionTo(design, act.id, owner.surface, at + 1);
    }
    case "show": return updateSectionsById(design, [act.id], (s) => (isRequiredPart(s.type) ? s : { ...s, visible: act.on }));
    case "add": {
      const group = isGroupSurface(act.surface), list = getSections(design, group ? { kind: "global", group: act.surface as any } : { kind: "template", id: act.surface });
      if (list.some((s) => s.id === act.section.id)) return design;
      const next = insertAfter(list, act.section, act.after);
      return writeSections(design, act.surface, !group && isPageTemplateId(act.surface) ? withPageText(next, act.surface, metaOf("PageContentSection")?.defaults || {}) : next);
    }
    case "swap": return updateSectionsById(design, [act.id], (s) => withDesign(s, act.to, SECTION_REGISTRY as any[], getBlocksKey, (t) => (getBlockFields(t) as Field[]).map((f) => f.key), getSectionFields as any) as Section);
    case "out": return updateSectionsById(design, [act.id], (s) => (isPagePart(s.type) ? s : null));
    case "header": return pickHeaderTile(design, act.to, pages);
    case "footer": return pickFooterTile(design, act.to as any);
    case "headerPiece": return togglePiece(design, act.id as HeaderPieceId, act.on);
    case "footerPiece": return toggleFooterPiece(design, act.id as FooterPieceId, act.on);
    case "announce": {
      const look = headerLook(design), list = Array.isArray(look.announcements) ? look.announcements : [];
      const said = list.length ? writeDesignValue(design, "announcements", [{ ...list[0], text: act.text }, ...list.slice(1)], "all") : writeDesignValue(design, "announcementText", act.text, "all");
      return pieceShown(said, settings, "announcement") ? said : togglePiece(said, "announcement", true);
    }
    case "linkName": return act.key === "shop" ? writeDesignValue(design, "copy.navShopLabel", act.label, "all") : act.key.startsWith("menu:") ? editOwnLink(design, pages, act.key, { label: act.label }) : nameLink(design, pages, act.key, act.label);
    case "linkOut": return removeLink(design, pages, act.key);
    case "linkMove": return reorderLinks(design, pages, null, reordered(menuRows(design, pages, getCopy(design, "navShopLabel")).map((r) => r.key), act.key, act.after));
    case "linkAdd": return addableLinks(design, pages, getCopy(design, "navShopLabel")).find((l) => l.key === act.key)?.add(design) ?? design;
    case "linkOwn": return addOwnLink(design, pages, null, act.item);
    case "footName": return editFooterLink(design, { settings, pages }, act.id, { label: act.label });
    case "footOut": return removeFooterLink(design, { settings, pages }, act.id);
    case "footAdd": case "footOwn": {
      const item = act.a === "footOwn" ? act.item : addableFooterLinks(design, settings, pages).find((l) => l.key === act.key)?.item, group = footerGroupRows(design, settings, pages)[0]?.id;
      return item && group ? addFooterLink(design, { settings, pages }, group, item) : design;
    }
    case "photos": {
      const look = resolveProductDesign(design, act.surface);
      return photoLayout(look) === act.to ? design : Object.entries(layoutSettings(look, act.to)).reduce((d, [key, value]) => writeDesignValue(d, key, value, { surface: act.surface }), design);
    }
    case "photoWay": return (resolveProductDesign(design, act.surface)?.productImageLayout || "slider") === act.to ? design : writeDesignValue(design, "productImageLayout", act.to, { surface: act.surface });
    case "shop": return writeDesignValue(design, "shopPageLayout", act.to || undefined, "all");
    case "piece": return act.surface === "shop" ? shopPiece(design, act) : productPiece(design, act);
    case "pieceAdd": {
      if (act.surface === "shop") { const made = addShopPiece(shopPieceList(design), act.type as any); return made.id ? writeShopPieces(design, updateShopPiece(made.list, made.id, { ...Object.fromEntries(wordKeys(act.type).map((k) => [k, ""])), ...act.patch })) : design; }
      const made = addPiece(pieceList(design, act.surface), act.type as any);
      return writePieces(design, act.surface, updateBlock(made.list, made.id, { ...Object.fromEntries(wordKeys(act.type).map((k) => [k, ""])), ...act.patch }));
    }
    case "look": return writeDesignValue(design, act.key, act.value, "all");
    case "label": return writeDesignValue(design, `copy.${act.key}`, act.value, "all");
  }
}
type PieceAct = Extract<SiteAct, { a: "piece" }>;
function productPiece(design: any, act: PieceAct): any {
  const look = resolveProductDesign(design, act.surface), apart = detailsApart(look), list = pieceList(design, act.surface), piece = findPiece(list, act.id);
  if (!piece) return design;
  let next = list;
  if (act.do === "words") next = updateBlock(list, piece.id, act.patch || {});
  else if (act.do === "delete") next = applyPieceAction(list, piece.id, "delete", apart);
  else if (act.do === "move") { const rows = pieceRows(list, apart).map((b) => b.id), order = reordered(rows, piece.id, act.after || ""), below = order[order.indexOf(piece.id) + 1]; next = below ? movePieceBefore(list, piece.id, below, apart) : reorderPieces(list, order); }
  else if (Boolean(piece.hidden) === (act.do === "show")) next = applyPieceAction(list, piece.id, "hide", apart);
  return next === list ? design : writePieces(design, act.surface, next);
}
function shopPiece(design: any, act: PieceAct): any {
  const list = shopPieceList(design), piece = list.find((p) => p.id === act.id);
  if (!piece) return design;
  if (act.do === "words") return writeShopPieces(design, updateShopPiece(list, piece.id, act.patch || {}));
  if (act.do === "delete") return applyShopPieceAction(design, piece.id, "delete");
  if (act.do === "move") { const next = reorderShopPieces(list, reordered(list.map((p) => p.id), piece.id, act.after || "")); return next === list ? design : writeShopPieces(design, next); }
  return shopPieceHidden(shopLook(design), piece) === (act.do === "show") ? toggleShopPiece(design, piece.id) : design;
}

export const applySite = (design: any, edits: SiteEdit[], ctx: Pick<SiteCtx, "pages" | "settings">): any => edits.reduce((d, e) => applyAct(d, e.act, ctx), design);

/** Only the edits that still do something, in order: what hung on a change that was undone goes with it. */
export function working(design: any, edits: SiteEdit[], ctx: Pick<SiteCtx, "pages" | "settings">): SiteEdit[] {
  let at = design;
  return edits.filter((e) => { const next = applyAct(at, e.act, ctx); if (next === at || JSON.stringify(next) === JSON.stringify(at)) return false; at = next; return true; });
}

/** The waiting edits with new ones on top: one about the same thing takes the older one's place, new words join it. */
export function mergeEdits(waiting: SiteEdit[], fresh: SiteEdit[]): SiteEdit[] {
  let out = waiting;
  for (const e of fresh) {
    // A part it added and then took off again was never there: neither line is kept.
    const gone = e.act.a === "out" ? e.act.id : "";
    if (gone && out.some((x) => x.key === `add:${gone}`)) { out = out.filter((x) => x.key !== `add:${gone}` && (x.act as any).id !== gone); continue; }
    const was = out.find((x) => x.key === e.key), a = was?.act, b = e.act;
    const joined = a && b && a.a === b.a && "patch" in a && "patch" in b && a.patch && b.patch ? { ...e, act: { ...b, patch: { ...a.patch, ...b.patch } } as SiteAct } : e;
    // Later edits may lean on it, so it is said again at the end; what it leaned on is still before it.
    out = [...out.filter((x) => x !== was), joined];
  }
  return out;
}
/** What the AI is told it did, for the next ask. */
export const editsInWords = (edits: SiteEdit[]): string => edits.map((e) => `${e.label} (${e.where})`).join("; ");
