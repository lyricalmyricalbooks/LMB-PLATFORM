import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { libraryLook, newStarters, pressNameOf, type LibraryTheme, type StarterChoice } from "../lookGallery";
import type { WelcomeDone } from "../firstWeek";
import { friendlyReason } from "../studio/friendlyError";
import { GhostButton, LoadingState, PrimaryButton, SecondaryButton, SectionCard } from "../riso/components";
import { shopKindOf, type LeadSide } from "../servicesSetup";
import type { StarterKind } from "../studio/starterDesign";
import { styledName } from "../studio/starterStyles";
import { firstColour, WebsiteCard } from "../StarterCards";
import { startersForKind, starterTheme } from "../websiteChoice";

// The website's own page carries the section list and the sample shop: it loads on the first look.
const WebsitePage = lazy(() => import("../WebsitePage").then((m) => ({ default: m.WebsitePage })));

/**
 * Setup mode's Design page (plan "One website picker", step 4, 26 November 2026). The opener's own page is LookStage.tsx. The same starter cards as Online store (StarterCards.tsx): every starter in one list, those
 * made for the shop's kind first (Julian, 26 November 2026: no "Picked for you", everybody sees the full list), each in
 * its colours, opening the website's own page with Use this website (WebsitePage.tsx). No categories and no older looks:
 * changing the website later happens on Online store.
 * `settings` is settings/website as the Overview read it: undefined while it loads, null when it couldn't be read.
 * `onDone` gets what to record once the website is in the draft; the parent saves it (and puts the welcome away).
 */
export function ChooseLookWelcome({ publishes, settings, onDone, onRetrySettings, apply, intro: introWords, keep, chosen, settled = false, starters, kind: kindProp, lead }: {
  publishes?: string | null;
  settings: any;
  onDone: (welcome: WelcomeDone) => Promise<void>;
  onRetrySettings?: () => void;
  /** How the chosen website is put in place. The shop's admin puts it in Studio's draft and lets customer emails follow
   * it (the default); setup mode, with no shop yet, passes one that does nothing and keeps the choice on the press's
   * setup record through `onDone`. Setup mode has no shop to draw with, so a website's page shows Colophon's own sample shop. */
  apply?: (theme: LibraryTheme, settings: any, publishes?: string | null) => Promise<void>;
  /** The line under the title; the setup guide's step words by default. */
  intro?: string;
  /** When a website is already chosen: the way back that keeps it (in place of Skip, which would replace it). */
  keep?: { label: string; onKeep: () => void };
  /** The website the press chose before the shop was made (code plan 18.9): shown on its own first. */
  chosen?: { theme: string; style?: string } | null;
  /** The chosen website is already saved (setup mode's Design page): shown as "Your website", with no Use this on it. */
  settled?: boolean;
  /** The control room's starter choice (platformStarters.ts): which starters show, their order and New tags. */
  starters?: StarterChoice;
  /** The shop's kind (sign-up's answer, shop types plan); worked out from what it sells when left out. */
  kind?: StarterKind;
  /** Which half of a Both shop comes first. */
  lead?: LeadSide;
}) {
  const kind: StarterKind = kindProp ?? shopKindOf({ sells: publishes || null });
  const half = kind === "both" ? lead : undefined;
  const ids = useMemo(() => startersForKind(kind, starters), [kind, starters]);
  const fresh = useMemo(() => newStarters(starters), [starters]);
  const [busy, setBusy] = useState<string | null>(null);
  // A pick that didn't go through: the words, and the pick itself so Try again repeats it.
  const [failed, setFailed] = useState<{ message: string; retry: () => void } | null>(null);
  const [picked, setPicked] = useState<Record<string, string>>(() => (chosen?.style ? { [chosen.theme]: chosen.style } : {}));
  const [open, setOpen] = useState<string | null>(null);
  // Fetch the saving code while the press looks, so Use this answers at once (it brings the section list for the starter).
  useEffect(() => { if (!apply) void import("../chooseLook").catch(() => {}); }, [apply]);

  const press = pressNameOf(settings);
  const chosenStarter = chosen && ids.includes(chosen.theme) ? chosen.theme : null;
  // A website chosen before the shop was made that is no longer offered (an older look): it can still be used as it is.
  const chosenOlder = chosen && !chosenStarter ? libraryLook(chosen.theme) ?? null : null;
  const rest = ids.filter((id) => id !== chosenStarter);
  const styleOf = (id: string) => picked[id] ?? firstColour(id, starters);
  const skipTo = chosenStarter || rest[0];

  const choose = async (theme: LibraryTheme | null, style: string | null = null, skipped = false) => {
    if (!theme || busy) return;
    setBusy(theme.id); setFailed(null);
    let inDraft = false;
    try {
      if (apply) await apply(theme, settings, publishes);
      else {
        // Loaded only when used, so setup mode never loads the shop's database code.
        const shop = await import("../chooseLook");
        await shop.applyChosenLook(theme, settings, publishes, { kind, lead: half });
        await shop.followEmailTheme(theme.id);
      }
      inDraft = true;
      await onDone({ theme: theme.id, at: new Date().toISOString(), ...(style ? { style } : {}), ...(skipped ? { skipped: true } : {}) });
      setOpen(null);
      // The website is in the draft: in the shop's own admin, Studio opens on Make it yours (the steps after the pick,
      // studio/makeItYours.ts) beside the real preview. Skip keeps the owner in place.
      if (typeof window !== "undefined" && !apply && !skipped) window.location.hash = "designer?yours=1";
    } catch (err) {
      setFailed({ message: pickFailedWords(err, theme.name, inDraft), retry: () => void choose(theme, style, skipped) });
    } finally { setBusy(null); }
  };
  const use = (id: string, style: string | null, skipped = false) => choose(starterTheme(id, style), style, skipped);

  const intro = introWords ?? "Pick a website for your shop. It goes into your draft, and you can change it any time on Online store.";
  if (settings === undefined) return <SectionCard title="Choose your website" description={intro}><LoadingState label="Opening the websites…" /></SectionCard>;
  if (settings === null) {
    return (
      <SectionCard title="Choose your website" description={intro}>
        <p role="alert" className="rp-hint" style={{ margin: 0, color: "var(--rp-danger)" }}>Your shop's settings couldn't be read, so no website can be saved yet.</p>
        {onRetrySettings && <SecondaryButton size="sm" style={{ marginTop: 12 }} onClick={onRetrySettings}>Try again</SecondaryButton>}
      </SectionCard>
    );
  }

  const chosenName = chosenStarter ? styledName(starterTheme(chosenStarter, styleOf(chosenStarter))) : chosenOlder?.name;
  const title = settled && chosenName ? `Your website: ${chosenName}`
    : chosenName ? `Welcome to ${press}. Here's the website you chose`
    : `Welcome to ${press}. Choose your website`;
  const card = (id: string) => (
    <WebsiteCard key={id} id={id} style={styleOf(id)} onStyle={(st) => setPicked((p) => ({ ...p, [id]: st }))} choice={starters}
      isNew={fresh.includes(id)} live setup={!!apply} onOpen={() => { setFailed(null); setOpen(id); }} />
  );
  const skip = keep
    ? <GhostButton size="sm" disabled={!!busy} onClick={keep.onKeep}>{keep.label}</GhostButton>
    : skipTo && <GhostButton size="sm" disabled={!!busy} onClick={() => void use(skipTo, styleOf(skipTo), true)}>Skip for now</GhostButton>;

  return (
    <SectionCard title={title} description={intro} collapsible={false} actions={skip || undefined}>
      <div className="rp-stack" data-testid="choose-website">
        {failed && !open && (
          <div className="rp-website-back" role="alert" data-testid="website-pick-failed">
            <span>{failed.message}</span>
            <SecondaryButton size="sm" disabled={!!busy} onClick={failed.retry}>Try again</SecondaryButton>
          </div>
        )}

        {chosenStarter && (
          <section aria-labelledby="website-chosen" className="rp-website-section">
            <h3 id="website-chosen" className="rp-website-section-title">{settled ? "Goes on your website when your shop is made" : "The website you chose"}</h3>
            <ul className="rp-site-grid" aria-label="The website you chose">{card(chosenStarter)}</ul>
          </section>
        )}
        {chosenOlder && (
          <div className="rp-website-back" role="status" data-testid="website-chosen-older">
            <span>{settled ? `${chosenOlder.name} goes on your website when your shop is made.` : `You chose ${chosenOlder.name} before your shop was made.`}</span>
            {!settled && <PrimaryButton size="sm" disabled={!!busy} onClick={() => void choose(chosenOlder)}>{busy === chosenOlder.id ? "Putting it in your draft…" : `Use ${chosenOlder.name}`}</PrimaryButton>}
          </div>
        )}

        {rest.length > 0 && (
          <section aria-labelledby="website-all" className="rp-website-section">
            <h3 id="website-all" className="rp-website-section-title">{chosen ? "Or pick another" : "All websites"}</h3>
            <ul className="rp-site-grid" aria-label="All websites">{rest.map((id) => card(id))}</ul>
          </section>
        )}
        {!ids.length && !chosenOlder && <p className="rp-hint" style={{ margin: 0 }}>No websites are offered right now. Your shop keeps its plain starting design, and you can choose one later on Online store.</p>}
        <p className="rp-hint" style={{ margin: 0 }}>Nothing changes for shoppers until you publish, and you can change your website any time on Online store.</p>
      </div>

      {open && createPortal(
        <Suspense fallback={<div className="rp rp-site-over rp-site-opening"><LoadingState label="Opening the website…" /></div>}>
          <WebsitePage overlay setup={!!apply} id={open} style={styleOf(open)} onStyle={(st) => setPicked((p) => ({ ...p, [open]: st }))} choice={starters}
            busy={busy === open} problem={failed?.message} onUse={settled && open === chosenStarter && styleOf(open) === (chosen?.style || firstColour(open, starters)) ? undefined : () => void use(open, styleOf(open))} onClose={() => setOpen(null)} />
        </Suspense>, document.body)}
    </SectionCard>
  );
}

/**
 * What the picker says when a pick doesn't go through (pure). The owner is already signed in, so a refusal is never
 * "sign in again" here (Julian, 8 December 2026: no needless re-sign-in); when the website did go into the draft and only
 * ticking the step off failed, it says so, so nobody thinks their pick was lost. The raw error goes to the console.
 */
export function pickFailedWords(err: unknown, name: string, inDraft: boolean): string {
  console.error(`[Choose your website] couldn't use “${name}”`, err);
  const code = String((err as any)?.code ?? "").toLowerCase(), msg = String((err as any)?.message ?? "").toLowerCase();
  const refused = /permission|unauthenticated|unauthorized/.test(code) || msg.includes("insufficient permissions");
  const reason = refused ? "Your shop didn't accept the change." : friendlyReason(err) || "Something went wrong on our side.";
  return inDraft
    ? `“${name}” is in your draft, but this step couldn't be ticked off. ${reason} Try again, or carry on: nothing is lost.`
    : `“${name}” couldn't go into your draft. ${reason}${/try again/i.test(reason) ? "" : " Try again in a moment."}`;
}
