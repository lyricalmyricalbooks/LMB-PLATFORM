import { useEffect, useRef, useState, type ChangeEvent, type InputHTMLAttributes, type Ref } from "react";
import { settleCommas } from "../typedAmount";

type AmountProps = Omit<InputHTMLAttributes<HTMLInputElement>, "defaultValue"> & {
  ref?: Ref<HTMLInputElement>;
  /** An exchange rate: "1,3625" is never thousands. (A box that stops at 100, like a percentage, knows by itself.) */
  rate?: boolean;
};
/** A click in a box that only holds a zero selects it, so typing 45 gives 45 and not 045. (Tab already selects.) */
export function pickZero(el: HTMLInputElement) {
  if (!el.readOnly && /^0([.,]0*)?$/.test(el.value.trim())) el.select();
}
const NUMBER = /^-?(\d+(\.\d+)?|\.\d+)$/;

/** What was typed as a plain number ("12,50" → "12.50", "$1,250" → "1250", "12." → "12"), or null when it isn't one. */
export function plainNumber(typed: string, commaIsPoint = false): string | null {
  const bare = typed.replace(/[$€£%\s\u00a0\u202f]/g, "");
  const s = (commaIsPoint && /^-?\d*,\d*$/.test(bare) ? bare.replace(",", ".") : settleCommas(bare)).replace(/\.$/, "");
  return NUMBER.test(s) ? s : null;
}

/**
 * A box for money or any number with decimals. The page always hears a plain number, whichever way it was typed; a
 * browser's own number box drops the comma of "12,50" as it's typed and hands over 1250. While the owner types, the box
 * shows their own characters. With `type="number"` anything that isn't a number is heard as empty and `min`, `max` and
 * `step` still hold, as the browser's box did; without it the page hears it as typed and shows its own message.
 */
export function AmountInput({ type, value, onChange, onBlur, onClick, min, max, step, rate = false, ref, ...rest }: AmountProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const own = useRef<HTMLInputElement | null>(null);
  const strict = type === "number", commaIsPoint = rate || (max !== undefined && Number(max) <= 100);
  const heard = (typed: string) => plainNumber(typed, commaIsPoint) ?? (strict ? "" : typed);
  const given = String(value ?? "");
  // The owner's own characters stay only while they mean what the page holds; a page that corrects the number wins.
  const said = draft === null ? "" : heard(draft);
  const kept = draft !== null && (said === given || (said !== "" && given !== "" && Number(said) === Number(given)));
  const shown = kept ? draft : given;

  useEffect(() => {
    if (!strict || !own.current) return;
    const n = plainNumber(shown, commaIsPoint), low = Number(min), high = Number(max), by = step === "any" ? 0 : Number(step ?? 1);
    const steps = by ? (Number(n) - (low || 0)) / by : 0;
    own.current.setCustomValidity(!shown.trim() ? "" : n === null ? "Enter a number."
      : min !== undefined && Number(n) < low ? `Enter ${low} or more.` : max !== undefined && max !== null && Number(n) > high ? `Enter ${high} or less.`
      : Math.abs(steps - Math.round(steps)) > 1e-6 ? (by === 0.01 ? "Use at most two decimals." : `Use steps of ${by}.`) : "");
  }, [shown, strict, commaIsPoint, min, max, step]);

  return (
    <input {...rest} type="text" inputMode={rest.inputMode ?? "decimal"} autoComplete={rest.autoComplete ?? "off"} value={shown}
      ref={(el) => { own.current = el; if (typeof ref === "function") ref(el); else if (ref) ref.current = el; }}
      onChange={(e) => {
        const typed = strict ? e.target.value.replace(/[^\d.,\s\u00a0\u202f-]/g, "") : e.target.value;
        setDraft(typed);
        const box = { value: heard(typed), name: e.target.name, id: e.target.id, type: "number" };
        onChange?.(Object.create(e, { target: { value: box }, currentTarget: { value: box } }) as ChangeEvent<HTMLInputElement>);
      }}
      onClick={(e) => { pickZero(e.currentTarget); onClick?.(e); }}
      onBlur={(e) => { setDraft(null); onBlur?.(e); }} />
  );
}
