// A stockist's own page (/track?stockist=<link>, improvements plan item 31): a shop that carries this one's work says how
// many are left on its shelf, sees what it owes, and pays by card or sends the count and pays later. The server works
// out every figure again (functions/stockistPages.js); this page shows the same sums with the same rules as it is
// filled in. Words: Text & labels › Order tracking (shelf*). Every colour is the shop's own theme.
import { useCallback, useEffect, useMemo, useState } from "react";
import { functionFetch } from "../../lib/functionsBase";
import { countShelf, type CountTotal, type ShelfTitle } from "../../admin/stockroom/stockistShelf";
import { getCopy } from "./storeCopy";
import { onPageRestored } from "./stripeLifecycle";

type Sent = { id: number; copies: number; totals: CountTotal[]; lines: { title: string; sold: number }[]; paid: boolean; added: boolean; payable: boolean };
type More = { lines: { title: string; qty: number }[] };
type Page = { name: string; shop: string; titles: ShelfTitle[]; canPay: boolean; count: Sent | null; more: More | null };

const CSS = `
.fm-shelf{--m-radius:max(var(--rp-card-radius,0px),4px);display:grid;grid-template-columns:minmax(0,2fr) minmax(300px,1fr);gap:32px 56px;align-items:start;max-width:1040px;margin:0 auto}
.fm-shelf-who{margin:0 0 12px;font-size:15px;color:var(--muted,currentColor);overflow-wrap:anywhere}
.fm-shelf h1{margin:0 0 28px;font-family:var(--heading-font,inherit);font-size:clamp(32px,4.6vw,50px);line-height:1.06;max-width:14ch;text-wrap:balance}
.fm-shelf-list{margin:0;padding:0;list-style:none}
.fm-shelf-list li{display:grid;grid-template-columns:auto minmax(0,1fr) auto minmax(76px,auto);align-items:center;gap:8px 22px;padding:18px 0;border-top:1px solid rgba(var(--fg-rgb),.14)}
.fm-shelf-list li:last-child{border-bottom:1px solid rgba(var(--fg-rgb),.14)}
.fm-shelf-list img,.fm-shelf-blank{width:64px;height:88px;object-fit:cover;border-radius:3px;background:rgba(var(--fg-rgb),.09)}
.fm-shelf-blank{display:grid;place-items:center;font-size:22px;font-weight:650;color:var(--muted,currentColor)}
.fm-shelf-list h2{margin:0;font-family:var(--heading-font,inherit);font-size:19px;line-height:1.25;overflow-wrap:anywhere}
.fm-shelf-soft{margin:3px 0 0;font-size:15px;line-height:1.4;color:var(--muted,currentColor)}
.fm-shelf-sold{text-align:right;font-size:15px;font-weight:650;line-height:1.4;font-variant-numeric:tabular-nums}
.fm-shelf-sold span{display:block;font-weight:400;color:var(--muted,currentColor)}
.fm-shelf-step{display:flex;align-items:center;gap:4px}
.fm-shelf-step button{width:44px;height:44px;border:0;border-radius:50%;background:rgba(var(--fg-rgb),.08);color:inherit;font-size:20px;line-height:1;cursor:pointer}
.fm-shelf-step button:hover:not(:disabled){background:rgba(var(--fg-rgb),.15)}
.fm-shelf-step button:disabled{opacity:.35;cursor:default}
.fm-shelf-step input{width:52px;height:44px;padding:0;border:0;border-radius:var(--m-radius);background:transparent;color:inherit;font:inherit;font-size:20px;font-weight:650;text-align:center;font-variant-numeric:tabular-nums}
.fm-shelf :is(button,input):focus-visible{outline:2px solid var(--rp-focus,currentColor);outline-offset:2px}
.fm-shelf-more{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding-top:22px;font-size:16px}
.fm-shelf-more p{margin:0;flex:1 1 200px}
.fm-shelf-asklist li{grid-template-columns:minmax(0,1fr) auto}
.fm-shelf-acts{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px}
.fm-shelf-btn{min-height:46px;padding:10px 22px;border:1px solid currentColor;border-radius:var(--button-radius,var(--m-radius));background:transparent;color:inherit;font:inherit;font-size:15px;font-weight:650;cursor:pointer}
.fm-shelf-btn:not([data-fill]):hover:not(:disabled){background:rgba(var(--fg-rgb),.07)}
.fm-shelf-btn[data-fill]:hover:not(:disabled){opacity:.9}
.fm-shelf-btn[data-fill]{border-color:transparent;background:rgb(var(--fg-rgb));color:var(--bg-color,Canvas)}
.fm-shelf-btn:disabled{opacity:.55;cursor:default}
.fm-shelf-sum{position:sticky;top:24px;padding:32px;border-radius:max(var(--m-radius),6px);background:var(--accent);color:var(--on-accent,rgb(var(--fg-rgb)))}
.fm-shelf-sum h2{margin:0 0 14px;font-family:var(--heading-font,inherit);font-size:26px;line-height:1.2;color:inherit}
.fm-shelf-sum dl{margin:0}
.fm-shelf-sum dl+dl{margin-top:22px;padding-top:18px;border-top:1px solid currentColor}
.fm-shelf-sum dl>div{display:flex;justify-content:space-between;gap:16px;padding:5px 0;font-size:16px}
.fm-shelf-sum dd,.fm-shelf-sum dt{margin:0;font-variant-numeric:tabular-nums}
.fm-shelf-sum dl>.fm-shelf-due{display:block;margin-top:10px;padding-top:16px;border-top:2px solid currentColor}
.fm-shelf-due dd{font-family:var(--heading-font,inherit);font-size:clamp(38px,4.6vw,56px);font-weight:700;line-height:1.1;overflow-wrap:anywhere}
.fm-shelf-sum p{margin:0;font-size:16px;line-height:1.5}
.fm-shelf-sum .fm-shelf-btn{display:block;width:100%;margin-top:14px}
.fm-shelf-sum .fm-shelf-btn[data-fill]{min-height:54px;margin-top:20px;background:var(--on-accent,rgb(var(--fg-rgb)));color:var(--accent)}
.fm-shelf-sum ul{margin:0;padding:0;list-style:none;font-size:16px;line-height:1.6}
.fm-shelf-sum .fm-shelf-bad{margin-top:14px;font-weight:650}
@media (max-width:860px){
.fm-shelf{grid-template-columns:minmax(0,1fr);gap:28px}
.fm-shelf-list:not(.fm-shelf-asklist) li{grid-template-columns:auto minmax(0,1fr) auto;gap:6px 14px}
.fm-shelf-list img,.fm-shelf-blank{width:50px;height:70px}
.fm-shelf-list h2{font-size:17px}
.fm-shelf-list:not(.fm-shelf-asklist) .fm-shelf-sold{grid-column:2/-1;text-align:left;font-weight:400}
.fm-shelf-sold span{display:inline;margin-left:8px}
.fm-shelf-step{gap:0}.fm-shelf-step input{width:40px}
.fm-shelf-sum{position:static;padding:20px 22px}
.fm-shelf-sum h2{margin-bottom:6px;font-size:20px}
.fm-shelf-sum dl>div{padding:2px 0;font-size:15px}
.fm-shelf-sum dl>.fm-shelf-due{display:flex;align-items:baseline;margin-top:6px;padding-top:8px;border-top-width:1px}
.fm-shelf-due dd{font-size:32px}
.fm-shelf-sum .fm-shelf-btn[data-fill]{margin-top:12px;min-height:50px}
.fm-shelf-sum .fm-shelf-btn{margin-top:8px}
}
`;

const pageLanguage = () => document.documentElement.lang || navigator.language || "en";
const money = (amount: number, currency: string) => new Intl.NumberFormat(pageLanguage(), { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(amount);
const listed = (items: string[]) => new Intl.ListFormat(pageLanguage(), { type: "conjunction" }).format(items);

async function ask(token: string, body: Record<string, unknown> = {}): Promise<any> {
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "stockistPage", token, ...body }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(String(data.error || "")), { code: String(data.code || "") });
  return data;
}

function Step({ title, value, max, onChange }: { title: string; value: number; max: number; onChange: (n: number) => void }) {
  const set = (n: number) => onChange(Math.min(max, Math.max(0, n)));
  return (
    <div className="fm-shelf-step" role="group" aria-label={title}>
      <button type="button" aria-label={`− ${title}`} disabled={value <= 0} onClick={() => set(value - 1)}>−</button>
      <input inputMode="numeric" aria-label={title} value={value} onFocus={(e) => e.target.select()} onChange={(e) => set(Number(e.target.value.replace(/\D/g, "").slice(0, 5)) || 0)} />
      <button type="button" aria-label={`+ ${title}`} disabled={value >= max} onClick={() => set(value + 1)}>+</button>
    </div>
  );
}

export function StockistPage({ token, design }: { token: string; design: any }) {
  const c = (key: string, vars?: Record<string, string | number>) => getCopy(design, key, vars);
  const [page, setPage] = useState<Page | "loading" | "gone" | "failed">("loading");
  const [left, setLeft] = useState<Record<string, number>>({});
  const [again, setAgain] = useState(false);
  const [want, setWant] = useState<Record<string, number> | null>(null);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [nothing, setNothing] = useState(false);
  // Back from the card page with the browser's Back button: the button works again.
  useEffect(() => onPageRestored(window, () => setBusy("")), []);

  const load = useCallback(async () => {
    try {
      const next: Page = await ask(token);
      setPage(next);
      setLeft(Object.fromEntries(next.titles.map((t) => [t.bookId, t.had])));
      setAgain(false);
    } catch (err: any) { setPage(err?.code === "not_found" ? "gone" : "failed"); }
  }, [token]);
  useEffect(() => { void load(); }, [load]);
  const titles = typeof page === "string" ? [] : page.titles;
  const sum = useMemo(() => countShelf(titles, left), [titles, left]);

  if (page === "loading") return <div aria-busy="true" style={{ minHeight: "60vh" }} />;
  if (typeof page === "string") {
    return (
      <div className="fm-track-notice max-w-xl mx-auto" role="alert" data-studio-target="copy:Order tracking" data-studio-label="Stockist's page">
        <p>{c(page === "gone" ? "makerGone" : "makerFailed")}</p>
        {page === "failed" && <button type="button" className="fm-track-btn" onClick={() => { setPage("loading"); void load(); }}>{c("makerRetry")}</button>}
      </div>
    );
  }

  const { shop, count } = page;
  const waiting = count && !again ? count : null;
  const failed = async (err: any) => {
    if (err?.code === "changed") { await load(); setProblem(c("shelfChanged")); } else setProblem(c("shelfNotSent"));
    setBusy("");
  };
  const send = async (pay: boolean) => {
    if (busy || !sum) return;
    setBusy(pay ? "pay" : "send"); setProblem("");
    try {
      const done = await ask(token, { op: "count", left, had: Object.fromEntries(titles.map((t) => [t.bookId, t.had])), due: sum.totals.map(({ currency, due }) => ({ currency, due })), replaces: count?.id || null, pay });
      if (done.url) { window.location.href = done.url; return; }
      setPage({ ...page, count: done.count });
      setAgain(false);
      setNothing(!done.count);
      if (done.code === "cant_pay") setProblem(c("shelfCantPay"));
      setBusy("");
      window.scrollTo?.({ top: 0 });
    } catch (err) { await failed(err); }
  };
  const payNow = async () => {
    if (busy || !waiting) return;
    setBusy("pay"); setProblem("");
    try { window.location.href = (await ask(token, { op: "pay", id: waiting.id })).url; }
    catch (err: any) { if (err?.code === "cant_pay") { setProblem(c("shelfCantPay")); setBusy(""); } else await failed(err); }
  };
  const sendWant = async () => {
    if (busy || !want) return;
    setBusy("more"); setProblem("");
    try { setPage({ ...page, more: (await ask(token, { op: "more", want })).more }); setWant(null); setBusy(""); } catch (err) { await failed(err); }
  };

  const rates = new Set((sum?.lines || []).map((l) => l.rate));
  const totals = (list: CountTotal[], rate?: number) => list.map((t) => (
    <dl key={t.currency} translate="no">
      <div><dt>{c("shelfSales")}</dt><dd>{money(t.sales, t.currency)}</dd></div>
      <div><dt>{rate === undefined ? c("shelfKeep") : c("shelfKeepRate", { rate })}</dt><dd>{money(t.keep, t.currency)}</dd></div>
      <div className="fm-shelf-due"><dt>{c("shelfFor", { shop })}</dt><dd>{money(t.due, t.currency)}</dd></div>
    </dl>
  ));
  const canPay = page.canPay && !!sum && !sum.unpriced && sum.totals.length === 1 && sum.totals[0].due >= 0.5;
  const payWords = (list: CountTotal[]) => c("shelfPay", { amount: money(list[0].due, list[0].currency) });

  return (
    <main className="fm-shelf" data-studio-target="copy:Order tracking" data-studio-label="Stockist's page">
      <style>{CSS}</style>
      <section>
        <p className="fm-shelf-who">{page.name}</p>
        <h1>{want ? c("shelfHowMany") : waiting ? c("shelfThanks", { shop }) : nothing ? c("shelfNothing") : titles.length ? c("shelfTitle") : c("shelfEmpty")}</h1>
        {!want && !waiting && !nothing && titles.length > 0 && (
          <ul className="fm-shelf-list">
            {titles.map((t) => {
              const line = sum?.lines.find((l) => l.bookId === t.bookId);
              return (
                <li key={t.bookId}>
                  {t.cover ? <img src={t.cover} alt="" /> : <span className="fm-shelf-blank" aria-hidden="true">{t.title.charAt(0)}</span>}
                  <div><h2>{t.title}</h2><p className="fm-shelf-soft">{c("shelfHad", { count: t.had })}</p></div>
                  <Step title={t.title} value={left[t.bookId] ?? t.had} max={t.had} onChange={(n) => setLeft({ ...left, [t.bookId]: n })} />
                  <p className="fm-shelf-sold" style={{ margin: 0 }}>{line ? <>{c("shelfSold", { count: line.sold })}{line.price > 0 && <span>{money(line.sales, line.currency)}</span>}</> : c("shelfNoneSold")}</p>
                </li>
              );
            })}
          </ul>
        )}
        {titles.length > 0 && (want ? (
          <div>
            <ul className="fm-shelf-list fm-shelf-asklist">
              {titles.map((t) => <li key={t.bookId}><h2>{t.title}</h2><Step title={t.title} value={want[t.bookId] || 0} max={999} onChange={(n) => setWant({ ...want, [t.bookId]: n })} /></li>)}
            </ul>
            <div className="fm-shelf-acts">
              <button type="button" className="fm-shelf-btn" data-fill="" disabled={!!busy || !Object.values(want).some((n) => n > 0)} onClick={() => void sendWant()}>{c("shelfMoreSend")}</button>
              <button type="button" className="fm-shelf-btn" disabled={!!busy} onClick={() => setWant(null)}>{c("shelfCancel")}</button>
            </div>
          </div>
        ) : (
          <div className="fm-shelf-more">
            <p role="status">{page.more ? c("shelfAsked", { items: listed(page.more.lines.map((l) => `${l.qty} ${l.title}`)) }) : c("shelfLow")}</p>
            <button type="button" className="fm-shelf-btn" onClick={() => { setProblem(""); setWant({}); window.scrollTo?.({ top: 0 }); }}>{c("shelfMore")}</button>
          </div>
        ))}
      </section>
      {want ? (problem ? <p role="alert">{problem}</p> : null) : waiting ? (
        <section className="fm-shelf-sum" aria-live="polite">
          <h2>{waiting.paid ? c("shelfPaid") : c("shelfTotal", { count: waiting.copies })}</h2>
          <ul>{waiting.lines.map((l, i) => <li key={i}>{l.sold} × {l.title}</li>)}</ul>
          {waiting.payable ? <div style={{ marginTop: 14 }}>{totals(waiting.totals)}</div> : null}
          {problem && <p role="alert" className="fm-shelf-bad">{problem}</p>}
          {!waiting.paid && !waiting.added && <>
            {waiting.payable && page.canPay && <button type="button" className="fm-shelf-btn" data-fill="" disabled={!!busy} onClick={() => void payNow()}>{payWords(waiting.totals)}</button>}
            <button type="button" className="fm-shelf-btn" disabled={!!busy} onClick={() => { setProblem(""); setAgain(true); }}>{c("shelfAgain")}</button>
          </>}
        </section>
      ) : !nothing && titles.length > 0 ? (
        <section className="fm-shelf-sum">
          <div aria-live="polite"><h2>{c("shelfTotal", { count: sum?.copies || 0 })}</h2>
            {sum && sum.copies > 0 && (sum.unpriced ? <p>{c("shelfUnpriced", { shop })}</p> : totals(sum.totals, rates.size === 1 ? [...rates][0] : undefined))}</div>
          {problem && <p role="alert" className="fm-shelf-bad">{problem}</p>}
          {canPay && <button type="button" className="fm-shelf-btn" data-fill="" disabled={!!busy} onClick={() => void send(true)}>{payWords(sum!.totals)}</button>}
          <button type="button" className="fm-shelf-btn" data-fill={canPay ? undefined : ""} disabled={!!busy || !sum} onClick={() => void send(false)}>{c(canPay ? "shelfSend" : "shelfSendOnly")}</button>
        </section>
      ) : null}
    </main>
  );
}
