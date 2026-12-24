// The order page after a change: waiting for the difference, or a change that stopped halfway. Gone once it is settled.
import "./change.css";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { adminApi } from "../api";
import { linkState } from "../paymentLinks";
import { Photo } from "../riso/board";
import { ConfirmDialog, PrimaryButton, SecondaryButton } from "../riso/components";
import { changeApi, ChangeRefused } from "./changeApi";
import { changeSentence, firstName, photoOf, sum } from "./changeView";

const when = (at: string) => {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "Changed";
  return d.toDateString() === new Date().toDateString() ? "Changed today" : `Changed on ${d.toLocaleDateString(undefined, { month: "long", day: "numeric" })}`;
};

export function ChangeNote({ order, books, onChanged, onOpen }: { order: any; books: Record<string, any>; onChanged: () => void; onOpen?: (id: string) => void }) {
  const change = (order.changes || []).find((c: any) => c?.state === "working") || (order.changes || []).filter((c: any) => c?.settle === "link" && c.netMinor > 0 && c.addedOrderId).at(-1);
  const addedId = change?.addedOrderId || "";
  const [added, setAdded] = useState<any>(undefined);
  const [busy, setBusy] = useState("");
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    setAdded(undefined);
    if (!addedId) { setAdded(null); return; }
    let alive = true;
    adminApi.getOrderById(addedId).then((o: any) => { if (alive) setAdded(o || null); }, () => { if (alive) setAdded(null); });
    return () => { alive = false; };
  }, [addedId, order.updatedAt]);
  if (!change || added === undefined) return null;
  const stuck = change.state === "working";
  const link = added ? linkState(added) : null;
  if (!stuck && (!link || link === "paid")) return null;

  const name = firstName(order), back = (change.offMinor || 0) + (change.takeOffMinor || 0);
  const run = async (what: string, act: () => Promise<unknown>, done: string) => {
    setBusy(what);
    try { await act(); toast.success(done); onChanged(); }
    catch (err: any) { toast.error(err instanceof ChangeRefused || what === "send" ? err?.message || "That didn't work. Try again." : "That didn't work. Check your connection and try again."); if (what !== "send") onChanged(); }
    finally { setBusy(""); setAsking(false); }
  };
  const callOff = <SecondaryButton disabled={!!busy} onClick={() => setAsking(true)}>{back ? "Give the money back" : "Call it off"}</SecondaryButton>;
  const open = link === "open";
  return (
    <section className="co-note" data-tone={stuck || !open ? "apricot" : "sky"} aria-label="Changed order">
      <span className="co-note-pics" aria-hidden="true">{(added?.items || []).slice(0, 2).map((i: any, n: number) => <Photo key={n} src={i.photoUrl || photoOf(books[i.id])} name={i.title} />)}</span>
      <div>
        <h2>{stuck ? "This change isn't finished" : open ? `${when(change.at)}, waiting for ${sum(change.netMinor)}` : `${name} didn't pay the ${sum(change.netMinor)}`}</h2>
        <p>{stuck ? "It stopped partway. Finishing picks up where it left off, and nothing is charged or refunded twice."
          : `${changeSentence(order, change, added?.items)} ${open ? `${name} has the link. You can pack now or wait.` : link === "cancelled" ? "That part was cancelled." : "The link has run out."}`}</p>
      </div>
      <div className="co-note-acts">
        {stuck ? <><PrimaryButton disabled={!!busy} onClick={() => run("finish", () => changeApi.finish(order.id), "Order changed")}>{busy === "finish" ? "Finishing…" : "Finish it"}</PrimaryButton>{change.on?.length > 0 && callOff}</>
          : open ? <SecondaryButton disabled={!!busy} onClick={() => run("send", () => adminApi.sendPaymentLink(addedId), `Sent to ${name}`)}>{busy === "send" ? "Sending…" : "Send it again"}</SecondaryButton>
            : callOff}
        {!stuck && open && onOpen && <button type="button" className="co-link" onClick={() => onOpen(addedId)}>See what was added</button>}
      </div>
      <ConfirmDialog open={asking} onCancel={() => setAsking(false)} tone="plain" title={back ? `Give ${name} back ${sum(back)}?` : "Call this off?"}
        message={back ? "What was being added is dropped. The money for what came off goes back the way they paid." : "What was being added is dropped, and nothing is charged."}
        confirmLabel={back ? `Give back ${sum(back)}` : "Call it off"} onConfirm={() => run("off", () => changeApi.callOff(order.id, change.id), back ? "The money is on its way back" : "Called off")} />
    </section>
  );
}
