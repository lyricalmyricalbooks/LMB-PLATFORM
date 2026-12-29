// Marketing › Search on one page (Julian, 29 December 2026: "do what you recommend"): Google's own figures, the one page
// worth fixing next, whether earlier fixes helped, what people typed, and every page with one button each. SearchPage.tsx
// holds what the buttons do; the rules are in searchOrder.ts and the tiles in SearchFigures.tsx. Notes:
// docs/agent-notes/admin/2026-12-29-one-search-page.md. The control room's `onesearch` switch brings the two views back.
import { useEffect, useMemo, useState } from "react";
import { SEARCH_WORDS_CHANGED } from "./helper/seo";
import { fillWrites, homeWords, type CheckItem, type CheckKind, type FillWrite, type SearchCheck } from "../../shared/searchCheck";
import { servicePages } from "../../shared/servicePages";
import { HelperLogo } from "./helper/HelperLogo";
import { googleAnalyticsApi, type SearchConsoleAnswer, type SearchFix } from "./googleAnalytics";
import { takeGoogleOutcome, useGoogleConnect } from "./googleConnect";
import { useGoogleSignIn } from "./GoogleSettings";
import { searchText } from "../../shared/searchWords";
import { wordsPage } from "./googleWords";
import { BoardTile, FilterTabs, ListCard, Meter, Photo } from "./riso/board";
import { MoreMenu } from "./riso/calm";
import { ActionMenu, EmptyState, LoadingState, PageActions, SecondaryButton, SelectField, Toggle } from "./riso/components";
import { ClimbHigher, ConnectGoogle, FiguresOverTime, FixResults, GettingToKnow, GoogleBusy, GoogleCard, GoogleLoading, GoogleSoon, KindIcon, NextFix, WordsPeopleTyped, type FixResult } from "./SearchFigures";
import { KIND_MANY, KIND_WORDS, problemText, type Notice } from "./SearchPage";
import { dayWords, deskRows, fixPins, grainFor, nextFix, searchDays, waitWords, wantsWords, type DeskRow } from "./searchOrder";
import { CanGoogleFind } from "./CanGoogleFind";
import { NewPeopleTile, SalesFromGoogle, useGoogleSales } from "./SalesFromGoogle";
import { competing, newPeople } from "./searchSales";
import { AlsoLook } from "./AlsoLook";
import { climbs, movedBy, type Climb } from "./searchClimb";
import { SEARCHED_PERIODS, searchedRange, wordsTyped, type SearchedDays } from "./searchedWords";
import { useShopWords } from "./shopWords";
import { seoKey } from "./helper/seo";

const PERIOD_KEY = "lm:searched-period";
const readPeriod = (): SearchedDays => { try { const saved = Number(localStorage.getItem(PERIOD_KEY)); return SEARCHED_PERIODS.find((p) => p.days === saved)?.days ?? 28; } catch { return 28; } };
/** Google answered, but was busy or down: worth another try. */
const TRY_AGAIN = new Set(["quota", "unavailable", "bad_request"]);
const OUTCOME = {
  connected: { tone: "success", text: "Google is connected. The first figures can take a day or two." },
  denied: { tone: "warning", text: "Nothing was changed. You can connect Google any time." },
  failed: { tone: "danger", text: "Google didn't finish connecting. Please try once more." },
  other_account: { tone: "danger", text: "That was a different Google account from your shop's, so nothing was changed." },
} as const;

// Leaving the page and coming back asks Google once, not each time.
const kept = new Map<string, SearchConsoleAnswer>();

/** Google's figures for a period. The last ones stay up while another period is read. */
function useFigures(days: SearchedDays) {
  const [state, setState] = useState<{ days: SearchedDays; answer: SearchConsoleAnswer | null; busy: boolean; failed: boolean }>({ days, answer: null, busy: true, failed: false });
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    const range = searchedRange(days), key = `${range.startDate}|${range.endDate}`, had = kept.get(key);
    if (had) { setState({ days, answer: had, busy: false, failed: false }); return; }
    setState((s) => ({ ...s, busy: true, failed: false }));
    googleAnalyticsApi.searchConsoleReport(range, true).then((answer) => {
      if (answer.connected) kept.set(key, answer);
      if (live) setState({ days, answer, busy: false, failed: !answer.connected && TRY_AGAIN.has(answer.code || "") });
    }, () => { if (live) setState({ days, answer: null, busy: false, failed: true }); });
    return () => { live = false; };
  }, [days, round]);
  return { ...state, again: () => setRound((n) => n + 1) };
}

type Tab = "fix" | "rare" | "all";
const FIRST = 10;

export function SearchDesk({ check, data, settings, site, photoOf, writable, busy, notice, onNotice, aiOn, justChanged, onFigures, onUndo, onFillAll, onHelper, onAi, onShow, onWrite, onOpen, onOpenHome, onGoogleSettings, find, sales, more, onTable, onIdeas, onMenus, onChanged }: {
  check: SearchCheck | null; data: { books: any[]; pages: any[]; places: any } | null; settings: any; site: { name: string; host: string; products: string };
  photoOf: (p: { id: string; title: string }) => string | undefined; /** Pages the Helper can write for. */ writable: Set<string>; busy: string | null;
  notice: Notice | null; onNotice: (n: Notice | null) => void; aiOn: boolean; /** Written since the page opened. */ justChanged: SearchFix[]; onFigures: (report: SearchConsoleAnswer["report"]) => void;
  onUndo: (list: FillWrite[]) => void; onFillAll: () => void; onHelper: () => void; onAi: (on: boolean) => void; onShow: (item: CheckItem) => void;
  onWrite: (row: DeskRow, rows: DeskRow[]) => void; onOpen: (item: CheckItem) => void; /** The home page's title or description, each where it is written. */ onOpenHome: (row: DeskRow) => void; onGoogleSettings: () => void;
  /** "Can Google find you?" (control room switch `searchfind`). */ find: boolean; /** "Is it working?" (`searchsales`). */ sales: boolean;
  /** "Also worth a look" (`searchtable`). */ more: boolean; /** Every title and description side by side; absent when there is nothing to write or it is off. */ onTable?: () => void; onIdeas: () => void; onMenus: () => void; onChanged: () => void;
}) {
  const w = useShopWords();
  const [days, setDays] = useState<SearchedDays>(readPeriod);
  const google = useGoogleConnect(), signIn = useGoogleSignIn();
  const figures = useFigures(days);
  const report = figures.answer?.connected ? figures.answer.report : undefined;
  const [noted, setNoted] = useState<SearchFix[]>([]);
  const fixes = useMemo(() => [...justChanged, ...noted.filter((f) => !justChanged.some((j) => j.key === f.key))], [justChanged, noted]);
  const [tab, setTab] = useState<Tab>("fix");
  const [kind, setKind] = useState<CheckKind | "all">("all");
  const [shown, setShown] = useState(FIRST);
  const connected = !!report;
  useEffect(() => { onFigures(report); }, [report]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!connected) return;
    const read = () => void googleAnalyticsApi.searchFixes().then((r) => setNoted(r.pages || []), () => {});
    read();
    // The Helper changed words in its side panel, or took them back: the page rests, and is marked on the chart.
    window.addEventListener(SEARCH_WORDS_CHANGED, read);
    return () => window.removeEventListener(SEARCH_WORDS_CHANGED, read);
  }, [connected]);
  useEffect(() => { const back = takeGoogleOutcome(); if (back) onNotice({ ...OUTCOME[back] }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const seen = !!report?.totals.current.impressions;
  const services = useMemo(() => {
    const list = data?.places?.services || [], names = new Map<string, string>(list.map((s: any) => [s.id, String(s.name || "")]));
    return servicePages(list, settings?.servicePages).filter((p) => !p.off).map((p) => ({ ...p, name: names.get(p.id) || p.slug }));
  }, [data, settings]);
  const servicesAt = useMemo(() => new Map(services.map((p) => [p.id, p.slug])), [services]);
  const rows = useMemo(() => (check && data ? deskRows(check.every, seen ? report!.pages : null, data, servicesAt, seen ? fixes : []) : []), [check, data, report, seen, servicesAt, fixes]);
  const climb = useMemo(() => (data && seen ? climbs(report, rows, { ...data, places: data.places || {} }, settings) : []), [data, seen, report, rows, settings]);
  const sold = useGoogleSales(sales, days, rows, data);
  const people = useMemo(() => (sales && seen ? newPeople(report!, site.name) : null), [sales, seen, report, site.name]);
  const rivals = useMemo(() => (sales && seen && data ? competing(report, rows, data, site.name) : undefined), [sales, seen, report, rows, data, site.name]);
  const also = useMemo(() => ({ books: data?.books || [], pages: data?.pages || [], settings }), [data, settings]);
  if (!check || !data) return <LoadingState label="Checking your pages…" />;

  const period = SEARCHED_PERIODS.find((p) => p.days === figures.days)!;
  const pick = (next: SearchedDays) => { setDays(next); try { localStorage.setItem(PERIOD_KEY, String(next)); } catch { /* this browser only */ } };
  const status = google.status, waiting = figures.busy && !figures.answer;
  const connect = () => (google.mode === "platform" && status?.enabled ? void signIn.go(status.extrasChosen || []) : onGoogleSettings());

  // What each page's button does.
  const writes = (item: CheckItem) => item.kind === "product" || item.kind === "page" || item.kind === "post";
  const action = (row: DeskRow): { label: string; does: () => void } => {
    const { item } = row, has = (id: string) => item.problems.some((p) => p.id === id);
    if (item.kind === "home") return { label: wantsWords(row) ? "Write it" : "Open", does: () => onOpenHome(row) };
    if (has("hidden") && item.kind === "product") return { label: "Show it", does: () => onShow(item) };
    if (writes(item) && (wantsWords(row) || has("shortDescription"))) return { label: "Write it", does: () => onWrite(row, rows) };
    return row.fix || !writes(item) ? { label: "Open", does: () => onOpen(item) } : { label: "Edit words", does: () => onWrite(row, [row]) };
  };
  /** The first step still to do for a search, on the page that does it. */
  const climbAction = ({ row, next }: Climb) => {
    if (!next) return null;
    if (next.id !== "words") return { label: "Open the page", does: () => onOpen(row.item) };
    if (row.item.kind === "home") return { label: "Write better words", does: () => onOpenHome(row) };
    return writes(row.item) ? { label: "Write better words", does: () => onWrite(row, [row]) } : { label: "Open the page", does: () => onOpen(row.item) };
  };
  const card = (row: DeskRow) => {
    const { item } = row;
    if (writes(item)) {
      const page = wordsPage(item, data, site);
      return page && <GoogleCard site={site.name} url={page.url} title={page.saved.title || page.shown.title} words={page.saved.description || page.shown.description} photo={item.kind === "product" ? photoOf({ id: item.id, title: item.title }) : undefined} />;
    }
    if (item.kind !== "home") return null;
    const home = homeWords(settings), say = (t: string) => searchText(t.replace(/\{name\}/g, home.name));
    return <GoogleCard site={site.name} url={site.host} title={say(home.title) || site.name} words={say(home.description)} />;
  };
  const times = (n: number) => `${n.toLocaleString("en-CA")} ${n === 1 ? "time" : "times"}`;
  const why = (row: DeskRow) => (row.rare ? `Shown ${times(row.seen!)}, ${row.opened ? `opened ${row.opened === 1 ? "once" : times(row.opened)}` : "never opened"}. Clearer words can change that.` : `${problemText(row.item)}.`);
  const next = nextFix(rows), nextDoes = next && action(next);

  const range = searchedRange(figures.days), points = searchDays(report?.days, range), grain = grainFor(figures.days);
  const results: FixResult[] = [...fixes].sort((a, b) => Number(b.after !== null) - Number(a.after !== null) || (b.after ?? 0) - (b.before ?? 0) - (a.after ?? 0) + (a.before ?? 0) || (a.day < b.day ? 1 : -1)).slice(0, 4)
    .map((f) => ({ key: f.key, name: f.name, kind: f.key.split(":")[0] as CheckKind, photo: f.key.startsWith("product:") ? photoOf({ id: f.key.slice(8), title: f.name }) : undefined, when: dayWords(f.day), before: f.before || 0, after: f.after, wait: waitWords(f.ready) }));

  const top = waiting ? <GoogleLoading />
    : figures.failed ? <GoogleBusy onRetry={figures.again} />
    : status?.needsReconnect ? <ConnectGoogle again busy={signIn.busy} onConnect={connect} />
    : seen ? <FiguresOverTime days={points} grain={grain} now={report!.totals.current} before={report!.totals.previous} period={period.label} compared={period.before} pins={fixPins(fixes, points)} quiet={figures.busy} />
    : report ? <GettingToKnow pages={check.checked} listed before={report.totals.previous.impressions > 0} />
    : status && !status.enabled ? <GoogleSoon />
    : status?.connected ? <GettingToKnow pages={check.checked} />
    : <ConnectGoogle busy={signIn.busy} onConnect={connect} />;

  const counts = { fix: rows.filter((r) => r.fix).length, rare: rows.filter((r) => r.rare).length, all: rows.length };
  const view: Tab = tab === "rare" && !counts.rare ? "fix" : tab;
  const kinds = KIND_MANY.map(([id, label]) => ({ id, label, n: rows.filter((r) => r.item.kind === id).length })).filter((k) => k.n);
  const listed = rows.filter((r) => (view === "all" || (view === "fix" ? r.fix : r.rare)) && (kind === "all" || r.item.kind === kind));
  const answers = report?.inAnswers?.totals;
  const fillable = fillWrites(check, data.books, data.pages).length;

  return (
    <>
      <PageActions>
        <MoreMenu actions={[writable.size > 0 && fillable > 0 && { label: "Fill in from my own words", onSelect: onFillAll }, { label: "Google settings", onSelect: onGoogleSettings }]} />
      </PageActions>
      {notice && (
        <div role={notice.tone === "danger" ? "alert" : "status"} className="rp-alert" data-tone={notice.tone === "success" ? undefined : notice.tone}>
          <span className="rp-alert-glyph" aria-hidden="true">{notice.tone === "success" ? "✓" : "!"}</span>
          <div className="rp-alert-text"><span className="rp-alert-detail">{notice.text}</span></div>
          {notice.undo && <SecondaryButton size="sm" onClick={() => onUndo(notice.undo!)} disabled={!!busy} busy={busy === "undo"}>Undo</SecondaryButton>}
        </div>
      )}

      {/* Also in a quiet period: another one may have figures, and the choice is remembered. */}
      {report && <div className="sf-bar">
        <ActionMenu label="Period" text={SEARCHED_PERIODS.find((p) => p.days === days)!.label} actions={SEARCHED_PERIODS.map((p) => ({ label: p.label, checked: p.days === days, onSelect: () => pick(p.days) }))} />
        <p className="rp-search-fine">Google counts two or three days behind and leaves out very rare searches.</p>
      </div>}
      <div className="sf-top an-tiles">
        {top}
        {waiting ? <GoogleLoading small /> : next && nextDoes ? <NextFix name={next.item.title} why={why(next)} card={card(next)} action={nextDoes.label === "Write it" ? "Write better words" : nextDoes.label === "Open" ? "Open and fix" : nextDoes.label} onFix={nextDoes.does} />
          : check.checked > 0 && <BoardTile title="Ready for Google" tone="lilac" art="list" className="sf-next"><p className="rp-btile-big" data-size="words">Every page has what Google shows</p><p className="rp-btile-line">Nothing to fix today.</p></BoardTile>}
      </div>
      {find && check.checked > 0 && <CanGoogleFind rows={rows} data={{ ...data, places: data.places || {} }} settings={settings} services={services} photoOf={photoOf} google={!!report || !!status?.connected} busy={busy}
        onShow={onShow} onWrite={(row) => onWrite(row, [row])} onOpen={onOpen} onMenus={onMenus} onChanged={onChanged} onNotice={onNotice} />}
      {climb.length > 0 && <ClimbHigher list={climb} actionOf={climbAction} photoOf={(c) => photoOf({ id: c.row.item.id, title: c.row.item.title })} />}
      {sales && (seen || !!(sold && sold !== "failed" && sold.orders)) && <section className="sf-part sf-works an-tiles" aria-labelledby="sf-works">
        <div className="sf-part-head"><h2 id="sf-works">Is it working?</h2><span>{SEARCHED_PERIODS.find((p) => p.days === days)!.label}</span></div>
        <SalesFromGoogle sales={sold} rows={rows} photoOf={photoOf} />
        {seen && <NewPeopleTile people={people} before={period.before} />}
      </section>}
      {seen && <div className="sf-two an-tiles"><FixResults results={results} /><WordsPeopleTyped rows={wordsTyped(report!.queries).slice(0, 100)} moved={movedBy(report!.queriesBefore)} rivals={rivals} rivalAction={(row) => { const does = action(row); return writes(row.item) ? { label: "Edit words", does: () => onWrite(row, [row]) } : does; }} photoOf={photoOf} /></div>}

      <ListCard label="Your pages">
        <div className="sp-head sf-head"><h2>Your pages</h2>
          {check.checked > 0 && <span className="sf-ready"><Meter value={check.ready} of={check.checked} label="Pages ready for Google" />{check.ready} of {check.checked} ready</span>}
          {kinds.length > 1 && <SelectField label="Show" hideLabel className="sp-kind" value={kind} onChange={(e) => { setKind(e.target.value as CheckKind | "all"); setShown(FIRST); }}>
            <option value="all">Every kind</option>
            {kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </SelectField>}
          {onTable && <SecondaryButton size="sm" className="sf-table" onClick={onTable} disabled={!!busy}>Edit as a table</SecondaryButton>}</div>
        {!check.checked ? <EmptyState inline title={w("Nothing to check yet")} description={w("Publish a book or a page and it shows up here, with anything Google would miss.")} />
        : waiting ? <LoadingState label="Checking your pages…" /> : (<>
          <div className="sf-tabs"><FilterTabs label="Which pages" value={view} onChange={(id) => { setTab(id); setShown(FIRST); }} tabs={[{ id: "fix", label: "To fix", count: counts.fix }, ...(counts.rare ? [{ id: "rare" as const, label: "Seen, rarely opened", count: counts.rare }] : []), { id: "all", label: "All", count: counts.all }]} /></div>
          {view === "fix" && (writable.size > 0 ? (
            <div className="sf-help"><HelperLogo size={34} /><p><b>The Helper can write {writable.size === 1 ? "one of these" : `${writable.size} of these`}.</b> You read every line before it’s used.</p><SecondaryButton size="sm" onClick={onHelper} disabled={!!busy}>{writable.size === 1 ? "Write it for me" : "Write them for me"}</SecondaryButton></div>
          ) : fillable > 0 && (
            <div className="sf-help"><p><b>{fillable === 1 ? "One page" : `${fillable} pages`} can be filled in from words already in your shop.</b> Your own words are never changed.</p><SecondaryButton size="sm" onClick={onFillAll} disabled={!!busy} busy={busy === "fill"}>Fill in the missing text</SecondaryButton></div>
          ))}
          {!listed.length ? <EmptyState inline title={view === "fix" && !counts.fix ? "All set" : "Nothing here"} description={view === "fix" && !counts.fix ? "Every page has a Google title and description, and every photo is described." : "Try another kind of page."} /> : <>
            {seen && <div className="sf-colhead" aria-hidden="true"><span /><span>Seen</span><span>Opened</span><span /></div>}
            <ul className="sp-pages sf-pages" data-plain={seen ? undefined : ""}>
              {listed.slice(0, shown).map((row) => {
                const { item } = row, does = action(row);
                const say = [item.kind === "product" || item.kind === "home" ? "" : w(KIND_WORDS[item.kind]), problemText(item) || (row.changed ? `New words, changed ${dayWords(row.changed.day)}` : row.rare ? "Seen often, rarely opened" : "Ready")].filter(Boolean).join(" · ");
                return (
                  <li key={seoKey(item)} data-kind={item.kind}>
                    {item.kind === "product" ? <Photo src={photoOf({ id: item.id, title: item.title })} name={item.title} /> : <KindIcon kind={item.kind} />}
                    <button type="button" className="sp-main" onClick={() => (item.kind === "home" ? onOpenHome(row) : onOpen(item))} aria-label={`Open ${item.title}`}>
                      <span className="rp-row-name">{item.title}</span><span className="rp-row-sub">{say}</span>
                      {seen && <span className="rp-row-sub sf-phone">Seen {row.seen!.toLocaleString("en-CA")} · Opened {row.opened!.toLocaleString("en-CA")}</span>}
                    </button>
                    {seen && <><span className="sf-num"><span className="rp-sr-only">Seen </span>{row.seen!.toLocaleString("en-CA")}</span><span className="sf-num" data-low={row.rare || undefined}><span className="rp-sr-only">Opened </span>{row.opened!.toLocaleString("en-CA")}</span></>}
                    <SecondaryButton size="sm" onClick={does.does} disabled={!!busy} busy={busy === item.id} aria-label={`${does.label}: ${item.title}`}>{does.label}</SecondaryButton>
                  </li>
                );
              })}
            </ul>
            {listed.length > shown && <div className="sp-more"><SecondaryButton size="sm" onClick={() => setShown((n) => n + 20)}>Show more ({listed.length - shown} left)</SecondaryButton></div>}
          </>}
        </>)}
      </ListCard>

      {more && check.checked > 0 && <AlsoLook queries={seen ? report!.queries : null} shop={also} onIdeas={onIdeas} shopping={!!status?.steps?.some((s) => s.step === "merchantCenter" && s.state === "done")} />}

      <section className="rp-cardbox rp-search-ai" aria-label="AI tools">
        <div className="rp-search-ai-text">
          <strong>AI tools like ChatGPT, Claude and Perplexity</strong>
          <p className="rp-search-fine">{aiOn ? "They can read your shop and suggest it when someone asks where to buy what you sell." : "Your shop asks them to stay away. Google Search and Shopping still list you."}
            {!!answers?.impressions && ` Google’s own AI answers showed your shop ${times(answers.impressions)}${answers.clicks ? ` and brought ${answers.clicks === 1 ? "one visit" : `${answers.clicks.toLocaleString("en-CA")} visits`}` : ""}.`}</p>
        </div>
        <Toggle label="Let AI tools read my shop" checked={aiOn} onChange={onAi} disabled={busy === "ai"} />
      </section>
    </>
  );
}
