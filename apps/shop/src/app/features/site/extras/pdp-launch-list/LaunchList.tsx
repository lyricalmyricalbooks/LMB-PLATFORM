import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { earlyAccessOf, earlyAccessOpen, launchCountdown, launchTimeOf } from "../../../../../shared/launchDay";
import { restoredUser } from "../../../../../lib/authSession";
import { inEditorPreview } from "../../../../lib/trackingGuard";
import { openSignIn, SIGNED_IN_EVENT } from "../../account/openSignIn";
import { isValidAlertEmail } from "../../BackInStockForm";
import { joinList, leaveList, saveToCalendar, useOnList } from "../../launchList";
import { launchMoment } from "../../launchMoment";
import { getCopy } from "../../storeCopy";
import { regionProps } from "../../storefrontRegions";

/** The clock, once the page is on screen: null in the first HTML, so it reads the same for everyone. Every second. */
export function useNow(on = true): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!on) return undefined;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [on]);
  return now;
}
/** The date and the time, each kept on one line. */
const moment = (at: number, now: number | null, near = false) => {
  const { day, time } = launchMoment(at, { lang: pageLang(), now: now ?? 0, near });
  return { day: day.replace(/ (\d+)$/, "\u00a0$1"), time: time.replace(/ /g, "\u00a0") };
};
const pageLang = () => (typeof document === "undefined" ? "en" : document.documentElement.lang || "en");

/** "Out Friday, January 15 at 10 am"; `soon` (such as "Coming soon") while there is no launch time. */
export function launchHeading(design: any, book: any, now: number | null, soon: string): string {
  const at = launchTimeOf(book);
  return at === null ? soon : getCopy(design, "pdpListOut", moment(at, now, true));
}

/** 22 days, 4 hours, 31 minutes. Hours, minutes and seconds on the last day. */
export function TimeLeft({ design, book, now }: { design: any; book: any; now: number | null }) {
  const left = now === null ? { days: 1, hours: 0, minutes: 0, seconds: 0 } : launchCountdown(book, now);
  if (!left || launchTimeOf(book) === null) return null;
  const parts: [number, string][] = left.days > 0
    ? [[left.days, "pdpListDays"], [left.hours, "pdpListHours"], [left.minutes, "pdpListMinutes"]]
    : [[left.hours, "pdpListHours"], [left.minutes, "pdpListMinutes"], [left.seconds, "pdpListSeconds"]];
  return (
    <div role="timer" aria-live="off" className="fm-pdp-launch-countdown fm-list-left" data-countdown="on" style={now === null ? { visibility: "hidden" } : undefined}>
      {parts.map(([n, key]) => <div key={key}><b>{n}</b><span>{getCopy(design, key)}</span></div>)}
    </div>
  );
}

export type ListButton = { className?: string; style?: CSSProperties; radius?: string | number };

/**
 * Everything someone sees before a launch: when it's out, the time left and Join the list; "You're on the list"; or, while
 * early access is open to others, when it opens to everyone. `bare`: the page part draws its own heading and time left, and its
 * `intro` (the owner's line) shows only to someone who can still join.
 */
export default function LaunchList({ design, look, book, soon = "", button = {}, bare = false, intro, onArrive }: {
  design: any; look?: any; book: any; soon?: string; button?: ListButton; bare?: boolean; intro?: ReactNode; onArrive?: () => void;
}) {
  const now = useNow();
  const [on, setOn] = useOnList(book.id);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"" | "busy" | "bad" | "failed" | "left" | "stuck">("");
  const [notYou, setNotYou] = useState(false);
  const shown = useRef<HTMLDivElement>(null);
  const at = launchTimeOf(book), arrived = now !== null && at !== null && at <= now;
  useEffect(() => { if (arrived) onArrive?.(); }, [arrived]);
  // Signed in from here: let in, the page becomes Add to bag by itself; not let in, say so.
  useEffect(() => {
    let timer = 0;
    const after = () => { timer = window.setTimeout(() => setNotYou(true), 2500); };
    window.addEventListener(SIGNED_IN_EVENT, after);
    return () => { window.removeEventListener(SIGNED_IN_EVENT, after); window.clearTimeout(timer); };
  }, []);

  const t = (key: string, vars?: Record<string, string>) => getCopy(design, key, vars).trim();
  const sample = inEditorPreview() ? (window as any).__studioLaunchView : "";
  const waiting = now !== null && at !== null && (sample === "wait" || earlyAccessOpen(book, now));
  const join = async (e: FormEvent) => {
    e.preventDefault();
    if (state === "busy") return;
    if (!isValidAlertEmail(email)) { setState("bad"); return; }
    setState("busy");
    try {
      setOn(await joinList(book, email));
      setState(""); setEmail("");
      // The email box that had the cursor is gone: read the answer out instead.
      window.setTimeout(() => shown.current?.focus({ preventScroll: true }), 0);
    } catch { setState("failed"); }
  };
  const leave = async () => {
    if (!on || state === "busy") return;
    setState("busy");
    try { await leaveList(book.id, on); setOn(null); setState("left"); } catch { setState("stuck"); }
  };
  const openEarly = async () => {
    if (await restoredUser().catch(() => null)) setNotYou(true); else openSignIn();
  };

  const target = bare ? {} : regionProps("productLaunchList");
  if (on) {
    const who = on.email || t("pdpListYou");
    const line = at === null ? t("pdpListOnSoon", { email: who }) : t("pdpListOnWhen", { email: who, ...moment(at, now) });
    return (
      <div {...target} className="fm-list">
        <div ref={shown} tabIndex={-1} role="status" className="fm-list-on" style={{ background: look?.pdpListBg || undefined, color: look?.pdpListText || undefined }}>
          <p className="fm-list-h">{t("pdpListOn")}</p>
          <p className="fm-list-p">{line}</p>
        </div>
        <p className="fm-list-links">
          {at !== null && t("pdpListCalendar") && <button type="button" onClick={() => saveToCalendar(book)}>{t("pdpListCalendar")}</button>}
          {(on.key || sample) && <button type="button" onClick={leave} disabled={state === "busy"}>{t("pdpListLeave")}</button>}
        </p>
        {state === "stuck" && <p role="alert" className="fm-list-s">{t("pdpListLeaveError")}</p>}
      </div>
    );
  }

  const when = at === null ? null : moment(at, now, true);
  const kept = earlyAccessOf(book)?.keep || (sample === "wait" ? 20 : 0);
  const round = parseFloat(String(button.radius ?? 0)) > 2;
  const problem = state === "bad" ? t("alertError") : state === "failed" ? t("alertSaveError") : "";
  return (
    <div {...target} className="fm-list">
      {waiting && when ? (
        <>
          <p className="fm-list-h">{t("pdpWaitOpens", when)}</p>
          <p className="fm-list-p">{kept ? t("pdpWaitKept", { count: String(kept), day: when.day }) : t("pdpWaitLine")}</p>
        </>
      ) : !bare && (
        <>
          <p className="fm-list-h">{launchHeading(design, book, now, soon)}</p>
          {look?.showPdpLaunchCountdown !== false && <TimeLeft design={design} book={book} now={now} />}
        </>
      )}
      {!waiting && intro}
      <form onSubmit={join} noValidate className="fm-list-form" data-round={round || undefined}>
        <input type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); if (problem) setState(""); }}
          placeholder={t("pdpListEmail")} aria-label={t("pdpListEmail")} aria-invalid={state === "bad" || undefined} style={{ borderRadius: button.radius }} />
        <button type="submit" disabled={state === "busy"} className={button.className} style={button.style}>{state === "busy" ? t("alertSending") : t("pdpListButton")}</button>
      </form>
      {problem && <p role="alert" className="fm-list-s">{problem}</p>}
      {state === "left" && <p role="status" className="fm-list-s">{t("pdpListLeft")}</p>}
      {!problem && state !== "left" && (waiting ? (
        <p className="fm-list-s" role={notYou ? "status" : undefined}>
          {notYou ? t("pdpWaitNotYou") : <>{t("pdpWaitAsk")} <button type="button" className="fm-list-u" onClick={openEarly}>{t("pdpWaitOpen")}</button></>}
        </p>
      ) : t("pdpListNote") && <p className="fm-list-s">{t("pdpListNote")}</p>)}
    </div>
  );
}
