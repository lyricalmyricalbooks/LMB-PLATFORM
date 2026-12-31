// Online store's "Choose a website" (plan "Choose a website, the way a theme store does it", approved 23 December 2026):
// every website as a preview with its colours, Mix your own last. A picture opens the website's own page
// (WebsitePage.tsx), and Use this website puts it in the draft that waits under the live one (DesignHome.tsx).
// With `inPlace` (the control room's trywebsites, 27 December 2026) a card opens in the list instead, as a working shop
// (StarterTry.tsx), over the page on a phone; two can be compared, and Made for narrows the list. The cards themselves
// are live too (StarterLive.tsx, 31 December 2026).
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
import { canLive } from "./StarterLive";
import { StarterPairTile, StarterSheet, StarterTile, type LeftOn } from "./StarterTry";
import { useGlide } from "./glide";
import { usePhone } from "./usePhone";
import type { SavedTheme } from "./studio/savedThemes";
import type { StarterKind } from "./studio/starterDesign";
import {
  currentWebsite, keptMixes, MADE_WITH_IN_MIND, madeFor, MAX_KEPT_MIXES, ownSavedDesigns, startersForKind, starterTheme, websiteTitle, type ShowAs, type KeptMix,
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
  onReload: (chosen?: true) => Promise<boolean | void>;
  /** A website was chosen: `on` when it is the shop's website already, otherwise it waits in the draft. */
  onDrafted: (name: string, on: boolean | void) => void;
  /** A website's own page is open, so the rest of Online store steps aside. */
  onLooking: (looking: boolean) => void;
  /** A press opens a website right in the list. */
  inPlace?: boolean;
};

const markOf = (el: HTMLElement) => el.dataset.starterOpen || el.dataset.starterCard;

export function WebsitePicker({ settings, ws, onReload, onDrafted, onLooking, inPlace = false }: Props) {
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
  const phone = usePhone();
  const grid = useRef<HTMLUListElement>(null);
  const snap = useGlide(grid, markOf, "[data-starter-open]");
  const leftOn = useRef<Record<string, LeftOn>>({});
  const [pair, setPair] = useState<[string, string] | null>(null);
  const [want, setWant] = useState("");
  // In the list on a computer nothing is left, so the browser's Back stays the page's own. Over the page it closes it.
  const steps = !inPlace || phone;
  const look = (id: string) => {
    last.current = id;
    if (inPlace) snap("bring"); else onLooking(true);
    setOpen(id);
    if (steps) history.pushState({ ...history.state, website: id }, "");
  };
  const shut = (after?: "top") => {
    if (inPlace) snap(); else onLooking(false);
    setOpen(null);
    setPair(null);
    if (after === "top") last.current = null;
  };
  const leave = (after?: "top") => { shut(after); if (history.state?.website) history.back(); };
  useEffect(() => {
    if (!open || !steps) return;
    const onPop = () => shut();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open, steps]); // eslint-disable-line react-hooks/exhaustive-deps
  // A website that opens in the list takes the focus; going to the next one keeps it on the arrow.
  const stepping = useRef<1 | -1 | 0>(0);
  useEffect(() => {
    const tile = inPlace && !phone && open ? grid.current?.querySelector<HTMLElement>("[data-starter-open]") : null;
    const by = stepping.current;
    stepping.current = 0;
    if (!tile) return;
    if (by) { tile.querySelector<HTMLElement>(by < 0 ? "[aria-label='Previous website']" : "[aria-label='Next website']")?.focus({ preventScroll: true }); return; }
    tile.querySelector<HTMLElement>("h3")?.focus({ preventScroll: true });
  }, [open, !pair]); // eslint-disable-line react-hooks/exhaustive-deps
  // Turning a phone, or making the window narrow, closes what was open for the other size.
  const wasPhone = useRef(phone);
  useEffect(() => {
    if (wasPhone.current === phone) return;
    wasPhone.current = phone;
    if (inPlace && open) { shut("top"); if (history.state?.website) history.back(); }
  }, [phone]); // eslint-disable-line react-hooks/exhaustive-deps
  // Back on the list, at the website that was open.
  useEffect(() => {
    if (open || !last.current) return;
    const card = document.querySelector<HTMLElement>(`[data-open-website="${last.current}"]`);
    card?.scrollIntoView?.({ block: inPlace ? "nearest" : "center" });
    card?.focus({ preventScroll: true });
    last.current = null;
  }, [open]);

  // Mix your own keeps the words the owner has written, published or not.
  const mixSettings = useMemo(() => (ws?.draft ? { ...settings, design: ws.draft } : settings), [settings, ws]);
  // The website the owner is working on has its own card above, so it isn't offered again.
  const draft = ws?.draft ? currentWebsite(ws.draft) : live;
  // Two a row to start, so the shops in them can be read; without them, the pictures' three.
  const [size, setLarge] = useState<boolean | null>(null);
  const large = size ?? inPlace;
  const fresh = newStarters(choice);
  const others = startersForKind(kind, choice).filter((id) => id !== draft.id);
  const showAs: ShowAs = { kind, ...(lead ? { lead } : {}) };
  const styleOf = (id: string) => picked[id] ?? firstColour(id, choice);
  const recolour = (id: string, st: string) => setPicked((p) => ({ ...p, [id]: st }));
  const listed = inPlace ? madeFor(others, want) : others;
  const narrow = (next: string) => { snap(); last.current = null; setWant(next); setOpen(null); setPair(null); };
  const step = (by: 1 | -1) => {
    const next = listed[(listed.indexOf(open!) + by + listed.length) % listed.length];
    stepping.current = by;
    last.current = next;
    snap("hold");
    setOpen(next);
  };
  const compare = () => {
    const other = listed.find((id) => id !== open) ?? others.find((id) => id !== open);
    if (open && other) { snap("hold"); setPair([open, listed[listed.indexOf(open) + 1] ?? other]); }
  };
  const stopComparing = () => {
    snap("hold");
    if (pair && listed.includes(pair[0])) { last.current = pair[0]; setOpen(pair[0]); }
    setPair(null);
  };

  const choose = async (id: string, style: string | null, mix?: any) => {
    const theme = mix || starterTheme(id, style);
    if (!theme || busy) return;
    setBusy(id);
    try {
      await (await actions()).applyChosenLook(theme, settings, sells, { kind, lead, keepBefore: true });
      const on = await onReload(true);
      setMixed(null);
      setMixing(false);
      if (open) leave("top");
      onDrafted(mix ? theme.name : websiteTitle({ id, style, name: theme.name }), on);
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
  if (open && !inPlace) {
    return (
      <Suspense fallback={<LoadingState label="Opening the website…" />}>
        <WebsitePage id={open} style={styleOf(open)} onStyle={(st) => setPicked((p) => ({ ...p, [open]: st }))} choice={choice}
          busy={busy === open} onUse={() => void choose(open, styleOf(open))} onClose={leave} />
      </Suspense>
    );
  }

  const two = pair && {
    ids: pair, among: others, onChange: setPair, styleOf, onStyle: recolour, choice, busy, onUse: (id: string) => void choose(id, styleOf(id)), onStop: stopComparing,
  };
  const one = (id: string) => ({
    id, style: styleOf(id), onStyle: (st: string) => recolour(id, st), choice, left: (leftOn.current[id] ??= {}), busy: busy === id,
    onUse: () => void choose(id, styleOf(id)), onClose: () => leave(), ...(listed.length > 1 ? { onStep: step } : {}), ...(others.length > 1 ? { onCompare: compare } : {}),
  });
  const kinds = MADE_WITH_IN_MIND.filter((m) => madeFor(others, m.id).length > 0);

  return (
    <>
      <section className="rp-cardbox rp-site-choose" aria-labelledby="website-change" data-testid="change-website">
        <div className="rp-site-heading" data-tries={inPlace || undefined}>
          <h2 id="website-change" className="rp-cardbox-title">Choose a website</h2>
          {inPlace && others.length > 3 && (
            <label className="rp-site-madefor"><span>Made for</span>
              <select className="rp-select" value={want} onChange={(e) => narrow(e.target.value)}>
                <option value="">Any shop</option>
                {kinds.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                <option value="other">Something else</option>
              </select>
            </label>
          )}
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
        {inPlace && others.length > 3 && (
          <p className="rp-site-found" role="status">{want === "other" ? `Any website works for any shop. These ${listed.length} are good places to start.`
            : want ? `${listed.length} ${listed.length === 1 ? "website" : "websites"} made for this. Any other works too.` : `${listed.length} websites. ${canLive() ? "Scroll any of them, or press" : "Press"} one to look around.`}</p>
        )}
        <ul ref={grid} className="rp-site-grid" data-large={large} data-tries={inPlace || undefined}>
          {listed.map((id) => (inPlace && !phone && id === open
            ? two ? <StarterPairTile key="open" at={id} {...two} /> : <StarterTile key="open" {...one(id)} />
            : <WebsiteCard key={id} id={id} style={styleOf(id)} onStyle={(st) => recolour(id, st)} choice={choice}
              isNew={fresh.includes(id)} tries={inPlace} live={inPlace} onOpen={() => look(id)} />
          ))}
        </ul>
        {inPlace && phone && open && <StarterSheet {...one(open)} pair={two} />}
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
            onUse={(theme) => choose(theme.id, null, theme)} onOpen={(theme, state) => setMixed({ theme, state })} onClose={() => setMixing(false)} />
        </Suspense>
      )}
      {mixed && (
        <Suspense fallback={<div className="rp rp-site-over rp-site-opening"><LoadingState label="Opening the website…" /></div>}>
          <WebsitePage overlay id={mixed.theme.id} style={null} mix={{ name: mixed.theme.name, state: mixed.state }} backLabel="Back to your mix"
            busy={!!busy} onUse={() => void choose(mixed.theme.id, null, mixed.theme)} onClose={() => setMixed(null)} />
        </Suspense>
      )}
    </>
  );
}
