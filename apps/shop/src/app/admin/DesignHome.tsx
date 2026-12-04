import { useEffect, useState } from "react";
import { adminApi } from "./api";
import { openWorkspace, publishDesign, type Workspace } from "./themeStore";
import { diffDesigns, type DiffItem } from "./studio/designDiff";
import { normalizeDesign } from "./studio/studioModel";
import { liveLookName, pageRows, publishedLine, waitingWhere, type PageRow } from "./designPageWords";
import { PageActions, PrimaryButton, SecondaryButton, StatusBadge, useConfirm, useRisoToast } from "./riso/components";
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

/**
 * Design (redesign, 11 November 2026, mockup "Online store"): two tiles (the live website, what's waiting to be
 * published), the website picker (your website, its colours and the other starters, WebsitePicker.tsx) and the shop's
 * pages, with Open Studio and View site by the title. Editing happens in Studio.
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
      <PageActions>
        <SecondaryButton onClick={onViewSite}>View site</SecondaryButton>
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
        </div>
      </div>

      {waiting && count > 0 && (
        <section className="rp-cardbox" aria-labelledby="design-whats-changing" data-testid="whats-changing">
          <div className="rp-cardbox-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <h2 id="design-whats-changing" style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>What's changing</h2>
              <p className="rp-hint" style={{ margin: "2px 0 0" }}>
                {count} {count === 1 ? "change" : "changes"} in your draft ({waitingWhere(waiting)})
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <SecondaryButton size="sm" onClick={() => setShowDiffs((v) => !v)} aria-expanded={showDiffs}>
                {showDiffs ? "Hide details" : "Show details"}
              </SecondaryButton>
              <SecondaryButton size="sm" onClick={() => onOpenStudio()}>Review in Studio</SecondaryButton>
              {ws?.draft && (
                <PrimaryButton size="sm" onClick={handlePublish} disabled={publishing}>
                  {publishing ? "Publishing…" : "Publish now"}
                </PrimaryButton>
              )}
            </div>
          </div>
          {showDiffs && (
            <ul className="rp-list" style={{ marginTop: 12 }}>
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
          )}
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
                <span className="rp-listcard-name">{p.name}</span>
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
