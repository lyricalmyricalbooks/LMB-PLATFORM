// Reusable lists (2 December 2026, plan "Studio to Shopify/Squarespace level", phase 3): FAQ questions, team members,
// press quotes and stockists typed once (`design.sharedLists`) and shown in any section of the same kind. A linked
// section keeps `settings.sharedListId` and its own copy of the items, so the storefront reads sections exactly as
// before; `syncSharedLists` runs on every Studio edit and keeps every copy and the list the same. Pure.
import { designEqual } from "../../features/site/designEqual";
import { sectionEntries, writeSections } from "./studioWorkflow";
import type { Section } from "./studioModel";

export type SharedList = { id: string; name: string; kind: ListKind; items: any[]; updatedAt: string };
export type ListKind = "faq" | "team" | "quotes" | "stockists";

/** Which sections show which kind of list (their items are `settings.items`). Testimonials and press quotes share
 *  a kind: both are a quote and who said it, so the item keeps both field names (`author`/`source`). */
export const LIST_KIND_OF: Record<string, ListKind> = {
  FAQSection: "faq",
  TeamSection: "team",
  TestimonialsSection: "quotes",
  PraiseQuotesSection: "quotes",
  StockistsSection: "stockists",
};
export const LIST_KIND_LABEL: Record<ListKind, string> = { faq: "questions", team: "people", quotes: "quotes", stockists: "places" };

export const listKindOf = (sectionType: string): ListKind | undefined => LIST_KIND_OF[sectionType];

/** A quote typed in one kind of quote section shows in the other: copy who said it to both names. */
export function itemsForSection(sectionType: string, items: any[]): any[] {
  if (listKindOf(sectionType) !== "quotes") return items;
  return items.map(item => {
    const who = item.source ?? item.author ?? "";
    return item.source === who && item.author === who ? item : { ...item, source: who, author: who };
  });
}

export type ListUsage = { surface: string; sectionId: string; sectionType: string };
/** Every section, on every page and section group, that shows the list. */
export function listUsage(design: any, listId: string): ListUsage[] {
  const out: ListUsage[] = [];
  for (const entry of sectionEntries(design)) for (const section of entry.sections) {
    if (section?.settings?.sharedListId === listId) out.push({ surface: entry.surface, sectionId: section.id, sectionType: section.type });
  }
  return out;
}

const listsOf = (design: any): SharedList[] => Array.isArray(design?.sharedLists) ? design.sharedLists : [];

/** Saves a section's items as a new list and links the section to it. */
export function saveAsList(design: any, surface: string, sectionId: string, list: Pick<SharedList, "id" | "name">, now = new Date().toISOString()): any {
  const entry = sectionEntries(design).find(e => e.surface === surface);
  const section = entry?.sections.find(s => s.id === sectionId);
  const kind = section && listKindOf(section.type);
  if (!entry || !section || !kind) return design;
  const items = itemsForSection(section.type, section.settings?.items || []);
  const next = { ...design, sharedLists: [...listsOf(design), { ...list, name: list.name.trim(), kind, items, updatedAt: now }] };
  return writeSections(next, surface, entry.sections.map(s => s.id === sectionId ? { ...s, settings: { ...s.settings, items, sharedListId: list.id } } : s));
}

/** Links a section to an existing list: it shows the list's items from now on. */
export function linkList(design: any, surface: string, sectionId: string, listId: string): any {
  const list = listsOf(design).find(l => l.id === listId);
  const entry = sectionEntries(design).find(e => e.surface === surface);
  if (!list || !entry) return design;
  return writeSections(design, surface, entry.sections.map(s => s.id === sectionId && listKindOf(s.type) === list.kind
    ? { ...s, settings: { ...s.settings, items: itemsForSection(s.type, list.items), sharedListId: list.id } } : s));
}

/** Stops a section using its list. It keeps the items it showed, as its own. */
export function stopUsingList(design: any, surface: string, sectionId: string): any {
  const entry = sectionEntries(design).find(e => e.surface === surface);
  if (!entry) return design;
  return writeSections(design, surface, entry.sections.map(s => {
    if (s.id !== sectionId || !s.settings?.sharedListId) return s;
    const { sharedListId: _drop, ...settings } = s.settings;
    return { ...s, settings };
  }));
}

export function renameList(design: any, listId: string, name: string, now = new Date().toISOString()): any {
  const clean = name.trim();
  if (!clean) return design;
  return { ...design, sharedLists: listsOf(design).map(l => l.id === listId ? { ...l, name: clean, updatedAt: now } : l) };
}

/** Removes a list. Every section that showed it keeps its items as its own. */
export function deleteList(design: any, listId: string): any {
  let next = { ...design, sharedLists: listsOf(design).filter(l => l.id !== listId) };
  for (const use of listUsage(design, listId)) next = stopUsingList(next, use.surface, use.sectionId);
  return next;
}

/**
 * Keeps every linked section and its list the same after an edit. A linked section whose items changed (typed in the
 * panel, on the page, a block added, moved or pasted) becomes the list; then every section of that list shows it.
 * A section linked to a list that is gone keeps its items and loses the link. Returns `next` itself when nothing changes.
 */
export function syncSharedLists(prev: any, next: any, now = new Date().toISOString()): any {
  const lists = listsOf(next);
  const linked = sectionEntries(next).flatMap(e => e.sections.filter(s => s?.settings?.sharedListId).map(s => ({ surface: e.surface, section: s })));
  if (!linked.length) return next;
  const before = new Map<string, Section>();
  for (const e of sectionEntries(prev)) for (const s of e.sections) before.set(`${e.surface}\u0000${s.id}`, s);
  const fresh = new Map<string, any[]>();
  for (const { surface, section } of linked) {
    const old = before.get(`${surface}\u0000${section.id}`);
    const items = section.settings.items || [];
    // Only an edit to the section's items counts, and only when the section was already showing this list.
    if (old && old.settings?.sharedListId === section.settings.sharedListId && old.settings.items !== items && !designEqual(old.settings.items || [], items)) {
      fresh.set(section.settings.sharedListId, itemsForSection(section.type, items));
    }
  }
  let out = next;
  if (fresh.size) out = { ...out, sharedLists: lists.map(l => fresh.has(l.id) ? { ...l, items: fresh.get(l.id)!, updatedAt: now } : l) };
  const byId = new Map(listsOf(out).map(l => [l.id, l]));
  for (const entry of sectionEntries(out)) {
    let changed = false;
    const sections = entry.sections.map(s => {
      const id = s?.settings?.sharedListId;
      if (!id) return s;
      const list = byId.get(id);
      if (!list || list.kind !== listKindOf(s.type)) {
        changed = true;
        const { sharedListId: _gone, ...settings } = s.settings;
        return { ...s, settings };
      }
      const want = itemsForSection(s.type, list.items);
      if (designEqual(s.settings.items || [], want)) return s;
      changed = true;
      return { ...s, settings: { ...s.settings, items: want } };
    });
    if (changed) out = writeSections(out, entry.surface, sections);
  }
  return out;
}
