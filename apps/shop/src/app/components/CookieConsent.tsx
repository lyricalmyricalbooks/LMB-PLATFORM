import { regionProps } from "../features/site/storefrontRegions";
import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { m, AnimatePresence } from "motion/react";
import { StorefrontThemeStyle } from "../features/site/StorefrontThemeStyle";
import { useLiveDesign } from "../features/site/useSiteData";
import { getCopy } from "../features/site/storeCopy";
import { useStudioOverlay } from "../features/site/studioOverlay";
import { COOKIE_SETTINGS_EVENT, noteCookieBanner } from "../lib/consent";
import { bookEmbedded } from "../features/site/bookEmbed";

const STORAGE_KEY = "lm:cookie-consent";

type Consent = {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  decidedAt: string;
};

export function readConsent(): Consent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Consent) : null;
  } catch {
    return null;
  }
}

function writeConsent(c: Consent) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(c));
    window.dispatchEvent(new CustomEvent("lm:consent-change", { detail: c }));
  } catch {
    // localStorage unavailable; nothing we can do
  }
}

/** The outermost page only: a page can sit inside the shop's frame, and both carry data-fm-store. */
const PAGE = "[data-fm-store].min-h-screen:not([data-fm-store] *)";
const ROOM_FOR_BAR = `${PAGE}{padding-bottom:7rem}@media(min-width:768px){${PAGE}{padding-bottom:5rem}}`;

export function CookieConsent() {
  const [decided, setDecided] = useState(true);
  const [showDetails, setShowDetails] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const design = useLiveDesign();
  const c = (key: string) => getCopy(design, key);
  // The admin is the owner's own workspace (and on phones the banner would cover its bottom bar): no banner there.
  const { pathname } = useLocation();
  const onAdmin = /^\/admin(?:\/|$)/.test(pathname);
  // The booking page, often opened from an Instagram link on a phone (Booking menu plan, part 4): a slim bar at the foot
  // instead of the panel, with room kept for it below the page, so it never covers the services. Customize opens the panel.
  const slim = /^\/book(?:\/[^/]+)?\/?$/.test(pathname) && !showDetails;

  // Studio preview: Studio opens the banner on request (Page › Pop-overs › Cookie banner) even when
  // this browser has already answered it, and an answer given in the preview is never saved.
  const inPreview = typeof window !== "undefined" && window.location.search.includes("preview=true");
  useStudioOverlay("cookie", open => { if (inPreview) setDecided(!open); });

  useEffect(() => {
    // In the Studio preview the banner opens only when Studio asks for it, so it never covers the part being edited.
    if (inPreview) return;
    // The booking page framed on another website (Bookings plan 4, 2.6) shows no banner: it would cover the small
    // frame, and an undecided visitor is never tracked (lib/consent.ts), so nothing runs without an answer.
    if (bookEmbedded(window.location.search)) return;
    const existing = readConsent();
    setDecided(!!existing);
    if (existing) {
      setAnalytics(existing.analytics);
      setMarketing(existing.marketing);
    }
  }, []);

  // Whether undecided shoppers may be tracked follows the banner being on (lib/consent.ts).
  useEffect(() => { if (design) noteCookieBanner(design); }, [design?.showCookieBanner]);

  // The footer's "Cookie settings" link opens the banner again, on the choices, so an answer can always be changed.
  useEffect(() => {
    const reopen = () => { setDecided(false); setShowDetails(true); };
    window.addEventListener(COOKIE_SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, reopen);
  }, []);

  const decide = (accepted: { analytics: boolean; marketing: boolean }) => {
    if (inPreview) { setDecided(true); return; }
    writeConsent({
      necessary: true,
      analytics: accepted.analytics,
      marketing: accepted.marketing,
      decidedAt: new Date().toISOString(),
    });
    setDecided(true);
  };

  if (design?.showCookieBanner === false || onAdmin) return null;
  // Phones get a compact banner (smaller heading, tighter spacing, all buttons on one row when they fit) so it
  // covers about a quarter of the screen; from 768px up every class below is exactly the desktop look.
  const btn = "max-md:min-h-11 max-md:max-w-full max-md:whitespace-nowrap border-2 border-[var(--rp-outline)] px-2.5 py-3 text-[10px] font-black uppercase tracking-[0.08em] md:px-4 md:tracking-[0.2em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rp-focus)]";
  const primary = `flex-1 md:min-w-[130px] ${btn} bg-[var(--btn-bg)] text-[var(--btn-text)] shadow-[3px_3px_0_var(--rp-shadow-color)] transition-transform hover:-translate-y-0.5`;
  if (slim) return (
    <>
    <AnimatePresence>
      {!decided && (
        <m.div {...regionProps("cookiePanel")}
          data-fm-store
          data-cookie-bar
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-label={c("cookieAria")}
          aria-modal="false"
          className="fm-cookie fm-cookie-bar fixed bottom-0 left-0 right-0 z-[150] border-t-2 border-[var(--rp-outline)] bg-[var(--bg-color)] px-4 py-3 text-[rgb(var(--fg-rgb))] md:px-8"
        >
          <StorefrontThemeStyle design={design} />
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2">
            <p {...regionProps("cookieBody")} className="min-w-0 flex-1 basis-56 text-[13px] leading-snug text-[var(--muted)]">{c("cookieBarText")}</p>
            <div {...regionProps("cookieActions")} className="flex items-center gap-2">
              <button onClick={() => decide({ analytics: false, marketing: false })} className={`fm-cookie-reject min-h-11 ${btn} bg-[var(--bg-color)] text-[rgb(var(--fg-rgb))]`}>{c("cookieReject")}</button>
              <button onClick={() => decide({ analytics: true, marketing: true })} className={`fm-cookie-accept min-h-11 ${btn} bg-[var(--btn-bg)] text-[var(--btn-text)]`}>{c("cookieAcceptAll")}</button>
              <button onClick={() => setShowDetails(true)} className="fm-cookie-more min-h-11 px-1.5 text-[12px] text-[var(--muted)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rp-focus)]">{c("cookieCustomize")}</button>
            </div>
          </div>
        </m.div>
      )}
    </AnimatePresence>
    {/* Room below the page for the bar, so the last service and the page's foot can scroll above it. Set on the page
        itself, in its own colour: this part is drawn before the page, so a spacer here pushed the shop's header down. */}
    {!decided && <style>{ROOM_FOR_BAR}</style>}
    </>
  );
  return (
    <AnimatePresence>
      {!decided && (
        <m.div {...regionProps("cookiePanel")}
          data-fm-store
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-label={c("cookieAria")}
          aria-modal="false"
          className="fm-cookie fixed bottom-3 left-2 right-2 z-[150] overflow-hidden border-2 border-[var(--rp-outline)] bg-[var(--bg-color)] p-4 text-[rgb(var(--fg-rgb))] shadow-[6px_6px_0_var(--rp-shadow-color)] md:bottom-7 md:left-auto md:right-8 md:max-w-[30rem] md:p-6"
        >
          <StorefrontThemeStyle design={design} />
          <p {...regionProps("cookieTag")} className="fm-cookie-tag mb-2 inline-flex -rotate-1 border-2 border-[var(--rp-outline)] bg-[var(--warning)] px-2.5 py-1 text-[9px] md:mb-3 md:px-3 md:py-1.5 font-black uppercase tracking-[0.28em] text-[var(--on-accent,#100f0d)] shadow-[3px_3px_0_var(--rp-shadow-color)]">
            {c("cookieTag")}
          </p>
          <h2 {...regionProps("cookieHeading")} className="fm-cookie-title mb-1.5 text-2xl uppercase leading-none md:mb-2 md:text-3xl" style={{ fontFamily: "var(--heading-font, 'Anton', Impact, sans-serif)", fontWeight: 400 }}>
            {c("cookieHeading")} <span className="text-[var(--accent)]">{c("cookieHeadingAccent")}</span>
          </h2>
          <p {...regionProps("cookieBody")} className="fm-cookie-body mb-3 max-w-md text-[13px] font-medium leading-snug text-[var(--muted)] md:mb-5 md:text-sm md:leading-relaxed">
            {c("cookieBody")}
          </p>

          {showDetails && (
            <div {...regionProps("cookieChoices")} className="fm-cookie-choices mb-3 space-y-2 border-y-2 border-[var(--rp-outline)] py-3 text-xs text-[var(--muted)] md:mb-5 md:py-4">
              <label className="flex items-start gap-3 opacity-60">
                <input type="checkbox" checked disabled className="mt-0.5 accent-[var(--accent)]" />
                <span>
                  <strong className="text-[rgb(var(--fg-rgb))]">{c("cookieNecessary")}</strong> — {c("cookieNecessaryText")}
                </span>
              </label>
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={e => setAnalytics(e.target.checked)}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span>
                  <strong className="text-[rgb(var(--fg-rgb))]">{c("cookieAnalytics")}</strong> — {c("cookieAnalyticsText")}
                </span>
              </label>
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={e => setMarketing(e.target.checked)}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span>
                  <strong className="text-[rgb(var(--fg-rgb))]">{c("cookieMarketing")}</strong> — {c("cookieMarketingText")}
                </span>
              </label>
            </div>
          )}

          <div {...regionProps("cookieActions")} className="fm-cookie-actions flex flex-wrap gap-1.5 md:gap-2.5">
            <button onClick={() => decide({ analytics: true, marketing: true })} className={`fm-cookie-accept ${primary}`}>
              {c("cookieAcceptAll")}
            </button>
            <button
              onClick={() => decide({ analytics: false, marketing: false })}
              className={`fm-cookie-reject flex-1 md:min-w-[120px] ${btn} bg-[rgb(var(--fg-rgb))] text-[var(--bg-color)] transition-colors hover:bg-[var(--warning)] hover:text-[var(--on-accent,#100f0d)]`}
            >
              {c("cookieReject")}
            </button>
            {showDetails ? (
              <button onClick={() => decide({ analytics, marketing })} className={`fm-cookie-save ${primary}`}>
                {c("cookieSave")}
              </button>
            ) : (
              <button
                onClick={() => setShowDetails(true)}
                className="fm-cookie-more max-md:min-h-11 max-md:shrink-0 max-md:whitespace-nowrap px-1.5 py-2.5 text-[10px] font-black uppercase tracking-[0.08em] text-[var(--muted)] md:px-3 md:tracking-[0.22em] underline decoration-2 underline-offset-4 transition-colors hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rp-focus)]"
              >
                {c("cookieCustomize")}
              </button>
            )}
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}

export default CookieConsent;
