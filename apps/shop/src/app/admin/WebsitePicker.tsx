// Online store's "Choose a website" (plan "Choose a website, the way a theme store does it", approved 23 December 2026):
// every website as a preview with its colours, Mix your own last. A picture opens the website's own page
// (WebsitePage.tsx), and Use this website puts it in the draft that waits under the live one (DesignHome.tsx).
// The rules (which starters, in what order, what switching back keeps) live in websiteChoice.ts.
import "./mixYourOwn.css";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Grid3x3, LayoutGrid } from "lucide-react";
import { adminApi } from "./api";
import type { Workspace } from "./themeStore";
import { usePlatformStarters } from "./platformStarters";
import { newStarters } from "./lookGallery";
import { leadSideOf, shopKindOf } from "./servicesSetup";
import { Dialog, LoadingState, PrimaryButton, SecondaryButton, useRisoToast } from "./riso/components";
import { firstColour, WebsiteCard } from "./StarterCards";
import type { SavedTheme } from "./studio/savedThemes";
import type { StarterKind } from "./studio/starterDesign";
import {
  currentWebsite, keptMixes, MAX_KEPT_MIXES, ownSavedDesigns, startersForKind, starterTheme, websiteTitle, type ShowAs, type KeptMix,
} from "./websiteChoice";
import { shopDay } from "./shopMoments";

// The website's own page carries the section list and the sample shop: it loads on the first look.
const WebsitePage = lazy(() => import("./WebsitePage").then((m) => ({ default: m.WebsitePage })));
const MixYourOwn = lazy(() => import("./MixYourOwn").then((m) => ({ default: m.MixYourOwn })));
const actions = () => import("./chooseLook");

type Props = {
  /** The shop's settings, with the design that is live now. */
  settings: any;
  ws: Workspace | null;
  /** Reads the draft and the saved designs again. */
  onReload: () => Promise<void>;
  /** A new website is in the draft. */
  onDrafted: (name: string) => void;
  /** A website's own page is open, so the rest of Online store steps aside. */
  onLooking: (looking: boolean) => void;
};

export function WebsitePicker({ settings, ws, onReload, onDrafted, onLooking }: Props) {
  const toast = useRisoToast();
  const choice = usePlatformStarters();
  const live = currentWebsite(settings?.design);
  const [savedOpen, setSavedOpen] = useState(false);
  const [kind, setKind] = useState<StarterKind>("products");
  const [lead, setLead] = useState<ShowAs["lead"]>();
  const [sells, setSells] = useState<string | null>(null);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [mixed, setMixed] = useState<{ theme: any; state: any } | null>(null);
  const [mixing, setMixing] = useState<false | "new" | "kept">(false);
  const [busy, setBusy] = useState<string | null>(null);
  const saved = useMemo(() => ownSavedDesigns(ws?.savedThemes), [ws]);
  const [kept, setKept] = useState<KeptMix[]>([]);
  useEffect(() => { setKept(keptMixes(ws?.savedThemes)); }, [ws]);
  useEffect(() => {
    // What the shop sells sets which websites come first (sign-up's answer, shop types plan).
    adminApi.getFirstWeek().then((doc: any) => {
      if (!doc) return;
      setSells(doc.sells || doc.publishes || null);
      const k = shopKindOf(doc);
      setKind(k);
      if (k === "both") setLead(leadSideOf(doc));
    }).catch(() => {});
  }, []);

  // The browser's Back button leaves a website's page as its own Back does. The step is added under the same address, so
  // the admin stays on this page.
  const last = useRef<string | null>(null);
  const look = (id: string) => { last.current = id; setOpen(id); onLooking(true); history.pushState({ ...history.state, website: id }, ""); };
  const shut = (after?: "top") => {
    setOpen(null);
    onLooking(false);
    if (after === "top") last.current = null;
  };
  const leave = (after?: "top") => { shut(after); if (history.state?.website) history.back(); };
  useEffect(() => {
    if (!open) return;
    const onPop = () => shut();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // Back on the list, at the website that was open.
  useEffect(() => {
    if (open || !last.current) return;
    const card = document.querySelector<HTMLElement>(`[data-open-website="${last.current}"]`);
    card?.scrollIntoView?.({ block: "center" });
    card?.focus({ preventScroll: true });
    last.current = null;
  }, [open]);

  // Mix your own keeps the words the owner has written, published or not.
  const mixSettings = useMemo(() => (ws?.draft ? { ...settings, design: ws.draft } : settings), [settings, ws]);
  // The website the owner is working on has its own card above, so it isn't offered again.
  const draft = ws?.draft ? currentWebsite(ws.draft) : live;
  const [large, setLarge] = useState(false);
  const fresh = newStarters(choice);
  const others = startersForKind(kind, choice).filter((id) => id !== draft.id);
  const showAs: ShowAs = { kind, ...(lead ? { lead } : {}) };
  const styleOf = (id: string) => picked[id] ?? firstColour(id, choice);

  const use = async (id: string, style: string | null, mix?: any) => {
    const theme = mix || starterTheme(id, style);
    if (!theme || busy) return;
    setBusy(id);
    try {
      await (await actions()).applyChosenLook(theme, settings, sells, { kind, lead, keepBefore: true });
      await onReload();
      setMixed(null);
      setMixing(false);
      if (open) leave("top");
      onDrafted(mix ? theme.name : websiteTitle({ id, style, name: theme.name }));
    } catch {
      toast?.("That website couldn't be put in your draft. Nothing changed. Try again in a moment.", { tone: "err" });
    } finally { setBusy(null); }
  };

  // Mix your own › Keep, and its undo. The page stays put: only the list of kept websites changes.
  const keep = async (mix: { key: string; name: string; theme: any }) => {
    if (busy) return;
    setBusy("keep");
    try {
      const list = await (await actions()).keepMix(mix, settings, sells, showAs);
      // The button and the count at the top say it worked.
      if (list) setKept(keptMixes(list));
      else toast?.(`You've kept ${MAX_KEPT_MIXES} websites, the most there's room for. Remove one first.`, { tone: "warn" });
    } catch {
      toast?.("That website couldn't be kept. Try again in a moment.", { tone: "err" });
    } finally { setBusy(null); }
  };
  const letGo = async (id: string) => {
    if (busy) return;
    setBusy("keep");
    try {
      await (await actions()).removeSaved(id, settings);
      setKept((list) => list.filter((t) => t.id !== id));
    } catch {
      toast?.("That website couldn't be removed. Try again in a moment.", { tone: "err" });
    } finally { setBusy(null); }
  };

  // Online store › Bring one back: a design saved before My themes was retired goes back into the draft.
  const bringBack = async (t: SavedTheme) => {
    if (busy) return;
    setBusy(`saved:${t.id}`);
    try {
      await (await actions()).bringBackSaved(t, settings);
      await onReload();
      setSavedOpen(false);
      toast?.(`${t.name} is in your draft. Your live shop hasn't changed.`, { tone: "ok" });
    } catch {
      toast?.("That design couldn't be put in your draft. Nothing changed. Try again in a moment.", { tone: "err" });
    } finally { setBusy(null); }
  };
  // Remove asks once on the row itself ("Remove for good"), then deletes the saved design.
  const [removing, setRemoving] = useState<string | null>(null);
  const remove = async (t: SavedTheme) => {
    if (removing !== t.id) { setRemoving(t.id); return; }
    setBusy(`remove:${t.id}`);
    try {
      await (await actions()).removeSaved(t.id, settings);
      await onReload();
      toast?.(`${t.name} was removed.`, { tone: "ok" });
    } catch {
      toast?.("That design couldn't be removed. Try again in a moment.", { tone: "err" });
    } finally { setBusy(null); setRemoving(null); }
  };
  if (open) {
    return (
      <Suspense fallback={<LoadingState label="Opening the website…" />}>
        <WebsitePage id={open} style={styleOf(open)} onStyle={(st) => setPicked((p) => ({ ...p, [open]: st }))} choice={choice}
          busy={busy === open} onUse={() => void use(open, styleOf(open))} onClose={leave} />
      </Suspense>
    );
  }

  return (
    <>
      <section className="rp-cardbox rp-site-choose" aria-labelledby="website-change" data-testid="change-website">
        <div className="rp-site-heading">
          <h2 id="website-change" className="rp-cardbox-title">Choose a website</h2>
          {others.length > 0 && (
            <div className="rp-site-size" role="group" aria-label="Preview size">
              <button type="button" aria-label="Compact previews" title="Compact previews" aria-pressed={!large} onClick={() => setLarge(false)}>
                <Grid3x3 size={18} aria-hidden />
              </button>
              <button type="button" aria-label="Large previews" title="Large previews" aria-pressed={large} onClick={() => setLarge(true)}>
                <LayoutGrid size={18} aria-hidden />
              </button>
            </div>
          )}
        </div>
        <ul className="rp-site-grid" data-large={large}>
          {others.map((id) => (
            <WebsiteCard key={id} id={id} style={styleOf(id)} onStyle={(st) => setPicked((p) => ({ ...p, [id]: st }))} choice={choice}
              isNew={fresh.includes(id)} onOpen={() => look(id)} />
          ))}
        </ul>
        <div className="rp-site-mix" data-testid="mix-card-open">
          <div>
            <h3>Mix your own</h3>
            <p>Pick a feel and some colours. You get three websites made with your own products.</p>
          </div>
          <div className="rp-site-acts">
            <PrimaryButton onClick={() => setMixing("new")}>Start mixing</PrimaryButton>
            {kept.length > 0 && <SecondaryButton onClick={() => setMixing("kept")}>{kept.length === 1 ? "See the one you kept" : `See the ${kept.length} you kept`}</SecondaryButton>}
          </div>
          <div className="rp-site-mix-pictures" aria-hidden="true">
            {["four", "beside"].map((p) => <img key={p} src={`${(import.meta.env.BASE_URL || "/").replace(/\/?$/, "/")}starters/thumbs/mix-${p}.jpg`} alt="" loading="lazy" decoding="async" />)}
          </div>
        </div>
        {saved.length > 0 && (
          <p className="rp-hint rp-site-saved">
            You have {saved.length} saved design{saved.length === 1 ? "" : "s"}. <button type="button" className="rp-link" onClick={() => setSavedOpen(true)}>Bring one back</button>
          </p>
        )}
      </section>

      <Dialog open={savedOpen} onClose={() => setSavedOpen(false)} title="Your saved designs"
        description="Designs you saved before. Use this puts one in your draft, and you can switch back for 30 days.">
        {savedOpen && !saved.length && <p className="rp-hint">No saved designs left.</p>}
        {savedOpen && saved.length > 0 && <ul className="rp-listcard" data-testid="saved-designs">
          {saved.map((t) => (
            <li key={t.id}>
              <span className="rp-listcard-main"><span className="rp-listcard-name">{t.name}</span>
                <span className="rp-hint">Saved {shopDay(t.savedAt)}</span></span>
              <span className="rp-site-acts">
                <SecondaryButton size="sm" onClick={() => remove(t)} disabled={!!busy}>{busy === `remove:${t.id}` ? "Removing…" : removing === t.id ? "Remove for good" : "Remove"}</SecondaryButton>
                <PrimaryButton size="sm" onClick={() => bringBack(t)} disabled={!!busy}>{busy === `saved:${t.id}` ? "Putting it in your draft…" : "Use this"}</PrimaryButton>
              </span>
            </li>
          ))}
        </ul>}
      </Dialog>

      {mixing && (
        <Suspense fallback={<div className="rp rp-site-over rp-site-opening"><LoadingState label="Opening Mix your own…" /></div>}>
          <MixYourOwn settings={mixSettings} sells={sells} showAs={showAs} busy={!!busy} covered={!!mixed} kept={kept} startOnKept={mixing === "kept"} onKeep={keep} onLetGo={letGo}
            onAddPhotos={() => { setMixing(false); window.location.hash = "catalog"; }}
            onUse={(theme) => use(theme.id, null, theme)} onOpen={(theme, state) => setMixed({ theme, state })} onClose={() => setMixing(false)} />
        </Suspense>
      )}
      {mixed && (
        <Suspense fallback={<div className="rp rp-site-over rp-site-opening"><LoadingState label="Opening the website…" /></div>}>
          <WebsitePage overlay id={mixed.theme.id} style={null} mix={{ name: mixed.theme.name, state: mixed.state }} backLabel="Back to your mix"
            busy={!!busy} onUse={() => void use(mixed.theme.id, null, mixed.theme)} onClose={() => setMixed(null)} />
        </Suspense>
      )}
    </>
  );
}
