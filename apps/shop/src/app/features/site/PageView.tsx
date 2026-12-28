import { PAGES_BASE } from "./languageAddress";
import { StoreFooter } from "./StoreFooter";
import { NotFoundContent } from "./NotFoundPage";
import { useMissingRedirect } from "./useMissingRedirect";
import { ga4PageNotFound } from "../../lib/ga4";
import { StoreChrome } from "./StoreChrome";
import { PageBeside, PageTopPhoto } from "./PagePhoto";
import { useEffect } from "react";
import { useParams, useSearchParams } from "react-router";
import { useSiteData } from "./useSiteData";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { TemplateSections, GlobalSections, SectionList } from "../../components/sectionRender";
import { isPost, postCover, postDate, postExcerpt, postScheduled, postTags } from "./blogPosts";
import { SectionPageContext } from "../../components/sectionCopy";
import { showsPageWords } from "./pageWords";
import { CurrentPageContext, PageContentSection } from "../../components/SectionComponents";
import { contactPageFrom, policyPageFor } from "./policyPages";
import { getCopy } from "./storeCopy";
import { PostComments } from "./PostComments";
import { StoreHeader } from "./StoreHeader";
import { googleFontHref } from "./fonts";
import { useSEO } from "../../lib/seo";
import { autoSeo } from "../../../shared/searchWords";
import { shopOrigin } from "../../lib/canonicalUrl";
import { blogPostingData, breadcrumbData, returnsPageData, shopReturnsFrom } from "../../lib/bookSeo";
import { firstBodyImage } from "./pageBody";
import { useMembershipsLive } from "./membershipLive";
import { MembersOnlyBox, MEMBERS_ONLY_CSS, useMembersPage } from "./membersPage";
import { isPasswordPage, PasswordPageBox, PASSWORD_PAGE_CSS, usePasswordPage } from "./passwordPage";
import { contentMaxWidth, isFullWidth } from "./headerNav";


/**
 * The site-wide custom-page look (Studio › Style › Custom pages). Every "Page content" section
 * follows it unless switched to its own style, so all custom pages match. Values after `||`
 * are only first-run fallbacks.
 */
export function sitePageStyle(design: any, eyebrow: string): Record<string, any> {
  const d = design || {};
  return {
    showEyebrow: d.pageShowEyebrow === true,
    eyebrow,
    titleSize: d.pageTitleSize || "md",
    titleUppercase: d.pageTitleUppercase !== false,
    bodySize: d.pageBodySize || "md",
    align: d.pageAlign || "left",
    maxWidth: d.pageWidth || "header",
    textColor: d.pageTextColor || undefined,
    headingColor: d.pageTitleColor || undefined,
    // Option D "Ruled": title lined up with the header, a line under it, readable text column.
    titleFont: d.pageTitleFont || undefined,
    titleSizePx: d.pageTitleSizePx ?? undefined,
    titleSizePxMobile: d.pageTitleSizePxMobile ?? undefined,
    titleWeight: d.pageTitleWeight || undefined,
    showRule: d.pageShowRule !== false,
    ruleColor: d.pageRuleColor || undefined,
    ruleWidth: d.pageRuleWidth ?? undefined,
    ruleSpacing: d.pageRuleSpacing ?? undefined,
    textMeasure: d.pageTextMeasure || "readable",
    textWidthPx: d.pageTextWidthPx ?? undefined,
    topSpacing: d.pageTopSpacing ?? undefined,
    // Same width as the storefront header row (StoreHeader), so the title lines up with the logo.
    // "full" while Style › Layout & spacing › Use the full screen width is on (isFullWidth).
    headerWidth: isFullWidth(d) ? "full" : contentMaxWidth(d),
  };
}

const isStudioPreview = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "true";

export function PageView() {
  const { slug } = useParams<{ slug: string }>();
  const { settings, books, pages, loading: siteLoading, fresh, loadError, retry } = useSiteData();
  // The shared storefront snapshot already contains full published page bodies.
  // Resolve from it on every slug change instead of clearing the screen for a
  // second Firestore request. Studio snapshots and background refreshes still
  // update this same collection.
  // The Studio preview may show an unpublished page; shoppers only ever receive published ones.
  // A post dated after today is scheduled: shoppers get it from that day (the preview shows it now).
  const published = pages.find(p => p.slug === slug && (isStudioPreview() || (p.status === "published" && !postScheduled(p))));
  const [query] = useSearchParams();
  // Store policies (Settings › General) are served as synthetic pages at /page/policy-<key>.
  const policyPage = policyPageFor(slug, (settings as any)?.policies, (settings as any)?.design);
  // A members-only page (Memberships beta) never reaches the snapshot: once the fresh read has no page here and the shop
  // takes members, the server says whether this shopper may read it (membersPage.tsx).
  const membersLive = useMembershipsLive();
  const members = useMembersPage(slug, !published && !policyPage && !loadError && !siteLoading && !!fresh && membersLive);
  // A password page (Studio › Pages › Ask for a password) never reaches the snapshot either: the public list of password
  // page addresses says when to ask the server (passwordPage.tsx), so other missing pages never call it.
  const passwordListed = isPasswordPage((settings as any)?.passwordPages, slug);
  const pagePassword = usePasswordPage(slug, passwordListed && !published && !policyPage && !loadError && !siteLoading && !!fresh && (!membersLive || members.state === "none"));
  const lockedPage = members.state === "locked" ? { id: "members", slug: slug || "", title: members.title, body: "", status: "members" as const }
    : pagePassword.state === "locked" ? { id: "password", slug: slug || "", title: pagePassword.title, body: "", status: "password" as const } : null;
  const page = published || (members.state === "open" ? members.page : null) || (pagePassword.state === "open" ? pagePassword.page : null) || lockedPage;

  // Buttons say "Ask about it" before the shop has published a Contact page: they open its email, never a dead end.
  const contactFallback = !page && !policyPage && slug === "contact" ? contactPageFrom((settings as any)?.info?.email, (settings as any)?.design) : null;

  // Tab title + description follow Text & labels › Site & sharing (title format, site name).
  const seoPage: any = policyPage || page || contactFallback;
  useSEO({
    title: seoPage ? seoPage.seoTitle || seoPage.title : undefined,
    description: seoPage ? seoPage.metaDescription || autoSeo(seoPage).metaDescription.replace(/[#*]/g, "").trim() || undefined : undefined,
    type: "article",
    // Pages behind a password stay out of search results, open or not.
    noindex: pagePassword.state === "open" || pagePassword.state === "locked" || !!contactFallback || undefined,
    // The page's own sharing image, else its first uploaded picture; seo.ts falls back to the shop's share image.
    image: seoPage ? seoPage.seoImage || (isPost(seoPage) ? postCover(seoPage) : firstBodyImage(String(seoPage.body || ""))) || undefined : undefined,
    jsonLd: seoPage ? (() => {
      const siteBase = new URL(PAGES_BASE, shopOrigin()).href;
      const post = isPost(seoPage);
      const crumbs = breadcrumbData([
        { name: getCopy(settings?.design, "breadcrumbHome"), url: siteBase },
        { name: seoPage.title || seoPage.seoTitle || "", url: new URL(`page/${encodeURIComponent(slug || seoPage.slug || "")}`, siteBase).href },
      ]);
      // The Returns policy page carries the shop's returns rule, where search engines look for it.
      const shopReturns = policyPage?.id === "policy-returns" ? shopReturnsFrom(settings, siteBase) : null;
      if (shopReturns) return [returnsPageData({ name: getCopy(settings?.design, "siteName"), url: siteBase, sells: (settings as any)?.sells, returnPolicy: shopReturns }), crumbs];
      if (!post || !postDate(seoPage)) return crumbs;
      return [blogPostingData({
        headline: seoPage.title || seoPage.seoTitle || "",
        description: seoPage.metaDescription || postExcerpt(seoPage) || undefined,
        url: new URL(`page/${encodeURIComponent(slug || seoPage.slug || "")}`, siteBase).href,
        image: seoPage.seoImage || postCover(seoPage) || undefined,
        authorName: String(seoPage.author || "").trim() || undefined,
        publisherName: getCopy(settings?.design, "siteName"), publisherUrl: siteBase,
        datePublished: postDate(seoPage), dateModified: typeof seoPage.updatedAt === "string" ? seoPage.updatedAt : undefined,
      }), crumbs];
    })() : undefined,
  });

  useEffect(() => {
    // Announce ready for preview updates
    if (typeof window !== 'undefined' && window.location.search.includes('preview=true')) {
      window.parent.postMessage({ type: "PREVIEW_READY" }, "*");
    }
  }, []);

  // Theme resolution. Per-page section stacks live at design["page:<slug>"]
  // (written by the theme editor's per-page template pills); when absent, the
  // shared "Custom Pages" template (design.page.sections) renders as before.
  const rawDesign = (settings as any)?.design || {};
  const perPageSurface = slug ? rawDesign?.[`page:${slug}`] : undefined;
  // Shop look first, then the Custom pages template and this page's own overrides, so
  // Studio's "This page only" edits win (in the preview and live).
  const { sections: _s1, ...pageSurface } = rawDesign?.page || {};
  const { sections: _s2, ...ownSurface } = perPageSurface || {};
  const d = { ...rawDesign, ...(rawDesign.storefront || {}), ...pageSurface, ...ownSurface };
  // The stand-in Contact page never shows the parts of a Contact page the owner hasn't published.
  const surfaceId = !contactFallback && perPageSurface?.sections?.length ? `page:${slug}` : "page";
  // Once a "Page content" section is in the stack, it renders the title/text
  // (so it can be moved and styled in Studio) and the fixed body is skipped.
  const hasContentSection = (rawDesign?.[surfaceId]?.sections || []).some(showsPageWords);
  const hidePageBody = (!contactFallback && !!perPageSurface?.hidePageBody) || hasContentSection;
  // "theme" chrome renders the page in the storefront's colors/wordmark;
  // default "classic" keeps the original white editorial page.
  const themed = d?.pageChromeStyle === "theme";
  const pageStyle = sitePageStyle(d, getCopy(settings?.design, "pageEyebrow"));
  const themedBg = d?.backgroundColor || "#0a0910";
  const themedText = d?.textColor || "#f3f1ee";

  const membersAsking = members.state === "asking" || pagePassword.state === "asking";
  const missing = !page && !policyPage && !loadError && !siteLoading && !!fresh && !membersAsking;
  useMissingRedirect(missing);
  const shown = page || policyPage || (missing ? contactFallback : null);
  // Google Analytics: only once the fresh read confirms the page doesn't exist.
  useEffect(() => { if (missing && !shown) ga4PageNotFound(); }, [missing, !shown, slug]);
  // A page published after this browser cached the site isn't in that cache yet:
  // keep showing "Loading" until the fresh read, rather than a false 404.
  if (!shown && loadError) {
    // The read failed: an error with Retry, not a false 404.
    return (
      <div data-fm-store data-studio-target="pages|copy:Custom pages & 404" data-studio-label="Page" className="min-h-screen fm-page flex flex-col">
        <StorefrontThemeStyle design={settings?.design} />
        <StoreHeader design={settings?.design} pages={pages} books={books} settings={settings} />
        <div className="flex-1 flex flex-col items-center justify-center gap-5 px-6 text-center">
          <p role="alert">{getCopy(settings?.design, "catalogLoadError")}</p>
          <button type="button" onClick={retry} className="fm-btn px-6 py-3 uppercase tracking-[0.3em] text-[10px]" style={{ border: "1px solid currentColor" }}>{getCopy(settings?.design, "catalogRetry")}</button>
        </div>
      </div>
    );
  }
  if (!shown && (siteLoading || !fresh || membersAsking)) {
    return (
      <div data-fm-store data-studio-target="pages|copy:Custom pages & 404" data-studio-label="Page" className="min-h-screen fm-page flex flex-col">
        <StorefrontThemeStyle design={settings?.design} />
        <StoreHeader design={settings?.design} pages={pages} books={books} settings={settings} />
        <p className="flex-1 flex items-center justify-center text-white/40 text-[10px] tracking-[0.4em] uppercase animate-pulse">
          {getCopy(settings?.design, "pageLoading")}
        </p>
      </div>
    );
  }

  if (!shown) return <StoreChrome surface="page404"><NotFoundContent design={settings?.design} /></StoreChrome>;

  // A blog post shows its date and cover photo under its title (Page content section › Show the post's date / cover).
  const post = isPost(shown as any) ? { postDate: postDate(shown as any), postCover: postCover(shown as any), postAuthor: String((shown as any).author || "").trim(), postTags: postTags(shown as any) } : {};
  // The blog page: every published post under the page's words, in the shop's own look (Studio › Pages › List your posts).
  const listing = (shown as any).listsPosts ? [{
    id: "page-post-list", type: "BlogPostsSection",
    settings: { source: "posts", postLimit: 60, columns: 3, paddingTop: 0, showTagFilter: true, tag: query.get("tag") || "", allTagsText: getCopy(settings?.design, "blogAllTags"), eyebrow: "", title: "", subtitle: "", ctaText: getCopy(settings?.design, "blogReadMore"), emptyText: getCopy(settings?.design, "blogEmpty") },
  }] : null;

  const isHistoryPage = /^(history|history-of-lm)$/.test(slug || "");
  const plainBody = shown.body?.replace(/<[^>]*>/g, "").trim() || "";
  const useHistoryCopy = isHistoryPage && (!plainBody || /^s+$/i.test(plainBody));
  const esc = (t: string) => t.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" } as any)[c]);
  const historyHtml = `<p>${esc(getCopy(settings?.design, "historyBody"))}</p><p>${esc(getCopy(settings?.design, "historySubtext"))}</p>`;

  return (
    <div
      data-seo-page={shown.slug} data-fm-store data-studio-target="pages|style:customPages|copy:Custom pages & 404|style:colors" data-studio-label="Page"
      className={`min-h-screen flex flex-col ${themed ? "" : "bg-white text-neutral-900"}`}
      style={themed ? { backgroundColor: themedBg, color: themedText } : undefined}
    >
      <StorefrontThemeStyle design={settings?.design} />
      <StoreHeader design={settings?.design} pages={pages} books={books} settings={settings} />
      {pageStyle.titleFont && <link rel="stylesheet" href={googleFontHref(String(pageStyle.titleFont))} />}

      {/* The page's own photo and colours (pageLook.ts; Studio › click the page). */}
      <div data-page-content className="contents" style={{ "--page-col": isFullWidth(d) ? "100%" : typeof pageStyle.headerWidth === "number" ? `${pageStyle.headerWidth}px` : pageStyle.headerWidth } as any}>
      <PageTopPhoto design={d} ownPage />
      <CurrentPageContext.Provider value={{ title: shown.title, body: shown.body, pageStyle, ...post }}>
        <SectionPageContext.Provider value={{ page: shown }}>
          <TemplateSections design={settings?.design} templateId={surfaceId} books={books} />
        </SectionPageContext.Provider>
      </CurrentPageContext.Provider>

      {/* Content — the same "Page content" renderer Studio uses, with its
          default settings, so every custom page looks identical whether or
          not it has its own section stack. */}
      {lockedPage && shown === lockedPage ? (
        <main className="w-full flex-1">
          <style>{lockedPage.status === "password" ? PASSWORD_PAGE_CSS : MEMBERS_ONLY_CSS}</style>
          <CurrentPageContext.Provider value={{ title: shown.title, body: "", pageStyle }}>
            <PageContentSection settings={{ showTitle: true, showBody: false }} enableAnimations />
          </CurrentPageContext.Provider>
          {pagePassword.state === "locked"
            ? <PasswordPageBox design={settings?.design} answer={pagePassword} />
            : <MembersOnlyBox design={settings?.design} signedIn={members.state === "locked" && members.signedIn} />}
        </main>
      ) : !hidePageBody && (
        <PageBeside design={d}>
        <main className="w-full flex-1">
          {/* Comments under a blog post whose owner turned them on (Studio › Pages › the post › Let readers comment), in the post's own column. */}
          <CurrentPageContext.Provider value={{ title: shown.title, body: useHistoryCopy ? historyHtml : shown.body, pageStyle, ...post,
            after: isPost(shown as any) && (shown as any).commentsOn && shown.id ? <PostComments key={shown.id} pageId={shown.id} design={settings?.design} /> : undefined }}>
            <PageContentSection settings={{ showTitle: true, showBody: true }} enableAnimations />
          </CurrentPageContext.Provider>
        </main>
        </PageBeside>
      )}

      {/* Feed readers find the blog's feed from its page (scripts/blogFeed.mjs writes /blog.xml). */}
      {listing && <link rel="alternate" type="application/rss+xml" title={shown.title} href={`${import.meta.env.BASE_URL}blog.xml`} />}
      {listing && <div data-post-list=""><SectionList sections={listing} books={books} design={settings?.design} dataSection="page-posts" /></div>}
      </div>

      <GlobalSections design={settings?.design} books={books} />

      {d.showPageFooter !== false && <StoreFooter settings={settings} pages={pages} />}
    </div>
  );
}

export default PageView;
