import { PAGES_BASE, ROUTER_BASENAME } from "./languageAddress";
import { journalLinks, namedProducts } from "./journalDiscovery";
import { JournalFailure } from "./JournalFailure";
import { SHOP_TZ } from "./shopTime";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { StoreChrome } from "./StoreChrome";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { NotFoundContent } from "./NotFoundPage";
import { useSiteData } from "./useSiteData";
import { ArrowLeft } from "lucide-react";
import { regionProps } from "./storefrontRegions";
import { JOURNAL_CSS, journalColumn, journalPostLook } from "./journalStyle";
import { NEWEST_POST, samplePosts, showsSamplePosts } from "./journalPreview";
import { GlobalSections } from "../../components/sectionRender";
import { useSEO } from "../../lib/seo";
import { shopOrigin } from "../../lib/canonicalUrl";
import { blogPostingData, breadcrumbData } from "../../lib/bookSeo";
import { publicApi } from "../../lib/publicApi";
import type { JournalPost } from "../../../shared/journalPosts";
import { featureOn } from "../../../shared/featureSwitches";
import type { Book } from "./types";
import { productHref } from "../../lib/productHref";
import { dateLocale, readingLanguage } from "./shopLanguage";
import { getCopy } from "./storeCopy";
import { displayPrice } from "./displayPrice";
import { photoSrcSet } from "./photoSources";
import { useCurrency } from "../../CurrencyContext";

export function JournalPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const { settings, books } = useSiteData();
  const blogOn = featureOn(settings, "blog");
  const design = settings?.design;
  const links = journalLinks();
  const { formatPrice } = useCurrency();
  const [found, setPost] = useState<JournalPost | null | undefined>(undefined);
  const [broken, setFailed] = useState(false);
  // The designer's sample posts open too (journalPreview.ts).
  const sample = useMemo(() => (showsSamplePosts() ? samplePosts(books || [], design).find((p) => p.slug === slug) : undefined), [books, slug, design]);
  const post = found || (found === undefined && !broken ? undefined : sample || found), failed = broken && !sample;
  const [retry, setRetry] = useState(0);
  const lang = readingLanguage(design);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    if (!slug) {
      setPost(null);
      return;
    }
    setPost(undefined);
    (showsSamplePosts() && slug === NEWEST_POST ? publicApi.getPublishedPosts().then((list) => list[0] || null) : publicApi.getPublishedPostBySlug(slug))
      .then((found) => {
        if (!cancelled) setPost(found);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, retry]);

  const tr = post?.translations?.[lang];
  const title = tr?.title || post?.title || "";
  const excerpt = tr?.excerpt || post?.excerpt || "";
  const body = tr?.body || post?.body || "";
  const seoTitle = tr?.seoTitle || post?.seoTitle || title;
  const seoDescription = tr?.seoDescription || post?.seoDescription || excerpt;

  const featuredBooks = useMemo(() => {
    const ids = new Set(post?.featuredProductIds || []);
    const live = (Array.isArray(books) ? books as Book[] : []).filter((b) => b.status === "published");
    // None picked: the ones the post names, so a post always leads to what it talks about.
    return ids.size ? live.filter((b) => ids.has(b.id)) : namedProducts(`${title} ${body}`, live);
  }, [post, books, title, body]);

  const articleLd = useMemo(() => {
    if (!post) return undefined;
    const siteBase = new URL(PAGES_BASE, shopOrigin()).href;
    const url = shopOrigin() + ROUTER_BASENAME + links.article(post.slug);
    return [
      blogPostingData({
        headline: title, description: seoDescription || undefined, url, image: post.coverImage || undefined, authorName: post.authorName || undefined,
        publisherName: getCopy(design, "siteName"), publisherUrl: siteBase,
        datePublished: post.publishedAt || "", dateModified: post.updatedAt || undefined, language: lang,
      }),
      breadcrumbData([{ name: getCopy(design, "breadcrumbHome"), url: siteBase }, { name: getCopy(design, "journalTitle"), url: shopOrigin() + ROUTER_BASENAME + links.index() }, { name: title, url }]),
    ];
  }, [post, title, seoDescription, lang, location.pathname, design]);

  useSEO({
    title: seoTitle || undefined,
    description: seoDescription || undefined,
    image: post?.coverImage,
    type: "article",
    noindex: post === null || !blogOn,
    jsonLd: articleLd,
  });

  const cover = post?.coverImage ? (
    <figure {...regionProps("journalPostPhoto")} className="fm-journal-cover"><img src={post.coverImage} alt="" decoding="async" /></figure>
  ) : null;
  const look = journalPostLook(design);
  // Only a post that isn't there keeps the missing page's own words, in the page of its own.
  if ((post === null && !failed) || !blogOn) return <StoreChrome surface="page404"><NotFoundContent design={design} /></StoreChrome>;

  return (
    <StoreChrome surface="journalPage">
      <div data-fm-store data-seo-journal={post ? slug : undefined} data-studio-target="copy:Blog page|style:colors" data-studio-label="Blog page" className="fm-page flex-1 flex flex-col">
        <StorefrontThemeStyle design={design} />
        <style>{JOURNAL_CSS}</style>
        <main className="fm-journal flex-1" style={{ maxWidth: journalColumn(design) }}>
          {failed ? <JournalFailure design={design} retry={() => setRetry(n => n + 1)} /> : !post ? (
            <p className="fm-journal-note" role="status">{getCopy(design, "journalLoading")}</p>
          ) : (
            <article data-look={look || undefined} data-photo={cover ? "" : undefined}>
              <Link {...regionProps("journalBack")} to={links.back(location.state)} state={{ journalQuery: location.state?.journalQuery }} className="fm-journal-back">
                <ArrowLeft size={16} aria-hidden="true" /> {getCopy(design, "journalTitle")}
              </Link>
              {look === "photo" && cover}
              <div className="fm-journal-top">
                <header {...regionProps("journalPostHead")} className="fm-journal-head">
                  <span className="fm-journal-meta">{[
                    post.publishedAt ? new Intl.DateTimeFormat(dateLocale(lang), { dateStyle: "long", timeZone: SHOP_TZ }).format(new Date(post.publishedAt)) : "",
                    post.authorName].filter(Boolean).join(" · ")}</span>
                  <h1>{title}</h1>
                  {excerpt && <p className="fm-journal-intro">{excerpt}</p>}
                  {post.tags?.length > 0 && <div className="fm-journal-tags">{post.tags.map((t) => <Link key={t} to={links.index(t)}>{t}</Link>)}</div>}
                </header>
                {look !== "photo" && cover}
              </div>

              <div {...regionProps("journalPostBody")} className={`fm-journal-body${body.includes("<") ? "" : " is-plain"}`}
                dangerouslySetInnerHTML={body.includes("<") ? { __html: body } : undefined}>
                {body.includes("<") ? null : body}
              </div>

              {featuredBooks.length > 0 && (
                <section {...regionProps("journalPostProducts")} className="fm-journal-products">
                  <h2>{getCopy(design, "journalFeaturedHeading")}</h2>
                  <div>
                    {featuredBooks.map((b) => (
                      <Link key={b.id} to={productHref(b.slug || b.id)}>
                        {b.photos?.[0]?.url && <img src={b.photos[0].url} {...photoSrcSet(b.photos[0], "(min-width: 768px) 25vw, 50vw")} alt="" loading="lazy" decoding="async" />}
                        <span>{b.title}</span>
                        <span>{formatPrice(displayPrice(b))}</span>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </article>
          )}
        </main>
        <GlobalSections design={design} books={books} />
      </div>
    </StoreChrome>
  );
}

export default JournalPostPage;
