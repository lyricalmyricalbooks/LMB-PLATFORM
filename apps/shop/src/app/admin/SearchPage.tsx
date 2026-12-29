import { useEffect, useMemo, useState } from "react";
import { adminApi } from "./api";
import { CalendarClock, FileText, House, LayoutGrid, Newspaper, Ticket } from "lucide-react";
import { usePhotoFinder } from "./productPhotos";
import { Board, BoardTile, Donut, ListCard, Photo, RankBars } from "./riso/board";
import { EmptyState, ErrorState, InkButton, LoadingState, Tabs, SecondaryButton, SelectField, StatusBadge, Toggle, useConfirm } from "./riso/components";
import { useShopWords } from "./shopWords";
import { plainError } from "./plainError";
import { shopNameFromSettings } from "../features/site/shopIdentity";
import { aiCrawlersAllowed } from "../../shared/aiCrawlers";
import { PROBLEM_WORDS, fillSummary, fillWrites, homeWords, needsWords, searchCheck, type CheckItem, type CheckKind, type FillWrite, type OtherPlaces, type ProblemId } from "../../shared/searchCheck";
import type { StudioLocation } from "../lib/studioLocation";
import { useSubTab } from "./settingsLayout";
import { SearchedWords } from "./SearchedWordsView";
import type { SearchedPlace } from "./searchedWords";
import type { SearchRow } from "./googleAnalytics";
import { readSearchPlaces } from "./searchPlaces";
import { useHelperChat } from "./shopHelper";
import { SEARCH_WORDS_CHANGED, seoKey, seoPlan } from "./helper/seo";
import { canWrite, sameTitleAs, wordsPage, wordsPatch } from "./googleWords";
import { SearchWords, type GoogleWords, type WordsPage } from "./SearchWords";
import { productSegment } from "../lib/productHref";
import { SearchDesk } from "./SearchDesk";
import { SearchTable, type WordsChange } from "./SearchTable";
import { changedToday, wantsWords, wordsFor, type DeskRow } from "./searchOrder";
import { noteSearchWords } from "./searchFixes";
import type { SearchConsoleAnswer, SearchFix } from "./googleAnalytics";
import "./search.css";

type Props = {
  /** The two pages this was before everything moved onto one (control room switch `onesearch`). */
  classic?: boolean;
  /** "Can Google find you?" (control room switch `searchfind`). */
  find?: boolean;
  /** "Is it working?" (control room switch `searchsales`). */
  sales?: boolean;
  /** Edit as a table, and "Also worth a look" (control room switch `searchtable`). */
  table?: boolean;
  /** The shop settings the admin already holds (name, shop type, the AI tools choice). */
  settings: any;
  /** Opens a product; `at` "seo" goes straight to its search title and summary. */
  onOpenBook: (id: string, at?: "seo") => void;
  onOpenStudio: (at?: StudioLocation) => void;
  /** Settings › General, where About your shop (the home page's description) is. */
  onOpenSettings: () => void;
  /** Settings › Google, to connect it. */
  onConnectGoogle: () => void;
  onOpenServices: () => void;
  onOpenCollections: () => void;
  onOpenEvents: () => void;
  subTab?: string; onSubTabChange?: (id: string | undefined) => void;
  /** Tells the admin's copy of the settings about a change made here. */
  onSettingsChange: (patch: Record<string, any>) => void;
};

type SearchView = "search-fix" | "search-words";
const VIEWS: Array<{ id: SearchView; label: string }> = [{ id: "search-fix", label: "What to fix" }, { id: "search-words", label: "What people searched" }];

export type Notice = { tone: "success" | "warning" | "danger"; text: string; undo?: FillWrite[] };

const SUMMARY_ORDER: ProblemId[] = ["noDescription", "photoAlt", "noPhoto", "sameTitle", "longTitle", "longDescription", "shortDescription", "hidden", "stale"];
const MISSING_WORDS: Partial<Record<ProblemId, string>> = {
  startingTitle: "A home page title of your own", startingDescription: "A home page description of your own", noDescription: "Google description", photoAlt: "Photo description", noPhoto: "A photo", sameTitle: "Its own title", longTitle: "A shorter title",
  longDescription: "A shorter description", shortDescription: "A longer description", hidden: "Shown on Google", stale: "Newer words",
};
export const KIND_WORDS: Record<CheckKind, string> = { home: "The first thing most people see", product: "Product", collection: "Collection", service: "Service", event: "Event", page: "Page", post: "Blog post" };
export const KIND_MANY: [CheckKind, string][] = [["product", "Products"], ["collection", "Collections"], ["service", "Services"], ["event", "Events"], ["page", "Pages"], ["post", "Blog posts"]];
const KIND_ICON = { home: [House, "mint"], collection: [LayoutGrid, "lilac"], service: [CalendarClock, "apricot"], event: [Ticket, "apricot"], page: [FileText, "sky"], post: [Newspaper, "sky"] } as const;

/** One line of what's wrong; a home page with both starting words says so once. */
export const problemText = (item: CheckItem) => (["startingTitle", "startingDescription"].every((id) => item.problems.some((p) => p.id === id))
  ? "Google shows the title and description your shop started with" : item.problems.map((p) => p.text).join(" · "));

/** The table keeps its order while words are saved. */
const TABLE_ORDER: CheckKind[] = ["product", "page", "post"];

/** The home page's title is changed in Studio; its description in Settings. */
const HOME_TITLE: ProblemId[] = ["startingTitle", "longTitle"];

/**
 * Marketing › Search (search helpers plan, 3 December 2026): how ready the shop's pages are for Google, what's missing
 * with a way to fix each one, "Fill in the missing text" from the shop's own words (no AI, no cost), and the switch for
 * AI tools reading the shop. Its second view, What people searched, is SearchedWordsView.tsx. The rules are in src/shared/searchCheck.ts and src/shared/aiCrawlers.ts.
 */
export function SearchPage({ classic, find = true, sales = true, table = true, settings, onOpenBook, onOpenStudio, onOpenSettings, onConnectGoogle, onOpenServices, onOpenCollections, onOpenEvents, subTab, onSubTabChange, onSettingsChange }: Props) {
  const [view, setView] = useSubTab<SearchView>("search-fix", subTab, onSubTabChange);
  const w = useShopWords();
  const [data, setData] = useState<{ books: any[]; pages: any[]; places: OtherPlaces } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirm, confirmNode] = useConfirm();
  const [shown, setShown] = useState(12);
  const photoOf = usePhotoFinder();
  const aiOn = aiCrawlersAllowed(settings);
  const helper = useHelperChat();
  const [searched, setSearched] = useState<SearchRow[] | null>(null);
  // Pages Google shows and hardly anyone opens are worth new words too; the count says so once Google has answered.
  useEffect(() => { if (helper) void import("./helper/data").then(({ helperData }) => helperData.searched()).then(setSearched, () => {}); }, [helper]);
  /** The pages being written, as they were when the window opened: a page that is fixed leaves the list behind it. */
  const [writing, setWriting] = useState<{ pages: WordsPage[]; start: number; /** What people typed to see each page, by its place in the list. */ asked?: ReturnType<typeof wordsFor>[] } | null>(null);
  /** Pages written since the page opened, before the server lists them. */
  const [justChanged, setJustChanged] = useState<SearchFix[]>([]);
  const [tabling, setTabling] = useState(false);
  /** What the table last changed, as it was before. */
  const [lastSave, setLastSave] = useState<WordsChange[]>([]);
  const [figures, setFigures] = useState<SearchConsoleAnswer["report"]>();
  const [kind, setKind] = useState<CheckKind | "all">("all");

  const load = async (fresh?: any) => {
    setLoadError(null);
    try {
      const [books, pages, places] = await Promise.all([adminApi.getAllBooks({ includePrivate: false }), adminApi.getPages(), readSearchPlaces(fresh || settings)]);
      setData({ books, pages: pages as any[], places });
    } catch (err) {
      setLoadError(plainError(err, "Couldn't load your pages"));
    }
  };
  // The Helper changed what Google shows, in the panel beside this page: the home page and collections are settings.
  const again = () => { void adminApi.getSettings().then((now: any) => { onSettingsChange({ info: now.info, design: now.design, collections: now.collections }); return load(now); }, () => load()); };
  useEffect(() => {
    void load();
    window.addEventListener(SEARCH_WORDS_CHANGED, again);
    return () => window.removeEventListener(SEARCH_WORDS_CHANGED, again);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const check = useMemo(() => data
    ? searchCheck(data.books, data.pages, { siteName: shopNameFromSettings(settings), servicesOnly: settings?.shopKind === "services", home: homeWords(settings), places: data.places })
    : null, [data, settings]);
  const writes = useMemo(() => (check && data ? fillWrites(check, data.books, data.pages) : []), [check, data]);

  /** The pages the Helper has enough to write from, while it is on. */
  const writable = useMemo(() => {
    if (!data || !helper) return new Set<string>();
    const plan = seoPlan({ books: data.books, pages: data.pages, settings, places: data.places, searched }, new Set(), undefined, Infinity);
    return new Set(plan.picks.map(seoKey));
  }, [data, settings, helper, searched]);
  const askHelper = async () => { setNotice(null); await (await import("./helper/chat")).improveSeoInChat(); };

  /** Writes each change (or puts the earlier words back), one page at a time; says how it went. */
  const apply = async (list: FillWrite[], back: boolean) => {
    if (!data) return 0;
    let done = 0;
    for (const write of list) {
      const values = back ? write.before : write.patch;
      try {
        if (write.kind === "product") {
          const loaded = data.books.find((b) => String(b.id) === write.id);
          await adminApi.updateBook(write.id, values, { ...loaded, ...(back ? write.patch : {}) }, { quiet: true });
        } else {
          await adminApi.updatePage(write.id, { ...values, title: write.title });
          noteSearchWords(write.kind === "post" ? "post" : "page", write.id, { ...values, title: write.title }, back ? write.patch : write.before);
        }
        done++;
      } catch { /* counted below */ }
    }
    await adminApi.recordAuditLog("catalog", back ? `Put back the search text on ${done} pages` : `Filled in the missing search text on ${done} pages`).catch(() => {});
    return done;
  };

  const fillAll = async () => {
    if (!writes.length) return;
    const summary = fillSummary(writes);
    const ok = await confirm({
      title: "Fill in the missing text?",
      message: `Writes ${summary} from words already in your shop. Words you wrote yourself are never changed, and you can undo it.`,
      confirmLabel: "Fill it in",
    });
    if (!ok) return;
    setBusy("fill");
    setNotice(null);
    const done = await apply(writes, false);
    setBusy(null);
    if (done === writes.length) setNotice({ tone: "success", text: `Done: ${summary}.`, undo: writes });
    else setNotice({ tone: "warning", text: `${done} of ${writes.length} pages were filled in. Check your connection and try again for the rest.`, undo: writes });
    await load();
  };

  const undo = async (list: FillWrite[]) => {
    setBusy("undo");
    const done = await apply(list, true);
    setBusy(null);
    setNotice(done === list.length ? { tone: "success", text: "Put back as it was." } : { tone: "warning", text: "Some pages couldn't be put back. Try again in a minute." });
    await load();
  };

  const site = { name: shopNameFromSettings(settings), host: window.location.host, products: productSegment() };
  const write = (item: CheckItem, among: CheckItem[], rows?: DeskRow[]) => {
    if (!data) return;
    const pages = among.filter((i) => rows || canWrite(i)).map((i) => { const page = wordsPage(i, data, site); return page && { ...page, photo: i.kind === "product" ? photoOf({ id: i.id, title: i.title }) : undefined }; }).filter((p) => !!p) as WordsPage[];
    const start = pages.findIndex((p) => p.item.id === item.id && p.item.kind === item.kind);
    setNotice(null);
    if (start >= 0) setWriting({ pages, start, asked: rows && pages.map((p) => wordsFor(rows.find((r) => r.item === p.item)?.key || "", figures, data)) });
  };
  /** Every product, page and post Google can show, with its words, for the table. */
  const tablePages = useMemo(() => (tabling && check && data ? check.every.filter((i) => i.kind === "product" || i.kind === "page" || i.kind === "post").map((i) => wordsPage(i, data, site)).filter((p): p is WordsPage => !!p).sort((a, b) => TABLE_ORDER.indexOf(a.item.kind) - TABLE_ORDER.indexOf(b.item.kind) || a.item.title.localeCompare(b.item.title)) : []), [tabling, check, data]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Writes one page's words; answers with what went wrong, or "". */
  const putWords = async ({ item }: WordsPage, words: GoogleWords): Promise<string> => {
    if (!data) return "";
    const patch = wordsPatch(item, words), product = item.kind === "product", list = product ? "books" as const : "pages" as const;
    try {
      if (product) await adminApi.updateBook(item.id, patch, data.books.find((b) => String(b.id) === item.id), { quiet: true });
      else {
        await adminApi.updatePage(item.id, { ...patch, title: item.title });
        noteSearchWords(item.kind as "page" | "post", item.id, { ...patch, title: item.title }, data.pages.find((p) => String(p.id) === item.id));
      }
    } catch (err) { return plainError(err, "Couldn't save that. Try again"); }
    setJustChanged((had) => [changedToday(`${item.kind}:${item.id}`, item.title), ...had.filter((f) => f.key !== `${item.kind}:${item.id}`)]);
    setData((d) => d && { ...d, [list]: d[list].map((x: any) => (String(x.id) === item.id ? { ...x, ...patch } : x)) });
    return "";
  };
  const saveWords = async (page: WordsPage, words: GoogleWords): Promise<string> => {
    const wrong = await putWords(page, words);
    if (wrong) return wrong;
    setNotice({ tone: "success", text: `Saved. Google shows new words once it reads the page again, usually within a few days.${figures ? " In about a month, this page shows whether more people opened it." : ""}` });
    return "";
  };

  /** The table's save: one page at a time, and what each one said before, for "Undo the last save". */
  const saveTable = async (list: WordsChange[]) => {
    const failed: WordsPage[] = [], done: WordsChange[] = [];
    let problem = "";
    for (const { page, words } of list) {
      const wrong = await putWords(page, words);
      if (wrong) { failed.push(page); problem = wrong; } else done.push({ page, words: page.saved });
    }
    if (done.length) setLastSave(done);
    return { failed, problem };
  };
  const undoTable = async () => {
    const { failed, problem } = await saveTable(lastSave);
    setLastSave(lastSave.filter((c) => failed.includes(c.page)));
    return failed.length ? `${failed.length === 1 ? "One page" : `${failed.length} pages`} couldn't be put back. ${problem}` : "";
  };

  const showOnGoogle = async (item: CheckItem) => {
    const loaded = data?.books.find((b) => String(b.id) === item.id);
    setBusy(item.id);
    try {
      await adminApi.updateBook(item.id, { seoNoindex: false }, loaded, { quiet: true });
      setNotice({ tone: "success", text: `${item.title} can now show on Google.` });
      await load();
    } catch (err) {
      setNotice({ tone: "danger", text: plainError(err, "Couldn't change that") });
    } finally { setBusy(null); }
  };

  const setAi = async (allowed: boolean) => {
    if (!allowed) {
      const ok = await confirm({
        title: "Ask AI tools not to read your shop?",
        message: "ChatGPT, Claude, Perplexity and others will be asked to stay away, so they're less likely to suggest your shop. Google Search and Google Shopping keep working.",
        confirmLabel: "Ask them not to",
      });
      if (!ok) return;
    }
    setBusy("ai");
    try {
      await adminApi.setAiCrawlers(allowed);
      onSettingsChange({ aiCrawlers: allowed });
      setNotice({ tone: "success", text: allowed ? "AI tools can read your shop again." : "Done. AI tools are asked not to read your shop from the next few minutes." });
    } catch (err) {
      setNotice({ tone: "danger", text: plainError(err, "Couldn't save that") });
    } finally { setBusy(null); }
  };

  const openHomeTitle = () => onOpenStudio({ templateId: "heroPage", leftTab: "text", siteWords: true });
  const open = (item: CheckItem) => {
    if (item.kind === "home") (HOME_TITLE.some((id) => item.problems.some((p) => p.id === id)) ? openHomeTitle : onOpenSettings)();
    else if (item.kind === "product") onOpenBook(item.id);
    else if (item.kind === "collection") onOpenCollections();
    else if (item.kind === "service") onOpenServices();
    else if (item.kind === "event") onOpenEvents();
    else onOpenStudio({ templateId: `page:${item.slug}`, leftTab: "pages" });
  };

  const improve = (place: SearchedPlace) => {
    if (place.kind === "home") openHomeTitle();
    else if (place.kind === "product") onOpenBook(place.id, "seo");
    else if (place.kind === "page") onOpenStudio({ templateId: `page:${place.slug}`, leftTab: "pages" });
    else onOpenServices();
  };
  const tabs = <div className="rp-search-views"><Tabs label="Search views" tabs={VIEWS} value={view} onChange={setView} /></div>;

  if (loadError) return <ErrorState title="Couldn't check your pages" description={loadError} onRetry={() => void load()} />;
  if (!classic) {
    /** The pages to go through in the window: this one and every other that wants words. */
    const among = (rows: DeskRow[], row: DeskRow) => rows.filter((r) => r === row || ((r.item.kind === "product" || r.item.kind === "page" || r.item.kind === "post") && (wantsWords(r) || canWrite(r.item))));
    return (
      <div className="rp-stack rp-search" data-testid="search-page">
        {confirmNode}
        {writing && <SearchWords pages={writing.pages} start={writing.start} site={site.name} asked={writing.asked} onClose={() => setWriting(null)} onSave={saveWords}
          sameTitle={(page, title) => sameTitleAs(page, title, data!)} onOpen={(page) => { setWriting(null); if (page.item.kind === "product") onOpenBook(page.item.id, "seo"); else open(page.item); }} />}
        {tabling && <SearchTable pages={tablePages} canUndo={lastSave.length > 0} onSave={saveTable} onUndo={undoTable} onClose={() => setTabling(false)} />}
        <SearchDesk check={check} data={data} settings={settings} site={site} photoOf={photoOf} writable={writable} busy={busy} notice={notice} onNotice={setNotice} aiOn={aiOn} onFigures={setFigures} justChanged={justChanged}
          onUndo={(list) => void undo(list)} onFillAll={() => void fillAll()} onHelper={() => void askHelper()} onAi={(on) => void setAi(on)} onShow={(item) => void showOnGoogle(item)}
          onWrite={(row, rows) => { const list = among(rows, row); write(row.item, list.map((r) => r.item), list); }} onOpen={open} onOpenHome={(row) => (row.item.problems.some((p) => p.level === "fix" && !HOME_TITLE.includes(p.id)) && !row.item.problems.some((p) => HOME_TITLE.includes(p.id)) ? onOpenSettings() : openHomeTitle())} onGoogleSettings={onConnectGoogle}
          find={find} sales={sales} more={table} onTable={table && check?.every.some((i) => i.kind === "product" || i.kind === "page" || i.kind === "post") ? () => { setNotice(null); setTabling(true); } : undefined}
          onIdeas={() => { if (helper) void import("./helper/chat").then((chat) => chat.showIdeasInChat()); else onOpenStudio({ leftTab: "pages" }); }} onMenus={() => onOpenStudio({ leftTab: "sections", menu: "bottom" })} onChanged={again} />
      </div>
    );
  }
  if (view === "search-words") return (
    <div className="rp-stack rp-search" data-testid="search-page">
      <SearchedWords tabs={tabs} shop={data} onImprove={improve} onConnect={onConnectGoogle} onFix={() => setView("search-fix")} />
    </div>
  );
  if (!check) return <div className="rp-stack rp-search">{tabs}<LoadingState label="Checking your pages…" /></div>;

  const toFix = check.items.filter((i) => i.problems.some((p) => p.level === "fix")).length;
  const summary = SUMMARY_ORDER.filter((id) => check.counts[id] > 0).sort((a, b) => check.counts[b] - check.counts[a]);
  const kinds = KIND_MANY.map(([id, label]) => ({ id, label, n: check.items.filter((i) => i.kind === id).length })).filter((k) => k.n);
  const listed = kind === "all" || !kinds.some((k) => k.id === kind) ? check.items : check.items.filter((i) => i.kind === kind);
  const fillPhotos = check.items.filter((i) => (writable.size ? writable.has(seoKey(i)) : i.fill) && i.kind === "product").map((i) => ({ src: photoOf({ id: i.id, title: i.title }), name: i.title })).filter((p) => p.src).slice(0, 2);

  return (
    <div className="rp-stack rp-search" data-testid="search-page">
      {confirmNode}
      {writing && <SearchWords pages={writing.pages} start={writing.start} site={shopNameFromSettings(settings)} onClose={() => setWriting(null)} onSave={saveWords}
        sameTitle={(page, title) => sameTitleAs(page, title, data!)} onOpen={(page) => { setWriting(null); if (page.item.kind === "product") onOpenBook(page.item.id, "seo"); else open(page.item); }} />}
      {tabs}

      {notice && (
        <div role={notice.tone === "danger" ? "alert" : "status"} className="rp-alert" data-tone={notice.tone === "success" ? undefined : notice.tone}>
          <span className="rp-alert-glyph" aria-hidden="true">{notice.tone === "success" ? "✓" : "!"}</span>
          <div className="rp-alert-text"><span className="rp-alert-detail">{notice.text}</span></div>
          {notice.undo && <SecondaryButton size="sm" onClick={() => void undo(notice.undo!)} disabled={!!busy} busy={busy === "undo"}>Undo</SecondaryButton>}
        </div>
      )}

      <Board label="Search at a glance">
        {writable.size > 0 ? (
          <BoardTile title="The Helper can write" tone="apricot" media={fillPhotos.length ? <>{fillPhotos.map((p) => <Photo key={p.name} src={p.src} name={p.name} />)}</> : undefined}>
            <p className="rp-btile-big">{writable.size} <small>{writable.size === 1 ? "page" : "pages"}</small></p>
            <p className="rp-btile-note">New titles and descriptions for Google. You read every line before it’s used.</p>
            <div className="rp-btile-foot"><InkButton onClick={() => void askHelper()} disabled={!!busy}>{writable.size === 1 ? "Write it for me" : "Write them for me"}</InkButton>
              {check.fillable > 0 && <SecondaryButton onClick={() => void fillAll()} disabled={!!busy} busy={busy === "fill"}>Fill in from my own words</SecondaryButton>}</div>
          </BoardTile>
        ) : check.fillable > 0 ? (
          <BoardTile title="We can fill in" tone="apricot" media={fillPhotos.length ? <>{fillPhotos.map((p) => <Photo key={p.name} src={p.src} name={p.name} />)}</> : undefined}>
            <p className="rp-btile-big">{check.fillable} <small>{check.fillable === 1 ? "page" : "pages"}</small></p>
            <p className="rp-btile-note">From words already in your shop. Your own words are never changed.</p>
            <div className="rp-btile-foot"><InkButton onClick={() => void fillAll()} disabled={!!busy} busy={busy === "fill"}>Fill in the missing text</InkButton></div>
          </BoardTile>
        ) : (
          <BoardTile title="Missing text" tone={check.checked && !toFix ? "mint" : undefined}>
            <p className="rp-btile-big" data-size="words">{!check.checked ? "Nothing is published yet" : toFix ? "The rest needs a few words from you" : "Every page has what Google shows"}</p>
            <p className="rp-btile-note">{check.checked ? toFix ? "Each one is listed below." : "Nothing left to do." : "Publish something and it's checked here."}</p>
          </BoardTile>
        )}
        <BoardTile title="Ready for Google" phone>
          {check.checked ? <Donut share={check.ready / check.checked} part={`${check.ready} ready`} rest={`${check.checked - check.ready} to go`} /> : <p className="rp-btile-empty">Shows once a page is published.</p>}
        </BoardTile>
        <BoardTile title="What's missing most">
          {summary.length ? <RankBars label="What's missing most" rows={summary.slice(0, 3).map((id) => ({ key: id, name: MISSING_WORDS[id] || PROBLEM_WORDS[id].many(check.counts[id]), value: check.counts[id], text: String(check.counts[id]), tone: "apricot" as const }))} />
            : <p className="rp-btile-empty">{toFix ? "Only what’s listed below." : "Nothing is missing."}</p>}
        </BoardTile>
      </Board>

      <ListCard label="Page by page">
        <div className="sp-head"><h2>Page by page</h2>
          {kinds.length > 1 && <SelectField label="Show" hideLabel className="sp-kind" value={kinds.some((k) => k.id === kind) ? kind : "all"} onChange={(e) => { setKind(e.target.value as CheckKind | "all"); setShown(12); }}>
            <option value="all">Everything ({check.items.length})</option>
            {kinds.map((k) => <option key={k.id} value={k.id}>{k.label} ({k.n})</option>)}
          </SelectField>}</div>
        {!check.checked ? (
          <EmptyState inline title={w("Nothing to check yet")} description={w("Publish a book or a page and it shows up here, with anything Google would miss.")} />
        ) : !check.items.length ? (
          <EmptyState inline title="All set" description="Every page has a Google title and description, and every photo is described." />
        ) : (<>
          <ul className="sp-pages">
            {listed.slice(0, shown).map((item) => {
              const [Icon, tone] = item.kind === "product" ? [FileText, "sky"] as const : KIND_ICON[item.kind];
              return (
              <li key={`${item.kind}-${item.id}`} data-kind={item.kind}>
                {item.kind === "product" ? <Photo src={photoOf({ id: item.id, title: item.title })} name={item.title} />
                  : <span className="sp-icon" data-tone={tone} aria-hidden="true"><Icon size={20} /></span>}
                <button type="button" className="sp-main" onClick={() => open(item)} aria-label={`Open ${item.title}`}>
                  <span className="rp-row-name">{item.title}</span>
                  <span className="rp-row-sub">{item.kind === "product" ? "" : `${item.kind === "home" ? "" : `${w(KIND_WORDS[item.kind])} · `}`}{problemText(item)}{!item.fill && !writable.has(seoKey(item)) && needsWords(item) ? " · Needs a few words from you" : ""}</span>
                </button>
                {canWrite(item) ? <SecondaryButton size="sm" onClick={() => write(item, listed)} disabled={!!busy} aria-label={`Write the Google words for ${item.title}`}>Write it</SecondaryButton>
                : writable.has(seoKey(item)) ? <StatusBadge tone="info" glyph={false}>Helper can write</StatusBadge> : item.kind === "home" ? (
                  <span className="rp-search-home">
                    {item.problems.some((p) => HOME_TITLE.includes(p.id)) && <SecondaryButton size="sm" onClick={openHomeTitle}>Change the title</SecondaryButton>}
                    {item.problems.some((p) => !HOME_TITLE.includes(p.id)) && <SecondaryButton size="sm" onClick={onOpenSettings}>Change the description</SecondaryButton>}
                  </span>
                ) : item.problems.some((p) => p.id === "hidden") && item.kind === "product"
                  ? <SecondaryButton size="sm" onClick={() => void showOnGoogle(item)} disabled={!!busy} busy={busy === item.id}>Show on Google</SecondaryButton>
                  : <StatusBadge tone={item.fill ? "info" : "warning"} glyph={false}>{item.fill ? "Can fill in" : "Open to fix"}</StatusBadge>}
              </li>
            ); })}
          </ul>
          {listed.length > shown && <div className="sp-more"><SecondaryButton size="sm" onClick={() => setShown((n) => n + 20)}>Show more ({listed.length - shown} left)</SecondaryButton></div>}
        </>)}
      </ListCard>

      {/* The AI tools choice: one quiet row at the end, the switch beside its own words (no tile repeating it). */}
      <section className="rp-cardbox rp-search-ai" aria-label="AI tools">
        <div className="rp-search-ai-text">
          <strong>AI tools like ChatGPT, Claude and Perplexity</strong>
          <p className="rp-search-fine">{aiOn
            ? "They can read your shop and suggest it when someone asks where to buy what you sell. Google Search and Shopping are never affected."
            : "Your shop asks them to stay away; well-behaved ones follow it. Google Search and Shopping still list you."}</p>
        </div>
        <Toggle label="Let AI tools read my shop" checked={aiOn} onChange={(on) => void setAi(on)} disabled={busy === "ai"} />
      </section>
    </div>
  );
}
