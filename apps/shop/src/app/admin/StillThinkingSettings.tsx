import { useId } from "react";

export type StillThinkingTimes = { delayHours?: number; everyDays?: number };

const DELAYS = [{ value: 3, label: "3 hours" }, { value: 24, label: "1 day" }, { value: 72, label: "3 days" }];
const GAPS = [{ value: 7, label: "Once a week" }, { value: 30, label: "Once a month" }];

function Choice({ label, options, value, onChange }: {
  label: string; options: { value: number; label: string }[]; value: number; onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <fieldset className="es-choice">
      <legend>{label}</legend>
      <div className="es-choice-row">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={id} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Settings › Emails › Cart › Still thinking: when it goes, and who it goes to (functions/stillThinking.js keeps these rules). */
export function StillThinkingSettings({ value, onChange, needsAddress }: {
  value: StillThinkingTimes; onChange: (patch: StillThinkingTimes) => void;
  /** No postal address saved yet: the server sends nothing until there is one. */
  needsAddress: boolean;
}) {
  return (
    <div className="es-still">
      <div className="es-still-times">
        <Choice label="Send it after" options={DELAYS} value={DELAYS.some((d) => d.value === value.delayHours) ? value.delayHours! : 24} onChange={(delayHours) => onChange({ delayHours })} />
        <Choice label="Each person gets it at most" options={GAPS} value={value.everyDays === 30 ? 30 : 7} onChange={(everyDays) => onChange({ everyDays })} />
      </div>
      {needsAddress && (
        <p className="es-note" data-tone="warn" role="status">
          Marketing emails must show your postal address, so this one waits until you <a href="#settings/general/details">add your address</a>.
        </p>
      )}
      <div className="es-still-who">
        <p><strong>Who gets it.</strong> Newsletter subscribers who looked at a product and left. They must be signed in, or have joined your list on that device.</p>
        <p><strong>It stays quiet</strong> if they bought it, left it in their cart, or it sold out. Nobody hears about the same product twice.</p>
      </div>
    </div>
  );
}
