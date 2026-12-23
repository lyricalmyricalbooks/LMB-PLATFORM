export type StillThinkingTimes = { delayHours?: number; everyDays?: number };

const DELAYS = [{ value: 3, label: "3 hours" }, { value: 24, label: "1 day" }, { value: 72, label: "3 days" }];
const GAPS = [{ value: 7, label: "once a week" }, { value: 30, label: "once a month" }];

function Pick({ label, options, value, onChange }: {
  label: string; options: { value: number; label: string }[]; value: number; onChange: (value: number) => void;
}) {
  return (
    <select className="es-pick" aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

/** Settings › Emails › Still thinking: when it goes, as one sentence, and who gets it (functions/stillThinking.js keeps these rules). */
export function StillThinkingSettings({ value, onChange }: { value: StillThinkingTimes; onChange: (patch: StillThinkingTimes) => void }) {
  return (
    <>
      <p className="es-sentence">
        Goes <Pick label="How long after they look" options={DELAYS} value={DELAYS.some((d) => d.value === value.delayHours) ? value.delayHours! : 24} onChange={(delayHours) => onChange({ delayHours })} /> after
        someone looks at something and leaves. Each person gets it <Pick label="How often one person can get it" options={GAPS} value={value.everyDays === 30 ? 30 : 7} onChange={(everyDays) => onChange({ everyDays })} /> at most.
      </p>
      <p className="es-who">Only newsletter subscribers get it, if they're signed in or joined your list on that device. Nobody gets it if they bought the item, left it in their cart, or it sold out.</p>
    </>
  );
}
