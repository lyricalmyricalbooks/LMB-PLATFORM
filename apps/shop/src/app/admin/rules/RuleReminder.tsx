// "Add a card": the reminder a rule left on an order (functions/ruleDesk.js), above Pack and ship until it is ticked off.
import { useState } from "react";
import toast from "react-hot-toast";
import { Check, StickyNote } from "lucide-react";
import { SecondaryButton } from "../riso/components";
import { friendlyError } from "../settingsLayout";
import { rulesApi } from "./rulesApi";
import "./rules.css";

export function RuleReminder({ order, onChanged }: { order: any; onChanged: () => void }) {
  const todo = order.operations?.todo;
  const [busy, setBusy] = useState(false);
  if (!todo?.text || todo.doneAt || ["cancelled", "refunded"].includes(order.fulfillmentStatus)) return null;
  const done = async () => {
    setBusy(true);
    try { await rulesApi.remind(order.id, true); onChanged(); }
    catch (error) { toast.error(friendlyError(error, "tick it off")); }
    finally { setBusy(false); }
  };
  return (
    <section className="rl-todo" aria-label="Reminder">
      <i aria-hidden="true"><StickyNote size={24} strokeWidth={1.8} /></i>
      <div><h2>{todo.text}</h2><p>It's their first order.</p></div>
      <SecondaryButton busy={busy} onClick={() => void done()}><Check size={18} aria-hidden="true" /> Done</SecondaryButton>
    </section>
  );
}
