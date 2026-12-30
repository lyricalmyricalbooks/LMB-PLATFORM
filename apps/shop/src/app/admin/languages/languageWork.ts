// What there is to write in another language (Online store › Languages), as one list: each product, page and post, each
// page of the website, the menus, and the shop's own words. Pure; shared/shopLanguages.ts says where the answers live.
import { SECTION_GROUP_KEYS } from "../../features/site/sectionGroups";
import { POLICY_KEYS, POLICY_TITLES } from "../../features/site/policyPages";
import { OWN_VOICE } from "../../features/site/ownersWords";
import { FRENCH_COPY } from "../../features/site/frenchCopy";
import { builtInWord, COPY_SCHEMA, DEFAULT_COPY } from "../../features/site/storeCopy";
import { wordsMark, type ShopLanguage, type Translation, type WebsiteWords } from "../../../shared/shopLanguages";

export type WorkKind = "product" | "page" | "post" | "website";
/** One thing to write: `from` is the original, `to` what the owner wrote ("" = nothing yet), `field` the setting it sits in. */
export interface Part { key: string; label: string; from: string; to: string; look: "line" | "long" | "rich"; field?: string; /** The original changed after it was written. */ changed?: boolean }
export interface WorkItem { key: string; id: string; kind: WorkKind; title: string; parts: Part[]; /** The product, for its photo. */ record?: any }
export type Schema = {
  sectionFields: (type: string) => { key: string; label: string; kind: string }[]; blockFields: (type: string) => { key: string; label: string; kind: string }[];
  blocksKey: (type: string) => string; templates: { id: string; label: string }[];
};

const str = (v: unknown) => (typeof v === "string" ? v : "");
/** Shown big, like a heading: one short line. */
export const isShort = (part: Pick<Part, "from" | "look">) => part.look === "line" || (part.look === "long" && part.from.length <= 60 && !part.from.includes("\n"));
export const plainWords = (html: string) => html.replace(/<(br|\/p|\/li|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\n{3,}/g, "\n\n").trim();
/** Something a person reads: not a number, an address, or a blank the shop fills in by itself. */
export const isWords = (v: unknown): v is string => {
  const text = str(v).replace(/\{\{?[^}]*\}\}?/g, "").trim();
  return /\p{L}{2}/u.test(text) && !/^(https?:|mailto:|tel:|\/|#)\S*$/i.test(text) && !/^\S+@\S+\.\S+$/.test(text);
};

/** Pages of the website that only some shops show. */
const NEEDS: Record<string, string> = { bookingsPage: "bookingsLive", eventsPage: "eventsLive", classesPage: "classesLive", supportPage: "givingLive", membershipPage: "membershipsLive", rentalsPage: "rentalsLive", setsPage: "setsLive" };
const WORDS = new Set(["text", "textarea", "richtext"]);
const CLOSED = new Set(["CustomHTMLSection", "AppBlockSection"]);
/** The shop's name is the same in every language. */
const NAMES = new Set(["siteName", "footerWordmark", "loadingWordmarkA", "loadingWordmarkB"]);

function recordParts(record: any, lang: ShopLanguage, fields: [string, string, Part["look"]][]): Part[] {
  const own: Translation = record?.translations?.[lang] || {};
  return fields.filter(([key]) => isWords(record?.[key])).map(([key, label, look]) => {
    const from = str(record[key]), to = str((own as any)[key]);
    return { key, label, look, from, to, ...(to.trim() && own.of?.[key] && own.of[key] !== wordsMark(from) ? { changed: true } : {}) };
  });
}

/** Every page of the website with words of its own, then what sits on every page. A text used twice is asked for once. */
export function websiteItems(settings: any, pages: any[], words: WebsiteWords, schema: Schema): WorkItem[] {
  const design = settings?.design || {}, written = new Map(words.words.map((w) => [w.from, w.to]));
  const seen = new Set<string>(), items: WorkItem[] = [];
  const add = (id: string, title: string, fill: (put: (from: unknown, label: string, field: string, look?: Part["look"]) => void) => void) => {
    const parts: Part[] = [];
    fill((from, label, field, look = "line") => {
      if (!isWords(from) || seen.has(from)) return;
      seen.add(from);
      parts.push({ key: `w${parts.length}`, label: label.replace(/ \(.*\)$/, ""), from, field, to: written.get(from) || "", look: /<\w/.test(from) ? "rich" : look !== "line" || from.length > 70 ? "long" : "line" });
    });
    if (parts.length) items.push({ key: `website:${id}`, id, kind: "website", title, parts });
  };
  const sections = (list: any, put: Parameters<Parameters<typeof add>[2]>[0]) => {
    for (const s of Array.isArray(list) ? list : []) {
      if (!s?.type || s.visible === false || CLOSED.has(s.type)) continue;
      const each = (fields: ReturnType<Schema["sectionFields"]>, from: any) => fields.filter((f) => WORDS.has(f.kind)).forEach((f) => put(from?.[f.key], f.label, f.key, f.kind === "text" ? "line" : "long"));
      each(schema.sectionFields(s.type), s.settings);
      for (const card of s.settings?.[schema.blocksKey(s.type)] || s.settings?.blocks || []) if (card && card.visible !== false) each(schema.blockFields(s.type), { ...card.settings, ...card });
    }
  };
  for (const t of schema.templates) if (!NEEDS[t.id] || settings?.[NEEDS[t.id]]) add(t.id, t.id === "heroPage" ? "Home page" : t.label, (put) => sections(design[t.id]?.sections, put));
  for (const id of Object.keys(design)) {
    const page = id.startsWith("page:") && pages.find((p) => p?.slug === id.slice(5) && p.status !== "draft");
    if (page) add(id, page.title || "Page", (put) => sections(design[id]?.sections, put));
  }
  add("every", "On every page", (put) => {
    for (const a of Array.isArray(design.announcements) ? design.announcements : []) put(a?.text, "Announcement", "text");
    put(design.announcementText, "Announcement", "announcementText");
    for (const key of SECTION_GROUP_KEYS) sections(design[key], put);
  });
  add("menus", "Menus", (put) => {
    const links = (list: any) => { for (const item of Array.isArray(list) ? list : []) { if (item?.hidden) continue; put(item?.label, "Menu link", "label"); put(item?.featuredTitle, "Menu photo", "featuredTitle"); put(item?.note, "Words beside a link", "note"); links(item?.children); } };
    for (const own of Object.values(design.navLinkOverrides || {}) as any[]) if (!own?.hidden) put(own?.label, "Menu link", "label");
    links(design.menus?.header); links(design.menus?.footer);
  });
  add("shop", "About your shop", (put) => {
    const labels = new Map(COPY_SCHEMA.flatMap((g) => g.fields.map((f) => [f.key, f] as const)));
    for (const key of OWN_VOICE) {
      const own = str(design.copy?.[key]);
      if (!own || NAMES.has(key) || own === DEFAULT_COPY[key] || own === FRENCH_COPY[key]) continue;
      put(own, labels.get(key)?.label || "Words", key, labels.get(key)?.multiline ? "long" : "line");
    }
    put(settings?.info?.description, "What your shop is about", "description", "long");
  });
  add("policies", "Your policies", (put) => { for (const key of POLICY_KEYS) put(settings?.policies?.[key], POLICY_TITLES[key], key, "long"); });
  return items;
}

export function allWork(shop: { books: any[]; pages: any[]; posts: any[]; settings: any; words: WebsiteWords }, lang: ShopLanguage, schema: Schema): WorkItem[] {
  const of = (kind: WorkKind, list: any[], fields: [string, string, Part["look"]][]): WorkItem[] => list.filter((r) => r?.id && r.status === "published")
    .map((r) => ({ key: `${kind}:${r.id}`, id: r.id, kind, title: r.title || "Untitled", parts: recordParts(r, lang, fields), record: r })).filter((i) => i.parts.length);
  return [
    ...websiteItems(shop.settings, shop.pages, shop.words, schema),
    ...of("product", shop.books, [["title", "Name", "line"], ["description", "Description", "long"]]),
    ...of("page", shop.pages, [["title", "Name", "line"], ["body", "The page", "rich"]]),
    ...of("post", shop.posts, [["title", "Title", "line"], ["excerpt", "Short version", "long"], ["body", "The post", "rich"]]),
  ];
}

export const toWrite = (item: WorkItem) => item.parts.filter((p) => !p.to.trim() || p.changed);
export const isDone = (item: WorkItem) => !toWrite(item).length;
export function progress(items: WorkItem[]): { done: number; of: number; percent: number; left: string } {
  const done = items.filter(isDone).length, of = items.length, n = of - done;
  // Never a full ring while something is left, nor an empty one once something is written.
  const percent = !of || !n ? 100 : Math.min(99, Math.max(done ? 1 : 0, Math.round((done / of) * 100)));
  return { done, of, percent, left: !n ? "All done" : `${n} ${n === 1 ? "thing" : "things"} left` };
}

/** What is left on one row: "Name and description", "Changed since you wrote it". */
export function leftLine(item: WorkItem): string {
  const left = toWrite(item);
  if (!left.length) return "All done";
  if (left.every((p) => p.changed)) return "Changed since you wrote it";
  if (left.length > 2) return `${left.length} things to write`;
  const line = left.map((p) => p.label).join(" and ").toLowerCase();
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** The website's words after one group was written. Words for a part that is hidden or gone for now are kept, last in line. */
export function mergedWords(words: WebsiteWords, items: WorkItem[], item: WorkItem, written: Record<string, string>): WebsiteWords {
  const asked = items.filter((i) => i.kind === "website").flatMap((i) => i.parts), mine = new Map(item.parts.map((p) => [p.from, written[p.key] ?? p.to]));
  const was = new Map(words.words.map((w) => [w.from, w.to])), now = new Set(asked.map((p) => p.from));
  return {
    words: [...asked.map((p) => ({ from: p.from, to: (mine.has(p.from) ? mine.get(p.from)! : was.get(p.from) || "").trim() })), ...words.words.filter((w) => !now.has(w.from))].filter((w) => w.to),
    fields: [...new Set([...asked.map((p) => p.field!), ...words.fields])],
  };
}

/** What a product, page or post keeps, from the boxes. An emptied box shows the original again. */
export function translationOf(item: WorkItem, written: Record<string, string>): Translation {
  const own: Record<string, string> = {}, of: Record<string, string> = {};
  for (const p of item.parts) {
    const to = (written[p.key] ?? p.to).trim();
    if (!to || (p.look === "rich" && !plainWords(to) && !/<img/i.test(to))) continue;
    own[p.key] = to; of[p.key] = wordsMark(p.from);
  }
  return { ...own, ...(Object.keys(of).length ? { of } : {}) };
}

/** A small word the shop already knows in that language ("Sold out"), offered in the empty box. */
export function readyWord(from: string, own: ShopLanguage, lang: ShopLanguage): string {
  const key = Object.keys(DEFAULT_COPY).find((k) => !OWN_VOICE.has(k) && builtInWord(own, k) === from && !/[{}]/.test(from));
  return (key && builtInWord(lang, key)) || "";
}
