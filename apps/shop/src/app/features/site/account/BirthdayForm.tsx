// The customer's birthday on Your details, shown only while the shop sends a birthday treat (functions/customerAccount.js
// `accountBirthday`). A day and a month, never a year; both boxes empty takes it off again.
import { type FormEvent, useState } from "react";
import toast from "react-hot-toast";
import { daysInMonth, monthNames, twoDigits } from "../birthdayChoices";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import { saveBirthday } from "./accountHome";
import type { Copy } from "./accountRules";

export function BirthdayForm({ design, day: kept, offer, onSaved }: { design: any; day: string; offer: string; onSaved: (day: string) => void }) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const [month, setMonth] = useState(kept.slice(0, 2));
  const [day, setDay] = useState(kept.slice(3));
  const [busy, setBusy] = useState(false);
  const next = month && day ? `${month}-${day}` : "";
  const half = Boolean(month) !== Boolean(day);
  const pickMonth = (value: string) => { setMonth(value); if (Number(day) > daysInMonth(value)) setDay(""); };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || half) return;
    setBusy(true);
    const saved = await saveBirthday(next);
    setBusy(false);
    if (saved === null) { toast.error(copy("accountNameError")); return; }
    onSaved(saved);
    toast.success(copy("accountNameSaved"));
  };
  return (
    <section {...regionProps("accountBirthday")} className="fm-acct-sec fm-acct-part" aria-labelledby="fm-acct-birthday">
      <h2 id="fm-acct-birthday" className="fm-acct-h2">{copy("accountBirthday")}</h2>
      <p id="fm-acct-birthday-hint" className="fm-acct-soft">{copy("accountBirthdayText", { offer })}</p>
      <form onSubmit={save} className="fm-acct-form" aria-describedby="fm-acct-birthday-hint" data-clarity-mask="true">
        <label className="fm-acct-half">{copy("accountBirthdayMonth")}
          <select className="fm-track-input" autoComplete="bday-month" value={month} onChange={(e) => pickMonth(e.target.value)}>
            <option value="" />
            {monthNames().map((name, i) => <option key={name} value={twoDigits(i + 1)}>{name}</option>)}
          </select>
        </label>
        <label className="fm-acct-half">{copy("accountBirthdayDay")}
          <select className="fm-track-input" autoComplete="bday-day" value={day} onChange={(e) => setDay(e.target.value)}>
            <option value="" />
            {Array.from({ length: daysInMonth(month) }, (_, i) => <option key={i} value={twoDigits(i + 1)}>{i + 1}</option>)}
          </select>
        </label>
        <div className="fm-acct-acts"><button type="submit" className="fm-track-btn" disabled={busy || half || next === kept} aria-busy={busy}>{copy("accountNameSave")}</button></div>
      </form>
    </section>
  );
}
