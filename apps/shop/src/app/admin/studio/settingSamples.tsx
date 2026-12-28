// While "Sold out", the sale tags or a countdown is being styled, the page shows one of the owner's own products that way
// (24 December 2026): nothing may be sold out in their shop today. The strip on top of the settings says so and can put the
// real product back. The page makes the samples (features/site/previewSample.ts); shoppers never see them.
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { SettingValues } from "./StudioMoreChoices";
import type { ProductSample } from "../../features/site/productSamples";

export type SampleChoice = { sample: ProductSample; says: string; /** Its name where a topic has several. */ label?: string; /** The switch it belongs to: turning that on brings it up. */ of?: string };
const one = (sample: ProductSample, says: string): SampleChoice[] => [{ sample, says }];

/** The settings and the shop's words of an empty bag: the bag in the preview holds a product otherwise. */
const EMPTY_BAG = one("emptyBag", "The bag is shown empty."), OF_EMPTY_BAG = /^(cartDrawer(ShowEmpty|Empty)|cartEmpty)/;
export const samplesForKeys = (keys: string[]): SampleChoice[] | undefined => (keys.some(k => OF_EMPTY_BAG.test(k)) ? EMPTY_BAG : undefined);

const MADE_UP = one("choices", "This product comes one way only, so these choices are made up.");

/** Which topics (settingTopics.ts) show a sample; "*" is a whole piece that only some products have. */
export const TOPIC_SAMPLES: Record<string, Record<string, SampleChoice[]>> = {
  shopCards: {
    price: one("sale", "Your first product looks like it is on sale."),
    tags: one("tags", "Your first products wear the tags that are on."),
    soldOut: one("soldOut", "Your first product looks sold out."),
  },
  price: {
    stock: one("lowStock", "This product looks nearly gone."),
    count: [
      { sample: "sale", label: "Sale", of: "showPdpSaleCountdown", says: "This product looks like its sale ends tomorrow." },
      { sample: "preorder", label: "Pre-order", of: "showPdpReleaseCountdown", says: "This product looks like it is out in two days." },
      { sample: "soon", label: "Launch", of: "showPdpLaunchCountdown", says: "This product looks like it launches in two days." },
    ],
  },
  // A product with choices shows its own, one of them sold out; one without gets made-up ones.
  formats: { picked: [...one("choiceGone", "The last choice looks sold out."), ...MADE_UP], "*": MADE_UP },
  buy: { soon: one("soon", "This product looks like it launches in two days.") },
  addOns: { "*": one("addOns", "This product has no extras, so these are made up.") },
  giftCard: { "*": one("giftCard", "Only gift cards have this, so this product looks like one.") },
  boxSet: { "*": one("boxSet", "Only sets have this, so this product looks like one.") },
  backInStock: { "*": one("soldOut", "Only sold-out products have this, so this one looks sold out.") },
};
export const samplesOf = (piece: string | undefined, topic: string | null | undefined): SampleChoice[] | undefined => {
  const of = piece ? TOPIC_SAMPLES[piece] : undefined;
  return of && ((topic && of[topic]) || of["*"]);
};

/** Given by the editor: puts a sample on the page (null = the real products), and whether this page can show it. */
export const SampleOnPage = createContext<{ show: (sample: ProductSample | null) => void; offer: (sample: ProductSample | null) => void; fits: (sample: ProductSample) => boolean; hidden: boolean; onHidden: (hidden: boolean) => void } | null>(null);

/** The strip itself. The sample is on the page for as long as the strip is. */
export function SampleNote({ choices: all }: { choices: SampleChoice[] }) {
  const page = useContext(SampleOnPage), setting = useContext(SettingValues);
  const choices = all.filter(c => page?.fits(c.sample));
  const [picked, setPicked] = useState(all[0].sample);
  const now = choices.find(c => c.sample === picked) || choices[0] || all[0];
  const switches = all.map(c => (c.of && setting?.value(c.of) ? c.sample : "")).join("|"), were = useRef(switches);
  useEffect(() => {
    const before = were.current.split("|"), turnedOn = switches.split("|").find((s, i) => s && !before[i]);
    were.current = switches;
    if (turnedOn) setPicked(turnedOn as ProductSample);
  }, [switches]);
  const fits = choices.length > 0, on = fits && !page!.hidden, show = page?.show;
  useEffect(() => {
    if (!on || !show) return;
    show(now.sample);
    return () => show(null);
  }, [on, now.sample, show]);
  // What is on offer stays known while the example is hidden, so the bag its words belong to stays open.
  const offer = page?.offer;
  useEffect(() => {
    if (!fits || !offer) return;
    offer(now.sample);
    return () => offer(null);
  }, [fits, now.sample, offer]);
  if (!page || !fits) return null;
  return <div className="studio-sample" data-studio-sample={on ? now.sample : "off"}>
    <div className="studio-sample-line">
      {on ? <Eye size={17} strokeWidth={1.75} aria-hidden="true" /> : <EyeOff size={17} strokeWidth={1.75} aria-hidden="true" />}
      <p role="status">{on ? <><strong>{now.says}</strong> Only you see this.</> : "The page shows your real products."}</p>
      <button type="button" onClick={() => page.onHidden(on)}>{on ? "Hide" : "Show example"}</button>
    </div>
    {on && choices.length > 1 && <div className="studio-segments" role="group" aria-label="Example on the page">
      {choices.map(c => <button key={c.sample} type="button" aria-pressed={c.sample === now.sample} onClick={() => setPicked(c.sample)}>{c.label}</button>)}
    </div>}
  </div>;
}
