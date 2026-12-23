import { journalLinks, journalResults } from "./journalDiscovery";
import { JournalFailure } from "./JournalFailure";
import { SHOP_TZ } from "./shopTime";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams, useNavigate } from "react-router";
import { StoreChrome } from "./StoreChrome";
import { StoreHeader } from "./StoreHeader";
import { StoreFooter } from "./StoreFooter";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { useSiteData } from "./useSiteData";
import { contentMaxWidth, isFullWidth } from "./headerNav";
import { useSEO } from "../../lib/seo";
import { leadSentences } from "../../../shared/searchWords";
import { publicApi } from "../../lib/publicApi";
import type { JournalPost } from "../../../shared/journalPosts";
import { activeLanguageFromPath } from "./shopLanguage";
import { getCopy } from "./storeCopy";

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
  const { settings, pages, books } = useSiteData();
  const design = settings?.design;
  const links = journalLinks(location.pathname, design);
  const [posts, setPosts] = useState<JournalPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const lang = activeLanguageFromPath(location.pathname, design);
  const journalTitle = getCopy(design, "journalTitle");
  const journalDesc = getCopy(design, "journalDescription");

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    setLoading(true);
    publicApi
      .getPublishedPosts()
      .then((list) => {
        if (!cancelled) setPosts(list);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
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
    noindex: (!loading && !failed && !posts.length) || undefined,
    type: "website",
  });

  const maxW = isFullWidth(design) ? "100%" : contentMaxWidth(design);

  return (
    <StoreChrome surface="eventsPage">
      <StorefrontThemeStyle design={design} />
      <div data-seo-journal={!loading && !failed && !decodedTag ? "index" : undefined} className="min-h-screen flex flex-col bg-[var(--bg,#ffffff)] text-[var(--ink,#111111)]">
        <StoreHeader design={design} pages={pages} books={books} settings={settings} />
        <main className="flex-1 w-full mx-auto px-4 sm:px-6 py-10 sm:py-14" style={{ maxWidth: maxW }}>
          <header className="mb-8 border-b border-[var(--hair,rgba(0,0,0,0.12))] pb-6">
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">{journalTitle}</h1>
            {journalDesc && <p className="mt-2 text-base opacity-80 max-w-2xl">{journalDesc}</p>}
            {posts.length > 0 && <div className="mt-5 flex items-center gap-3 flex-wrap">
              <input type="search" className="min-w-0 w-full sm:max-w-sm bg-transparent border rounded-xl px-4 min-h-[44px]" aria-label={getCopy(design, "journalSearch")} placeholder={getCopy(design, "journalSearch")} value={query} onChange={e => setQuery(e.target.value)} />
              {query && <button type="button" className="underline min-h-[44px]" onClick={() => setQuery("")}>{getCopy(design, "journalClear")}</button>}
              <span role="status" className="text-sm">{getCopy(design, "journalResults")} · {visible.length}</span>
            </div>}
            {(allTags.length > 0 || decodedTag) && (
              <nav aria-label={journalTitle} className="mt-4 flex flex-wrap gap-2">
                <Link
                  aria-current={!decodedTag ? "page" : undefined}
                  to={links.index()} state={{ journalQuery: query }}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                    !decodedTag
                      ? "bg-[var(--ink,#111111)] text-[var(--bg,#ffffff)] border-transparent"
                      : "border-[var(--hair,rgba(0,0,0,0.2))] hover:opacity-80"
                  }`}
                >
                  {getCopy(design, "journalAllTopics")}
                </Link>
                {allTags.map((t) => {
                  const active = decodedTag.toLowerCase() === t.toLowerCase();
                  return (
                    <Link
                      key={t}
                      aria-current={active ? "page" : undefined}
                      to={links.index(t)} state={{ journalQuery: query }}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                        active
                          ? "bg-[var(--ink,#111111)] text-[var(--bg,#ffffff)] border-transparent"
                          : "border-[var(--hair,rgba(0,0,0,0.2))] hover:opacity-80"
                      }`}
                    >
                      {t}
                    </Link>
                  );
                })}
              </nav>
            )}
          </header>

          {failed ? <JournalFailure design={design} retry={() => setRetry(n => n + 1)} /> : loading ? (
            <p className="text-sm opacity-70">{getCopy(design, "journalLoading")}</p>
          ) : visible.length === 0 ? (
            <p className="text-sm opacity-75">{getCopy(design, decodedTag || query.trim() ? "journalNoMatch" : "journalEmpty")}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {visible.map((post) => {
                const tr = post.translations?.[lang];
                const title = tr?.title || post.title;
                const excerpt = tr?.excerpt || post.excerpt;
                return (
                  <article key={post.id} className="flex flex-col group">
                    <Link to={links.article(post.slug)} state={{ journalTag: decodedTag, journalQuery: query }} className="block">
                      {post.coverImage && (
                        <div className="aspect-[16/10] w-full overflow-hidden rounded-lg mb-3">
                          <img
                            src={post.coverImage}
                            alt={title}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                            loading="lazy"
                          />
                        </div>
                      )}
                      <div className="text-xs opacity-65 mb-1">
                        {formatPostDate(post.publishedAt, lang)}
                        {post.authorName ? ` · ${post.authorName}` : ""}
                      </div>
                      <h2 className="text-xl font-semibold leading-snug group-hover:underline">{title}</h2>
                      {excerpt && <p className="mt-2 text-sm opacity-80 line-clamp-3">{excerpt}</p>}
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </main>
        <StoreFooter settings={settings} pages={pages} />
      </div>
    </StoreChrome>
  );
}

export default JournalPage;
