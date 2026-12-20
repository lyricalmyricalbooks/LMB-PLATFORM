import { journalLinks } from "./journalDiscovery";
import { JournalFailure } from "./JournalFailure";
import { SHOP_TZ } from "./shopTime";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { StoreChrome } from "./StoreChrome";
import { StoreHeader } from "./StoreHeader";
import { StoreFooter } from "./StoreFooter";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { NotFoundContent } from "./NotFoundPage";
import { useSiteData } from "./useSiteData";
import { googleFontHref } from "./fonts";
import { contentMaxWidth, isFullWidth } from "./headerNav";
import { useSEO } from "../../lib/seo";
import { shopOrigin } from "../../lib/canonicalUrl";
import { publicApi } from "../../lib/publicApi";
import type { JournalPost } from "../../../shared/journalPosts";
import type { Book } from "./types";
import { productHref } from "../../lib/productHref";
import { activeLanguageFromPath } from "./shopLanguage";
import { getCopy } from "./storeCopy";
import { useCurrency } from "../../CurrencyContext";

export function JournalPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const { settings, pages, books } = useSiteData();
  const design = settings?.design;
  const links = journalLinks(location.pathname, design);
  const { formatPrice } = useCurrency();
  const [post, setPost] = useState<JournalPost | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const lang = activeLanguageFromPath(location.pathname, design);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    if (!slug) {
      setPost(null);
      return;
    }
    setPost(undefined);
    publicApi
      .getPublishedPostBySlug(slug)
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
    if (!ids.size || !Array.isArray(books)) return [];
    return (books as Book[]).filter((b) => ids.has(b.id) && b.status === "published");
  }, [post, books]);

  const articleLd = useMemo(() => {
    if (!post) return undefined;
    const origin = shopOrigin();
    return {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: title,
      description: seoDescription || undefined,
      image: post.coverImage ? [post.coverImage] : undefined,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt || post.publishedAt,
      author: post.authorName ? { "@type": "Person", name: post.authorName } : undefined,
      mainEntityOfPage: origin + links.article(post.slug),
    };
  }, [post, title, seoDescription, lang, location.pathname]);

  useSEO({
    title: seoTitle || undefined,
    description: seoDescription || undefined,
    image: post?.coverImage,
    type: "article",
    jsonLd: articleLd,
  });

  const fontHref = googleFontHref(design);
  const maxW = isFullWidth(design) ? "100%" : contentMaxWidth(design);

  return (
    <StoreChrome surface="eventsPage">
      <StorefrontThemeStyle design={design} />
      {fontHref && <link rel="stylesheet" href={fontHref} />}
      <div className="min-h-screen flex flex-col bg-[var(--bg,#ffffff)] text-[var(--ink,#111111)]">
        <StoreHeader design={design} pages={pages} books={books} />
        <main className="flex-1 w-full mx-auto px-4 sm:px-6 py-10 sm:py-14" style={{ maxWidth: maxW }}>
          {failed ? <JournalFailure design={design} retry={() => setRetry(n => n + 1)} /> : post === undefined ? (
            <p className="text-sm opacity-70">{getCopy(design, "journalLoading")}</p>
          ) : post === null ? (
            <NotFoundContent design={design} />
          ) : (
            <article className="max-w-3xl mx-auto">
              <div className="mb-6">
                <Link to={links.back(location.state)} state={{ journalQuery: location.state?.journalQuery }} className="text-xs uppercase tracking-wider opacity-70 hover:opacity-100">
                  ← {getCopy(design, "journalTitle")}
                </Link>
              </div>
              <header className="mb-8">
                <div className="text-xs opacity-65 mb-2">
                  {post.publishedAt
                    ? new Intl.DateTimeFormat(lang === "fr" ? "fr-CA" : "en-CA", { dateStyle: "long", timeZone: SHOP_TZ }).format(new Date(post.publishedAt))
                    : ""}
                  {post.authorName ? ` · ${post.authorName}` : ""}
                </div>
                <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-tight">{title}</h1>
                {excerpt && <p className="mt-3 text-lg opacity-80">{excerpt}</p>}
                {post.tags?.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {post.tags.map((t) => (
                      <Link
                        key={t}
                        to={links.index(t)}
                        className="px-2.5 py-0.5 rounded-full text-xs border border-[var(--hair,rgba(0,0,0,0.2))] hover:opacity-80"
                      >
                        {t}
                      </Link>
                    ))}
                  </div>
                )}
              </header>

              {post.coverImage && (
                <div className="mb-8 overflow-hidden rounded-xl">
                  <img src={post.coverImage} alt={title} className="w-full h-auto object-cover" />
                </div>
              )}

              <div
                className="prose max-w-none leading-relaxed whitespace-pre-wrap"
                dangerouslySetInnerHTML={body.includes("<") ? { __html: body } : undefined}
              >
                {body.includes("<") ? null : body}
              </div>

              {featuredBooks.length > 0 && (
                <section className="mt-12 pt-8 border-t border-[var(--hair,rgba(0,0,0,0.12))]">
                  <h2 className="text-lg font-semibold mb-4">{getCopy(design, "journalFeaturedHeading")}</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {featuredBooks.map((b) => (
                      <Link key={b.id} to={links.local(productHref(b.slug || b.id))} className="group block">
                        {b.photos?.[0]?.url && (
                          <div className="aspect-[3/4] overflow-hidden rounded-lg mb-2">
                            <img src={b.photos[0].url} alt={b.title} className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform" />
                          </div>
                        )}
                        <div className="text-sm font-medium group-hover:underline">{b.title}</div>
                        <div className="text-xs opacity-75">{formatPrice(b.isOnSale && b.salePrice ? b.salePrice : b.retailPrice)}</div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </article>
          )}
        </main>
        <StoreFooter settings={settings} pages={pages} />
      </div>
    </StoreChrome>
  );
}

export default JournalPostPage;
