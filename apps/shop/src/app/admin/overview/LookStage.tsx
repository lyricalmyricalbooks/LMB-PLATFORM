import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { libraryLook, newStarters, type LibraryTheme, type StarterChoice } from "../lookGallery";
import type { WelcomeDone } from "../firstWeek";
import { pickFailedWords } from "./ChooseLookWelcome";
import { LoadingState, SecondaryButton } from "../riso/components";
import { shopKindOf, type LeadSide } from "../servicesSetup";
import type { StarterKind } from "../studio/starterDesign";
import { useTryWebsites } from "../featuresApi";
import { Colours, firstColour } from "../StarterCards";
import { LiveStage } from "../StarterLive";
import { coloursOf, startersForKind, starterTheme, thumbUrl } from "../websiteChoice";
import { ShopWindow, StageFrame } from "./StageFrame";
import { StageError } from "./StageParts";
import { useOpenerShop } from "./openerShop";
import { LATER_LABEL, WizardActions } from "./WizardActions";

// The website's own page carries the section list and the sample shop: it loads on the first look.
const WebsitePage = lazy(() => import("../WebsitePage").then((m) => ({ default: m.WebsitePage })));

const TITLE = "Choose your website";
const SUB = "Each one is a finished shop. Your name is already on it.";
/** How many show before See all websites. */
const FIRST = 4;

/**
 * Choose your website (plan "One website picker", step 4; setup pages redesign, 22 December 2026): pick a picture, see
 * the owner's own shop in it beside the list, then Use it. Every starter is in one list, those made for the shop's kind
 * first (Julian, 26 November 2026: no "Picked for you", everybody can see the full list). Changing the website later
 * happens on Online store.
 * `settings` is settings/website as the Overview read it: undefined while it loads, null when it couldn't be read.
 * `onDone` gets what to record once the website is in Studio's draft; the parent saves it.
 */
export function LookStage({ publishes, settings, onDone, onRetrySettings, chosen, current, starters, kind: kindProp, lead }: {
  publishes?: string | null;
  settings: any;
  onDone: (welcome: WelcomeDone) => Promise<void>;
  onRetrySettings?: () => void;
  /** The website the press chose before the shop was made (code plan 18.9): picked, and first in the list. */
  chosen?: { theme: string; style?: string } | null;
  /** The website already in place, when the owner comes back to this page. */
  current?: { theme: string; style?: string } | null;
  /** The control room's starter choice (platformStarters.ts): which starters show, their order and New tags. */
  starters?: StarterChoice;
  /** The shop's kind (sign-up's answer, shop types plan); worked out from what it sells when left out. */
  kind?: StarterKind;
  /** Which half of a Both shop comes first. */
  lead?: LeadSide;
}) {
  const shop = useOpenerShop();
  const live = useTryWebsites();
  const kind: StarterKind = kindProp ?? shopKindOf({ sells: publishes || null });
  const offered = useMemo(() => startersForKind(kind, starters), [kind, starters]);
  const fresh = useMemo(() => newStarters(starters), [starters]);
  const before = current ?? chosen;
  const first = before && offered.includes(before.theme) ? before.theme : null;
  const ids = first ? [first, ...offered.filter((id) => id !== first)] : offered;
  // A website chosen before the shop was made that is no longer offered (an older look): it can still be used as it is.
  const older = chosen && !offered.includes(chosen.theme) ? libraryLook(chosen.theme) ?? null : null;

  const [picked, setPicked] = useState<string | null>(null);
  const [styles, setStyles] = useState<Record<string, string>>(() => (before?.style ? { [before.theme]: before.style } : {}));
  const [all, setAll] = useState(false);
  const [looking, setLooking] = useState(false);
  const [busy, setBusy] = useState(false);
  // A pick that didn't go through: the words, and the pick itself so Try again repeats it.
  const [failed, setFailed] = useState<{ message: string; retry: () => void } | null>(null);
  // Fetch the saving code while the press looks, so Use answers at once (it brings the section list for the starter).
  useEffect(() => { void import("../chooseLook").catch(() => {}); }, []);

  if (settings === undefined) return <StageFrame title={TITLE} sub={SUB}><LoadingState label="Opening the websites…" /></StageFrame>;
  if (settings === null) {
    return (
      <StageFrame title={TITLE} sub={SUB}>
        <p role="alert" className="rp-stage-error">Your shop's settings couldn't be read, so no website can be saved yet.</p>
        {onRetrySettings && <div style={{ marginTop: 16 }}><SecondaryButton onClick={onRetrySettings}>Try again</SecondaryButton></div>}
      </StageFrame>
    );
  }

  const styleOf = (id: string) => styles[id] ?? firstColour(id, starters);
  const own = !!older && picked === null;
  const on = own ? null : picked ?? ids[0] ?? null;
  const theme = own ? older : on ? starterTheme(on, styleOf(on)) : null;
  // The website's own name: its colour version shows as dots.
  const name = own ? older!.name : on ? starterTheme(on, null)?.name ?? "" : "";

  const choose = async (want: LibraryTheme | null, style: string | null, skipped = false) => {
    if (!want || busy) return;
    setBusy(true); setFailed(null);
    let inDraft = false;
    try {
      const look = await import("../chooseLook");
      await look.applyChosenLook(want, settings, publishes, { kind, lead: kind === "both" ? lead : undefined });
      await look.followEmailTheme(want.id);
      inDraft = true;
      await onDone({ theme: want.id, at: new Date().toISOString(), ...(style ? { style } : {}), ...(skipped ? { skipped: true } : {}) });
      setLooking(false);
    } catch (err) {
      setFailed({ message: pickFailedWords(err, want.name, inDraft), retry: () => void choose(want, style, skipped) });
    } finally { setBusy(false); }
  };
  const putOn = (skipped = false) => void choose(theme, on ? styleOf(on) : null, skipped);

  const shown = all ? ids : ids.slice(0, own ? FIRST - 1 : FIRST);
  const tile = (id: string) => {
    const sel = id === on, style = styleOf(id);
    const title = starterTheme(id, null)?.name ?? id;
    const dots = coloursOf(id, starters).find((c) => c.id === style)?.swatches.slice(0, 3);
    const pick = () => { if (!busy) { setPicked(id); setFailed(null); } };
    const under = <>
      <span className="rp-stage-tile-name">{title}
        {fresh.includes(id) ? <small>New</small> : dots && <span aria-hidden className="rp-colour-dots">{dots.map((c, i) => <i key={i} style={{ background: c }} />)}</span>}
      </span>
      {sel && <span className="rp-stage-tick" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>}
    </>;
    // The live card holds two windows, which can't sit inside a button: the choice is the button over them, and a press
    // on the name counts too.
    if (live) return (
      <div key={id} role="presentation" className="rp-stage-tile" data-look={id} data-on={sel || undefined} onClick={pick}>
        <LiveStage id={id} style={style} name={title} pick={{ on: sel, disabled: busy }} />{under}
      </div>
    );
    return (
      <button key={id} type="button" role="radio" aria-checked={sel} className="rp-stage-tile" data-look={id} disabled={busy} onClick={pick}>
        <img src={thumbUrl(id, style)} alt="" decoding="async" loading={all ? "lazy" : "eager"} onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />{under}
      </button>
    );
  };

  return (
    <StageFrame title={TITLE} sub={SUB} preview={theme ? {
      tone: "apricot", caption: `${shop?.name || "Your shop"}, in ${name}`,
      body: on ? <ShopWindow starter={on} style={styleOf(on)} kind={kind} lead={lead} /> : <div className="rp-stage-paper"><h4>{name}</h4><p>The website you chose. It goes on as it is.</p></div>,
      strip: { title: `${shop?.name || "Your shop"}, in ${name}`, note: on ? "See it with your name on" : "The website you chose", image: on ? thumbUrl(on, styleOf(on)) : undefined },
      empty: !on,
    } : null}>
      <div className="rp-stage-fields" data-testid="choose-website">
        {ids.length > 0 && (
          <div className="rp-stage-tiles" data-looks="" role="radiogroup" aria-label="Websites" style={all ? undefined : { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
            {own && (
              <button type="button" role="radio" aria-checked={true} className="rp-stage-tile" data-testid="website-chosen-older" disabled={busy}>
                <span className="rp-stage-tile-name">{name}<small>You chose this one</small></span>
              </button>
            )}
            {shown.map(tile)}
          </div>
        )}
        <div className="rp-stage-pills">
          {!all && ids.length > shown.length && <button type="button" className="rp-stage-pill" onClick={() => setAll(true)}>See all {ids.length} websites</button>}
          {on && <button type="button" className="rp-stage-pill" onClick={() => setLooking(true)}>Look around {name}</button>}
        </div>
        {on && <Colours id={on} value={styleOf(on)} onPick={(s) => setStyles((was) => ({ ...was, [on]: s }))} choice={starters} label={`Colours of ${name}`} />}
        {!theme && <p className="rp-stage-note">No websites are offered right now. Your shop keeps its plain starting design, and you can choose one later on Online store.</p>}
        {failed && (
          <div data-testid="website-pick-failed">
            <StageError action={<SecondaryButton disabled={busy} onClick={failed.retry}>Try again</SecondaryButton>}>{failed.message}</StageError>
          </div>
        )}
      </div>
      {theme && <WizardActions primary={{ label: busy ? "Putting it on…" : `Use ${name}`, busy, onClick: () => putOn() }} later={{ label: LATER_LABEL, disabled: busy, onClick: () => putOn(true) }} />}

      {looking && on && createPortal(
        <Suspense fallback={<div className="rp rp-site-over rp-site-opening"><LoadingState label="Opening the website…" /></div>}>
          <WebsitePage overlay id={on} style={styleOf(on)} onStyle={(s) => setStyles((was) => ({ ...was, [on]: s }))} choice={starters}
            busy={busy} problem={failed?.message} onUse={() => putOn()} onClose={() => setLooking(false)} />
        </Suspense>, document.body)}
    </StageFrame>
  );
}
