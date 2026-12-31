// What an app got lately, on its page: each order (or each day's new readers), whether it went, and Send again beside the
// ones that didn't. Order numbers only: the platform keeps nothing about what was bought or by whom.
import { Check, Clock3, CornerUpLeft, TriangleAlert, X } from "lucide-react";
import { SecondaryButton } from "../riso/components";
import type { AppConnection, SentAgain, SentLine } from "../appActivity";
import { ago } from "./states";

const isLeft = (line: SentLine) => line.state === "failed" || line.state === "waiting";
/** Orders this app hasn't got yet, however that came about. */
export const leftOver = (c: AppConnection | undefined) => (c?.failed ?? 0) + (c?.waiting ?? 0);

/** What went, in the words of the thing that happened: "Sent", "Refund sent". */
const WENT: Record<string, string> = { "orders/shipped": "Parcel news sent", "orders/refunded": "Refund sent" };
const orders = (n: number) => `${n} ${n === 1 ? "order" : "orders"}`;

/** One line in plain words: what it is, and what became of it. */
export function sentWords(line: SentLine): { title: string; note: string } {
  const when = ago(line.at);
  if (line.readers) return { title: `${line.readers.toLocaleString()} new ${line.readers === 1 ? "reader" : "readers"}`, note: `Sent ${when}` };
  const title = `Order ${line.number ?? line.orderId ?? ""}`.trim();
  if (line.state === "failed") return { title, note: line.words || "It didn't go." };
  if (line.state === "waiting") return { title, note: "Waiting to be tried again, by itself" };
  if (line.state === "untracked") return { title, note: line.words || "It got there, but no tracking came back." };
  if (line.state === "tracked") return { title, note: `Tracking came back ${when}` };
  return { title, note: `${WENT[line.topic ?? ""] ?? "Sent"} ${when}` };
}

/** What sending again came to, for the message at the bottom of the screen. */
export function againWords(said: SentAgain, name: string): { ok: boolean; words: string } {
  const parts = [
    said.sent ? `${orders(said.sent)} sent to ${name}.` : "",
    said.waiting ? `${said.sent ? said.waiting : orders(said.waiting)} ${said.waiting === 1 ? "goes" : "go"} by ${said.waiting === 1 ? "itself" : "themselves"} in a few minutes.` : "",
    said.failed ? `${said.sent || said.waiting ? said.failed : orders(said.failed)} still didn't go. The reason is beside ${said.failed === 1 ? "it" : "each one"}.` : "",
    said.gone && !said.sent && !said.waiting && !said.failed ? "There was nothing left to send." : "",
  ].filter(Boolean);
  return { ok: !said.failed, words: parts.join(" ") };
}

const MARK = { sent: { icon: Check, label: "Sent" }, tracked: { icon: CornerUpLeft, label: "Tracking" }, waiting: { icon: Clock3, label: "Waiting" }, failed: { icon: X, label: "Didn't go" }, untracked: { icon: TriangleAlert, label: "No tracking" } };

export function SentList({ connection, busy, onAgain }: {
  connection: AppConnection;
  /** The line being sent now, "all", or "". */
  busy: string;
  /** Missing while the app itself is broken: nothing would get through. */
  onAgain?: (key: string) => void;
}) {
  const lines = connection.recent ?? [];
  if (!lines.length) return null;
  // The ones that didn't go come first: they're the ones to act on.
  const ordered = [...lines.filter((l) => l.state === "failed"), ...lines.filter((l) => l.state === "waiting"), ...lines.filter((l) => !isLeft(l))];
  const more = leftOver(connection) - lines.filter(isLeft).length;
  return (
    <section className="ap-tile-card ap-sent" aria-label="What it got lately">
      <h2>What it got lately</h2>
      <ul>
        {ordered.map((line) => {
          const { icon: Icon, label } = MARK[line.state];
          const { title, note } = sentWords(line);
          return (
            <li key={line.key} data-state={line.state}>
              <span className="ap-sent-mark" role="img" aria-label={label}><Icon size={16} aria-hidden /></span>
              <div className="ap-row-main">
                <p className="ap-name">{line.orderId ? <a href={`#orders/${encodeURIComponent(line.orderId)}`}>{title}</a> : title}</p>
                <p className="ap-line">{note}</p>
              </div>
              {line.state === "failed" && onAgain && <SecondaryButton size="sm" busy={busy === line.key} disabled={!!busy} aria-label={`Send ${title} again`} onClick={() => onAgain(line.key)}>Send again</SecondaryButton>}
            </li>
          );
        })}
      </ul>
      {more > 0 && <p className="ap-line">And {more} more still to go.</p>}
    </section>
  );
}
