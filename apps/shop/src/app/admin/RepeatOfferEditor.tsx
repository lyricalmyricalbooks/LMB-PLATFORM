// The product page's "Repeat deliveries" part: whether shoppers can get this again and again, how often, and what they
// save. The offer's rules are src/shared/repeatDeliveries.ts; the deliveries are functions/repeatDeliveries.js.
import { useState } from "react";
import { COMMON_REPEATS, MAX_REPEAT_CHOICES, MAX_REPEAT_PERCENT, cleanRepeatOffer, isRepeatEvery, repeatShort, repeatUnitPrice, repeatWords } from "../../shared/repeatDeliveries";
import { MONEY_SIGN } from "./moneySign";
import { SecondaryButton, Toggle } from "./riso/components";
import "./repeatOffer.css";

const STEP = 5;
const money = (n: number) => `${MONEY_SIGN}${n.toFixed(2)}`;
/** The next twelve weeks, with the ones a delivery lands in filled. */
const weeksOf = (every: string): number[] => {
  const n = Number.parseInt(every, 10), gap = every.endsWith("w") ? n : n * 4;
  return Array.from({ length: 12 }, (_, week) => week).filter((week) => week % gap === 0);
};
const Weeks = ({ every }: { every: string }) => {
  const on = every ? weeksOf(every) : [];
  return <span className="rd-weeks" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} data-on={on.includes(i) || undefined} />)}</span>;
};

export function RepeatOfferEditor({ form, price, photo, onChange }: { form: any; price: number; photo: string; onChange: (offer: { enabled: boolean; every: string[]; percentOff: number }) => void }) {
  // Switching off keeps the choices, so switching back on brings them back.
  const kept = cleanRepeatOffer({ ...form?.repeat, enabled: true });
  const on = form?.repeat?.enabled === true && kept.enabled;
  const [adding, setAdding] = useState(false);
  const [count, setCount] = useState("6");
  const [unit, setUnit] = useState<"w" | "m">("w");
  const save = (next: Partial<typeof kept>) => onChange({ ...kept, enabled: on, ...next });
  const tiles = [...new Set([...COMMON_REPEATS, ...kept.every])];
  const full = kept.every.length >= MAX_REPEAT_CHOICES;
  const own = `${Number(count)}${unit}`;
  const cost = Number(form?.costPrice) || 0;
  const each = repeatUnitPrice(price, kept.percentOff);
  const toggle = (every: string) => {
    const next = kept.every.includes(every) ? kept.every.filter((e) => e !== every) : [...kept.every, every];
    if (next.length && next.length <= MAX_REPEAT_CHOICES) save({ every: next });
  };
  return (
    <div className="rd-offer">
      <Toggle label="Shoppers can get this again and again" checked={on} onChange={(v) => onChange(v && !kept.every.length ? { enabled: true, every: ["2w", "1m", "2m"], percentOff: 10 } : { ...kept, enabled: v })} />
      {on && <>
        <div>
          <p className="rd-label" id="rd-choices">Let them choose from</p>
          <div className="rd-kinds" role="group" aria-labelledby="rd-choices">
            {tiles.map((every) => {
              const picked = kept.every.includes(every), only = picked && kept.every.length === 1;
              return <button key={every} type="button" className="rd-kind" aria-pressed={picked} disabled={only || (!picked && full)} title={only ? "At least one stays on" : undefined} onClick={() => toggle(every)}><Weeks every={every} />{repeatShort(every)}</button>;
            })}
            <button type="button" className="rd-kind" aria-expanded={adding} disabled={full && !adding} onClick={() => setAdding(!adding)}><Weeks every="" />Something else</button>
          </div>
          {adding && (
            <div className="rd-own">
              <label htmlFor="rd-own-n">Every</label>
              <input id="rd-own-n" className="rp-input" type="number" inputMode="numeric" min={1} max={unit === "w" ? 26 : 12} value={count} onChange={(e) => setCount(e.target.value)} />
              <select className="rp-input" aria-label="Weeks or months" value={unit} onChange={(e) => setUnit(e.target.value as "w" | "m")}><option value="w">weeks</option><option value="m">months</option></select>
              <SecondaryButton disabled={!isRepeatEvery(own) || kept.every.includes(own) || full} onClick={() => { save({ every: [...kept.every, own] }); setAdding(false); }}>Add</SecondaryButton>
              {count !== "" && !isRepeatEvery(own) && <p className="rd-soft" role="status">{unit === "w" ? "From 1 to 26 weeks." : "From 1 to 12 months."}</p>}
            </div>
          )}
        </div>
        <div className="rd-save">
          <span id="rd-save">They save</span>
          <span className="rd-step" role="group" aria-labelledby="rd-save">
            <button type="button" aria-label="Save less" disabled={kept.percentOff <= 0} onClick={() => save({ percentOff: Math.max(0, kept.percentOff - STEP) })}>−</button>
            <b aria-live="polite">{kept.percentOff}%</b>
            <button type="button" aria-label="Save more" disabled={kept.percentOff >= MAX_REPEAT_PERCENT} onClick={() => save({ percentOff: Math.min(MAX_REPEAT_PERCENT, kept.percentOff + STEP) })}>+</button>
          </span>
          {price > 0 && <span className="rd-each">{money(each)} each time{cost > 0 && <><br />{each >= cost ? `You keep ${money(each - cost)}` : `You lose ${money(cost - each)}`}</>}</span>}
        </div>
        {price > 0 && (
          <div className="rd-see" data-bare={photo ? undefined : ""}>
            {photo && <img src={photo} alt="" />}
            <div>
              <p>On your website</p>
              <div className="rd-opt"><i /><span>Just this once</span><span>{money(price)}</span></div>
              <div className="rd-opt" data-on=""><i /><span>{repeatWords(kept.every[0])}<small>Skip or stop any time</small></span><span>{money(each)}</span></div>
            </div>
          </div>
        )}
      </>}
    </div>
  );
}
