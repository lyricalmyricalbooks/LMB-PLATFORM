import { useEffect, useMemo, useState } from "react";
import { CircleHelp, FileText, Home, Mail, Newspaper, PanelBottom, PanelTop, ShieldCheck, Truck, Users, type LucideIcon } from "lucide-react";
import { adminApi } from "./api";
import { fetchDesignerSoon } from "./studio/fetchDesigner";
import { openWorkspace, openWorkspaceSoon, publishDesign, type Workspace } from "./themeStore";
import { diffDesigns, type DiffItem } from "./studio/designDiff";
import { normalizeDesign } from "./studio/studioModel";
import { liveLookName, pageRows, postRows, publishedLine, waitingWhere, type PageRow } from "./designPageWords";
import { PageActions, PrimaryButton, SecondaryButton, StatusBadge, useConfirm, useRisoToast } from "./riso/components";
import { NotesLine } from "./riso/calm";
import { RedirectsCard } from "./RedirectsCard";
import { WebsitePicker } from "./WebsitePicker";
import { ShopPicture } from "./ShopPicture";
import { publicAddress } from "./overview/publicAddress";
import { ColourDots } from "./StarterCards";
import { YourWebsite } from "./YourWebsite";
import { useTryWebsites } from "./featuresApi";
import { publishWebsite } from "./overview/publishWebsite";
import { usePlatformStarters } from "./platformStarters";
import { buildPreviewState } from "./studio/studioWorkflow";
import { starterUpdate } from "./studio/themeSwitch";
import { currentWebsite, sameWebsite, starterTheme, switchBackOffer, switchBackUntil, websiteTitle } from "./websiteChoice";
import { pageInDesigner } from "./connections";
import { menuRowsFor } from "./studio/menuPlaces";
import "./websites.css";
import type { StudioLocation } from "../lib/studioLocation";

type Props = {
  /** The shop settings the admin already holds: `design` is the live look, `designPublishedAt` when it went live. */
  settings: any;
  /** Opens Studio, at a page when one is given. */
  onOpenStudio: (at?: StudioLocation) => void;
  onViewSite: () => void;
  /** The platform's control room has the blog off: posts are kept, and not listed. */
  blogOff?: boolean;
};

// Labels for the places a change can be, so the draft's line reads "Home page, footer" rather than code names.
const PLACES = [
  { id: "heroPage", label: "Home page" }, { id: "storefront", label: "Shop page" }, { id: "productPage", label: "Book pages" },
  { id: "collectionPage", label: "Collections" }, { id: "cartPage", label: "Checkout" }, { id: "page", label: "Pages" },
];

// A colour is shown, not spelled out: its code means nothing to most owners.
const Swatch = ({ value }: { value?: string }) => value?.startsWith("#") || value?.startsWith("rgb")
  ? <span role="img" aria-label={`Colour ${value}`} title={value} style={{ display: "inline-block", width: 14, height: 14, verticalAlign: -2, borderRadius: 4, border: "1px solid var(--rp-border-strong)", background: value }} /> : <>{value}</>;

// A small picture for each page, from its name, so the list can be read at a glance.
const PAGE_ICONS: Array<[RegExp, LucideIcon]> = [
  [/^home$/i, Home], [/about|story|who we/i, Users], [/contact|find us|visit/i, Mail], [/ship|deliver|return|refund/i, Truck],
  [/faq|question|help/i, CircleHelp], [/privacy|terms|polic/i, ShieldCheck], [/journal|news|blog/i, Newspaper],
];
const PageIcon = ({ page }: { page: PageRow }) => {
  const Icon = PAGE_ICONS.find(([words]) => words.test(page.name))?.[1] || FileText;
  return <Icon size={17} />;
};

const actions = () => import("./chooseLook");

/**
 * Online store (plan "Choose a website, the way a theme store does it", approved 23 December 2026): the live website with
 * real pictures of the owner's own shop; under it the draft, when there is one, with Publish; then every website to choose
 * from (WebsitePicker.tsx) and the shop's pages. "Open designer" sits beside the page title in every state (it used to move
 * into the draft as a small "Edit", and Julian couldn't find it, 24 December 2026). Owners read "the designer", never Studio.
 */
export function DesignHome({ settings, onOpenStudio, onViewSite, blogOff = false }: Props) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [waiting, setWaiting] = useState<DiffItem[] | null>(null);
  const [showDiffs, setShowDiffs] = useState(false);
  const [busy, setBusy] = useState<"" | "publish" | "colours" | "back">("");
  const [looking, setLooking] = useState(false);
  const [pageList, setPageList] = useState<any[] | null>(null);
  const [books, setBooks] = useState<any[] | null>(null);
  // What is live, kept here so a publish from this page shows at once.
  const [live, setLive] = useState<{ design: any; at: unknown }>({ design: settings?.design, at: settings?.designPublishedAt });
  const [askConfirm, confirmNode] = useConfirm();
  const toast = useRisoToast();
  const choice = usePlatformStarters();
  // Websites that open in the list, and one window for live and draft (the control room's trywebsites, 27 December 2026).
  const inPlace = useTryWebsites();
  const defaults = useMemo(() => adminApi.getDefaultSettings().design, []);
  const now = useMemo(() => ({ ...settings, design: live.design }), [settings, live]);

  // Best effort: the page still shows the live shop and opens Studio when a read fails.
  const load = async (liveDesign = live.design) => {
    try {
      const loaded = await openWorkspace({ ...settings, design: liveDesign });
      setWs(loaded);
      setWaiting(loaded.draft ? diffDesigns(normalizeDesign(liveDesign || {}, defaults), normalizeDesign(loaded.draft, defaults), { templates: PLACES }) : []);
    } catch { setWaiting(null); }
  };
  useEffect(() => {
    let on = true;
    void load();
    adminApi.getPages().then((list) => { if (on) setPageList(list as any[]); }).catch(() => { if (on) setPageList([]); });
    adminApi.getAllBooks({ includePrivate: false }).then((list: any[]) => { if (on) setBooks(list); }).catch(() => { if (on) setBooks([]); });
    return () => { on = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The shop can be opened or closed from the top of the admin while this page is up.
  const door = !!settings?.design?.showUnderConstruction;
  useEffect(() => {
    if (!!live.design?.showUnderConstruction === door) return;
    const design = { ...live.design, showUnderConstruction: door };
    setLive({ ...live, design });
    void load(design);
  }, [door]); // eslint-disable-line react-hooks/exhaustive-deps

  const known = !!books && !!pageList;
  // The designer is large: its files are fetched while the owner looks at this page, so the button opens it at once.
  const soon = () => { fetchDesignerSoon(); openWorkspaceSoon(now); };
  useEffect(() => {
    if (!known || (navigator as any).connection?.saveData) return;
    const timer = setTimeout(fetchDesignerSoon, 1500);
    return () => clearTimeout(timer);
  }, [known]);

  const pages = useMemo(() => pageRows(pageList || []), [pageList]);
  const posts = useMemo(() => (blogOff ? [] : postRows(pageList || [])), [pageList, blogOff]);
  const menus = useMemo(() => (pageList ? menuRowsFor({ design: live.design, settings, pages: pageList }) : []), [live.design, settings, pageList]);
  const published = publishedLine(live.at);
  // A starter is named as the picker names it; an older look keeps the name it was saved with.
  const liveSite = currentWebsite(live.design);
  const draftSite = ws?.draft ? currentWebsite(ws.draft) : liveSite;
  const count = waiting?.length ?? 0;
  const newSite = !sameWebsite(draftSite, liveSite), newColours = newSite && draftSite.id === liveSite.id && !!liveSite.id;
  const draftRow = !!ws?.draft && waiting !== null && (count > 0 || newSite);
  const liveName = liveSite.id ? websiteTitle(liveSite) : liveLookName(live.design);
  const draftName = newSite ? websiteTitle(draftSite) : `${count} unpublished ${count === 1 ? "change" : "changes"}`;
  // The shop's "not open yet" page is up: shoppers don't see this website, and the pictures show it all the same.
  const closed = !!live.design?.showUnderConstruction;
  const switchBack = switchBackOffer(ws?.savedThemes);
  const update = ws?.draft ? starterUpdate(ws.draft) : null;

  const shopIn = (design: any) => buildPreviewState(now, { ...normalizeDesign(design || {}, defaults), showUnderConstruction: false }, pageList || [], books || []);
  const liveState = useMemo(() => (known ? shopIn(live.design) : null), [known, live]); // eslint-disable-line react-hooks/exhaustive-deps
  const draftState = useMemo(() => (known && draftRow ? shopIn(ws!.draft) : null), [known, draftRow, ws]); // eslint-disable-line react-hooks/exhaustive-deps

  // Nobody can see a shop that isn't open, so what the owner picks there is their website at once: no draft to publish.
  // Edits already waiting keep waiting, and so does the pick when the draft couldn't be read, when the shop has been
  // opened in another window since, or when it can't be saved this way.
  const straightIn = inPlace && closed && !!ws && waiting !== null && !draftRow;
  const putOn = async (): Promise<boolean> => {
    if (!straightIn) return false;
    try {
      // Exactly one save after the draft this page read with nothing waiting: the pick. More means another window saved
      // edits meanwhile, and those are the owner's to publish.
      const design = await publishWebsite(now, undefined, { rev: ws!.rev + 1 });
      setLive({ design, at: new Date().toISOString() });
      await load(design);
      return true;
    } catch { return false; }
  };
  const said = (name: string, on: boolean) => toast?.(on ? `${name} is your website now.` : `${name} is ready as a draft. Your live shop hasn't changed.`, { tone: "ok" });

  const recolour = async (id: string, style: string) => {
    if (busy) return;
    const theme = starterTheme(id, style);
    setBusy("colours");
    try {
      await (await actions()).applyColours(theme, now);
      if (await putOn()) { toast?.(`Your website is in ${theme.styleName || "its new colours"} now.`, { tone: "ok" }); return; }
      await load();
      toast?.(`${theme.styleName || "The new"} colours are ready as a draft. Your live shop hasn't changed.`, { tone: "ok" });
    } catch {
      toast?.("The colours couldn't be changed. Nothing changed. Try again in a moment.", { tone: "err" });
    } finally { setBusy(""); }
  };
  const goBack = async () => {
    if (busy) return;
    setBusy("back");
    try {
      const name = await (await actions()).switchBackWebsite(now);
      const on = !!name && await putOn();
      if (!on) await load();
      if (name) said(name, on);
      else toast?.("There's nothing to switch back to any more.", { tone: "warn" });
    } catch {
      toast?.("Couldn't switch back just now. Nothing changed. Try again in a moment.", { tone: "err" });
    } finally { setBusy(""); }
  };

  const handlePublish = async () => {
    if (!ws?.draft || busy || !draftRow) return;
    const ok = await askConfirm({
      title: newSite ? `Publish ${draftName}?` : "Publish your changes?",
      message: newSite && !newColours ? "It replaces the website shoppers see now. You can switch back for 30 days."
        : newSite ? "Shoppers see the new colours right away." : `This updates your live shop with ${count} ${count === 1 ? "change" : "changes"}.`,
      confirmLabel: "Publish",
    });
    if (!ok) return;
    setBusy("publish");
    try {
      const design = normalizeDesign(ws.draft, defaults);
      const nextRev = await publishDesign(ws, design, ws.rev);
      setWs((prev) => (prev ? { ...prev, rev: nextRev } : prev));
      setLive({ design, at: new Date().toISOString() });
      setWaiting([]);
      setShowDiffs(false);
      toast?.(newSite && !newColours ? "Your new website is live!" : "Your changes are live!", { tone: "ok" });
    } catch {
      toast?.("Couldn't publish just now. Open the designer and publish from there.", { tone: "err" });
    } finally { setBusy(""); }
  };

  const picker = (
    <WebsitePicker settings={now} ws={ws} onReload={async (chosen) => (chosen && await putOn()) || void await load()} onLooking={setLooking} inPlace={inPlace}
      onDrafted={(name, on) => {
        said(name, !!on);
        document.querySelector("[data-testid='design-home']")?.scrollIntoView?.({ block: "start" });
      }} />
  );
  return (
    <div className="rp-stack" data-testid="design-home">
      {confirmNode}
      {/* A website's own page takes the whole of this one while it is open. */}
      {!looking && <>
        <PageActions><PrimaryButton onPointerEnter={soon} onPointerDown={soon} onFocus={soon} onClick={() => onOpenStudio()}>Open designer</PrimaryButton></PageActions>
        {inPlace ? (
          <YourWebsite address={publicAddress(now).replace(/^https?:\/\//, "")} busy={!!busy} publishing={busy === "publish"} choice={choice}
            onRecolour={(id, style) => void recolour(id, style)} onView={onViewSite} onPublish={handlePublish}
            live={{ site: liveSite, name: liveName, state: liveState, closed, line: closed ? "Shoppers see it when you open your shop. Keep it, change its colours, or try another below." : published || "This is what shoppers see." }}
            draft={draftRow ? {
              site: draftSite, name: draftName, state: draftState, changes: newSite ? null : { shown: showDiffs, toggle: () => setShowDiffs((v) => !v) },
              line: newSite && !newColours ? "Your products in the new website. Only you can see it." : newColours ? "Your shop in new colours. Only you can see them." : `${waitingWhere(waiting!)}. Only you can see them.`,
            } : null} />
        ) : <>
        <section className="rp-card rp-site-live" aria-label="Your website" data-testid="your-website">
          <div className="rp-site-stage">
            <ShopPicture
              className="rp-site-frame"
              width={1280}
              state={liveState}
              name="Your shop"
              address={publicAddress(now).replace(/^https?:\/\//, "")}
              containScroll={false}
            />
          </div>
          <div className="rp-site-words">
            <StatusBadge tone={closed ? "neutral" : "success"} glyph={false}>{closed ? "Not open yet" : "Live"}</StatusBadge>
            <h2>{liveName}</h2>
            <p>{closed ? "Shoppers see it when you open your shop." : published || "This is what shoppers see."}</p>
            {liveSite.id && !draftRow && <ColourDots id={liveSite.id} value={liveSite.style} onPick={(style) => void recolour(liveSite.id!, style)} choice={choice} name={liveSite.name} disabled={!!busy} />}
            <div className="rp-site-acts">
              <SecondaryButton onClick={onViewSite}>View shop</SecondaryButton>
            </div>
          </div>
        </section>

        {draftRow && (
          <section className="rp-site-draft" aria-label="Your draft" data-testid="your-draft">
            <ShopPicture
              className="rp-site-draft-pic"
              width={1280}
              state={draftState}
              name="Your draft"
              address={draftName}
              compact
              showDeviceSwitch={false}
              containScroll={false}
            />
            <div className="rp-site-draft-words">
              <StatusBadge tone="warning" glyph={false}>Draft</StatusBadge>
              <h3>{draftName}</h3>
              <p>{newSite && !newColours ? "Your products in the new website. Only you can see it." : newColours ? "Your shop in new colours. Only you can see them." : `${waitingWhere(waiting!)}. Only you can see them.`}
                {!newSite && <> <button type="button" className="rp-link" onClick={() => setShowDiffs((v) => !v)} aria-expanded={showDiffs} aria-controls="design-changes">{showDiffs ? "Hide what changed" : "See what changed"}</button></>}</p>
              {draftSite.id && <ColourDots id={draftSite.id} value={draftSite.style} onPick={(style) => void recolour(draftSite.id!, style)} choice={choice} name={draftSite.name} disabled={!!busy} />}
            </div>
            <div className="rp-site-acts">
              <SecondaryButton onClick={handlePublish} disabled={!!busy}>{busy === "publish" ? "Publishing…" : "Publish"}</SecondaryButton>
            </div>
          </section>
        )}
        </>}

      {draftRow && count > 0 && showDiffs && (
        <section className="rp-cardbox" id="design-changes" aria-label="What changed in your draft">
          <ul className="rp-list">
            {waiting.slice(0, 12).map((item) => (
              <li key={item.id} className="rp-list-row" style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "6px 0" }}>
                <span>
                  <strong>{item.area}</strong>
                  {" · "}
                  {item.label}
                </span>
                <span className="rp-hint" style={{ whiteSpace: "nowrap" }}>
                  {item.color ? <><Swatch value={item.before} /> → <Swatch value={item.after} /></> : item.before && item.after ? `${item.before} → ${item.after}` : item.change}
                </span>
              </li>
            ))}
            {waiting.length > 12 && (
              <li className="rp-hint" style={{ paddingTop: 6 }}>…and {waiting.length - 12} more in the designer</li>
            )}
          </ul>
        </section>
      )}

        <NotesLine notes={[
          switchBack && <>You can switch back to {switchBack.from} until {switchBackUntil(switchBack)}. <button type="button" className="rp-link" onClick={goBack} disabled={!!busy}>{busy === "back" ? "Switching back…" : "Switch back"}</button></>,
          update && <>A new version of {update.name} is ready. <button type="button" className="rp-link" onClick={() => onOpenStudio({ starter: true })}>See what's new</button></>,
        ]} />
      </>}

      {picker}

      {!looking && <>
      <section className="rp-cardbox" aria-labelledby="design-pages">
        <h2 id="design-pages" className="rp-cardbox-title">Pages</h2>
        <ul className="rp-listcard">
          {pages.map((p) => (
            <li key={p.id}>
              <button type="button" className="rp-listcard-main" onClick={() => onOpenStudio({ templateId: p.studio })} aria-label={`Open ${p.name} in the designer`}>
                <span className="rp-page-row"><span className="rp-page-mark" data-live={p.live || undefined} aria-hidden="true"><PageIcon page={p} /></span><span className="rp-listcard-name">{p.name}</span></span>
              </button>
              <StatusBadge tone={p.live ? "success" : "warning"} glyph={false}>{p.live ? "Live" : "Draft"}</StatusBadge>
            </li>
          ))}
        </ul>
      </section>

      {menus.length > 0 && (
        <section className="rp-cardbox" aria-labelledby="design-menus" data-testid="design-menus">
          <h2 id="design-menus" className="rp-cardbox-title">Menus</h2>
          <ul className="rp-listcard">
            {menus.map((m) => (
              <li key={m.at}>
                <button type="button" className="rp-listcard-main" onClick={() => onOpenStudio({ leftTab: "sections", menu: m.at })} aria-label={`Open ${m.name} in the designer`}>
                  <span className="rp-page-row">
                    <span className="rp-page-mark" data-live={m.count > 0 || undefined} aria-hidden="true">{m.at === "top" ? <PanelTop size={17} /> : <PanelBottom size={17} />}</span>
                    <span className="rp-menu-words"><span className="rp-listcard-name">{m.name}</span><span className="rp-hint">{m.links || "No links yet"}</span></span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {posts.length > 0 && (
        <section className="rp-cardbox" aria-labelledby="design-posts" data-testid="design-posts">
          <div className="rp-site-posts-head">
            <h2 id="design-posts" className="rp-cardbox-title">Blog posts</h2>
            {posts.length > 5 && <button type="button" className="rp-link" onClick={() => onOpenStudio({ leftTab: "pages" })}>All {posts.length} posts</button>}
          </div>
          <ul className="rp-listcard">
            {posts.slice(0, 5).map((p) => (
              <li key={p.id}>
                <button type="button" className="rp-listcard-main" onClick={() => onOpenStudio(pageInDesigner({ slug: p.slug, kind: "post" }))} aria-label={`Open the post ${p.name} in the designer`}>
                  <span className="rp-page-row">
                    <span className="rp-page-mark" data-live={p.state === "Live" || undefined} aria-hidden="true"><Newspaper size={17} /></span>
                    <span className="rp-listcard-name">{p.name}</span>
                    {p.date && <span className="rp-hint">{p.date}</span>}
                  </span>
                </button>
                <StatusBadge tone={p.state === "Live" ? "success" : p.state === "Draft" ? "warning" : "neutral"} glyph={false}>{p.state}</StatusBadge>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Simpler admin, change 7: old link forwarding lives with your website, not in Settings. */}
      <div id="gs-redirects"><RedirectsCard /></div>
      </>}
    </div>
  );
}
