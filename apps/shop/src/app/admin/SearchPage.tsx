import { useEffect, useMemo, useState } from "react";
import { adminApi } from "./api";
import { EmptyState, ErrorState, LoadingState, PageActions, PrimaryButton, SecondaryButton, StatusBadge, Toggle, useConfirm } from "./riso/components";
import { useShopWords } from "./shopWords";
import { plainError } from "./plainError";
import { shopNameFromSettings } from "../features/site/shopIdentity";
import { aiCrawlersAllowed } from "../../shared/aiCrawlers";
import { PROBLEM_WORDS, fillSummary, fillWrites, needsWords, searchCheck, type CheckItem, type FillWrite, type ProblemId } from "./searchCheck";
import type { StudioLocation } from "../lib/studioLocation";
import "./search.css";

type Props = {
  /** The shop settings the admin already holds (name, shop type, the AI tools choice). */
  settings: any;
  onOpenBook: (id: string) => void;
  onOpenStudio: (at?: StudioLocation) => void;
  /** Tells the admin's copy of the settings about a change made here. */
  onSettingsChange: (patch: Record<string, any>) => void;
};

type Notice = { tone: "success" | "warning" | "danger"; text: string; undo?: FillWrite[] };

const SUMMARY_ORDER: ProblemId[] = ["noDescription", "photoAlt", "noPhoto", "sameTitle", "longTitle", "longDescription", "hidden"];
const KIND_WORDS = { product: "Product", page: "Page", post: "Blog post" } as const;

/**
 * Marketing › Search (search helpers plan, 3 December 2026): how ready the shop's pages are for Google, what's missing
 * with a way to fix each one, "Fill in the missing text" from the shop's own words (no AI, no cost), and the switch for
 * AI tools reading the shop. The rules are in searchCheck.ts and src/shared/aiCrawlers.ts.
 */
export function SearchPage({ settings, onOpenBook, onOpenStudio, onSettingsChange }: Props) {
  const w = useShopWords();
  const [data, setData] = useState<{ books: any[]; pages: any[] } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirm, confirmNode] = useConfirm();
  const aiOn = aiCrawlersAllowed(settings);

  const load = async () => {
    setLoadError(null);
    try {
      const [books, pages] = await Promise.all([adminApi.getAllBooks({ includePrivate: false }), adminApi.getPages()]);
      setData({ books, pages: pages as any[] });
    } catch (err) {
      setLoadError(plainError(err, "Couldn't load your pages"));
    }
  };
  useEffect(() => { void load(); }, []);

  const check = useMemo(() => data
    ? searchCheck(data.books, data.pages, { siteName: shopNameFromSettings(settings), servicesOnly: settings?.shopKind === "services" })
    : null, [data, settings?.shopKind]);
  const writes = useMemo(() => (check && data ? fillWrites(check, data.books, data.pages) : []), [check, data]);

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

  const open = (item: CheckItem) => {
    if (item.kind === "product") onOpenBook(item.id);
    else onOpenStudio({ templateId: `page:${item.slug}`, leftTab: "pages" });
  };

  if (loadError) return <ErrorState title="Couldn't check your pages" description={loadError} onRetry={() => void load()} />;
  if (!check) return <LoadingState label="Checking your pages…" />;

  const toFix = check.items.filter((i) => i.problems.some((p) => p.level === "fix")).length;
  const percent = check.checked ? Math.round((check.ready / check.checked) * 100) : 0;
  const summary = SUMMARY_ORDER.filter((id) => check.counts[id] > 0);

  return (
    <div className="rp-stack rp-search" data-testid="search-page">
      {confirmNode}
      {writes.length > 0 && (
        <PageActions>
          <PrimaryButton onClick={() => void fillAll()} disabled={!!busy} busy={busy === "fill"}>Fill in the missing text</PrimaryButton>
        </PageActions>
      )}

      {notice && (
        <div role={notice.tone === "danger" ? "alert" : "status"} className="rp-alert" data-tone={notice.tone === "success" ? undefined : notice.tone}>
          <span className="rp-alert-glyph" aria-hidden="true">{notice.tone === "success" ? "✓" : "!"}</span>
          <div className="rp-alert-text"><span className="rp-alert-detail">{notice.text}</span></div>
          {notice.undo && <SecondaryButton size="sm" onClick={() => void undo(notice.undo!)} disabled={!!busy} busy={busy === "undo"}>Undo</SecondaryButton>}
        </div>
      )}

      <div className="rp-tiles">
        <div className="rp-tile" data-tone={check.checked && !toFix ? "mint" : undefined}>
          <span className="rp-tile-label">Ready for Google</span>
          <span className="rp-tile-value">{check.ready}<span className="rp-search-of"> of {check.checked}</span></span>
          <span className="rp-search-meter" role="img" aria-label={`${percent}% of your pages are ready`}><i style={{ width: `${percent}%` }} /></span>
          <span className="rp-tile-sub">{check.checked ? (toFix ? `${toFix} ${toFix === 1 ? "page needs" : "pages need"} a little more` : "Every page has what Google shows") : "Nothing is published yet"}</span>
        </div>
        <div className="rp-tile" data-tone={check.fillable ? "apricot" : undefined}>
          <span className="rp-tile-label">We can fill in</span>
          <span className="rp-tile-value">{check.fillable}</span>
          <span className="rp-tile-sub">{check.fillable ? `${check.fillable === 1 ? "page" : "pages"}, from words already in your shop` : "Nothing left to fill in for you"}</span>
        </div>
        <div className="rp-tile" data-tone={aiOn ? "sky" : undefined}>
          <span className="rp-tile-label">AI tools</span>
          <span className="rp-tile-value rp-search-word">{aiOn ? "Welcome" : "Asked to stay away"}</span>
          <span className="rp-tile-sub">{aiOn ? "ChatGPT, Claude and others can suggest your shop" : "Google Search and Shopping still list you"}</span>
        </div>
      </div>

      <section className="rp-cardbox" aria-labelledby="search-fix">
        <h2 id="search-fix" className="rp-cardbox-title">What to fix</h2>
        {!check.checked ? (
          <EmptyState inline title={w("Nothing to check yet")} description={w("Publish a book or a page and it shows up here, with anything Google would miss.")} />
        ) : !check.items.length ? (
          <EmptyState inline title="All set" description="Every page has a Google title and description, and every photo is described." />
        ) : (
          <>
            <ul className="rp-search-summary">
              {summary.map((id) => <li key={id}><span className="rp-search-count">{check.counts[id]}</span>{PROBLEM_WORDS[id].many(check.counts[id]).replace(/^\d+\s/, "")}</li>)}
            </ul>
            <ul className="rp-listcard">
              {check.items.map((item) => (
                <li key={`${item.kind}-${item.id}`} className="rp-search-item">
                  <button type="button" className="rp-listcard-main" onClick={() => open(item)} aria-label={`Open ${item.title}`}>
                    <span className="rp-listcard-name">{item.title}</span>
                    <span className="rp-listcard-sub">
                      {w(KIND_WORDS[item.kind])} · {item.problems.map((p) => p.text).join(" · ")}
                      {item.fill ? ` · We can fill in: ${item.fill.words.join(", ").toLowerCase().replace(/google/g, "Google")}` : needsWords(item) ? " · Needs a few words from you" : ""}
                    </span>
                  </button>
                  {item.problems.some((p) => p.id === "hidden") && item.kind === "product"
                    ? <SecondaryButton size="sm" onClick={() => void showOnGoogle(item)} disabled={!!busy} busy={busy === item.id}>Show on Google</SecondaryButton>
                    : <StatusBadge tone={item.fill ? "info" : "warning"} glyph={false}>{item.fill ? "Can fill in" : "Open to fix"}</StatusBadge>}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="rp-cardbox rp-search-ai" aria-labelledby="search-ai">
        <h2 id="search-ai" className="rp-cardbox-title">AI tools</h2>
        <p className="rp-search-lead">AI assistants like ChatGPT, Claude and Perplexity read shops to answer questions such as "where can I buy a handmade notebook?". Leave this on to be part of those answers.</p>
        <Toggle label="Let AI tools read my shop" checked={aiOn} onChange={(on) => void setAi(on)} disabled={busy === "ai"} />
        <p className="rp-search-fine">Turned off, your shop asks them to stay away. Well-behaved AI tools follow it. It can't take back what they already read, and Google Search and Google Shopping are never affected.</p>
      </section>
    </div>
  );
}
