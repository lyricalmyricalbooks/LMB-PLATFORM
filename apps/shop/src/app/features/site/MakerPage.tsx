// A maker's private page (/track?maker=<link>, improvements plan item 27): what sold this year, what the shop owes them
// and what it has paid. The server works out every figure (functions/makerPages.js); this page only shows them. Words:
// Text & labels › Order tracking (maker*). Every colour is the shop's own theme.
import { useCallback, useEffect, useState } from "react";
import { functionFetch } from "../../lib/functionsBase";
import type { MakerView } from "../../admin/stockroom/makerView";
import { getCopy } from "./storeCopy";

type Answer = MakerView & { name: string; shop: string; payday: string };

const CSS = `
.fm-maker{--m-radius:max(var(--rp-card-radius,0px),4px);max-width:1040px;margin:0 auto}
.fm-maker-top{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:12px 32px;margin-bottom:32px}
.fm-maker-top h1{font-family:var(--heading-font,inherit);font-size:clamp(32px,5vw,52px);line-height:1.05;margin:0;overflow-wrap:anywhere;max-width:18ch}
.fm-maker-note{margin:0;font-size:14px;line-height:1.5;color:var(--muted,currentColor)}
.fm-maker-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:20px;align-items:start}
.fm-maker-col{display:grid;gap:20px;min-width:0}
.fm-maker-tile{padding:24px;border-radius:var(--m-radius);border:1px solid rgba(var(--fg-rgb),.14);background:var(--surface,transparent)}
.fm-maker-tile h2{margin:0;font-size:18px;font-weight:650;line-height:1.3}
.fm-maker-owed{border:0;background:var(--accent);color:var(--on-accent,rgb(var(--fg-rgb)));padding:32px}
.fm-maker-owed>div+div{margin-top:20px;padding-top:20px;border-top:1px solid currentColor}
.fm-maker-owed p{margin:0;font-size:15px;line-height:1.5}
.fm-maker-owed strong{display:block;margin:10px 0;font-size:clamp(36px,4.4vw,58px);line-height:1.05;letter-spacing:-.02em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.fm-maker-head{display:flex;align-items:baseline;justify-content:space-between;gap:16px}
.fm-maker-bars{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:clamp(4px,1vw,12px);height:180px;margin:24px 0 0;padding:0;list-style:none}
.fm-maker-bars li{display:flex;flex-direction:column;justify-content:end;align-items:center;gap:8px;min-width:0;font-size:12px;color:var(--muted,currentColor)}
.fm-maker-bars i{display:block;width:100%;min-height:2px;border-radius:4px 4px 0 0;background:rgba(var(--fg-rgb),.72)}
.fm-maker-bars li[data-now] i{background:var(--accent)}
.fm-maker-list{margin:12px 0 0;padding:0;list-style:none}
.fm-maker-list li{display:flex;align-items:center;gap:16px;padding:14px 0;border-top:1px solid rgba(var(--fg-rgb),.14);font-size:15px}
.fm-maker-list li>div{flex:1;min-width:0;overflow-wrap:anywhere}
.fm-maker-list b{font-variant-numeric:tabular-nums;white-space:nowrap}
.fm-maker-list img,.fm-maker-blank{flex:none;width:46px;height:64px;object-fit:cover;border-radius:3px;background:rgba(var(--fg-rgb),.09)}
.fm-maker-blank{display:grid;place-items:center;font-size:18px;font-weight:650;color:var(--muted,currentColor)}
.fm-maker-print{width:100%;min-height:46px;margin-top:12px;border:0;border-radius:var(--m-radius);background:rgba(var(--fg-rgb),.09);color:inherit;font:inherit;font-size:14px;font-weight:650;cursor:pointer}
.fm-maker-print:hover{background:rgba(var(--fg-rgb),.15)}
.fm-maker-print:focus-visible{outline:2px solid var(--rp-focus,var(--accent));outline-offset:3px}
@media (max-width:767px){.fm-maker-grid{grid-template-columns:minmax(0,1fr)}.fm-maker-owed{padding:24px}.fm-maker-tile:not(.fm-maker-owed){padding:20px}.fm-maker-bars{height:150px}}
@media print{body *{visibility:hidden}.fm-maker,.fm-maker *{visibility:visible}.fm-maker-print{display:none}
.fm-maker{--fg-rgb:0,0,0;--muted:CanvasText;--surface:Canvas;position:absolute;inset:0 0 auto;color:CanvasText;print-color-adjust:exact}
.fm-maker-top h1{color:CanvasText}.fm-maker-owed{border:1px solid;background:Canvas;color:CanvasText}
.fm-maker-grid{grid-template-columns:minmax(0,1fr) minmax(0,2fr)}.fm-maker-tile{break-inside:avoid}}
`;

const pageLanguage = () => document.documentElement.lang || navigator.language || "en";
const money = (amount: number, currency: string) => new Intl.NumberFormat(pageLanguage(), { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(amount);
const dayText = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(pageLanguage(), { day: "numeric", month: "long", timeZone: "UTC" });
const monthText = (month: number, size: "narrow" | "long") => new Date(Date.UTC(2026, month, 15)).toLocaleDateString(pageLanguage(), { month: size, timeZone: "UTC" });

async function ask(token: string): Promise<Answer> {
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "makerPageView", token }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(String(data.error || "")), { gone: response.status === 404 });
  return data;
}

export function MakerPage({ token, design }: { token: string; design: any }) {
  const c = (key: string, vars?: Record<string, string | number>) => getCopy(design, key, vars);
  const [view, setView] = useState<Answer | "loading" | "gone" | "failed">("loading");
  const load = useCallback(() => {
    let live = true;
    setView("loading");
    ask(token).then((v) => { if (live) setView(v); }, (err) => { if (live) setView(err?.gone ? "gone" : "failed"); });
    return () => { live = false; };
  }, [token]);
  useEffect(load, [load]);

  if (view === "loading") return <div className="fm-maker" aria-busy="true" style={{ minHeight: "60vh" }} />;
  if (view === "gone" || view === "failed") {
    return (
      <div className="fm-track-notice max-w-xl mx-auto" role="alert" data-studio-target="copy:Order tracking" data-studio-label="Maker's private page">
        <p>{c(view === "gone" ? "makerGone" : "makerFailed")}</p>
        {view === "failed" && <button type="button" className="fm-track-btn" onClick={load}>{c("makerRetry")}</button>}
      </div>
    );
  }

  // What is owed, in the shop's favour or theirs; more than one currency shows a line each.
  const owed = view.owed.filter((o) => o.amount !== 0);
  const most = Math.max(1, ...view.months);
  const now = new Date();
  const thisMonth = now.getFullYear() === view.year ? now.getMonth() : -1;
  return (
    <main className="fm-maker" data-studio-target="copy:Order tracking" data-studio-label="Maker's private page">
      <style>{CSS}</style>
      <div className="fm-maker-top">
        <h1>{c("makerTitle", { name: view.name })}</h1>
        <p className="fm-maker-note">{c("makerPrivate")}</p>
      </div>
      <div className="fm-maker-grid">
        <div className="fm-maker-col">
          <section className="fm-maker-tile fm-maker-owed">
            {view.checking ? <p>{c("makerChecking")}</p> : !owed.length ? <p>{c("makerSettled")}</p> : owed.map((o) => (
              <div key={o.currency}>
                <p>{c(o.amount > 0 ? "makerOwes" : "makerYouOwe", { shop: view.shop })}</p>
                <strong translate="no">{money(Math.abs(o.amount), o.currency)}</strong>
                {o.amount > 0 && view.payday && <p>{c("makerPayday", { date: dayText(view.payday) })}</p>}
              </div>
            ))}
          </section>
          <section className="fm-maker-tile">
            <h2>{c("makerPaid")}</h2>
            {view.paid.length ? <ul className="fm-maker-list">{view.paid.map((p, i) => <li key={i}><div>{dayText(p.date)}</div><b>{money(p.amount, p.currency)}</b></li>)}</ul>
              : <p className="fm-maker-note" style={{ marginTop: 8 }}>{c("makerNonePaid")}</p>}
            <button type="button" className="fm-maker-print" onClick={() => window.print()}>{c("makerPrint")}</button>
          </section>
        </div>
        <div className="fm-maker-col">
          <section className="fm-maker-tile">
            <div className="fm-maker-head"><h2>{c("makerSold", { count: view.copies, year: view.year })}</h2>{view.copies > 0 && <span className="fm-maker-note">{c("makerByMonth")}</span>}</div>
            {view.copies > 0 && <ul className="fm-maker-bars">
              {view.months.map((n, i) => (
                <li key={i} data-now={i === thisMonth ? "" : undefined}>
                  <span className="sr-only">{monthText(i, "long")}: {n}</span>
                  <i aria-hidden="true" style={{ height: `calc((100% - 26px) * ${n / most})` }} />
                  <span aria-hidden="true">{monthText(i, "narrow")}</span>
                </li>
              ))}
            </ul>}
          </section>
          <section className="fm-maker-tile">
            <div className="fm-maker-head"><h2>{c("makerByTitle")}</h2><span className="fm-maker-note">{c("makerEarned")}</span></div>
            <ul className="fm-maker-list">
              {view.titles.map((t, i) => (
                <li key={i}>
                  {t.cover ? <img src={t.cover} alt="" /> : <span className="fm-maker-blank" aria-hidden="true">{t.title.charAt(0)}</span>}
                  <div><strong>{t.title}</strong><p className="fm-maker-note">{c("makerTitleSold", { count: t.copies })}</p></div>
                  <b>{money(t.earned, t.currency)}</b>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
