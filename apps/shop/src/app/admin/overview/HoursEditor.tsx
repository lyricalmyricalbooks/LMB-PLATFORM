import { useState } from "react";
import { TextField } from "../riso/components";
import { dayName, firstWindow, WEEK, weekOf, type DayWindows } from "./openerHours";

/** The days open, and one pair of times for all of them. */
export function HoursEditor({ hours, french, t, disabled, onChange }: {
  hours: DayWindows[]; french: boolean; t: (en: string, fr: string) => string; disabled?: boolean; onChange: (hours: DayWindows[]) => void;
}) {
  const [days, setDays] = useState<number[]>(() => WEEK.filter((d) => hours[d]?.length));
  const [times, setTimes] = useState(() => firstWindow(hours));
  const put = (d: number[], w: { start: string; end: string }) => { setDays(d); setTimes(w); onChange(weekOf(d, w.start, w.end)); };
  const locale = french ? "fr-CA" : "en-CA";
  return (
    <div className="rp-stage-hours">
      <div className="rp-stage-days" role="group" aria-label={t("Days you are open", "Jours d’ouverture")}>
        {WEEK.map((d) => (
          <button key={d} type="button" className="rp-stage-pill" aria-pressed={days.includes(d)} aria-label={dayName(d, locale)} disabled={disabled}
            onClick={() => put(days.includes(d) ? days.filter((x) => x !== d) : [...days, d], times)}>{dayName(d, locale, "short").replace(".", "")}</button>
        ))}
      </div>
      <div className="rp-stage-cols" data-keep="">
        <TextField label={t("Opens", "Ouverture")} type="time" value={times.start} disabled={disabled} onChange={(e) => put(days, { ...times, start: e.target.value })} />
        <TextField label={t("Closes", "Fermeture")} type="time" value={times.end} disabled={disabled} onChange={(e) => put(days, { ...times, end: e.target.value })} />
      </div>
    </div>
  );
}
