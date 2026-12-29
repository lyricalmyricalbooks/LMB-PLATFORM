import { regionProps } from "../features/site/storefrontRegions";
import { Link, useLocation } from "react-router";
import { StorefrontThemeStyle } from "../features/site/StorefrontThemeStyle";
import { useLiveDesign } from "../features/site/useSiteData";
import { getCopy } from "../features/site/storeCopy";
import { practiceHint } from "../lib/practiceHint";
import { useState } from "react";
import { useStudioOverlay } from "../features/site/studioOverlay";
import { isEmailAddress, subscribeNewsletter } from "../features/site/newsletterSignup";

/**
 * Coming-soon page (plan "Studio to Shopify/Squarespace level", phase 5, 2 December 2026): Style › Show or hide whole
 * features › "Coming-soon page look" picks the poster below ("", the default, drawn exactly as before) or "shop", a calm
 * page in the shop's own colours and fonts with its logo or name. Either look can show an opening date and a "tell me
 * when you open" box that joins the newsletter (double opt-in, the preview never sends). Words: Text & labels › Under
 * construction.
 *
 * Full-screen Riso "under construction" wall. Off by default; switched on with
 * the switch at the top of the admin (Open to shoppers). Never
 * covers /admin, so the owner can always get back in to switch it off.
 *
 * Studio's preview shows the website, even while the shop is private, and draws this page only when Studio opens it
 * (Page › Pop-ups › Coming-soon page).
 */
export function UnderConstructionWall() {
  const design = useLiveDesign();
  const { pathname, search } = useLocation();
  const inPreview = typeof window !== "undefined" && window.location.search.includes("preview=true");
  const [opened, setOpened] = useState(false);
  useStudioOverlay("soon", setOpened);
  if (inPreview ? !opened : design?.showUnderConstruction !== true) return null;
  if (pathname.startsWith("/admin")) return null;
  // An invoice's payment page: a shop can send invoices before its website opens, and the customer has to be able to pay.
  if (pathname.replace(/\/+$/, "") === "/track" && /^[a-f0-9]{32}$/.test((new URLSearchParams(search).get("invoicePay") || "").trim())) return null;
  // The owner's practice order (plan 7.6): their own browser sees the shop behind the wall.
  if (practiceHint()) return null;
  const c = (key: string, vars?: Record<string, string>) => getCopy(design, key, vars);
  const email = c("ucEmail");
  const opens = String(design?.underConstructionDate || "").trim().slice(0, 60);
  const extras = (
    <>
      {opens && <p {...regionProps("constructionDate")} className="fm-soon-date">{c("ucOpens", { date: opens })}</p>}
      {design?.underConstructionSignup === true && <ComingSoonSignup design={design} />}
    </>
  );
  if (design?.underConstructionLook === "shop") return <ShopLookWall design={design} email={email} extras={extras} />;
  return (
    <div
      data-fm-store
      role="dialog"
      aria-modal="true"
      aria-label={c("ucAria")}
      data-studio-target="copy:Under construction|style:elements" data-studio-label="Under construction wall"
      style={wallColours(design)}
      className="fixed inset-0 z-[400] flex items-center justify-center overflow-y-auto bg-[var(--bg-color)] p-4 text-[rgb(var(--fg-rgb))]"
    >
      <StorefrontThemeStyle design={design} />
      <div {...regionProps("constructionArtwork")}
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{ backgroundImage: "repeating-linear-gradient(-45deg, var(--accent-color) 0 18px, transparent 18px 36px)" }}
      />
      <div {...regionProps("constructionPanel")} className="relative w-full max-w-[40rem] border-2 border-[var(--rp-outline)] bg-[var(--bg-color)] p-6 shadow-[8px_8px_0_var(--rp-shadow-color)] md:p-10">
        <span {...regionProps("constructionTag")} className="inline-block -rotate-2 border-2 border-[var(--rp-outline)] bg-[var(--btn-bg)] px-3 py-1 font-mono text-[11px] font-black uppercase tracking-[0.25em] text-[var(--btn-text)]">
          {c("ucTag")}
        </span>
        <h1 {...regionProps("constructionHeading")} className="mt-6 font-[Anton,var(--heading-font,sans-serif)] text-[clamp(1.625rem,7.2vw,3.5rem)] uppercase leading-[0.95] [overflow-wrap:anywhere]">
          {c("ucHeading")}{" "}
          <span className="text-[var(--accent-color)]">{c("ucHeadingAccent")}</span>
        </h1>
        <hr className="my-6 border-t-2 border-[var(--rp-outline)]" />
        <p {...regionProps("constructionBody")} className="max-w-[32rem] text-base leading-relaxed opacity-80">{c("ucBody")}</p>
        <style>{COMING_SOON_CSS}</style>
        {extras}
        {email && (
          <a
            href={`mailto:${email}`}
            className="mr-3 mt-8 inline-block border-2 border-[var(--rp-outline)] bg-[var(--btn-bg)] px-5 py-3 font-mono text-[11px] font-black uppercase tracking-[0.2em] text-[var(--btn-text)] shadow-[3px_3px_0_var(--rp-shadow-color)] transition-transform hover:-translate-y-0.5"
          >
            {c("ucButton")}
          </a>
        )}
        {design?.showUnderConstructionAdmin !== false && (
          <Link
            to="/admin"
            className="mt-8 inline-block border-2 border-[var(--rp-outline)] px-5 py-3 font-mono text-[11px] font-black uppercase tracking-[0.2em] transition-transform hover:-translate-y-0.5"
          >
            {c("ucAdmin")}
          </Link>
        )}
        <p {...regionProps("constructionFootnote")} className="mt-8 font-mono text-[10px] uppercase tracking-[0.25em] opacity-60">{c("ucFootnote")}</p>
      </div>
    </div>
  );
}

/** The shop's accent for the parts drawn in it (nothing else sets it here). Outside Riso Press, the panel's outline and
 *  shadow are the shop's own too: a design keeps Riso Press's colours even when another template draws the shop. */
const wallColours = (design: any) => ({
  "--accent-color": design?.primaryColor || "var(--btn-bg)",
  ...(design?.themeStyle === "riso" ? {} : {
    "--rp-outline": design?.templateOutlineColor || "rgb(var(--fg-rgb))",
    "--rp-shadow-color": design?.templateShadowColor || "var(--accent-color)",
  }),
}) as React.CSSProperties;

/** The calm look: the shop's own colours, fonts and logo (or name), centred, with the same buttons. */
function ShopLookWall({ design, email, extras }: { design: any; email: string; extras: React.ReactNode }) {
  const c = (key: string) => getCopy(design, key);
  const logo = typeof design?.logoUrl === "string" ? design.logoUrl : "";
  return (
    <div
      data-fm-store
      data-soon-look="shop"
      style={wallColours(design)}
      role="dialog"
      aria-modal="true"
      aria-label={c("ucAria")}
      data-studio-target="copy:Under construction|style:elements" data-studio-label="Coming-soon page"
      className="fm-soon fixed inset-0 z-[400] overflow-y-auto bg-[var(--bg-color)] text-[rgb(var(--fg-rgb))]"
    >
      <StorefrontThemeStyle design={design} />
      <style>{COMING_SOON_CSS}</style>
      <div {...regionProps("constructionPanel")} className="fm-soon-panel">
        {logo
          ? <img className="fm-soon-logo" src={logo} alt={c("siteName")} />
          : <p className="fm-soon-name">{c("siteName")}</p>}
        <h1 {...regionProps("constructionHeading")} className="fm-soon-heading">{c("ucSoonHeading")}</h1>
        <p {...regionProps("constructionBody")} className="fm-soon-body">{c("ucSoonBody")}</p>
        {extras}
        {(email || design?.showUnderConstructionAdmin !== false) && (
          <div className="fm-soon-links">
            {email && <a href={`mailto:${email}`}>{c("ucButton")}</a>}
            {design?.showUnderConstructionAdmin !== false && <Link to="/admin">{c("ucAdmin")}</Link>}
          </div>
        )}
      </div>
    </div>
  );
}

/** "Tell me when you open": joins the newsletter like the footer box (a confirmation email first). */
function ComingSoonSignup({ design }: { design: any }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "bad" | "failed">("idle");
  const c = (key: string) => getCopy(design, key);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEmailAddress(email)) { setStatus("bad"); return; }
    setStatus("sending");
    try { await subscribeNewsletter(email, "coming-soon"); setStatus("done"); setEmail(""); }
    catch (err: any) { setStatus(err?.message === "invalid-email" ? "bad" : "failed"); }
  };
  if (status === "done") return <p {...regionProps("constructionSignup")} className="fm-soon-done" role="status">{c("ucSignupDone")}</p>;
  return (
    <form {...regionProps("constructionSignup")} className="fm-soon-signup" onSubmit={send} noValidate>
      <label htmlFor="fm-soon-email">{c("ucSignupLabel")}</label>
      <div className="fm-soon-row">
        <input id="fm-soon-email" type="email" autoComplete="email" value={email} onChange={e => { setEmail(e.target.value); if (status !== "sending") setStatus("idle"); }}
          aria-invalid={status === "bad" || undefined} aria-describedby={status === "bad" || status === "failed" ? "fm-soon-problem" : undefined} />
        <button type="submit" disabled={status === "sending"}>{c(status === "sending" ? "ucSignupSending" : "ucSignupButton")}</button>
      </div>
      {(status === "bad" || status === "failed") && (
        <p id="fm-soon-problem" className="fm-soon-problem" role="alert">{c(status === "bad" ? "ucSignupBad" : "ucSignupFailed")}</p>
      )}
    </form>
  );
}

/** Token-only styles for the calm look and the date and sign-up both looks share. */
export const COMING_SOON_CSS = [
  ".fm-soon{display:flex;align-items:center;justify-content:center;padding:32px 16px;}",
  ".fm-soon-panel{width:100%;max-width:520px;margin:auto;display:grid;justify-items:center;gap:16px;text-align:center;}",
  ".fm-soon-logo{max-height:64px;max-width:220px;object-fit:contain;}",
  ".fm-soon-name{margin:0;font-family:var(--heading-font, inherit);font-size:20px;font-weight:700;letter-spacing:.02em;}",
  ".fm-soon-heading{margin:12px 0 0;font-family:var(--heading-font, inherit);font-size:clamp(36px,8vw,56px);line-height:1.05;font-weight:700;}",
  ".fm-soon-body{margin:0;max-width:440px;font-size:17px;line-height:1.6;opacity:.8;}",
  ".fm-soon-date{margin:8px 0 0;font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--accent-color, currentColor);}",
  ".fm-soon-signup{width:100%;max-width:440px;margin-top:16px;display:grid;gap:8px;text-align:left;}",
  ".fm-soon-signup label{font-size:14px;font-weight:600;}",
  ".fm-soon-row{display:flex;flex-wrap:wrap;gap:10px;}",
  ".fm-soon-row input{flex:1 1 220px;min-height:48px;padding:12px 16px;border-radius:12px;border:1px solid rgba(var(--fg-rgb),.45);background:var(--bg-color);color:inherit;font:inherit;}",
  ".fm-soon-row input:focus{outline:none;border-color:var(--accent-color, currentColor);box-shadow:0 0 0 3px rgba(var(--fg-rgb),.12);}",
  ".fm-soon-row button{min-height:48px;padding:0 24px;border:0;border-radius:var(--btn-radius, 999px);background:var(--btn-bg, var(--accent-color, currentColor));color:var(--btn-text, var(--bg-color));font:inherit;font-weight:600;cursor:pointer;}",
  ".fm-soon-row button:disabled{opacity:.6;cursor:default;}",
  ".fm-soon-problem{margin:0;color:var(--danger, #b4271a);font-size:14px;font-weight:600;}",
  ".fm-soon-done{margin:16px 0 0;font-size:16px;font-weight:600;}",
  ".fm-soon-links{margin-top:20px;display:flex;flex-wrap:wrap;justify-content:center;gap:20px;font-size:14px;}",
  ".fm-soon-links a{color:inherit;text-decoration:underline;text-underline-offset:4px;opacity:.75;}",
  ".fm-soon-links a:hover{opacity:1;}",
].join("\n");
