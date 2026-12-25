import { journalLinks, journalResults } from "./journalDiscovery";
import { JournalFailure } from "./JournalFailure";
import { SHOP_TZ } from "./shopTime";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams, useNavigate } from "react-router";
import { StoreChrome } from "./StoreChrome";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { useSiteData } from "./useSiteData";
import { regionProps } from "./storefrontRegions";
import { JOURNAL_CSS, journalColumn, journalList } from "./journalStyle";
import { samplePosts, showsSamplePosts } from "./journalPreview";
import { firstBodyImage } from "./pageBody";
import { GlobalSections, TemplateSections } from "../../components/sectionRender";
import { useSEO } from "../../lib/seo";
import { leadSentences } from "../../../shared/searchWords";
import { publicApi } from "../../lib/publicApi";
import type { JournalPost } from "../../../shared/journalPosts";
import { activeLanguageFromPath } from "./shopLanguage";
import { getCopy } from "./storeCopy";
import { NotFoundContent } from "./NotFoundPage";
import { featureOn } from "../../../shared/featureSwitches";

function formatPostDate(iso: string | undefined, lang: "en" | "fr") {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  return new Intl.DateTimeFormat(lang === "fr" ? "fr-CA" : "en-CA", { dateStyle: "long", timeZone: SHOP_TZ }).format(new Date(ms));
}

export function JournalPage() {
  const { tag } = useParams<{ tag?: string }>();
  const location = useLocation();
  const decodedTag = tag || "";
  const navigate = useNavigate();
  const query = typeof location.state?.journalQuery === "string" ? location.state.journalQuery : "";
  const setQuery = (value: string) => {
    navigate({ pathname: location.pathname, search: location.search, hash: location.hash },
      { state: { ...location.state, journalQuery: value }, replace: true, preventScrollReset: true });
  };
  const { settings, books } = useSiteData();
  const design = settings?.design;
  const links = journalLinks(location.pathname, design);
  const blogOn = featureOn(settings, "blog");
  const [found, setFound] = useState<JournalPost[]>([]);
  const [reading, setReading] = useState(true);
  const [broken, setBroken] = useState(false);
  // In the designer an empty blog shows sample posts, so its layouts can be chosen before the first one is written.
  const samples = showsSamplePosts() && !reading && !found.length;
  const posts = useMemo(() => (samples ? samplePosts(books || [], design) : found), [samples, found, books, design]);
  const loading = reading, failed = broken && !samples;
  const [retry, setRetry] = useState(0);
  const lang = activeLanguageFromPath(location.pathname, design);
  const journalTitle = getCopy(design, "journalTitle");
  const journalDesc = getCopy(design, "journalDescription");

  useEffect(() => {
    let cancelled = false;
    setBroken(false);
    setReading(true);
    publicApi
      .getPublishedPosts()
      .then((list) => {
        if (!cancelled) setFound(list);
      })
      .catch(() => {
        if (!cancelled) setBroken(true);
      })
      .finally(() => {
        if (!cancelled) setReading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts) {
      for (const t of p.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
    }
    return [...counts.keys()].sort((a, b) => a.localeCompare(b));
  }, [posts]);

  const visible = useMemo(() => journalResults(posts, lang, decodedTag, query), [posts, lang, decodedTag, query]);

  useSEO({
    title: decodedTag ? `${journalTitle} — ${decodedTag}` : journalTitle,
    // With no words of its own, the newest posts' names: the shop's own description belongs to the home page alone.
    description: journalDesc || leadSentences(posts.slice(0, 4).map((p) => p.title).filter(Boolean).join(" · ")) || settings?.info?.description || "",
    // Nothing written yet: an empty page isn't worth a place in search results.
    noindex: !blogOn || (!loading && !failed && !posts.length) || undefined,
    type: "website",
  });

  const look = journalList(design);
  if (!blogOn) return <StoreChrome surface="page404"><NotFoundContent design={design} /></StoreChrome>;

  return (
    <StoreChrome surface="journalPage">
      <div data-fm-store data-seo-journal={!loading && !failed && !decodedTag ? "index" : undefined} data-studio-target="copy:Blog page|style:colors" data-studio-label="Blog page" className="fm-page flex-1 flex flex-col">
        <StorefrontThemeStyle design={design} />
        <style>{JOURNAL_CSS}</style>
        <main className="fm-journal flex-1" style={{ maxWidth: journalColumn(design) }}>
          <header {...regionProps("journalIntro")}>
            <h1 className="fm-journal-title">{journalTitle}</h1>
            {journalDesc && <p className="fm-journal-intro">{journalDesc}</p>}
          </header>
          {(posts.length > 0 || decodedTag) && <div className="fm-journal-tools">
            {(allTags.length > 0 || decodedTag) && (
              <nav {...regionProps("journalTopics")} aria-label={journalTitle} className="fm-journal-topics">
                <Link aria-current={!decodedTag ? "page" : undefined} to={links.index()} state={{ journalQuery: query }}>{getCopy(design, "journalAllTopics")}</Link>
                {allTags.map((t) => <Link key={t} aria-current={decodedTag.toLowerCase() === t.toLowerCase() ? "page" : undefined} to={links.index(t)} state={{ journalQuery: query }}>{t}</Link>)}
              </nav>
            )}
            {posts.length > 0 && <div {...regionProps("journalSearch")} className="fm-journal-search">
              <input type="search" aria-label={getCopy(design, "journalSearch")} placeholder={getCopy(design, "journalSearch")} value={query} onChange={e => setQuery(e.target.value)} />
              {query && <button type="button" onClick={() => setQuery("")}>{getCopy(design, "journalClear")}</button>}
              <span role="status" className={query ? "" : "sr-only"}>{getCopy(design, "journalResults")} · {visible.length}</span>
            </div>}
          </div>}

          {failed ? <JournalFailure design={design} retry={() => setRetry(n => n + 1)} /> : loading ? (
            <p className="fm-journal-note" role="status">{getCopy(design, "journalLoading")}</p>
          ) : visible.length === 0 ? (
            <p className="fm-journal-note">{getCopy(design, decodedTag || query.trim() ? "journalNoMatch" : "journalEmpty")}</p>
          ) : (
            <div {...regionProps("journalList")} className="fm-journal-list" data-look={look || undefined}>
              {visible.map((post, i) => {
                const tr = post.translations?.[lang], title = tr?.title || post.title, excerpt = tr?.excerpt || post.excerpt;
                const photo = post.coverImage || firstBodyImage(post.body || "");
                return (
                  <article key={post.id} className="fm-journal-post" data-photo={photo ? "" : undefined}>
                    <Link to={links.article(post.slug)} state={{ journalTag: decodedTag, journalQuery: query }}>
                      {photo && <div {...regionProps("journalPhoto")} className="fm-journal-photo"><img src={photo} alt="" loading={i < 3 ? "eager" : "lazy"} decoding="async" /></div>}
                      <div className="fm-journal-words">
                        <span className="fm-journal-meta">{[formatPostDate(post.publishedAt, lang), post.authorName].filter(Boolean).join(" · ")}</span>
                        <h2>{title}</h2>
                        {excerpt && <p>{excerpt}</p>}
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </main>
        <TemplateSections design={design} templateId="journalPage" books={books} />
        <GlobalSections design={design} books={books} />
      </div>
    </StoreChrome>
  );
}

export default JournalPage;
