import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { HelperOpen } from "../shopHelper";
import { afterFinish, canUndo, FINISHERS, type FinishCheck } from "./finish";
import { finishIt, finishLater, finishUndo } from "./chat";
import { handOver } from "./handOver";
import { workPage } from "./pageWork";
import { Bones, CantUndo, Lead, OrderTop, Shown, Tiles, type Row, type Tone } from "./tiles";

// Something only the owner may do, on one card: what will happen, and the button that does it. Without a `finish`, or
// when it can't be done from here, the button opens the page instead, filled in.

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "That couldn't be checked just now.");

/** Stock is sky, money mint, people lilac: what a card that only shows something is about. */
const toneOf = (tab = ""): Tone => (/expenses|taxcenter|books|artists|bkreports|invoices|payouts|settings\/taxes/.test(tab) ? "mint" : /customers|messages|bookings|members|consignment/.test(tab) ? "lilac" : "sky");

/** `at`: which of the message's cards this is; -1 is the answer itself, else its place under "Then you finish these". */
export function OpenCard({ id, at, open, onOpenTab }: { id: number; at: number; open: HelperOpen; onOpenTab: (tab: string) => void }) {
  const finish = open.finish && FINISHERS[open.finish.run] ? open.finish : undefined;
  const status = finish?.status;
  const waits = !!finish && !status && !finish.needsOwner;
  const [check, setCheck] = useState<FinishCheck | null>(null);
  const [tries, setTries] = useState(0);
  const [unread, setUnread] = useState("");
  // Read as it is now each time the card is shown: an hour later the order may have been refunded on its own page.
  const key = finish?.id;
  useEffect(() => {
    if (!waits) return;
    let current = true;
    setUnread(""); setCheck(null);
    FINISHERS[finish!.run].check(finish!.args).then((c) => { if (current) setCheck(c); }, (e) => { if (current) setUnread(messageOf(e)); });
    return () => { current = false; };
  }, [key, waits, tries]); // eslint-disable-line react-hooks/exhaustive-deps -- a card's own args never change

  // The card grows once it has been checked: the newest one keeps its buttons in sight.
  const acts = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = acts.current?.closest<HTMLElement>(".hp-scroll"), card = acts.current?.parentElement;
    if (!check || !box || !card || [...box.querySelectorAll(".hp-card")].at(-1) !== card) return;
    // Something only shown is read from the question down.
    const asked = [...box.querySelectorAll('.hp-msg[data-from="you"]')].at(-1);
    if ("yes" in check && !check.yes && asked) { box.scrollTop += asked.getBoundingClientRect().top - box.getBoundingClientRect().top - 12; return; }
    const below = card.getBoundingClientRect().bottom + 12 - box.getBoundingClientRect().bottom;
    if (below > 0) box.scrollTop += below;
  }, [check]);

  const openIt = () => { for (const [page, filled] of Object.entries(open.prefill || {})) handOver(page, filled); onOpenTab(open.tab!); if (open.work) void workPage(open.work); };
  const ready = check && !check.stop ? (check as Extract<FinishCheck, { yes: string }>) : null;
  const busy = finish?.busy;
  const refund = !!finish && /^refund/.test(finish.run), final = refund || !!finish?.run.startsWith("delete");
  const rows: Row[] = [...(open.rows || []), ...(waits && ready ? ready.rows : [])];
  // What the title says already isn't said again under it.
  const all = [...new Map(rows.map((r) => [r[0], r])).values()].filter(([l, v]) => !(/^(To delete|Order)$/.test(l) && open.title.includes(v))), of = (label: string) => all.find(([l]) => l === label)?.[1];
  const problem = status === "failed" || status === "unsure", live = !status || problem;
  /** Asked only to see something: there is nothing to say yes to. */
  const shows = !!finish && /^show/.test(finish.run);
  const showsOnly = waits && !!ready && !ready.yes;
  // Money going back: the amount is the answer, and why it goes back is said with it instead of in rows.
  const gives = refund && live ? /^Refund (\S*\d\S*)$/.exec(ready?.yes || "")?.[1] : undefined;
  const shown = gives ? all.filter(([l]) => !["Give back", "Reason", "Paid"].includes(l)) : all;
  const why = gives ? [of("Give back") === "Everything" ? "Everything they paid" : of("Paid") ? `Of the ${of("Paid")} they paid` : "", of("Reason")].filter(Boolean).join(". ") : undefined;
  const openButton = (kind: "primary" | "secondary") => <button type="button" className={`rp-btn rp-btn-${kind} rp-btn-sm`} disabled={!!busy} onClick={openIt}>{open.button || "Open it"}</button>;
  return (
    <div className="hp-card" data-status={status === "done" ? "done" : undefined} data-strip={status === "done" ? "done" : undefined}>
      {showsOnly && ready?.order ? <OrderTop title={open.title} order={ready.order} rows={shown.filter(([l]) => l !== "Where it stands")} onOpen={onOpenTab} /> : showsOnly ? <Shown tone={toneOf(open.tab)} title={open.title} rows={shown} onOpen={onOpenTab} />
        : <Lead tone={!live ? (status === "done" ? "mint" : "plain") : final ? "alert" : finish && !shows ? "apricot" : toneOf(open.tab)} done={status === "done"} kicker={waits && !gives && !shows ? "Needs your yes" : undefined} figure={gives} note={why} title={`${status === "undone" ? "Put back: " : ""}${open.title}`}>
            {finish?.said && !problem && <p className="hp-said" role="status">{finish.said}</p>}
            {status === "dismissed" && <span className="rp-hint">Nothing changed.</span>}
          </Lead>}
      {live && !showsOnly && !!shown.length && <Tiles rows={shown} />}
      {live && refund && <CantUndo />}
      {waits && !check && !unread && (shows ? <><p className="rp-sr-only" role="status">Reading your records</p><Bones /></> : <p className="rp-hint" role="status">Checking it as it is now…</p>)}
      {waits && check?.stop && <p className="hp-check">{check.stop}</p>}
      {unread && waits && <p className="hp-error" role="alert">{unread} <button type="button" className="rp-link" onClick={() => setTries((n) => n + 1)}>Try again</button></p>}
      {finish?.said && problem && <p className="hp-error" role={status === "failed" ? "alert" : "status"}>{finish.said}</p>}
      <div className="hp-acts" ref={acts}>
        {!finish && <>{openButton("primary")}{open.hint && <span className="rp-hint">{open.hint}</span>}</>}
        {finish?.needsOwner && !status && <>{openButton("secondary")}<span className="rp-hint">Only the owner can say yes to this.</span></>}
        {waits && ready?.yes && <button type="button" className="rp-btn rp-btn-primary rp-btn-sm hp-yes" disabled={!!busy} onClick={() => { void finishIt(id, at, ready).then(() => afterFinish(finish!.run)); }}>{busy === "run" ? FINISHERS[finish!.run].busy : ready.yes}</button>}
        {waits && (check || unread) && openButton(ready ? "secondary" : "primary")}
        {waits && ready?.yes && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} onClick={() => finishLater(id, at)}>Not now</button>}
        {(status === "failed" || status === "unsure") && openButton("primary")}
        {status === "done" && canUndo(finish!) && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} onClick={() => void finishUndo(id, at)}>{busy === "undo" ? "Undoing…" : "Undo"}</button>}
      </div>
    </div>
  );
}
