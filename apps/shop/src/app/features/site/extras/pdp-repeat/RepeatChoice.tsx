// "Just this once" or "Keep it coming", with how often, above a product's Add to bag button. The product decides what is
// offered (Products › edit › Pricing); the server works the price out again (functions/repeatDeliveries.js).
import { useId } from "react";
import { nextRepeatDay, type RepeatOffer } from "../../../../../shared/repeatDeliveries";
import { getCopy } from "../../storeCopy";
import { regionProps } from "../../storefrontRegions";
import { dayWords, everyWords, shortWords, todayHere } from "./repeatSay";

const CSS = `
.fm-rep{width:100%;margin:0;padding:0;border:1px solid rgba(var(--border-rgb),.6);min-width:0;text-align:left;color:rgb(var(--fg-rgb));}
.fm-rep-row{display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:0 14px;align-items:center;padding:16px 18px;cursor:pointer;font-size:16px;line-height:1.35;}
.fm-rep-opt + .fm-rep-opt{border-top:1px solid rgba(var(--border-rgb),.6);}
.fm-rep-opt[data-on]{background:rgba(var(--fg-rgb),.05);}
.fm-rep-row input{appearance:none;width:20px;height:20px;margin:0;border:1px solid rgb(var(--fg-rgb));border-radius:50%;cursor:pointer;}
.fm-rep-row input:checked{border:6px solid var(--accent);}
.fm-rep-row input:focus-visible,.fm-rep-how input:focus-visible + span{outline:2px solid var(--accent);outline-offset:3px;}
.fm-rep-row s{color:var(--muted);margin-right:8px;}
.fm-rep-more{padding:0 18px 18px 52px;}
.fm-rep-how{display:grid;grid-template-columns:repeat(auto-fit,minmax(86px,1fr));gap:6px;}
.fm-rep-how label{position:relative;display:block;cursor:pointer;}
.fm-rep-how input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer;}
.fm-rep-how span{display:flex;align-items:center;justify-content:center;min-height:44px;padding:6px 8px;border:1px solid rgba(var(--border-rgb),.8);background:var(--bg-color);font-size:15px;text-align:center;}
.fm-rep-how input:checked + span{background:var(--active-bg);border-color:var(--active-bg);color:var(--active-fg);}
.fm-rep-note{margin:12px 0 0;font-size:14px;line-height:1.5;color:var(--muted);}
@media(max-width:480px){.fm-rep-more{padding-left:18px;}}
`;

export default function RepeatChoice({ design, offer, once, repeat, value, onChange, formatPrice }: {
  design: any; offer: RepeatOffer;
  /** The price of one bought once, and of one on a repeat, in the shop's currency. */
  once: number; repeat: number;
  /** "" = just this once, else how often. */
  value: string; onChange: (every: string) => void; formatPrice: (amount: number) => string;
}) {
  const id = useId();
  // Every month is what most people want; else the shop's first choice.
  const usual = offer.every.includes("1m") ? "1m" : offer.every[0];
  return (
    <fieldset {...regionProps("productRepeat")} className="fm-rep">
      <style>{CSS}</style>
      <legend className="sr-only">{getCopy(design, "pdpRepeatLegend")}</legend>
      <div className="fm-rep-opt" data-on={value ? undefined : ""}>
        <label className="fm-rep-row">
          <input type="radio" name={`${id}-kind`} checked={!value} onChange={() => onChange("")} />
          <span>{getCopy(design, "pdpRepeatOnce")}</span><span translate="no">{formatPrice(once)}</span>
        </label>
      </div>
      <div className="fm-rep-opt" data-on={value ? "" : undefined}>
        <label className="fm-rep-row">
          <input type="radio" name={`${id}-kind`} checked={!!value} onChange={() => onChange(usual)} />
          <span>{getCopy(design, "pdpRepeatKeep")}</span>
          <span translate="no">{repeat < once && <s>{formatPrice(once)}</s>}{formatPrice(repeat)}</span>
        </label>
        {value && (
          <div className="fm-rep-more">
            {offer.every.length > 1 ? (
              <div className="fm-rep-how" role="radiogroup" aria-label={getCopy(design, "pdpRepeatLegend")}>
                {offer.every.map((every) => (
                  <label key={every}><input type="radio" name={`${id}-every`} checked={value === every} onChange={() => onChange(every)} aria-label={everyWords(design, every)} /><span aria-hidden="true">{shortWords(design, every)}</span></label>
                ))}
              </div>
            ) : <p className="fm-rep-note" style={{ marginTop: 0, color: "inherit" }}>{everyWords(design, value)}</p>}
            <p className="fm-rep-note" aria-live="polite">{getCopy(design, "pdpRepeatNote", { date: dayWords(nextRepeatDay(todayHere(), value)) })}</p>
          </div>
        )}
      </div>
    </fieldset>
  );
}
