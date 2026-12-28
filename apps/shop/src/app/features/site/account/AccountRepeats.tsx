// "Your deliveries" in the account: what comes again, when, and everything the customer can do about it themselves (skip,
// change, get it sooner, pause, stop, use another card). The server decides and answers with the delivery as it now is
// (functions/repeatOrders.js). Words: Text & labels › Customer account › Your deliveries.
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { Loader2 } from "lucide-react";
import { Link, useLocation } from "react-router";
import { MAX_REPEAT_QUANTITY, plusDays, repeatOfferOf } from "../../../../shared/repeatDeliveries";
import { AskInline } from "../AskInline";
import { moneyText } from "../bookTimeRules";
import { dayShort, dayWords, everyWords, todayHere } from "../extras/pdp-repeat/repeatSay";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import { onPageRestored } from "../stripeLifecycle";
import type { Copy } from "./accountRules";
import { changeRepeat, loadRepeats, type MyRepeat, type RepeatAction, type RepeatPlace } from "./repeatsAsk";
import { REPEAT_CSS } from "./repeatStyle";
import { SidePanel } from "./SidePanel";
import { ORDER_PANEL_CSS } from "./sidePanelStyle";

const titleOf = (r: MyRepeat) => r.lines.map((l) => `${l.quantity > 1 ? `${l.quantity} × ` : ""}${l.title}${l.variantName ? `, ${l.variantName}` : ""}`).join(", ");
const cardName = (r: MyRepeat) => (r.card ? `${r.card.brand ? r.card.brand[0].toUpperCase() + r.card.brand.slice(1) : ""} ${r.card.last4}`.trim() : "");
/** The one that needs the customer first, then the soonest. Only when the page opens: a change never moves the cards about. */
const rank = (r: MyRepeat) => (r.problem?.kind === "card" ? 0 : r.state === "active" ? 1 : 2);
const inOrder = (list: MyRepeat[]) => [...list].sort((a, b) => rank(a) - rank(b) || a.nextDay.localeCompare(b.nextDay));
/** The words for a refusal, by the server's code. */
const PROBLEMS: Record<string, string> = { busy: "accountRepeatBusy", card: "accountRepeatCardFailed", stock: "accountRepeatNoStock", too_many: "accountRepeatTooMany", day: "accountRepeatBadDay", address: "accountRepeatBadAddress" };

export function AccountRepeats({ design, user, books }: { design: any; user: User; books: any[] }) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const [list, setList] = useState<MyRepeat[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState("");
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null);
  const [asking, setAsking] = useState<{ id: string; what: "sooner" | "stop" } | null>(null);
  const [changing, setChanging] = useState<string | null>(null);
  const [panelError, setPanelError] = useState("");
  const newCard = new URLSearchParams(useLocation().search).get("card") === "1";
  const shelf = useRef(books);
  shelf.current = books;
  const load = useCallback(async () => {
    setFailed(false);
    setList(null);
    try { setList(inOrder(await loadRepeats(user, shelf.current))); } catch { setFailed(true); }
  }, [user]);
  useEffect(() => { void load(); }, [load]);
  // Back from the card page with the browser's Back button: the button works again.
  useEffect(() => onPageRestored(window, () => setBusy("")), []);

  const problemWords = (err: any) => copy(PROBLEMS[err?.code] || "accountRepeatFailed");
  /** Makes one change; true when it was made. */
  const act = async (r: MyRepeat, action: RepeatAction, body: Record<string, any> = {}, after: (next: MyRepeat) => string = () => ""): Promise<boolean> => {
    if (busy) return false;
    setBusy(r.id);
    setAsking(null);
    setSaid(null);
    setPanelError("");
    try {
      const answer = await changeRepeat(user, r, action, body);
      if (answer.url) { window.location.assign(answer.url); return true; }
      const next = answer.delivery;
      if (next) {
        setList((now) => (now || []).map((one) => (one.id === next.id ? next : one)));
        const text = after(next);
        if (text) setSaid({ text });
      }
      setBusy("");
      return true;
    } catch (err: any) {
      setBusy("");
      if (action === "repeatChange") setPanelError(problemWords(err)); else setSaid({ text: problemWords(err), bad: true });
      // A refused card or a finished delivery changes what the page should show.
      if (["card", "stock", "state"].includes(err?.code) && action !== "repeatChange") loadRepeats(user, shelf.current).then((next) => setList(inOrder(next)), () => {});
      return false;
    }
  };

  if (failed) return (
    <div role="alert" className="fm-acct-sec fm-acct-empty"><p>{copy("accountPartError")}</p><button type="button" className="fm-track-btn" onClick={() => void load()}>{copy("accountHistoryRetry")}</button></div>
  );
  if (!list) return <p role="status" className="fm-acct-sec fm-acct-wait"><Loader2 className="animate-spin" size={18} aria-hidden="true" /> {copy("accountPartLoading")}</p>;

  const going = list.filter((r) => r.state !== "ended");
  const [first, ...others] = going;
  const open = going.find((r) => r.id === changing);
  const photo = (r: MyRepeat) => <span className="fm-acct-photo" aria-hidden="true">{r.lines[0]?.photoUrl && <img src={r.lines[0].photoUrl} alt="" loading="lazy" decoding="async" />}</span>;
  const rhythm = (r: MyRepeat) => copy("accountRepeatLine", { every: everyWords(design, r.every), price: moneyText(r.beforeTaxMinor, r.currency) });
  const nextOne = (r: MyRepeat) => copy("accountRepeatNextOn", { date: dayWords(r.nextDay) });
  const newCardButton = (r: MyRepeat) => <button type="button" className="fm-track-btn" disabled={!!busy} aria-busy={busy === r.id} onClick={() => void act(r, "repeatCard")}>{copy("accountRepeatNewCard")}</button>;
  const resume = (r: MyRepeat) => act(r, "repeatResume", {}, nextOne);

  return (
    <>
      <style>{REPEAT_CSS}</style>
      <div {...regionProps("accountRepeats")}>
        <p role="status" className={said ? `fm-dlv-said${said.bad ? " fm-ask-bad" : ""}` : "sr-only"}>{said?.text || (newCard ? copy("accountRepeatCardSaved") : "")}</p>
        {newCard && !said && first && first.problem?.kind !== "card" && <p className="fm-dlv-said" aria-hidden="true">{copy("accountRepeatCardSaved")}</p>}
        {!first && (
          <div className="fm-acct-sec fm-acct-empty"><p className="fm-acct-soft">{copy("accountRepeatEmpty")}</p><Link to="/" className="fm-track-btn">{copy("accountRepeatShop")}</Link></div>
        )}
        {first && (
          <section className="fm-dlv" aria-labelledby="fm-dlv-first">
            {photo(first)}
            <div className="fm-dlv-body">
              <div><h2 id="fm-dlv-first">{titleOf(first)}</h2><p>{rhythm(first)}</p></div>
              {first.problem?.kind === "card" ? <div className="fm-dlv-note"><strong>{copy("accountRepeatCardTitle")}</strong><p>{copy("accountRepeatCardText", { card: cardName(first) })}</p></div>
                : first.problem?.kind === "stock" ? <div className="fm-dlv-note"><p>{copy("accountRepeatNoStock")}</p></div>
                : first.problem || first.sending ? <div className="fm-dlv-note"><p>{copy("accountRepeatBusy")}</p></div>
                : first.state === "paused" ? <p className="fm-acct-soft">{copy("accountRepeatPaused")}</p> : (
                  <ol className="fm-dlv-road" aria-label={copy("accountRepeats")}>
                    {first.lastDay && <li data-done="">{dayShort(first.lastDay)}<span>{copy("accountRepeatLast")}</span></li>}
                    {first.upcoming.slice(0, first.lastDay ? 3 : 4).map((day, n) => <li key={day}>{dayShort(day)}{n === 0 && <span>{copy("accountRepeatNext")}</span>}</li>)}
                  </ol>
                )}
              {asking?.id === first.id ? (asking.what === "stop"
                ? <AskInline question={copy("accountRepeatStopAsk")} yes={copy("accountRepeatStopYes")} no={copy("accountRepeatStopNo")} onNo={() => setAsking(null)} onYes={() => void act(first, "repeatStop", {}, () => copy("accountRepeatStopped"))} />
                : <AskInline question={copy("accountRepeatSoonerAsk", { price: moneyText(first.beforeTaxMinor, first.currency), card: cardName(first) })} yes={copy("accountRepeatSoonerYes")} no={copy("accountRepeatSoonerNo")} onNo={() => setAsking(null)} onYes={() => void act(first, "repeatSooner", {}, () => copy("accountRepeatSent"))} />
              ) : (
                <div className="fm-dlv-do">
                  <div className="fm-acct-acts">
                    {first.problem?.kind === "card" ? newCardButton(first)
                      : first.state === "paused" ? <button type="button" className="fm-track-btn" disabled={!!busy} aria-busy={busy === first.id} onClick={() => void resume(first)}>{copy("accountRepeatResume")}</button>
                      : <>
                        <button type="button" className="fm-track-btn" disabled={!!busy} aria-busy={busy === first.id} onClick={() => void act(first, "repeatSkip", {}, nextOne)}>{copy("accountRepeatSkip", { date: dayWords(first.nextDay, false) })}</button>
                        <button type="button" className="fm-track-btn fm-track-btn-ghost" disabled={!!busy} onClick={() => { setPanelError(""); setChanging(first.id); }}>{copy("accountRepeatChange")}</button>
                      </>}
                  </div>
                  <div className="fm-acct-links">
                    {first.state === "active" && !first.problem && <button type="button" className="fm-acct-u" disabled={!!busy} onClick={() => setAsking({ id: first.id, what: "sooner" })}>{copy("accountRepeatSooner")}</button>}
                    {first.state === "active" && <button type="button" className="fm-acct-u" disabled={!!busy} onClick={() => void act(first, "repeatPause", {}, () => copy("accountRepeatPaused"))}>{copy("accountRepeatPause")}</button>}
                    <button type="button" className="fm-acct-u" disabled={!!busy} onClick={() => setAsking({ id: first.id, what: "stop" })}>{copy("accountRepeatStop")}</button>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
        {others.length > 0 && (
          <ul className="fm-dlv-more">
            {others.map((r) => (
              <li key={r.id}>
                {photo(r)}
                <div className="fm-dlv-small">
                  <h3>{titleOf(r)}</h3>
                  <p className="fm-acct-soft">{rhythm(r)}</p>
                  <p>{r.problem?.kind === "card" ? copy("accountRepeatCardTitle") : r.problem?.kind === "stock" ? copy("accountRepeatNoStock") : r.state === "paused" ? copy("accountRepeatPaused") : nextOne(r)}</p>
                  <div className="fm-acct-links">
                    {r.problem?.kind === "card" ? <button type="button" className="fm-acct-u" disabled={!!busy} onClick={() => void act(r, "repeatCard")}>{copy("accountRepeatNewCard")}</button>
                      : r.state === "paused" ? <button type="button" className="fm-acct-u" disabled={!!busy} aria-label={`${copy("accountRepeatResume")}: ${titleOf(r)}`} onClick={() => void resume(r)}>{copy("accountRepeatResume")}</button>
                      : <button type="button" className="fm-acct-u" disabled={!!busy} aria-label={`${copy("accountRepeatChange")}: ${titleOf(r)}`} onClick={() => { setPanelError(""); setChanging(r.id); }}>{copy("accountRepeatChange")}</button>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {open && <ChangePanel key={open.id} copy={copy} design={design} delivery={open} books={books} busy={!!busy} error={panelError} more={open.id !== first?.id}
        onClose={() => setChanging(null)} onAct={(action, body, after) => act(open, action, body, after).then((ok) => { if (ok) setChanging(null); })} nextOne={nextOne} />}
    </>
  );
}

const PLACE: { key: keyof RepeatPlace; copy: string; fill: string; half?: boolean; optional?: boolean }[] = [
  { key: "street", copy: "accountFieldStreet", fill: "address-line1" },
  { key: "unit", copy: "accountFixUnit", fill: "address-line2", optional: true },
  { key: "city", copy: "accountFieldCity", fill: "address-level2", half: true },
  { key: "state", copy: "accountFieldState", fill: "address-level1", half: true, optional: true },
  { key: "zip", copy: "accountFieldZip", fill: "postal-code", half: true },
];

/** How often, the next day, how many and where to, for one delivery; for a smaller one also skip, pause and stop. */
function ChangePanel({ copy, design, delivery: r, books, busy, error, more, onClose, onAct, nextOne }: {
  copy: Copy; design: any; delivery: MyRepeat; books: any[]; busy: boolean; error: string; more: boolean; onClose: () => void;
  onAct: (action: RepeatAction, body?: Record<string, any>, after?: (next: MyRepeat) => string) => void; nextOne: (next: MyRepeat) => string;
}) {
  const [every, setEvery] = useState(r.every);
  const [day, setDay] = useState(r.nextDay);
  const [quantity, setQuantity] = useState(r.lines[0]?.quantity || 1);
  const [place, setPlace] = useState<RepeatPlace>(r.address || {});
  const [stopping, setStopping] = useState(false);
  // Only rhythms every product in the delivery still offers (the server checks the same).
  const offers = r.lines.map((l) => repeatOfferOf(books.find((b) => b.id === l.id)));
  const choices = [...new Set([r.every, ...(offers[0]?.every || []).filter((e) => offers.every((o) => o?.every.includes(e)))])];
  const placeChanged = PLACE.some((f) => (place[f.key] || "") !== (r.address?.[f.key] || ""));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const body = {
      ...(every !== r.every ? { every } : {}), ...(day !== r.nextDay ? { day } : {}), ...(quantity !== r.lines[0]?.quantity ? { quantity } : {}), ...(placeChanged && !r.pickup ? { address: place } : {}),
    };
    if (Object.keys(body).length) onAct("repeatChange", body, nextOne); else onClose();
  };
  const tomorrow = plusDays(todayHere(), 1);
  return (
    <SidePanel design={design} titleId="fm-dlv-title" css={ORDER_PANEL_CSS} onClose={onClose} target="copy:Customer account|style:accounts" studioName="Change a delivery panel">
      <div className="fm-side-top">
        <h2 id="fm-dlv-title" tabIndex={-1} data-autofocus="">{copy("accountRepeatChangeTitle")}</h2>
        <button type="button" onClick={onClose} className="fm-acct-u">{copy("accountSignInClose")}</button>
      </div>
      <p className="fm-acct-soft">{titleOf(r)}</p>
      <form className="fm-ask" data-clarity-mask="true" onSubmit={submit}>
        <div className="fm-acct-form">
          <label className={r.lines.length === 1 ? "fm-acct-half" : undefined}>{copy("accountRepeatHowOften")}
            <span className="fm-ask-select"><select className="fm-track-input w-full" disabled={busy} value={every} onChange={(e) => setEvery(e.target.value)}>{choices.map((one) => <option key={one} value={one}>{everyWords(design, one)}</option>)}</select></span>
          </label>
          {r.lines.length === 1 && <label className="fm-acct-half">{copy("accountRepeatHowMany")}
            <input className="fm-track-input" type="number" inputMode="numeric" min={1} max={MAX_REPEAT_QUANTITY} step={1} required disabled={busy} value={quantity || ""} onChange={(e) => setQuantity(Number(e.target.value))} />
          </label>}
          <label>{copy("accountRepeatNextDay")}
            <input className="fm-track-input" type="date" min={tomorrow} max={plusDays(tomorrow, 365)} required disabled={busy} value={day} onChange={(e) => setDay(e.target.value)} />
          </label>
          {!r.pickup && PLACE.map((f) => (
            <label key={f.key} className={f.half ? "fm-acct-half" : undefined}>{getCopy(design, f.copy)}
              <input className="fm-track-input" autoComplete={f.fill} maxLength={120} disabled={busy} required={!f.optional} value={place[f.key] || ""} onChange={(e) => setPlace({ ...place, [f.key]: e.target.value })} />
            </label>
          ))}
        </div>
        {r.card && <p>{copy("accountRepeatPaysWith", { card: cardName(r) })}{" "}<button type="button" className="fm-acct-u" disabled={busy} onClick={() => onAct("repeatCard")}>{copy("accountRepeatNewCard")}</button></p>}
        {more && (stopping
          ? <AskInline question={copy("accountRepeatStopAsk")} yes={copy("accountRepeatStopYes")} no={copy("accountRepeatStopNo")} onNo={() => setStopping(false)} onYes={() => onAct("repeatStop", {}, () => copy("accountRepeatStopped"))} />
          : <div className="fm-acct-links">
            <button type="button" className="fm-acct-u" disabled={busy} onClick={() => onAct("repeatSkip", {}, nextOne)}>{copy("accountRepeatSkip", { date: dayWords(r.nextDay, false) })}</button>
            <button type="button" className="fm-acct-u" disabled={busy} onClick={() => onAct("repeatPause", {}, () => copy("accountRepeatPaused"))}>{copy("accountRepeatPause")}</button>
            <button type="button" className="fm-acct-u" disabled={busy} onClick={() => setStopping(true)}>{copy("accountRepeatStop")}</button>
          </div>)}
        <div className="fm-ask-send">
          {error && <p role="alert" className="fm-ask-bad">{error}</p>}
          <button type="submit" className="fm-track-btn" disabled={busy} aria-busy={busy}>{copy("accountRepeatSave")}</button>
        </div>
      </form>
    </SidePanel>
  );
}

