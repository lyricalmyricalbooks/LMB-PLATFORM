// One rule, taken apart: when, then what happens, each with its own box to fill in, and what it would have caught so far.
import { useMemo, useState, type ReactNode } from "react";
import { Mail } from "lucide-react";
import { RULE_LIMITS, cleanOwnerRules, type OwnerRules, type RuleId } from "../../../shared/ownerRules";
import { shopDayKey } from "../../lib/shopDay";
import { MONEY_SIGN, amountText } from "../moneySign";
import { productPhoto } from "../productPhoto";
import { Initials } from "../riso/board";
import { Dialog, PrimaryButton, SecondaryButton, Toggle } from "../riso/components";
import { RULE_LOOK } from "./ruleLook";
import { caughtBy, caughtTitle } from "./rulesView";
import { AmountInput } from "../riso/AmountInput";

const SHOWN = 3;
const day = (o: any) => new Date(`${shopDayKey(Date.parse(o.paidAt || o.createdAt))}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" });
const NOTES: Partial<Record<RuleId, string>> = {
  first: "The reminder waits on the order until you tick it off.",
  regular: "You'll find the group in Customers. It starts with orders from now on.",
  soldOut: "It comes back by itself when you add stock. While it's hidden, nobody can open its page or ask to hear when it's back.",
  late: "It comes in your 8 o'clock morning email, never as an extra one.",
  abroad: "The order says On hold until you press Take off hold.",
};

export function RuleWindow({ id, rules, seen, saving, onClose, onSave }: {
  id: RuleId; rules: OwnerRules; seen: { orders: any[]; books: any[] } | null; saving: boolean; onClose: () => void; onSave: (next: OwnerRules) => void;
}) {
  const { name, When, Do } = RULE_LOOK[id];
  const [draft, setDraft] = useState<Record<string, any>>({ ...rules[id] });
  const set = (key: string, value: unknown) => setDraft((d) => ({ ...d, [key]: value }));
  const next = useMemo(() => cleanOwnerRules({ ...rules, [id]: { ...draft, on: true } }), [rules, id, draft]);
  const caught = useMemo(() => (seen ? caughtBy(id, next, seen.orders, seen.books) : null), [id, next, seen]);
  const whole = (value: any, least: number, most: number) => /^\d+$/.test(String(value)) && Number(value) >= least && Number(value) <= most;
  const wrong = id === "big" && !(Number(draft.amount) > 0 && Number(draft.amount) <= RULE_LIMITS.amount) ? "Enter an amount above zero."
    : id === "regular" && !whole(draft.times, 2, RULE_LIMITS.times) ? `Enter a number from 2 to ${RULE_LIMITS.times}.`
    : id === "late" && !whole(draft.days, 1, RULE_LIMITS.days) ? `Enter a number from 1 to ${RULE_LIMITS.days}.`
    : ["mark", "todo", "group"].some((key) => key in draft && !String(draft[key]).trim()) ? "Fill in the empty box." : "";
  const box = (key: string, label: string, max: number) => (
    <input className="rl-box" aria-label={label} value={draft[key]} maxLength={max} size={Math.max(8, String(draft[key]).length)} onChange={(e) => set(key, e.target.value)} />
  );
  const number = (key: string, label: string, sign = "", after = "") => { const Typed = sign ? AmountInput : "input"; return (
    <label className="rl-box rl-num">{sign && <span aria-hidden="true">{sign}</span>}
      <Typed aria-label={label} inputMode={sign ? "decimal" : "numeric"} value={draft[key]} size={Math.max(1, String(draft[key]).length)} maxLength={10} onChange={(e) => set(key, e.target.value.replace(sign ? /[^\d.]/g : /\D/g, ""))} />
      {after && <span>{after}</span>}</label>
  ); };
  const line = (icon: ReactNode, words: ReactNode, does = false) => <div className="rl-line" data-does={does || undefined}><i aria-hidden="true">{icon}</i>{words}</div>;
  const parts: Record<RuleId, [ReactNode, ReactNode]> = {
    big: [<>When an order is over {number("amount", "Amount", MONEY_SIGN)}</>, <>mark it {box("mark", "What to mark it", RULE_LIMITS.mark)}</>],
    first: [<>When someone orders for the first time</>, <>remind me to {box("todo", "The reminder", RULE_LIMITS.todo)}</>],
    regular: [<>When someone has bought {number("times", "How many times", "", "times")}</>, <>put them in {box("group", "The group", RULE_LIMITS.group)}</>],
    soldOut: [<>When a product sells out</>, <>hide it until it's back</>],
    late: [<>When an order isn't sent after {number("days", "How many days", "", Number(draft.days) === 1 ? "day" : "days")}</>, <>email me</>],
    abroad: [<>When an order goes to another country</>, <>wait for me to check it</>],
  };
  const fixed = id === "soldOut" || id === "abroad", on = rules[id].on;
  const rest = caught ? Math.max(0, (id === "soldOut" ? caught.books : caught.orders).length - SHOWN) : 0;
  return (
    <Dialog open onClose={onClose} title={name} mark={null} description={fixed ? "How this one works." : "Change the parts in the boxes."}
      footer={fixed && on ? <PrimaryButton onClick={onClose}>Done</PrimaryButton>
        : <><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={!!wrong} busy={saving} onClick={() => onSave(next)}>{on ? "Save" : "Turn on"}</PrimaryButton></>}>
      <div className="rl-window">
        <div className="rl-lines">
          {line(<When size={22} />, parts[id][0])}
          {line(<Do size={22} />, parts[id][1], true)}
          {id === "big" && line(<Mail size={22} />, <>and email me <Toggle label="Email me about big orders" checked={draft.email} onChange={(v) => set("email", v)} /></>, true)}
          <p role={wrong ? "alert" : undefined} data-wrong={wrong || undefined}>{wrong || NOTES[id]}</p>
        </div>
        {caught && !wrong && (
          <section className="rl-caught">
            <h3>{caughtTitle(id, caught)}</h3>
            <ul>
              {caught.orders.slice(0, SHOWN).map((o) => <li key={o.id}><Initials name={o.customer?.name || "?"} size={40} /><div><strong>{o.customer?.name || "No name"}</strong><span>{o.orderId || o.id}, {day(o)}</span></div><b>{MONEY_SIGN}{amountText(Number(o.total) || 0)}</b></li>)}
              {caught.books.slice(0, SHOWN).map((b) => <li key={b.id}>{productPhoto(b) ? <img src={productPhoto(b)} alt="" /> : <Initials name={b.title || "?"} size={40} />}<div><strong>{b.title}</strong><span>{b.hiddenSoldOut ? "Hidden" : on ? "Sold out before this rule, so it stays" : "On your website"}</span></div></li>)}
            </ul>
            {rest > 0 && <p>and {rest} more</p>}
          </section>
        )}
      </div>
    </Dialog>
  );
}
