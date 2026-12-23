// Marketing › Search › Search check (search helpers plan, 3 December 2026, https://claude.ai/artifact/EmHKpqiQ7PQEGa4PBdY1BP):
// every page Google may list (live products, published pages and blog posts) checked for what Google shows: a title
// that fits, a description, described photos, a photo at all, and pages the owner hid from search. "Fill in the missing
// text" writes what can be written from the shop's own words, with the same rules the editors already use (autoBookSeo,
// missingSeo, startingAlt). No AI, so it costs the shop nothing. Pure and shared: Marketing › Search and the shop's helper
// on the server (functions/shared/searchCheck.js) read the same rules.
import { descriptionPlainText } from "./descriptionText";
import { isLiveBook } from "./liveBook";
import { photoChoice } from "./productOptions";
import { isGiftCardProduct } from "./promotions";
import { shopNameFromSettings } from "./shopIdentity";
import { autoBookSeo, bookMetadata, describedAlt, missingSearchWords, missingSeo, pageBodyText, searchText, startingAlt } from "./searchWords";

export type CheckKind = "home" | "product" | "collection" | "service" | "event" | "page" | "post";
/** The rest of what Google can list, as the admin holds it; a part left out isn't checked. */
export type OtherPlaces = {
  /** `settings/website.collections`. */ collections?: any[];
  /** The shop's services, only while bookings are open to everyone. */ services?: any[];
  /** The shop's events, only while its events page is on. */ events?: any[];
};
export type ProblemId = "startingTitle" | "startingDescription" | "noDescription" | "shortDescription" | "longDescription" | "longTitle" | "sameTitle" | "photoAlt" | "noPhoto" | "hidden" | "stale";
/** `fix` counts against "ready for Google"; `note` is shown but may be on purpose (a page hidden from search). */
export type Problem = { id: ProblemId; level: "fix" | "note"; text: string };
/** What "Fill in the missing text" writes for one item, and its plain summary ("Google description, 2 photo descriptions"). */
export type Fill = { patch: Record<string, any>; words: string[] };
export type CheckItem = { kind: CheckKind; id: string; title: string; slug: string; problems: Problem[]; fill: Fill | null };
export type SearchCheck = {
  /** Every page checked. */
  checked: number;
  /** Pages with nothing to fix (a note alone doesn't count against it). */
  ready: number;
  /** Only the pages with something to show, things to fix first. */
  items: CheckItem[];
  /** How many pages have each problem (photo descriptions: how many photos). */
  counts: Record<ProblemId, number>;
  /** Pages "Fill in the missing text" can help. */
  fillable: number;
};

/** Google shows about 60 characters of a title and 160 of a description. */
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 160;
/** The owner's own description under this length leaves most of Google's two lines empty: a note, never replaced. */
export const DESCRIPTION_SHORT = 70;
/** Shorter than this, a description written for the owner says too little to pin (a product with only its name). */
const FILL_MIN = 50;
const STALE_MS = 90 * 86_400_000;

const PROBLEM_ORDER: ProblemId[] = ["startingTitle", "startingDescription", "noDescription", "noPhoto", "photoAlt", "sameTitle", "longTitle", "longDescription", "shortDescription", "hidden", "stale"];

/** The words the Search check shows for each problem, one shop's page at a time. */
export const PROBLEM_WORDS: Record<ProblemId, { one: string; many: (n: number) => string }> = {
  startingTitle: { one: "Google shows the title your shop started with", many: () => "your home page still has its starting title" },
  startingDescription: { one: "Google shows the description your shop started with", many: () => "your home page still has its starting description" },
  noDescription: { one: "No Google description", many: (n) => `${n} ${n === 1 ? "page has" : "pages have"} no Google description` },
  noPhoto: { one: "No photo", many: (n) => `${n} ${n === 1 ? "page has" : "pages have"} no photo` },
  photoAlt: { one: "Photos with no description", many: (n) => `${n} ${n === 1 ? "photo has" : "photos have"} no description` },
  sameTitle: { one: "Same title as another page", many: (n) => `${n} pages share a title with another` },
  longTitle: { one: "Title may be cut off in Google", many: (n) => `${n} ${n === 1 ? "title is" : "titles are"} longer than Google shows` },
  longDescription: { one: "Description may be cut off in Google", many: (n) => `${n} ${n === 1 ? "description is" : "descriptions are"} longer than Google shows` },
  shortDescription: { one: "Google description is short", many: (n) => `${n} Google ${n === 1 ? "description says" : "descriptions say"} very little` },
  hidden: { one: "Hidden from search engines", many: (n) => `${n} ${n === 1 ? "page is" : "pages are"} hidden from search engines` },
  stale: { one: "Not updated in 90 days", many: (n) => `${n} ${n === 1 ? "page hasn't" : "pages haven't"} been updated in 90 days` },
};

const titleKey = (title: string) => searchText(title).toLocaleLowerCase();

/**
 * The words a new shop's home page starts with (Text & labels › Site & sharing, Settings › General › About your shop), for
 * every kind of shop and in both languages. `searchCheck.test.ts` checks this list
 * against the real starting words, so a new starting sentence can't be missed.
 */
export const STARTING_HOME_WORDS = [
  "{name} — Independent Publishing House", "{name} — Independent shop", "{name} — Book online", "{name} — Maison d'édition indépendante",
  "{name} is an independent press publishing well-made books.", "{name} is an independent shop of carefully made things.",
  "{name}: see our services and book a time online.", "{name} est une maison d'édition indépendante qui publie des livres faits avec soin.",
  "An independent press publishing well-made books.", "An independent publishing house of photography and art books, photobooks and artists' books.",
];
const STARTING_TAILS = STARTING_HOME_WORDS.map((words) => titleKey(words.replace("{name}", "")));

/** The home page's own Google title and description, as saved ("" = never written, so shoppers get the starting words). */
export type HomeWords = { name: string; title: string; description: string };
export function homeWords(settings: any): HomeWords {
  const design = settings?.design || {};
  const saved = (key: string) => String(design.copy?.[key] ?? design[key] ?? "");
  return { name: shopNameFromSettings(settings), title: saved("siteDefaultTitle"), description: String(settings?.info?.description || "") || saved("siteDefaultDescription") };
}

/** Still the starting words: blank, or a starting sentence with or without the shop's name filled in. */
function isStarting(text: string, name: string): boolean {
  const key = titleKey(text);
  if (!key) return true;
  const own = titleKey(name);
  return STARTING_TAILS.some((tail) => key === tail || key === titleKey(`{name}${tail}`) || key === titleKey(`{name} ${tail}`) || (own !== "" && (key === `${own} ${tail}` || key === `${own}${tail}`)));
}

function checkHome(home: HomeWords): CheckItem {
  const problems: Problem[] = [];
  const add = (id: ProblemId, level: Problem["level"]) => problems.push({ id, level, text: PROBLEM_WORDS[id].one });
  const shown = (text: string) => searchText(text.replace(/\{name\}/g, home.name));
  if (isStarting(home.title, home.name)) add("startingTitle", "fix");
  else if (shown(home.title).length > TITLE_MAX) add("longTitle", "fix");
  if (isStarting(home.description, home.name)) add("startingDescription", "fix");
  else if (shown(home.description).length > DESCRIPTION_MAX) add("longDescription", "fix");
  else if (shown(home.description).length < DESCRIPTION_SHORT) add("shortDescription", "note");
  return { kind: "home", id: "home", title: "Home page", slug: "", problems, fill: null };
}

/** A live product's photos with no real description, and what each would be described as. */
function photoFills(book: any): { photos: any[]; described: number } | null {
  const photos = Array.isArray(book?.photos) ? book.photos : [];
  let described = 0;
  const next = photos.map((photo: any) => {
    if (!photo?.url || describedAlt(photo.altText)) return photo;
    const alt = startingAlt(book.title, photoChoice(photo));
    if (!alt) return photo;
    described++;
    return { ...photo, altText: alt };
  });
  return described ? { photos: next, described } : null;
}

function checkProduct(book: any, siteName: string): CheckItem {
  const meta = bookMetadata(book);
  const problems: Problem[] = [];
  const photos = (Array.isArray(book.photos) ? book.photos : []).filter((p: any) => p?.url);
  const patch: Record<string, any> = {};
  const words: string[] = [];
  if (missingSearchWords(book)) {
    problems.push({ id: "noDescription", level: "fix", text: PROBLEM_WORDS.noDescription.one });
    const auto = autoBookSeo(book, siteName).metaDescription;
    if (auto.length >= FILL_MIN) { patch.metaDescription = auto; words.push("Google description"); }
  } else if (searchText(book.metaDescription).length > DESCRIPTION_MAX) {
    problems.push({ id: "longDescription", level: "fix", text: PROBLEM_WORDS.longDescription.one });
  } else if (searchText(book.metaDescription) && searchText(book.metaDescription).length < DESCRIPTION_SHORT) {
    problems.push({ id: "shortDescription", level: "note", text: PROBLEM_WORDS.shortDescription.one });
  }
  if (!photos.length && !book.photoUrl) problems.push({ id: "noPhoto", level: "fix", text: PROBLEM_WORDS.noPhoto.one });
  const undescribed = photos.filter((p: any) => !describedAlt(p.altText)).length;
  if (undescribed) {
    problems.push({ id: "photoAlt", level: "fix", text: undescribed === 1 ? "1 photo with no description" : `${undescribed} photos with no description` });
    const filled = photoFills(book);
    if (filled) { patch.photos = filled.photos; words.push(filled.described === 1 ? "1 photo description" : `${filled.described} photo descriptions`); }
  }
  if (meta.title.length > TITLE_MAX) problems.push({ id: "longTitle", level: "fix", text: PROBLEM_WORDS.longTitle.one });
  if (book.seoNoindex === true) problems.push({ id: "hidden", level: "note", text: PROBLEM_WORDS.hidden.one });
  return { kind: "product", id: String(book.id), title: searchText(book.title) || "Untitled", slug: String(book.slug || ""), problems, fill: words.length ? { patch, words } : null };
}

function checkPage(page: any, now: string): CheckItem {
  const problems: Problem[] = [];
  // Pages only (a dated blog post or a product doesn't go stale), and only when the page records when it changed.
  if (page.kind !== "post" && Date.parse(now) - Date.parse(String(page.updatedAt || "")) >= STALE_MS) problems.push({ id: "stale", level: "note", text: PROBLEM_WORDS.stale.one });
  const own = searchText(page.seoTitle) || searchText(page.title);
  const description = searchText(page.metaDescription);
  const patch = missingSeo(page) as Record<string, any>;
  const words: string[] = [];
  if (!description) {
    const bodyWords = searchText(pageBodyText(String(page.body || "")));
    problems.push({ id: "noDescription", level: "fix", text: PROBLEM_WORDS.noDescription.one });
    if (patch.metaDescription && bodyWords.length >= FILL_MIN) words.push("Google description");
    else delete patch.metaDescription;
  } else {
    delete patch.metaDescription;
    if (description.length > DESCRIPTION_MAX) problems.push({ id: "longDescription", level: "fix", text: PROBLEM_WORDS.longDescription.one });
    else if (description.length < DESCRIPTION_SHORT) problems.push({ id: "shortDescription", level: "note", text: PROBLEM_WORDS.shortDescription.one });
  }
  // A blank search title already shows the page's own title, so it's only written when the page's title fits.
  if (patch.seoTitle && searchText(page.title).length <= TITLE_MAX && words.length) words.unshift("Google title");
  else delete patch.seoTitle;
  if (own.length > TITLE_MAX) problems.push({ id: "longTitle", level: "fix", text: PROBLEM_WORDS.longTitle.one });
  return { kind: page.kind === "post" ? "post" : "page", id: String(page.id), title: searchText(page.title) || "Untitled", slug: String(page.slug || ""), problems, fill: words.length ? { patch, words } : null };
}

type OtherWords = { kind: CheckKind; id: unknown; title: unknown; slug?: unknown; /** The words written for Google alone. */ ownTitle?: unknown; ownDescription?: unknown; /** What Google shows without them. */ about?: unknown; needsPhoto?: boolean };

/** A collection, service or event: Google shows its own search words, else its name and what the page says about it. */
function checkOther(o: OtherWords): CheckItem {
  const problems: Problem[] = [];
  const add = (id: ProblemId, level: Problem["level"]) => problems.push({ id, level, text: PROBLEM_WORDS[id].one });
  const own = searchText(String(o.ownDescription ?? "")), about = searchText(descriptionPlainText(String(o.about ?? "")));
  if (!own && !about) add("noDescription", "fix");
  // The page's own words are cut to fit; only words written for Google can run over.
  else if (own.length > DESCRIPTION_MAX) add("longDescription", "fix");
  // A service's own page adds its length, place and price, so a short one still fills Google's lines.
  else if ((own || about).length < DESCRIPTION_SHORT && (own || o.kind !== "service")) add("shortDescription", "note");
  if (o.needsPhoto) add("noPhoto", "fix");
  const title = searchText(String(o.title ?? ""));
  if ((searchText(String(o.ownTitle ?? "")) || title).length > TITLE_MAX) add("longTitle", "fix");
  return { kind: o.kind, id: String(o.id), title: title || "Untitled", slug: String(o.slug || ""), problems, fill: null };
}

/** The collections, services and events anyone can open now. */
export function livePlaces(places: OtherPlaces, now: string): { collections: any[]; services: any[]; events: any[] } {
  return {
    collections: (places.collections || []).filter((c) => c?.id && searchText(c.name) && c.hidden !== true),
    services: (places.services || []).filter((s) => s?.id && searchText(s.name) && s.active !== false),
    events: (places.events || []).filter((e) => e?.id && searchText(e.title) && e.status === "live" && String(e.end || e.start) > now),
  };
}

/**
 * The Search check for a shop. `servicesOnly`: a Services shop lists no products on Google (the sitemap leaves them
 * out), so only its pages are checked. `home`: the home page's own words (`homeWords(settings)`), checked first.
 */
export function searchCheck(books: any[], pages: any[], options: { siteName?: string; now?: string; servicesOnly?: boolean; home?: HomeWords; places?: OtherPlaces } = {}): SearchCheck {
  const now = options.now || new Date().toISOString();
  const products = options.servicesOnly ? [] : (books || []).filter((b) => b && !isGiftCardProduct(b) && isLiveBook(b, now));
  const livePages = (pages || []).filter((p) => p && p.status === "published" && p.slug && (!p.publishedOn || String(p.publishedOn) <= now.slice(0, 10)));
  const live = livePlaces(options.places || {}, now);
  const ownTitles = new Map<string, unknown>([...live.collections.map((c) => [`collection-${c.id}`, c.seoTitle] as const), ...live.services.map((s) => [`service-${s.id}`, s.searchTitle] as const), ...livePages.map((p) => [`${p.kind === "post" ? "post" : "page"}-${p.id}`, p.seoTitle] as const)]);
  const items = [...(options.home ? [checkHome(options.home)] : []), ...products.map((b) => checkProduct(b, options.siteName || "")), ...livePages.map((page) => checkPage(page, now)),
    ...live.collections.map((c) => checkOther({ kind: "collection", id: c.id, title: c.name, slug: c.slug, ownTitle: c.seoTitle, ownDescription: c.seoDescription, about: c.description })),
    ...live.services.map((s) => checkOther({ kind: "service", id: s.id, title: s.name, ownTitle: s.searchTitle, ownDescription: s.searchDescription, about: s.description })),
    ...live.events.map((e) => checkOther({ kind: "event", id: e.id, title: e.title, about: e.description, needsPhoto: !e.photo })),
  ];
  // Two pages Google can list with the same title: each gets a note (a hidden product doesn't compete).
  const byTitle = new Map<string, CheckItem[]>();
  for (const item of items) {
    if (item.problems.some((p) => p.id === "hidden")) continue;
    if (item.kind === "home") continue;
    const book = item.kind === "product" ? products.find((b) => String(b.id) === item.id) : null;
    // The same event on two dates keeps its name on purpose.
    if (item.kind === "event") continue;
    const key = titleKey(book ? bookMetadata(book).title : searchText(String(ownTitles.get(`${item.kind}-${item.id}`) ?? "")) || item.title);
    if (!key) continue;
    byTitle.set(key, [...(byTitle.get(key) || []), item]);
  }
  for (const group of byTitle.values()) {
    if (group.length > 1) for (const item of group) item.problems.push({ id: "sameTitle", level: "fix", text: PROBLEM_WORDS.sameTitle.one });
  }
  for (const item of items) item.problems.sort((a, b) => PROBLEM_ORDER.indexOf(a.id) - PROBLEM_ORDER.indexOf(b.id));
  const counts = Object.fromEntries(PROBLEM_ORDER.map((id) => [id, 0])) as Record<ProblemId, number>;
  for (const item of items) {
    for (const problem of item.problems) {
      if (problem.id !== "photoAlt") counts[problem.id]++;
    }
  }
  counts.photoAlt = products.reduce((n, b) => n + (Array.isArray(b.photos) ? b.photos : []).filter((p: any) => p?.url && !describedAlt(p.altText)).length, 0);
  const needsFix = (item: CheckItem) => item.problems.some((p) => p.level === "fix");
  const shown = items.filter((item) => item.problems.length)
    .sort((a, b) => Number(b.kind === "home" && needsFix(b)) - Number(a.kind === "home" && needsFix(a)) || Number(needsFix(b)) - Number(needsFix(a)) || Number(!!b.fill) - Number(!!a.fill) || a.title.localeCompare(b.title));
  return {
    checked: items.length,
    ready: items.filter((item) => !needsFix(item)).length,
    items: shown,
    counts,
    fillable: items.filter((item) => item.fill).length,
  };
}

/** Each fill as the write it makes and the values it replaces, so it can be undone. */
export type FillWrite = { kind: CheckKind; id: string; title: string; patch: Record<string, any>; before: Record<string, any> };
export function fillWrites(check: SearchCheck, books: any[], pages: any[]): FillWrite[] {
  return check.items.filter((item) => item.fill).map((item) => {
    const source = item.kind === "product" ? books.find((b) => String(b.id) === item.id) : pages.find((p) => String(p.id) === item.id);
    const patch = item.fill!.patch;
    const before = Object.fromEntries(Object.keys(patch).map((key) => [key, source?.[key] ?? (key === "photos" ? [] : "")]));
    return { kind: item.kind, id: item.id, title: item.title, patch, before };
  });
}

/** "4 Google descriptions and 11 photo descriptions" for the confirm and done messages. */
export function fillSummary(writes: FillWrite[]): string {
  let descriptions = 0, titles = 0, photos = 0;
  for (const write of writes) {
    if ("metaDescription" in write.patch) descriptions++;
    if ("seoTitle" in write.patch) titles++;
    if (Array.isArray(write.patch.photos)) {
      const before = Array.isArray(write.before.photos) ? write.before.photos : [];
      photos += write.patch.photos.filter((p: any, i: number) => p?.altText && p.altText !== before[i]?.altText).length;
    }
  }
  const parts = [
    descriptions ? `${descriptions} Google ${descriptions === 1 ? "description" : "descriptions"}` : "",
    titles ? `${titles} Google ${titles === 1 ? "title" : "titles"}` : "",
    photos ? `${photos} photo ${photos === 1 ? "description" : "descriptions"}` : "",
  ].filter(Boolean);
  return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** Plain words for the description of a product with nothing to fill it from. */
export function needsWords(item: CheckItem): boolean {
  return item.problems.some((p) => p.id === "noDescription") && !(item.fill?.patch && "metaDescription" in item.fill.patch);
}

/** The text a product's description could start from, for the tip beside it ("" when there's none). */
export function descriptionStart(book: any): string {
  return searchText(descriptionPlainText(book?.description));
}
