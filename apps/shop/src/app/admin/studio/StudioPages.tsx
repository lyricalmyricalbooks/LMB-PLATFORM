import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp, Copy, ExternalLink, LayoutTemplate, Plus, Sparkles, Trash2 } from "lucide-react";
import { adminApi } from "../api";
import { useHandOver } from "../helper/handOver";
import { autoSeo, duplicatePage, missingSeo, movePage, seoHints } from "../pageInsights";
import { dataUrlToFile, firstBodyImage, pageBodyText, pastedImageSources, replaceImageSources } from "../../features/site/pageBody";
import { PageBodyEditor, uploadPagePicture } from "./PageBodyEditor";
import { ImageUploadButton } from "./ImageUploadButton";
import { mainUrl } from "./mediaLibrary";
import { useMediaPicker } from "./mediaPicker";
import { uploadErrorMessage } from "./mediaUpload";
import type { Page } from "../../features/site/types";
import { reconcileSavedPage } from "./studioWorkflow";
import { askAi } from "../aiWriter";
import { aiWriterPlace, useAiWriter } from "../shopHelper";
import { PAGE_STARTERS, pageFromStarter, type PageStarter } from "./pageStarters";
import { isPost, latestPosts, postDate, postScheduled, postTags, shopToday } from "../../features/site/blogPosts";

// Where a page's link appears on the shop. "Header and footer" is the old "Include in the storefront header"
// (header pages have always been in the footer too); "Footer only" sets `showInFooter` (footerNavigation `pageInFooter`).
const LINK_PLACEMENTS = [
  { id: "both", label: "Header and footer", hint: "The default for new pages", short: "In header & footer" },
  { id: "footer", label: "Footer only", hint: "For Stockists, FAQ and the like", short: "Footer only" },
  { id: "none", label: "Not linked", hint: "Reached by its web address only", short: "Not in menus" },
] as const;
const linkPlacement = (p: Partial<Page>) => (p.showInNav ?? true) ? "both" : p.showInFooter ? "footer" : "none";
/** In a few words, where a saved page is linked. A draft is in no menu yet, so it says where it will be. */
const placement = (p: Partial<Page>, menuLinks?: (slug: string) => MenuPlace[]) =>
  menuLinks && p.slug && p.status !== "draft" ? menuWords(menuLinks(p.slug)) : LINK_PLACEMENTS.find((x) => x.id === linkPlacement(p))!.short;
import { SectionFieldEditor } from "../ThemeEditorExtensions";
import { BackPill, TopicRow, type MoreGroup } from "./StudioMoreChoices";
import { useConfirm } from "../riso/components";
import { friendlyError } from "./friendlyError";
import { MENU_NAMES, menuWords, type MenuAt, type MenuPlace } from "./menuPlaces";
import { noteSearchWords } from "../searchFixes";
import { useWaysOn } from "../waysApi";

const btn = "rp-btn rp-btn-secondary rp-btn-sm";
const btnPrimary = "rp-btn rp-btn-primary rp-btn-sm";
const iconBtn = "studio-icon-btn";

const toSlug = (t: string) => t.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").trim();
const publicUrl = (slug?: string) => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/page/${slug || ""}`;

type Say = (kind: "ok" | "err", text: string, action?: { label: string; run: () => void }) => void;

const asIs = (title: string) => title;

const dateWords = (d: string) => { const t = new Date(`${d}T12:00:00`); return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }); };

/** Custom storefront pages, managed inside the Studio editor (Pages tab). Pages save immediately — they are not part of the theme draft. */
export function StudioPages({ pages, setPages, say, onEditSections, onDraft, onShow, onReorder, onAddressChange, openSlug, active = true, onBusy, loadError = false, onRetryLoad, formatTitle = asIs, fillSeoRequest, newPageRequest, onNewPage, onComments, menuLinks, onOpenMenu, blogOff = false, membershipsOn: membershipsProp }: {
  pages: Page[]; setPages: (fn: (p: Page[]) => Page[]) => void; say: Say; onEditSections: (slug: string) => void;
  /** A saved page moved from /page/<from> to /page/<to>: Studio repoints menu links and forwards the old address. */
  onAddressChange?: (from: string, to: string, wasPublished: boolean) => Promise<string | void> | string | void;
  /** Receives the page being edited (unsaved) so the preview can show it before Save; null when closed. */
  onDraft?: (page: Partial<Page> | null) => void;
  /** Called with a page's address when it is opened or first saved, so the preview can show that page. */
  onShow?: (slug: string) => void;
  /** Called with the pages in their new order after an up/down move, so the header bar follows. */
  onReorder?: (ordered: Page[]) => void;
  /** Opens this page's editor (set by Studio's Find anything); `nonce` re-triggers the same slug. */
  openSlug?: { slug: string; nonce: number } | null;
  /** The platform's control room has the blog off: posts are kept, and not shown here or on the website. */
  blogOff?: boolean;
  /** Live memberships switch from StudioFeatures; falls back to watching ways directly when omitted. */
  membershipsOn?: boolean;
  /** All pages › Add a page: opens the list of pages to start from. */
  newPageRequest?: number;
  /** Opens the finished pages (StudioAddPage.tsx). */
  onNewPage?: () => void;
  active?: boolean;
  onBusy?: (busy: boolean) => void;
  loadError?: boolean;
  onRetryLoad?: () => void;
  /** The shop's tab-title format (Text & labels › Site & sharing › Other pages' tab title), so search
   *  titles are measured and previewed as shoppers' browsers and Google receive them. */
  formatTitle?: (title: string) => string;
  /** Opens where readers' comments wait (Reviews), from a saved post that takes them. */
  onComments?: (slug: string) => void;
  /** The links of the website's two menus that lead to a saved page, and opening one of them. */
  menuLinks?: (slug: string) => MenuPlace[];
  onOpenMenu?: (at: MenuAt, view: string, wanted?: string) => void;
  /** Changing nonce = run "Fill in missing search listings" (Studio's Find anything command). */
  fillSeoRequest?: number;
}) {
  const [askConfirm, confirmNode] = useConfirm();
  const media = useMediaPicker();
  const [uploading, setUploading] = useState(false);
  /** The row of the open page showing its settings (none = the page's title, words and rows). */
  const [topic, setTopic] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<Page> | null>(null);
  // Members only (Memberships beta): offered while Memberships is on, or on a page that already is.
  const waysMembershipsOn = useWaysOn(active && membershipsProp === undefined).includes("memberships");
  const membershipsOn = membershipsProp ?? waysMembershipsOn;
  const [original, setOriginal] = useState("");
  const [isNew, setIsNew] = useState(false);
  const [slugEdited, setSlugEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filling, setFilling] = useState(false);
  const locked = useRef(false);
  const [error, setError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const aiOn = useAiWriter();
  // New page › the starter gallery (Block library 3.0).
  const dirty = !!editing && JSON.stringify(editing) !== original;
  useEffect(() => { onDraft?.(dirty ? editing : null); }, [dirty, editing, onDraft]);
  useEffect(() => () => onDraft?.(null), [onDraft]);
  const ordered = useMemo(() => [...pages].filter((p) => !isPost(p)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [pages]);
  // Blog posts: newest first, drafts included (latestPosts keeps only published ones for shoppers).
  const posts = useMemo(() => latestPosts(pages, { withDrafts: true }) as Page[], [pages]);
  const blogPage = pages.find((p) => p.listsPosts && !isPost(p));
  const newPost = () => open({
    kind: "post", title: "", slug: "", body: "", status: "draft", showInNav: false, showInFooter: false,
    publishedOn: shopToday(), author: "", tags: [], excerpt: "", coverImage: "", order: pages.length, seoTitle: "", metaDescription: "", seoImage: "",
  }, true);

  // A blog post the helper opened for the owner to publish. It waits for the list, and never replaces unsaved words.
  const [handed, setHanded] = useState("");
  useHandOver<{ id: string }>("blogPost", (p) => setHanded(p.id));
  useEffect(() => {
    const page = handed && pages.find((p) => p.id === handed);
    if (!page) return;
    setHanded("");
    if (!dirty) open(page, false);
  });

  // Bumped each time a page opens, so a slow AI draft never lands on a different page.
  const openCount = useRef(0);
  const open = (p: Partial<Page>, fresh: boolean) => { openCount.current += 1; setTopic(null); setEditing(p); setOriginal(JSON.stringify(p)); setIsNew(fresh); setSlugEdited(!fresh); setError(""); if (!fresh && p.slug) onShow?.(p.slug); };
  const openStarter = (starter: PageStarter) => {
    open(pageFromStarter(starter, pages), true);
    if (starter.id !== "blank") say("ok", `${starter.label} page started as a draft. Replace the words in [brackets], then tick Published and Save.`);
  };
  // Blank page, picked under Add a page. Words that aren't saved yet are never replaced.
  useEffect(() => {
    if (!newPageRequest) return;
    if (dirty) say("err", "Save or close this page first, then add another.");
    else openStarter(PAGE_STARTERS.find((x) => x.id === "blank")!);
  }, [newPageRequest]); // eslint-disable-line react-hooks/exhaustive-deps
  // Requests already handled, so a page list refresh doesn't reopen the page; an unmatched request waits for the pages to load.
  const handledOpen = useRef<number | null>(null);
  useEffect(() => {
    if (!openSlug || handledOpen.current === openSlug.nonce) return;
    const page = pages.find((p) => p.slug === openSlug.slug);
    if (!page) return;
    handledOpen.current = openSlug.nonce;
    if (editing && editing.id === page.id) { onShow?.(page.slug); return; }
    (async () => {
      if (locked.current) return;
      if (dirty && !(await askConfirm({ title: "Discard page changes?", message: `Your unsaved changes to “${editing?.title || "this page"}” will be lost if you open “${page.title}”.`, confirmLabel: "Discard and open" }))) return;
      open(page, false);
    })();
  }, [openSlug?.nonce, pages]); // eslint-disable-line react-hooks/exhaustive-deps
  const back = async () => {
    if (locked.current) return;
    if (dirty && !(await askConfirm({ title: "Discard page changes?", message: "Your unsaved changes to this page will be lost.", confirmLabel: "Discard changes" }))) return;
    openCount.current += 1;
    setEditing(null);
  };

  async function save() {
    if (!editing || locked.current) return;
    if (uploading) return setError("Wait for the pictures to finish uploading.");
    if (!editing.title?.trim()) return setError("Give the page a title.");
    if (!editing.slug?.trim()) return setError("A web address is required.");
    if (pages.some((p) => p.slug === editing.slug && p.id !== editing.id)) return setError("Another page already uses this web address.");
    if (editing.status === "password" && String(editing.password || "").trim().length < 4) { setTopic("readers"); return setError("Give the page a password of at least 4 letters or numbers."); }
    const captured = JSON.parse(JSON.stringify(editing));
    // Saving makes the words the owner's own: a starter page's Sample mark goes.
    if (captured.sample) captured.sample = false;
    if (isPost(captured)) captured.tags = postTags(captured);
    // What the editor held before pasted pictures were uploaded, so a body left untouched during the save takes the uploaded links.
    const sent = JSON.parse(JSON.stringify(editing));
    locked.current = true; setError(""); setSaving(true); onBusy?.(true);
    try {
      // Pasted pictures arrive as data: text; upload them so the page record stays small and loads fast.
      const pasted = pastedImageSources(captured.body || "");
      if (pasted.length) {
        const swaps: Record<string, string> = {};
        for (const [i, src] of pasted.entries()) {
          const file = dataUrlToFile(src, `${captured.slug || "page"}-picture-${i + 1}`);
          if (!file) throw new Error("A pasted picture couldn't be read. Remove it and add it again with Add pictures.");
          try { swaps[src] = (await uploadPagePicture(media, file)).url; }
          catch (err) { throw new Error(uploadErrorMessage(err)); }
        }
        captured.body = replaceImageSources(captured.body, swaps);
      }
      let next: Page;
      if (isNew) { next = await adminApi.createPage(captured); setPages((prev) => [...prev, next]); setIsNew(false); setSlugEdited(true); if (next.slug) onShow?.(next.slug); }
      else { next = await adminApi.updatePage(captured.id!, captured); setPages((prev) => prev.map((p) => (p.id === next.id ? next : p))); }
      const before = isNew ? null : JSON.parse(original || "null");
      if (before) noteSearchWords(next.kind === "post" ? "post" : "page", next.id!, next, before);
      setEditing(current => reconcileSavedPage(current, sent, next)); setOriginal(JSON.stringify(next));
      const moved = before?.slug && next.slug && before.slug !== next.slug;
      const followUp = moved ? await Promise.resolve(onAddressChange?.(before.slug, next.slug!, before.status === "published")).catch(() =>
        `The page's address changed, but its old links couldn't be updated. Check Navigation and Settings › URL redirects.`) : "";
      say("ok", `Page saved.${followUp ? ` ${followUp}` : ""} Any newer edits remain unsaved.`);
    } catch (e: any) { say("err", friendlyError(e, "save the page", { keepsChanges: true })); }
    finally { locked.current = false; setSaving(false); onBusy?.(false); }
  }

  useEffect(() => {
    if (!active) return;
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); save(); }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });

  async function remove(p: Partial<Page>) {
    if (locked.current || !p.id) return;
    if (!(await askConfirm({ title: "Delete page?", message: `“${p.title}” will be removed from your website and its menu.`, confirmLabel: "Delete page" }))) return;
    try { await adminApi.deletePage(p.id); setPages((prev) => prev.filter((x) => x.id !== p.id)); setEditing(null); say("ok", "Page deleted.", { label: "Undo", run: () => void putBack(p) }); }
    catch { say("err", "Could not delete the page."); }
  }

  /** Undo of a deleted page: the same page under the same address and id, so its design and its menu links find it again. */
  async function putBack({ id, ...page }: Partial<Page>) {
    try { const back = await adminApi.createPage(page, { id }); setPages((prev) => [...prev.filter((x) => x.id !== id), back]); say("ok", `“${page.title}” is back.`); }
    catch (e) { say("err", friendlyError(e, "put the page back"), { label: "Try again", run: () => void putBack({ id, ...page }) }); }
  }

  // Pages whose search title or description is blank and could be written from the page itself.
  const needsSeo = ordered.filter((p) => Object.keys(missingSeo(p, formatTitle)).length);
  async function fillAllSeo() {
    if (locked.current || !needsSeo.length) return;
    const count = needsSeo.length;
    if (!(await askConfirm({
      title: "Fill in missing search listings?",
      message: `${count === 1 ? "1 page has" : `${count} pages have`} a blank search title or description. Each blank one is written from that page's title and opening sentences and saved straight away. Listings you already wrote stay as they are.`,
      confirmLabel: count === 1 ? "Fill in 1 page" : `Fill in ${count} pages`,
    }))) return;
    locked.current = true; setFilling(true); onBusy?.(true);
    let done = 0;
    try {
      for (const p of needsSeo) {
        const patch = missingSeo(p, formatTitle);
        try {
          await adminApi.updatePage(p.id, { title: p.title, ...patch });
          noteSearchWords(p.kind === "post" ? "post" : "page", p.id, patch, p);
          setPages((prev) => prev.map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
          done++;
        } catch { /* counted below; the rest still run */ }
      }
    } finally { locked.current = false; setFilling(false); onBusy?.(false); }
    if (done === count) say("ok", done === 1 ? "Filled in the search listing for 1 page." : `Filled in search listings for ${done} pages.`);
    else say("err", `Filled in ${done} of ${count} pages. The others couldn't be saved — try again.`);
  }

  useEffect(() => {
    if (!fillSeoRequest) return;
    if (editing) { say("ok", "Close this page first (All pages), then fill in the missing search listings."); return; }
    if (!needsSeo.length) { say("ok", "Every page already has a search title and description."); return; }
    fillAllSeo();
  }, [fillSeoRequest]); // eslint-disable-line react-hooks/exhaustive-deps

  async function move(id: string, dir: -1 | 1) {
    const updates = movePage(ordered, id, dir);
    if (!updates.length) return;
    const results = await Promise.allSettled(updates.map((u) => adminApi.updatePage(u.id, { ...pages.find((p) => p.id === u.id), order: u.order })));
    // Apply only the orders that were saved, so the list matches what the shop has.
    const savedUpdates = updates.filter((_, i) => results[i].status === "fulfilled");
    if (savedUpdates.length) {
      const next = pages.map((p) => { const u = savedUpdates.find((x) => x.id === p.id); return u ? { ...p, order: u.order } : p; });
      setPages(() => next);
      onReorder?.([...next].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
    }
    if (savedUpdates.length < updates.length) say("err", "Could not reorder pages. The list shows the order that was saved — try again.");
  }

  if (editing) {
    const set = (patch: Partial<Page>) => setEditing((p) => ({ ...p, ...patch }));
    const post = isPost(editing);
    const autoFill = async () => {
      const auto = autoSeo(editing, formatTitle);
      if (!auto.seoTitle && !auto.metaDescription) return setError("Write the page title and some text first, then auto-fill.");
      const blanks = missingSeo(editing, formatTitle);
      if (Object.keys(blanks).length) {
        set(blanks);
        say("ok", "Google listing filled in from the page. Check it, then Save page.");
        return;
      }
      if (auto.seoTitle === editing.seoTitle && auto.metaDescription === editing.metaDescription) return say("ok", "The Google listing already matches the page.");
      if (!(await askConfirm({ title: "Replace your Google listing?", message: "Your Google title and description will be rewritten from the page's title and opening sentences. Nothing is saved until you press Save page.", confirmLabel: "Replace" }))) return;
      set(auto);
      say("ok", "Google listing rewritten from the page. Check it, then Save page.");
    };
    // Write with AI (Gemini, Settings › General › AI writing assistant): same rule as Auto-fill. The storefront wraps
    // the search title in the shop's title format, so the server is told how much room that takes.
    const writeWithAi = async () => {
      if (!(editing.title || "").trim() && !pageBodyText(editing.body || "").trim()) return say("err", "Write the page title or some text first.");
      const written = (editing.seoTitle || "").trim() || (editing.metaDescription || "").trim();
      if (written && !(await askConfirm({ title: "Rewrite your Google listing with AI?", message: "The AI writes a new Google title and description from the page. Nothing is saved until you press Save page.", confirmLabel: "Rewrite" }))) return;
      setAiBusy(true);
      const opened = openCount.current;
      try {
        const out = await askAi("pageSeo", { title: editing.title || "", text: pageBodyText(editing.body || "") }, { titleSuffix: Math.max(0, formatTitle("").length) });
        if (opened !== openCount.current) return;
        const patch = { ...(out.seoTitle ? { seoTitle: out.seoTitle } : {}), ...(out.metaDescription ? { metaDescription: out.metaDescription } : {}) };
        setEditing((p) => (p && opened === openCount.current ? { ...p, ...patch } : p));
        say("ok", "Google listing drafted with AI. Check it, then Save page.");
      } catch (err: any) {
        say("err", friendlyError(err, "write the search listing with AI"));
      } finally {
        setAiBusy(false);
      }
    };
    const fromLibrary = (title: string, use: (url: string) => void) => media && media.status === "ready" && (
      <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={saving}
        onClick={async () => { try { const item = await media.choose(title); if (item) use(mainUrl(item)); } catch (err) { setError(uploadErrorMessage(err)); } }}>
        Choose from library
      </button>
    );
    // As it was saved: Reviews lists comments once a post on the website takes them.
    const saved: Partial<Page> = isNew || !original ? {} : JSON.parse(original);
    const live = editing.status === "published" || editing.status === "members" || editing.status === "password";
    const reads = editing.status === "members" ? "members" : editing.status === "password" ? "password" : "published";
    const placed = LINK_PLACEMENTS.find((x) => x.id === linkPlacement(editing))!;
    // The menus themselves know: a link can be taken out of one there, or be one the owner added.
    const links = !isNew && saved.slug && menuLinks ? menuLinks(saved.slug) : [], moved = isNew || linkPlacement(editing) !== linkPlacement(saved);
    const placedShort = moved ? placed.short : placement(saved, menuLinks);
    const bodyPicture = firstBodyImage(editing.body || ""), listed = Boolean(editing.seoTitle?.trim() && editing.metaDescription?.trim());
    const tags = postTags(editing);
    /** What a page holds beside its title and words: one row each, its settings on their own page. */
    const topics: MoreGroup[] = ([
      post && { id: "date", title: "Date, author and tags", icon: "clock", hint: [editing.publishedOn && dateWords(editing.publishedOn), editing.author, tags.join(", ")].filter(Boolean).join(" · ") || "Not set", render: () => (
        <div className="studio-page-fields">
          <PageField label="Date" hint={postScheduled(editing) && editing.status === "published"
            ? `Scheduled: shoppers see it from ${dateWords(postDate(editing))}.`
            : "Shown on the post and its card. Newest first; a later date schedules it."}>
            {(id) => <input id={id} type="date" value={editing.publishedOn || ""} onChange={(e) => set({ publishedOn: e.target.value })} />}
          </PageField>
          <PageField label="Author">{(id) => <input id={id} value={editing.author || ""} placeholder="Optional" onChange={(e) => set({ author: e.target.value })} />}</PageField>
          <PageField label="Tags" hint="A comma between each.">
            {(id) => <input id={id} value={Array.isArray(editing.tags) ? editing.tags.join(", ") : String(editing.tags || "")} placeholder="News, Events"
              onChange={(e) => set({ tags: e.target.value.split(",").map((t) => t.trimStart()) })} onBlur={() => set({ tags: postTags(editing) })} />}
          </PageField>
        </div>
      ) },
      post && { id: "card", title: "Photo and summary", icon: "photo", hint: editing.coverImage ? "Your own photo" : bodyPicture ? "The first picture in the post" : "No photo yet", render: () => (
        <div className="studio-page-fields">
          <PagePhoto label="Cover photo" src={editing.coverImage || bodyPicture} wide
            says={editing.coverImage ? "On the post's card and above its words." : bodyPicture ? "Using the first picture in the post. Pick another to change it." : "None yet. The card shows without a photo."}>
            <ImageUploadButton label="Upload cover photo" disabled={saving} onUploaded={(url) => set({ coverImage: url })} />
            {fromLibrary("Choose a cover photo", (url) => set({ coverImage: url }))}
            {editing.coverImage && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={saving} onClick={() => set({ coverImage: "" })}>Remove</button>}
          </PagePhoto>
          <PageField label="Short summary" hint="On the post's card. Blank uses the post's opening words.">
            {(id) => <textarea id={id} rows={3} maxLength={300} value={editing.excerpt || ""}
              placeholder={pageBodyText(editing.body || "").substring(0, 120) || "One or two sentences"} onChange={(e) => set({ excerpt: e.target.value })} />}
          </PageField>
        </div>
      ) },
      !post && { id: "readers", title: "Who can read it", icon: "eye", hint: reads === "members" ? "Members only" : reads === "password" ? "People with the password" : live ? "Everyone" : "Everyone, once it is published", render: () => (
        <div className="studio-page-fields" data-page-password>
          <Choices name="page-readers" label="Who can read it" value={reads} onPick={(id) => set({ status: id as Page["status"] })} choices={[
            { id: "published", label: "Everyone" },
            { id: "password", label: "People with the password", hint: "Search engines leave it out. Add its link to a menu yourself." },
            ...(membershipsOn || editing.status === "members" ? [{ id: "members", label: "Members only", hint: "Beta. Everyone else sees its title and a box to join. Add its link to a menu yourself." }] : []),
          ]} />
          {editing.status === "password" && (
            <PageField label="Password" hint="Anyone with it can read the page. Change it any time; the old one stops working at once.">
              {(id) => <input id={id} type="text" autoComplete="off" spellCheck={false} maxLength={100}
                value={editing.password || ""} onChange={(e) => set({ password: e.target.value })} placeholder="At least 4 letters or numbers" />}
            </PageField>
          )}
        </div>
      ) },
      { id: "address", title: post ? "Web address" : "Web address and menus", icon: "link", hint: [`/page/${editing.slug || "…"}`, !post && placedShort].filter(Boolean).join(" · "), render: () => (
        <div className="studio-page-fields">
          <PageField label="Web address" hint={publicUrl(editing.slug || "…")}>
            {(id) => <input id={id} value={editing.slug || ""} placeholder="about-us" onChange={(e) => { setSlugEdited(true); set({ slug: toSlug(e.target.value) }); }} />}
          </PageField>
          {!post && <Choices name="page-link-placement" label="Where the link shows" value={placed.id}
            onPick={(id) => set({ showInNav: id === "both", showInFooter: id === "footer" })} choices={LINK_PLACEMENTS} />}
          {!post && !isNew && onOpenMenu && <div className="studio-page-menus" data-page-menus>
            <h4 className="studio-part-sub">Links to this page</h4>
            {moved ? <p className="studio-hint">Save the page to see its links here.</p> : <>
              {links.map((l) => <button key={`${l.at}-${l.key}`} type="button" className="studio-piece-link" onClick={() => onOpenMenu(l.at, l.off ? "links" : `link:${l.key}`)}>
                <span>{l.label || "No words yet"}<small>{MENU_NAMES[l.at]}{l.off && ", hidden for now"}</small></span><ChevronRight size={16} aria-hidden="true" /></button>)}
              {saved.status !== "published" && !links.length && <p className="studio-hint">None yet. You can add one once the page is published.</p>}
              {saved.status === "published" && !links.some((l) => l.at === "top") && <button type="button" className="studio-piece-link" onClick={() => onOpenMenu("top", "addLink", `/page/${saved.slug}`)}><span>Add it to the menu at the top</span><Plus size={16} aria-hidden="true" /></button>}
              {saved.status === "published" && !links.some((l) => l.at === "bottom") && <button type="button" className="studio-piece-link" onClick={() => onOpenMenu("bottom", "addLink", `/page/${saved.slug}`)}><span>Add it to the links at the bottom</span><Plus size={16} aria-hidden="true" /></button>}
            </>}
          </div>}
        </div>
      ) },
      { id: "google", title: "Google and sharing", icon: "search", hint: listed ? "Your own title and description" : "Not filled in yet", render: () => (
        <div className="studio-page-fields">
          <SearchPreview url={publicUrl(editing.slug || "…")}
            title={formatTitle((editing.seoTitle || editing.title || "").trim() || "Page title")}
            description={(editing.metaDescription || "").trim() || pageBodyText(editing.body || "").substring(0, 160)} />
          <div className="studio-page-buttons">
            <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={saving} onClick={autoFill}
              title="Write the Google title and description from this page's title and opening sentences">
              <Sparkles size={13} aria-hidden /> Auto-fill from page
            </button>
            {aiOn && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={saving || aiBusy} onClick={() => void writeWithAi()}
              title={`Draft the Google title and description with AI (${aiWriterPlace()})`}>
              <Sparkles size={13} aria-hidden /> {aiBusy ? "Writing…" : "Write with AI"}
            </button>}
          </div>
          <PageField label="Title on Google">{(id) => <input id={id} value={editing.seoTitle || ""} placeholder={editing.title || "Title on Google"} onChange={(e) => set({ seoTitle: e.target.value })} />}</PageField>
          <PageField label="Description on Google">
            {(id) => <textarea id={id} rows={4} maxLength={320} value={editing.metaDescription || ""} placeholder="A short summary shown under your title on Google…" onChange={(e) => set({ metaDescription: e.target.value })} />}
          </PageField>
          <ul className="studio-page-hints">
            {seoHints(editing.title || "", editing.seoTitle || "", editing.metaDescription || "", formatTitle).map((h) => (
              <li key={h.text}>{h.level === "good" ? "✓ " : "⚠ "}{h.text}</li>
            ))}
          </ul>
          <PagePhoto label="Picture when shared" src={editing.seoImage || bodyPicture}
            says={editing.seoImage ? "Shown when this page is shared on social media and in search results."
              : bodyPicture ? "Using the first picture on the page. Pick another to change it." : "None yet: the shop's own sharing picture is used."}>
            <ImageUploadButton label="Upload sharing image" disabled={saving} onUploaded={(url) => set({ seoImage: url })} />
            {fromLibrary("Choose a sharing image", (url) => set({ seoImage: url }))}
            {editing.seoImage && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={saving} onClick={() => set({ seoImage: "" })}>Use the page's first picture</button>}
          </PagePhoto>
        </div>
      ) },
    ] as (MoreGroup | false)[]).filter((t): t is MoreGroup => Boolean(t));
    const on = topics.find((t) => t.id === topic);
    return (
      <div className="studio-page-editor">
        {confirmNode}
        <div className="studio-page-top">
          {on ? <BackPill label={editing.title?.trim() || (post ? "The post" : "The page")} onClick={() => setTopic(null)} />
            : <button type="button" className="studio-back-pill" onClick={back} disabled={saving}><ArrowLeft size={15} aria-hidden /><span>All pages</span></button>}
          {!on && !isNew && live && <a className={btn} href={publicUrl(editing.slug)} target="_blank" rel="noreferrer"><ExternalLink size={13} /> View</a>}
        </div>
        {error && <p role="alert" className="studio-inline-alert">{error}</p>}
        {on && <div className="studio-topic" data-page-topic={on.id}><h3 className="studio-page-topic-name">{on.title}</h3>{on.render()}</div>}
        {/* Kept while a row is open: a picture still uploading lands in these words. */}
        <div hidden={Boolean(on)} className="studio-page-fields">
          <PageField label={post ? "Post title" : "Page title"}>
            {(id) => <input id={id} value={editing.title || ""} placeholder={post ? "e.g. Spring titles are here" : "e.g. About the press"}
              onChange={(e) => set({ title: e.target.value, slug: slugEdited ? editing.slug : toSlug(e.target.value) })} />}
          </PageField>
          {editing.sample && (
            <p className="studio-sample-note">
              <strong>Sample words.</strong> They came with your starter. Change them to your own, then save.
            </p>
          )}
          <div>
            <p className="studio-page-label">Words and pictures</p>
            <PageBodyEditor value={editing.body || ""} onChange={(v) => set({ body: v })} onUploading={setUploading} title={editing.title} />
          </div>
          <div className="studio-page-switches">
            <SectionFieldEditor field={{ key: "published", label: "Published", kind: "toggle" }} value={live} onChange={(v) => set({ status: v ? (reads === "published" ? "published" : reads) : "draft" })} />
            {post ? <SectionFieldEditor field={{ key: "commentsOn", label: "Let readers comment (each one waits for your yes)", kind: "toggle" }} value={!!editing.commentsOn} onChange={(v) => set({ commentsOn: v })} />
              : <SectionFieldEditor field={{ key: "listsPosts", label: "List your blog posts on this page (newest first, under the page's words)", kind: "toggle" }} value={!!editing.listsPosts} onChange={(v) => set({ listsPosts: v })} />}
            {post && saved.commentsOn && saved.slug && editing.commentsOn && onComments && <button type="button" className="studio-settings-link" data-open-comments onClick={() => onComments(saved.slug!)}>Read the comments</button>}
          </div>
          <div className="studio-topics">{topics.map((t) => <section key={t.id}><TopicRow data-page-row={t.id} group={t} onClick={() => setTopic(t.id)} /></section>)}</div>
        </div>
        <div className="studio-page-save">
          <button className={btnPrimary} onClick={save} disabled={saving || uploading || (!dirty && !isNew)}>{saving ? "Saving…" : uploading ? "Uploading pictures…" : isNew ? (post ? "Create post" : "Create page") : (post ? "Save post" : "Save page")}</button>
          {!isNew && editing.slug && <button className={btn} disabled={saving} onClick={() => onEditSections(editing.slug!)}><LayoutTemplate size={13} /> Design sections</button>}
          {!isNew && <button className={`${btn} studio-btn-danger`} disabled={saving} onClick={() => remove(editing)}><Trash2 size={13} /> Delete</button>}
          {dirty && <span className="studio-unsaved-badge">Unsaved changes</span>}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-3">
      {confirmNode}
      {loadError && <div role="alert" className="studio-inline-alert flex items-center justify-between gap-3"><span>Pages could not be loaded. Your existing list is preserved.</span><button className={btn} onClick={onRetryLoad}>Retry</button></div>}
      <div>
        <p className="text-sm font-bold">Pages</p>
        <p className="studio-hint">About, Shipping or Journal pages. Changes go live as soon as you save, without Publish.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className={btnPrimary} onClick={() => onNewPage?.()} disabled={filling} data-new-page><Plus size={14} /> New page</button>
        {needsSeo.length > 0 && (
          <button className={btn} onClick={fillAllSeo} disabled={filling}>
            <Sparkles size={13} aria-hidden /> {filling ? "Filling in…" : `Fill in missing search listings (${needsSeo.length})`}
          </button>
        )}
      </div>
      {ordered.length === 0 && <p className="studio-list-empty">No pages yet. Create one and it can appear in your website's menu.</p>}
      {ordered.map((p, i) => (
        <div key={p.id} className="studio-list-card space-y-1">
          <div className="flex items-center gap-1">
            <button className="flex-1 min-w-0 text-left" onClick={() => open({ ...p }, false)} aria-label={`Edit ${p.title}`}>
              <p className="text-xs font-bold truncate">{p.title}</p>
              <p className="studio-list-card-meta font-mono truncate">/page/{p.slug}</p>
            </button>
            <button className={iconBtn} disabled={i === 0} onClick={() => move(p.id, -1)} aria-label={`Move ${p.title} up in menu`}><ChevronUp size={14} /></button>
            <button className={iconBtn} disabled={i === ordered.length - 1} onClick={() => move(p.id, 1)} aria-label={`Move ${p.title} down in menu`}><ChevronDown size={14} /></button>
            <button className={iconBtn} onClick={() => open(duplicatePage(p, pages), true)} aria-label={`Duplicate ${p.title}`}><Copy size={14} /></button>
            <button className={iconBtn} onClick={() => remove(p)} aria-label={`Delete ${p.title}`}><Trash2 size={14} /></button>
          </div>
          <p className="studio-list-card-meta">
            {p.status === "published" ? "✓ Published" : p.status === "members" ? "✓ Members only" : p.status === "password" ? "✓ With a password" : "○ Draft"}{p.sample ? " · Sample words" : ""} · {placement({ ...p, showInNav: !!p.showInNav }, menuLinks)}{p.listsPosts ? " · Lists your posts" : ""}
          </p>
        </div>
      ))}
      {!blogOff && <div role="region" className="studio-divider-section space-y-2" aria-label="Blog posts" data-studio-blog>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-bold">Blog posts</p>
            <p className="studio-hint">News and notes with a date and a cover photo. The newest show in Blog posts sections{blogPage ? ` and on ${blogPage.title}` : ""}.</p>
          </div>
          <button className={`${btn} shrink-0 whitespace-nowrap`} onClick={newPost} disabled={filling}><Plus size={14} /> New post</button>
        </div>
        {!blogPage && (
          <div className="studio-list-empty flex flex-wrap items-center justify-between gap-2">
            <span>No page lists your posts yet. A blog page shows every post, newest first.</span>
            <button type="button" className={btn} onClick={() => { const j = PAGE_STARTERS.find((x) => x.id === "journal"); if (j) openStarter(j); }}>Make a blog page</button>
          </div>
        )}
        {posts.length === 0 && <p className="studio-hint">No posts yet. Your first one takes a title, a few words and a photo.</p>}
        {posts.map((p) => (
          <div key={p.id} className="studio-list-card flex items-center gap-1" data-studio-post={p.slug}>
            <button className="flex-1 min-w-0 text-left" onClick={() => open({ ...p }, false)} aria-label={`Edit ${p.title}`}>
              <p className="text-xs font-bold truncate">{p.title}</p>
              <p className="studio-list-card-meta">{p.status !== "published" ? "○ Draft" : postScheduled(p) ? "◷ Scheduled" : "✓ Published"} · {dateWords(postDate(p))}{postTags(p).length ? ` · ${postTags(p).join(", ")}` : ""}</p>
            </button>
            <button className={iconBtn} onClick={() => open(duplicatePage(p, pages), true)} aria-label={`Duplicate ${p.title}`}><Copy size={14} /></button>
            <button className={iconBtn} onClick={() => remove(p)} aria-label={`Delete ${p.title}`}><Trash2 size={14} /></button>
          </div>
        ))}
      </div>}
    </div>
  );
}

/** One setting of a page: its name, its box and a line under it. */
function PageField({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className="studio-page-field"><label className="studio-page-label" htmlFor={id}>{label}</label>{children(id)}{hint && <small>{hint}</small>}</div>;
}

function PagePhoto({ label, src, says, wide, children }: { label: string; src?: string; says: string; wide?: boolean; children: ReactNode }) {
  return <div className="studio-page-field">
    <span className="studio-page-label">{label}</span>
    <div className="studio-page-share-photo" data-wide={wide || undefined}>{src ? <img src={src} alt="" /> : <span aria-hidden />}<small>{says}</small></div>
    <div className="studio-page-buttons">{children}</div>
  </div>;
}

/** Pick one, each with a line that says what it means. */
function Choices<T extends string>({ name, label, value, choices, onPick }: { name: string; label: string; value: T; choices: readonly { id: T; label: string; hint?: string }[]; onPick: (id: T) => void }) {
  return <fieldset className="studio-page-choices">
    <legend className="studio-page-label">{label}</legend>
    {choices.map((c) => <label key={c.id}><input type="radio" name={name} checked={value === c.id} onChange={() => onPick(c.id)} /><span><b>{c.label}</b>{c.hint && <small>{c.hint}</small>}</span></label>)}
  </fieldset>;
}

/** Roughly how Google lists the page (it may rewrite titles and snippets). Mirrors what PageView sends:
 *  the search title in the shop's tab-title format and the description, else the start of the page text. */
function SearchPreview({ url, title, description }: { url: string; title: string; description: string }) {
  const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
  return (
    <div className="studio-page-listing" aria-label="Search result preview">
      <small>How it may look on Google</small>
      <p>{url}</p>
      <strong>{cut(title, 60)}</strong>
      <p>{description ? cut(description, 160) : "Add a description or some page text."}</p>
    </div>
  );
}
