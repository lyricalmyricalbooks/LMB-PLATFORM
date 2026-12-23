import { useEffect, useState } from "react";
import { CircleHelp, FileText, Home, Mail, Newspaper, ShieldCheck, Truck, Users, type LucideIcon } from "lucide-react";
import { adminApi } from "./api";
import { openWorkspace, publishDesign, type Workspace } from "./themeStore";
import { diffDesigns, type DiffItem } from "./studio/designDiff";
import { normalizeDesign } from "./studio/studioModel";
import { liveLookName, pageRows, publishedLine, waitingWhere, type PageRow } from "./designPageWords";
import { GhostButton, PageActions, PrimaryButton, StatusBadge, useConfirm, useRisoToast } from "./riso/components";
import { MoreMenu } from "./riso/calm";
import { RedirectsCard } from "./RedirectsCard";
import { WebsitePicker } from "./WebsitePicker";
import { currentWebsite } from "./websiteChoice";
import type { StudioLocation } from "../lib/studioLocation";

type Props = {
  /** The shop settings the admin already holds: `design` is the live look, `designPublishedAt` when it went live. */
  settings: any;
  /** Opens Studio, at a page when one is given. */
  onOpenStudio: (at?: StudioLocation) => void;
  onViewSite: () => void;
};

// Labels for the places a change can be, so the apricot tile reads "Home page, footer" rather than code names.
const PLACES = [
  { id: "heroPage", label: "Home page" }, { id: "storefront", label: "Shop page" }, { id: "productPage", label: "Book pages" },
  { id: "collectionPage", label: "Collections" }, { id: "cartPage", label: "Bag" }, { id: "page", label: "Pages" },
];

// A small picture for each page, from its name, so the list can be read at a glance.
const PAGE_ICONS: Array<[RegExp, LucideIcon]> = [
  [/^home$/i, Home], [/about|story|who we/i, Users], [/contact|find us|visit/i, Mail], [/ship|deliver|return|refund/i, Truck],
  [/faq|question|help/i, CircleHelp], [/privacy|terms|polic/i, ShieldCheck], [/journal|news|blog/i, Newspaper],
];
const PageIcon = ({ page }: { page: PageRow }) => {
  const Icon = PAGE_ICONS.find(([words]) => words.test(page.name))?.[1] || FileText;
  return <Icon size={17} />;
};

/**
 * Design (redesign, 11 November 2026, mockup "Online store"): two tiles (the live website, what's waiting to be
 * published), the website picker (your website, its colours and the other starters, WebsitePicker.tsx) and the shop's
 * pages, with Open Studio (and View site in More) by the title. Editing happens in Studio.
 */
export function DesignHome({ settings, onOpenStudio, onViewSite }: Props) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [waiting, setWaiting] = useState<DiffItem[] | null>(null);
  const [showDiffs, setShowDiffs] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [pages, setPages] = useState<PageRow[]>(() => pageRows([]));
  const [askConfirm, confirmNode] = useConfirm();
  const toast = useRisoToast();

  useEffect(() => {
    let live = true;
    // Both reads are best effort: the page still opens Studio when either fails.
    openWorkspace(settings).then((loaded) => {
      if (!live) return;
      setWs(loaded);
      if (!loaded.draft) { setWaiting([]); return; }
      const defaults = adminApi.getDefaultSettings().design;
      setWaiting(diffDesigns(normalizeDesign(settings?.design || {}, defaults), normalizeDesign(loaded.draft, defaults), { templates: PLACES }));
    }).catch(() => { if (live) setWaiting(null); });
    adminApi.getPages().then((list) => { if (live) setPages(pageRows(list as any[])); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const published = publishedLine(settings?.designPublishedAt);
  // A starter is named as the picker names it; an older look keeps the name it was saved with.
  const liveSite = currentWebsite(settings?.design);
  const lookName = liveSite.id ? liveSite.name : liveLookName(settings?.design);
  const count = waiting?.length ?? 0;

  const handlePublish = async () => {
    if (!ws?.draft || publishing || !count) return;
    const ok = await askConfirm({
      title: "Publish your changes?",
      message: `This updates your live shop with ${count} ${count === 1 ? "change" : "changes"}.`,
      confirmLabel: "Publish now",
    });
    if (!ok) return;
    setPublishing(true);
    try {
      const defaults = adminApi.getDefaultSettings().design;
      const nextRev = await publishDesign(ws, normalizeDesign(ws.draft, defaults), ws.rev);
      setWs((prev) => (prev ? { ...prev, rev: nextRev } : prev));
      setWaiting([]);
      setShowDiffs(false);
      toast?.("Your changes are live!", { tone: "ok" });
    } catch {
      toast?.("Couldn't publish just now. Try opening Studio to publish.", { tone: "err" });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="rp-stack" data-testid="design-home">
      {confirmNode}
      {/* Calmer admin (4 December 2026): one door into Studio (Open Studio); View site waits in More. The changes tile
          carries Publish now and See what changed, so nothing repeats its count. */}
      <PageActions>
        <MoreMenu actions={[{ label: "View site", onSelect: onViewSite }]} />
        <PrimaryButton onClick={() => onOpenStudio()}>Open Studio</PrimaryButton>
      </PageActions>

      <div className="rp-tiles">
        <div className="rp-tile" data-tone="mint">
          <span className="rp-tile-label">Live now</span>
          <span className="rp-tile-value">{published || "Live"}</span>
          <span className="rp-tile-sub">Using {lookName}</span>
        </div>
        <div className="rp-tile" data-tone={count ? "apricot" : undefined} aria-busy={waiting === null || undefined}>
          <span className="rp-tile-label">Unpublished changes</span>
          <span className="rp-tile-value">{waiting === null ? "–" : count}</span>
          <span className="rp-tile-sub">{waiting === null ? "Open Studio to see them" : count ? waitingWhere(waiting) : "Everything is live"}</span>
          {waiting && count > 0 && (
            <span className="rp-tile-acts" data-testid="whats-changing">
              {ws?.draft && (
                <PrimaryButton size="sm" onClick={handlePublish} disabled={publishing}>
                  {publishing ? "Publishing…" : "Publish now"}
                </PrimaryButton>
              )}
              <GhostButton size="sm" onClick={() => setShowDiffs((v) => !v)} aria-expanded={showDiffs} aria-controls="design-changes">
                {showDiffs ? "Hide what changed" : "See what changed"}
              </GhostButton>
            </span>
          )}
        </div>
      </div>

      {waiting && count > 0 && showDiffs && (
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
                  {item.before && item.after ? `${item.before} → ${item.after}` : item.change}
                </span>
              </li>
            ))}
            {waiting.length > 12 && (
              <li className="rp-hint" style={{ paddingTop: 6 }}>…and {waiting.length - 12} more in Studio</li>
            )}
          </ul>
        </section>
      )}

      {/* One website picker (26 November 2026): the shop's website, its colours and the other starters live here. */}
      <WebsitePicker settings={settings} onOpenStudio={onOpenStudio} />

      <section className="rp-cardbox" aria-labelledby="design-pages">
        <h2 id="design-pages" className="rp-cardbox-title">Pages</h2>
        <ul className="rp-listcard">
          {pages.map((p) => (
            <li key={p.id}>
              <button type="button" className="rp-listcard-main" onClick={() => onOpenStudio({ templateId: p.studio })} aria-label={`Open ${p.name} in Studio`}>
                <span className="rp-page-row"><span className="rp-page-mark" data-live={p.live || undefined} aria-hidden="true"><PageIcon page={p} /></span><span className="rp-listcard-name">{p.name}</span></span>
              </button>
              <StatusBadge tone={p.live ? "success" : "warning"} glyph={false}>{p.live ? "Live" : "Draft"}</StatusBadge>
            </li>
          ))}
        </ul>
      </section>

      {/* Simpler admin, change 7: old link forwarding lives with your website, not in Settings. */}
      <div id="gs-redirects"><RedirectsCard /></div>
    </div>
  );
}
