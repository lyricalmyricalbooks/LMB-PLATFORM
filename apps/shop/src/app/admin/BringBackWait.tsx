import { HELLO_WAITS, MISSED_WAITS, pickLabel } from "./emailMoments";

export type BringBackTimes = { delayDays?: number; afterDays?: number };

/** One wait, as a pick inside a sentence. */
export function WaitPick({ id, value, onChange }: { id: "first_hello" | "missed_you"; value: BringBackTimes; onChange: (patch: BringBackTimes) => void }) {
  const hello = id === "first_hello";
  const options = hello ? HELLO_WAITS : MISSED_WAITS;
  const label = pickLabel(options, hello ? value.delayDays : value.afterDays, hello ? 2 : 90);
  return (
    <select className="es-pick" aria-label={hello ? "How long after the first order" : "How long without an order"} value={options.find((o) => o.label === label)!.value}
      onChange={(e) => onChange(hello ? { delayDays: Number(e.target.value) } : { afterDays: Number(e.target.value) })}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

/** Settings › Emails: when one of the two emails that bring people back goes, and who gets it (functions/bringBack.js keeps these rules). */
export function BringBackWait({ id, value, onChange }: { id: "first_hello" | "missed_you"; value: BringBackTimes; onChange: (patch: BringBackTimes) => void }) {
  const pick = <WaitPick id={id} value={value} onChange={onChange} />;
  return (
    <>
      <p className="es-sentence">{id === "first_hello" ? <>Goes {pick} after someone's first order.</> : <>Goes once, after {pick} without an order.</>}</p>
      <p className="es-who">{id === "first_hello" ? "Only people who said yes to email get it, and not if they've already bought again." : "Only people who said yes to email get it, and never twice."}</p>
    </>
  );
}
