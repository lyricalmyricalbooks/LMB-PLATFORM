import { useEffect, useState, type ReactNode } from "react";
import { ActionMenu, EmptyState, ErrorState, LoadingState, PrimaryButton, SecondaryButton } from "./riso/components";
import { googleAnalyticsApi, type SearchConsoleAnswer } from "./googleAnalytics";
import { plainError } from "./plainError";
import { SEARCHED_PERIODS, comparedText, placeText, rarelyOpened, searchedRange, wordsTyped, type SearchedDays, type SearchedPlace } from "./searchedWords";

const PERIOD_KEY = "lm:searched-period";
const readPeriod = (): SearchedDays => {
  try { const saved = Number(window.localStorage.getItem(PERIOD_KEY)); return SEARCHED_PERIODS.find((p) => p.days === saved)?.days ?? 28; } catch { return 28; }
};
const FIRST_WORDS = 10;
const fmt = (n: number) => n.toLocaleString("en-CA");
/** Google answered, but was busy or down: worth another try. Every other "not connected" answer needs Connect Google. */
const TRY_AGAIN = new Set(["quota", "unavailable", "bad_request"]);

// Switching between the two views asks Google once, not each time.
const kept = new Map<string, SearchConsoleAnswer>();

/** Marketing › Search › What people searched: the words that bring people from Google, and the pages seen but not opened. */
export function SearchedWords({ tabs, shop, onImprove, onConnect, onFix }: {
  /** The two views' switch: the period sits on the same row. */
  tabs: ReactNode;
  /** The shop's products and pages, for their names. Null while they load. */
  shop: { books: any[]; pages: any[] } | null;
  onImprove: (place: SearchedPlace) => void; onConnect: () => void; onFix: () => void;
}) {
  const [days, setDays] = useState<SearchedDays>(readPeriod);
  const [answer, setAnswer] = useState<SearchConsoleAnswer | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [all, setAll] = useState(false);
  const period = SEARCHED_PERIODS.find((p) => p.days === days)!;

  useEffect(() => {
    let live = true;
    const range = searchedRange(days);
    const key = `${range.startDate}|${range.endDate}`;
    const had = kept.get(key);
    setProblem(null);
    setAnswer(had || null);
    if (!had) {
      googleAnalyticsApi.searchConsoleReport(range).then((got) => {
        if (got.connected) kept.set(key, got);
        if (!live) return;
        if (!got.connected && TRY_AGAIN.has(got.code || "")) setProblem("Google is busy or can't be reached. Try again in a few minutes.");
        else setAnswer(got);
      }).catch((err) => { if (live) setProblem(plainError(err, "Google's figures couldn't be read")); });
    }
    return () => { live = false; };
  }, [days, round]);

  const pick = (next: SearchedDays) => {
    setDays(next); setAll(false);
    try { window.localStorage.setItem(PERIOD_KEY, String(next)); } catch { /* this browser only */ }
  };

  if (problem) return <>{tabs}<ErrorState title="Google's figures couldn't be read" description={problem} onRetry={() => setRound((n) => n + 1)} /></>;
  if (!answer || !shop) return <>{tabs}<LoadingState label="Asking Google what people searched…" /></>;
  const report = answer.report;
  if (!answer.connected || !report) {
    return (
      <>
        {tabs}
        <section className="rp-cardbox" data-testid="searched-connect">
        <EmptyState inline title="See what people search for" description="Connect Google once and this fills itself in: the words that bring people to your shop, and the pages they see but don't open."
          action={<PrimaryButton onClick={onConnect}>Connect Google</PrimaryButton>} />
        </section>
      </>
    );
  }

  const { current, previous } = report.totals;
  const answers = report.inAnswers?.totals;
  const words = wordsTyped(report.queries);
  const rare = rarelyOpened(report.pages, shop);
  const bar = (
    <div className="rp-searched-bar">
      {tabs}
      <ActionMenu label="Period" text={period.label} actions={SEARCHED_PERIODS.map((p) => ({ label: p.label, checked: p.days === days, onSelect: () => pick(p.days) }))} />
    </div>
  );
  if (!current.impressions) {
    const quiet = previous.impressions > 0;
    return (
      <>
        {bar}
        <section className="rp-cardbox" data-testid="searched-new">
          <EmptyState inline title={quiet ? "Nobody saw your shop on Google in this time" : "Google is getting to know your shop"}
            description={quiet ? "Try a longer period, or check that nothing is missing under What to fix." : "New shops often wait a few weeks for their first searches. The checks under What to fix are the best use of that time."}
            action={<SecondaryButton onClick={onFix}>See what to fix</SecondaryButton>} />
        </section>
      </>
    );
  }

  return (
    <>
      {bar}
      <div className="rp-tiles rp-searched-tiles">
        <div className="rp-tile" data-tone="mint">
          <span className="rp-tile-label">Opened your shop</span>
          <span className="rp-tile-value">{fmt(current.clicks)}</span>
          <span className="rp-tile-sub">{comparedText(current, previous, period.before) || (current.clicks === 1 ? "time, from Google" : "times, from Google")}</span>
        </div>
        <div className="rp-tile">
          <span className="rp-tile-label">Seen on Google</span>
          <span className="rp-tile-value">{fmt(current.impressions)}</span>
          <span className="rp-tile-sub">{current.impressions === 1 ? "time" : "times"}</span>
        </div>
        <div className="rp-tile">
          <span className="rp-tile-label">Usual place</span>
          <span className="rp-tile-value">{placeText(current.position) || "—"}</span>
          <span className="rp-tile-sub">in the results</span>
        </div>
        {!!answers?.impressions && <div className="rp-tile" data-testid="searched-answers">
          <span className="rp-tile-label">In Google&rsquo;s AI answers</span>
          <span className="rp-tile-value">{fmt(answers.impressions)}</span>
          <span className="rp-tile-sub">{answers.clicks ? `seen, opened ${fmt(answers.clicks)}` : "seen, not opened yet"}</span>
        </div>}
      </div>
      <div className="rp-searched-two">
        <section className="rp-tablecard rp-searched-words" aria-labelledby="searched-words">
          <h2 id="searched-words" className="rp-cardbox-title">Words people typed</h2>
          {!words.length ? <p className="rp-search-fine">Google keeps very rare searches to itself. Words show up here once a few people have used them.</p> : (
            <>
              <table>
                <thead><tr><th scope="col">Words</th><th scope="col" className="rp-tc-end">Seen</th><th scope="col" className="rp-tc-end">Opened</th></tr></thead>
                <tbody>{words.slice(0, all ? words.length : FIRST_WORDS).map((r) => (
                  <tr key={r.key}><td>{r.key}</td><td className="rp-tc-end">{fmt(r.impressions)}</td><td className="rp-tc-end">{fmt(r.clicks)}</td></tr>
                ))}</tbody>
              </table>
              {words.length > FIRST_WORDS && !all && <SecondaryButton size="sm" onClick={() => setAll(true)}>Show all {words.length}</SecondaryButton>}
            </>
          )}
        </section>
        <section className="rp-cardbox rp-searched-rare" aria-labelledby="searched-rare">
          <h2 id="searched-rare" className="rp-cardbox-title">Seen often, rarely opened</h2>
          {!rare.length ? <p className="rp-search-fine">No page stands out. When one is seen often and hardly opened, it shows up here.</p> : (
            <>
              <p className="rp-search-fine">A clearer title or description can help most here.</p>
              <ul className="rp-listcard">
                {rare.map((p) => (
                  <li key={p.key} className="rp-search-item rp-searched-item">
                    <span className="rp-listcard-main">
                      <span className="rp-listcard-name">{p.title}</span>
                      <span className="rp-listcard-sub">Seen {fmt(p.seen)} times, {p.opened ? `opened ${fmt(p.opened)}` : "never opened"}</span>
                    </span>
                    <SecondaryButton size="sm" aria-label={`Improve ${p.title}`} onClick={() => onImprove(p.place!)}>Improve</SecondaryButton>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
      <p className="rp-search-fine">From Google, which counts two or three days behind and leaves out very rare searches.</p>
    </>
  );
}
