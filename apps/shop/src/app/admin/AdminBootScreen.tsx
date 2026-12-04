import { useEffect, useState } from "react";

// The admin's loading screen (Julian, 3 December 2026: "redesign the loading page in colophon bento style").
// It shows while the admin's code downloads (App.tsx, the /admin route's own Suspense, so the admin never opens
// behind the website's splash) and while the sign-in is checked (Dashboard.tsx). It draws the Colophon shell in
// outline (dark rail, search pill, bento tiles) so the real admin lands in the same places, with the words in the
// one mint tile. It paints before the admin's stylesheet has arrived, so it carries its own small stylesheet; its
// colours copy the Colophon tokens in riso/adminThemes.css and AdminBootScreen.test.ts keeps the two equal.

/** Colophon colours by token name (day, then night). The test checks each against adminThemes.css. */
export const BOOT_COLOURS = {
  day: {
    "--rp-canvas": "#efede8", "--rp-surface": "#ffffff", "--rp-surface-inset": "#e4e1da", "--rp-rail": "#1f1e1b",
    "--rp-tile-mint": "#a9e8c6", "--rp-tile-alert": "#ffd9d1", "--rp-on-tile": "#1f1e1b", "--rp-text": "#1f1e1b",
    "--rp-text-subtle": "#67635b", "--rp-primary": "#1f1e1b", "--rp-on-primary": "#ffffff",
  },
  night: {
    "--rp-canvas": "#171614", "--rp-surface": "#22211e", "--rp-surface-inset": "#34322e", "--rp-rail": "#0f0e0d",
    "--rp-tile-mint": "#1e402f", "--rp-tile-alert": "#5c2e26", "--rp-on-tile": "#efede8", "--rp-text": "#efede8",
    "--rp-text-subtle": "#a9a498", "--rp-primary": "#efede8", "--rp-on-primary": "#1f1e1b",
  },
} as const;

const vars = (set: Record<string, string>) => Object.entries(set).map(([k, v]) => `${k.replace("--rp-", "--b-")}:${v}`).join(";");

const CSS = `
.cl-boot{${vars(BOOT_COLOURS.day)};position:fixed;inset:0;z-index:50;display:flex;background:var(--b-canvas);color:var(--b-text);
  font-family:"Archivo","Helvetica Neue",system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow:hidden}
.cl-boot[data-night]{${vars(BOOT_COLOURS.night)}}
.cl-boot *{box-sizing:border-box}
.cl-boot-rail{width:236px;flex:none;background:var(--b-rail);padding:18px 14px;display:flex;flex-direction:column;gap:18px}
.cl-boot-brand{display:flex;align-items:center;gap:10px;padding:4px 6px}
.cl-boot-logo{width:28px;height:28px;border-radius:9px;background:var(--b-canvas);opacity:.9}
.cl-boot-rl{height:10px;border-radius:999px;background:rgba(239,237,232,.14)}
.cl-boot-switch{height:44px;border-radius:999px;background:rgba(239,237,232,.08);padding:4px;display:flex}
.cl-boot-switch i{width:50%;border-radius:999px;background:rgba(239,237,232,.16)}
.cl-boot-nav{display:grid;gap:6px}
.cl-boot-nav i{height:40px;border-radius:12px;display:flex;align-items:center;padding:0 12px}
.cl-boot-nav i:first-child{background:rgba(239,237,232,.1)}
.cl-boot-nav i::after{content:"";height:10px;border-radius:999px;background:rgba(239,237,232,.14);width:var(--w,50%)}
.cl-boot-main{flex:1;min-width:0;padding:16px 48px 32px;display:flex;flex-direction:column;gap:20px}
.cl-boot-top{display:flex;align-items:center;gap:14px}
.cl-boot-search{height:40px;width:min(500px,60%);border-radius:999px;background:var(--b-surface)}
.cl-boot-pill{height:34px;width:96px;border-radius:999px;background:var(--b-surface);margin-left:auto}
.cl-boot-title{height:34px;width:min(360px,70%);border-radius:12px;background:var(--b-surface-inset);margin-top:14px}
.cl-boot-sub{height:12px;width:min(260px,55%);border-radius:999px;background:var(--b-surface-inset);margin-top:-8px}
.cl-boot-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.cl-boot-tile{border-radius:22px;background:var(--b-surface);min-height:132px;padding:22px 24px;display:grid;align-content:start;gap:12px}
.cl-boot-tile i{display:block;height:10px;border-radius:999px;background:var(--b-surface-inset);width:var(--w,40%)}
.cl-boot-tile i.big{height:30px;border-radius:10px;width:var(--w,30%)}
.cl-boot-wide{grid-column:1/-1;min-height:220px}
.cl-boot-msg{grid-column:span 2;background:var(--b-tile-mint);color:var(--b-on-tile);min-height:184px;align-content:center;gap:6px}
.cl-boot-msg[data-state="failed"]{background:var(--b-tile-alert)}
.cl-boot-kind{font-family:"DM Mono",ui-monospace,monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.75;margin:0}
.cl-boot-h{font-size:28px;line-height:1.15;font-weight:600;letter-spacing:-.02em;margin:0}
.cl-boot-p{font-size:15px;line-height:1.45;margin:0;max-width:44ch}
.cl-boot-dots{display:flex;gap:6px;margin-top:10px}
.cl-boot-dots i{width:8px;height:8px;border-radius:50%;background:currentColor;opacity:.25;animation:cl-boot-dot 1.2s ease-in-out infinite}
.cl-boot-dots i:nth-child(2){animation-delay:.15s}.cl-boot-dots i:nth-child(3){animation-delay:.3s}
.cl-boot-btn{justify-self:start;margin-top:12px;min-height:44px;padding:0 22px;border:0;border-radius:999px;background:var(--b-primary);color:var(--b-on-primary);
  font:600 14px/1 "Archivo","Helvetica Neue",system-ui,sans-serif;cursor:pointer}
.cl-boot-btn:hover{opacity:.85}
.cl-boot-btn:focus-visible{outline:2px solid currentColor;outline-offset:3px}
.cl-boot-shade{animation:cl-boot-breathe 1.6s ease-in-out infinite}
.cl-boot-phonebar,.cl-boot-tabs{display:none}
@keyframes cl-boot-dot{0%,100%{opacity:.25;transform:none}50%{opacity:.9;transform:translateY(-2px)}}
@keyframes cl-boot-breathe{0%,100%{opacity:1}50%{opacity:.55}}
@media (prefers-reduced-motion:reduce){.cl-boot-dots i,.cl-boot-shade{animation:none}.cl-boot-dots i{opacity:.6}}
@media (max-width:1100px){.cl-boot-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.cl-boot-grid .cl-boot-third{display:none}.cl-boot-msg{grid-column:1/-1}.cl-boot-side{display:none}.cl-boot-main{padding:16px 28px 28px}}
@media (max-width:760px){
  .cl-boot{flex-direction:column}.cl-boot-rail,.cl-boot-top{display:none}
  .cl-boot-phonebar{display:flex;align-items:center;gap:14px;padding:18px 20px 6px}
  .cl-boot-phonebar i{height:12px;border-radius:999px;background:var(--b-surface-inset)}
  .cl-boot-main{padding:12px 20px 96px;gap:16px}
  .cl-boot-grid{grid-template-columns:minmax(0,1fr);gap:14px}
  .cl-boot-msg{min-height:0;padding:26px 24px}
  .cl-boot-h{font-size:24px}
  .cl-boot-tabs{display:flex;gap:8px;position:fixed;left:0;right:0;bottom:0;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:var(--b-surface)}
  .cl-boot-tabs i{height:40px;flex:1;border-radius:999px;background:var(--b-surface-inset)}
  .cl-boot-tabs i:first-child{background:var(--b-primary);opacity:.9}
}`;

function nightLook(): boolean {
  try { return localStorage.getItem("adminThemeReso") === "dark"; } catch { return false; }
}

const SLOW_AFTER_MS = 8000;

/**
 * The Colophon loading screen. `failed` shows the "couldn't open" state (the admin's code didn't download);
 * otherwise it says "Opening your admin" and, after a few seconds, offers to reload.
 */
export function AdminBootScreen({ failed = false, label = "Opening your admin" }: { failed?: boolean; label?: string }) {
  const [slow, setSlow] = useState(false);
  const [night] = useState(nightLook);
  useEffect(() => {
    if (failed) return;
    const t = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [failed]);
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  const state = failed ? "failed" : slow ? "slow" : "opening";
  const reload = () => window.location.reload();
  const shade = state === "opening" ? " cl-boot-shade" : "";

  return (
    <div className="cl-boot" data-night={night ? "" : undefined} data-testid="admin-boot">
      <style>{CSS}</style>
      <aside className="cl-boot-rail" aria-hidden="true">
        <div className="cl-boot-brand"><span className="cl-boot-logo" /><span className="cl-boot-rl" style={{ width: 96 }} /></div>
        <div className="cl-boot-switch"><i /></div>
        <div className="cl-boot-nav">
          {[46, 38, 52, 36, 54, 44, 58, 42].map((w, i) => <i key={i} style={{ ["--w" as string]: `${w}%` }} />)}
        </div>
      </aside>
      <div className="cl-boot-phonebar" aria-hidden="true">
        <i style={{ width: 22 }} /><i style={{ width: 110 }} /><i style={{ width: 22, marginLeft: "auto" }} />
      </div>
      <main className="cl-boot-main">
        <div className="cl-boot-top" aria-hidden="true"><span className="cl-boot-search" /><span className="cl-boot-pill" /></div>
        <span className={"cl-boot-title" + shade} aria-hidden="true" />
        <span className={"cl-boot-sub" + shade} aria-hidden="true" />
        <div className="cl-boot-grid">
          <section className="cl-boot-tile cl-boot-msg" data-state={state} role={failed ? "alert" : "status"} aria-live="polite">
            {state === "failed" ? (
              <>
                <p className="cl-boot-kind">Couldn't open</p>
                <h1 className="cl-boot-h">Your admin didn't load</h1>
                <p className="cl-boot-p">{offline ? "You're offline. Connect to the internet, then try again." : "Check your connection, then try again. Nothing in your shop has changed."}</p>
                <button type="button" className="cl-boot-btn" onClick={reload}>Try again</button>
              </>
            ) : state === "slow" ? (
              <>
                <p className="cl-boot-kind">Still working</p>
                <h1 className="cl-boot-h">{label}…</h1>
                <p className="cl-boot-p">{offline ? "You're offline. It will carry on once you're connected." : "This is taking longer than usual. A slow connection can do this."}</p>
                <button type="button" className="cl-boot-btn" onClick={reload}>Reload</button>
              </>
            ) : (
              <>
                <p className="cl-boot-kind">One moment</p>
                <h1 className="cl-boot-h">{label}…</h1>
                <div className="cl-boot-dots" aria-hidden="true"><i /><i /><i /></div>
              </>
            )}
          </section>
          <div className={"cl-boot-tile cl-boot-side" + shade} aria-hidden="true">
            <i style={{ ["--w" as string]: "42%" }} /><i className="big" style={{ ["--w" as string]: "36%" }} /><i style={{ ["--w" as string]: "70%" }} /><i style={{ ["--w" as string]: "52%" }} />
          </div>
          {[[38, 28], [44, 22], [32, 34]].map(([a, b], i) => (
            <div key={i} className={"cl-boot-tile" + (i === 2 ? " cl-boot-third" : "") + shade} aria-hidden="true">
              <i style={{ ["--w" as string]: `${a}%` }} /><i className="big" style={{ ["--w" as string]: `${b}%` }} /><i style={{ ["--w" as string]: "58%" }} />
            </div>
          ))}
          <div className={"cl-boot-tile cl-boot-wide" + shade} aria-hidden="true">
            <i style={{ ["--w" as string]: "18%" }} /><i style={{ ["--w" as string]: "72%" }} /><i style={{ ["--w" as string]: "64%" }} /><i style={{ ["--w" as string]: "68%" }} />
          </div>
        </div>
      </main>
      <nav className="cl-boot-tabs" aria-hidden="true"><i /><i /><i /><i /><i /></nav>
    </div>
  );
}

/** The /admin route's stand-in when the admin's code can't be downloaded (App.tsx). */
export function AdminOpenFailed() {
  return <AdminBootScreen failed />;
}
