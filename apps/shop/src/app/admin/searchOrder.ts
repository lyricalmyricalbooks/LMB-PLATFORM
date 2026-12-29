// Marketing › Search on one page: joins what is missing from each page (shared/searchCheck.ts) with what Google counted
// for it (functions/searchConsole.js), so the page that would win the most visitors comes first. Pure.
import type { CheckItem, CheckKind, ProblemId } from "../../shared/searchCheck";
import { searchedPlace } from "../../shared/searchedPages";
import type { SearchConsoleAnswer, SearchFix, SearchRow, SeenOpened } from "./googleAnalytics";

type Shop = { books: any[]; pages: any[] };
type Report = NonNullable<SearchConsoleAnswer["report"]>;
export type DeskRow = {
  item: CheckItem;
  /** The page's name in Google's rows. */ key: string;
  /** Null while Google isn't connected. */ seen: number | null; opened: number | null;
  /** Shown often, opened by hardly anyone. */ rare: boolean;
  /** Something is missing (a note alone doesn't count). */ fix: boolean;
  /** Its words were changed lately: Google's figures are still about the old ones, so it is left to rest. */ changed: SearchFix | null;
};

const AT: Record<Exclude<CheckKind, "home" | "product">, string> = { collection: "/collections/", service: "/book/", event: "/events/", page: "page:", post: "page:" };
/** Google's name for one of the shop's pages (searchedPlace's keys). */
export const pageKey = (item: Pick<CheckItem, "kind" | "id" | "slug">) => (item.kind === "home" ? "/" : item.kind === "product" ? `product:${item.id}` : `${AT[item.kind]}${item.slug || item.id}`);

const MIN_SEEN = 30, MAX_OPENED = 0.02, MAX_PLACE = 20;
/** One page can have several addresses on Google: seen and opened are added up. */
function counted(rows: SearchRow[], shop: Shop) {
  const by = new Map<string, { seen: number; opened: number; places: number }>();
  for (const row of rows) {
    const found = searchedPlace(row.key, shop);
    if (!found) continue;
    const page = by.get(found.key) || { seen: 0, opened: 0, places: 0 };
    page.seen += row.impressions; page.opened += row.clicks; page.places += row.position * row.impressions;
    by.set(found.key, page);
  }
  return by;
}

const needsFix = (item: CheckItem) => item.problems.some((p) => p.level === "fix");
/** Every page, the ones with the most to win first: seen often and hardly opened, then something missing. */
export function deskRows(every: CheckItem[], pages: SearchRow[] | null, shop: Shop, /** Each service's own address, by id. */ servicesAt: ReadonlyMap<string, string> = new Map(), fixes: SearchFix[] = []): DeskRow[] {
  const lately = new Map(fixes.filter((f) => f.after === null).map((f) => [f.key, f]));
  const by = pages && counted(pages, shop);
  const rows = every.map((item): DeskRow => {
    const key = pageKey(item.kind === "service" ? { ...item, slug: servicesAt.get(item.id) || item.id } : item), at = by?.get(key), changed = lately.get(`${item.kind}:${item.id}`) || null;
    return { item, key, changed, seen: by ? at?.seen ?? 0 : null, opened: by ? at?.opened ?? 0 : null, fix: needsFix(item),
      rare: !changed && !!at && at.seen >= MIN_SEEN && at.opened / at.seen < MAX_OPENED && at.places / at.seen <= MAX_PLACE };
  });
  const missed = (r: DeskRow) => (r.rare || r.fix ? (r.seen || 0) - (r.opened || 0) : 0);
  const rank = (r: DeskRow) => (r.rare ? 3 : r.fix ? 2 : r.item.problems.length ? 1 : 0);
  return rows.sort((a, b) => rank(b) - rank(a) || missed(b) - missed(a) || Number(b.item.kind === "home") - Number(a.item.kind === "home") || Number(!!b.item.fill) - Number(!!a.item.fill) || (b.seen || 0) - (a.seen || 0) || a.item.title.localeCompare(b.item.title));
}

const WORDS: ProblemId[] = ["startingTitle", "startingDescription", "noDescription", "longDescription", "longTitle", "sameTitle"];
export const wantsWords = (row: DeskRow) => row.rare || row.item.problems.some((p) => p.level === "fix" && WORDS.includes(p.id));
/** The page whose new words would win the most visitors; before Google is connected, the first one that needs any. */
export const nextFix = (rows: DeskRow[]): DeskRow | null => rows.find(wantsWords) || rows.find((r) => r.fix) || null;

const DAY = 86_400_000;
const at = (key: string) => Date.parse(`${key}T12:00:00Z`);
const dayText = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
export type SearchDay = { key: string; label: string; /** Under the chart, where a range of days would not fit. */ short: string; clicks: number; impressions: number; clicksBefore: number; impressionsBefore: number };
export type SearchGrain = "day" | "week" | "month";
export const grainFor = (days: number): SearchGrain => (days > 120 ? "month" : days > 40 ? "week" : "day");
const SPAN = { day: 1, week: 7, month: 30 } as const;
/**
 * The period as points for the chart, each beside the same days of the period before. Long periods are grouped in full
 * weeks or months counted back from the last day; days left over at the start are left out, so no point is a part week.
 */
export function searchDays(list: ({ key: string } & SeenOpened)[] | undefined, range: { startDate: string; endDate: string; prevEndDate: string }): SearchDay[] {
  if (!list?.length) return [];
  const by = new Map(list.map((d) => [d.key, d]));
  const end = at(range.endDate), was = at(range.prevEndDate), days = Math.round((end - at(range.startDate)) / DAY) + 1;
  const span = SPAN[grainFor(days)], points = Math.floor(days / span);
  const sum = (last: number) => {
    const total = { clicks: 0, impressions: 0 };
    for (let i = 0; i < span; i++) { const d = by.get(new Date(last - i * DAY).toISOString().slice(0, 10)); if (d) { total.clicks += d.clicks; total.impressions += d.impressions; } }
    return total;
  };
  return Array.from({ length: points }, (_, i) => {
    const back = (points - 1 - i) * span * DAY, last = end - back, now = sum(last), before = sum(was - back);
    const label = span === 1 ? dayText(last) : `${dayText(last - (span - 1) * DAY)} to ${dayText(last)}`;
    return { key: new Date(last).toISOString().slice(0, 10), label, short: dayText(last), ...now, clicksBefore: before.clicks, impressionsBefore: before.impressions };
  });
}

/** The days words were changed, as marks on the chart. */
export function fixPins(fixes: SearchFix[], days: SearchDay[]) {
  const byPoint = new Map<number, SearchFix[]>();
  for (const f of fixes) {
    const i = days.findIndex((d) => f.day <= d.key);
    if (i < 0 || (i === 0 && f.day < days[0].key)) continue;
    byPoint.set(i, [...(byPoint.get(i) || []), f]);
  }
  return [...byPoint].map(([i, list]) => ({ key: days[i].key, at: i, when: days[i].label, title: list.length === 1 ? `New words: ${list[0].name}` : `New words on ${list.length} pages` }));
}

export const dayWords = (key: string) => dayText(at(key));
/** The same, before the server has said so: Google counts the four weeks after a change three days late. */
export const changedToday = (key: string, name: string, now = Date.now()): SearchFix => { const day = new Date(now).toISOString().slice(0, 10); return { key, name, day, ready: new Date(at(day) + 31 * DAY).toISOString().slice(0, 10), before: null, after: null }; };
/** "Ready in 9 days", "Ready tomorrow"; `asked` once that day is here and Google hasn't answered. */
export function waitWords(ready: string, now = Date.now()): string {
  const days = Math.ceil((at(ready) - now) / DAY);
  return days <= 0 ? "Counting now" : days === 1 ? "Ready tomorrow" : `Ready in ${days} days`;
}

/** What people typed to see one page, most seen first. */
export function wordsFor(key: string, report: Report | undefined, shop: Shop, max = 6): ({ words: string } & SeenOpened)[] {
  const by = new Map<string, { words: string } & SeenOpened>();
  for (const row of report?.pageWords || []) {
    if (!row.words.trim() || searchedPlace(row.page, shop)?.key !== key) continue;
    const had = by.get(row.words) || { words: row.words, clicks: 0, impressions: 0 };
    by.set(row.words, { words: row.words, clicks: had.clicks + row.clicks, impressions: had.impressions + row.impressions });
  }
  return [...by.values()].sort((a, b) => b.impressions - a.impressions).slice(0, max);
}

const plain = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Whether the title or description already says these words (a plural counts; "the", "for" and the like don't matter). */
export function saysWords(words: string, text: string): boolean {
  const said = plain(text), wanted = plain(words).filter((w) => w.length > 3);
  return (wanted.length ? wanted : plain(words)).every((w) => said.some((s) => s === w || s === `${w}s` || `${s}s` === w));
}
