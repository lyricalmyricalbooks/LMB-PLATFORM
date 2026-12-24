import { REGION_GROUPS, regionValue, regionFieldDevice, type RegionDevice } from "../../features/site/storefrontRegions";
import type { StyleField } from "./styleSchema";
import { useShopWords } from "../shopWords";
import { TopicRow } from "./StudioMoreChoices";
import { bandAt } from "./regionBands";

/** "Payment icons (under the buy buttons)" as a name and the line under it; "Event: picture" as "Picture". */
function named(label: string, band: string): { title: string; hint?: string } {
  const [, title, hint] = /^(.*?) \((.*)\)$/.exec(label) || [null, label];
  const short = title!.replace(/^(Event|Class|Post|Your booking|Your tickets|Order confirmation): /, "").replace(/^(Recently viewed|Newsletter|Loading|Cookie|Category banner|Construction) (?=\w)/, m => band && band.toLowerCase().startsWith(m.trim().toLowerCase().split(" ")[0]) ? "" : m);
  const say = (s: string) => s[0].toUpperCase() + s.slice(1);
  return { title: say(short), hint: hint && hint.toLowerCase() !== band.toLowerCase() ? say(hint) : undefined };
}

/** Includes hidden and conditional regions so selecting them never depends on canvas state. */
export function StudioRegionBrowser({ groupId, fields, values, device, onPick }: {
  groupId: string; fields: StyleField[]; values: any; device: RegionDevice;
  onPick: (group: string, label: string, device?: RegionDevice) => void;
}) {
  const w = useShopWords();
  const group = REGION_GROUPS.find(g => g.id === groupId);
  if (!group) return null;
  let band = "";
  return <div className="studio-region-browser">
    <div className="studio-topics">{group.regions.filter(region => fields.some(f => f.key.startsWith(`regions.${region.id}`))).map(region => {
      const matches = fields.filter(f => f.key.startsWith(`regions.${region.id}`));
      const sizes = new Set(matches.map(f => regionFieldDevice(f.key)));
      const hidden = regionValue(values, region.id, "Visible", device) === false && !region.required;
      const starts = bandAt(group.id, region.label);
      if (starts) band = starts;
      const { title, hint } = named(region.label, band);
      return <section key={region.id}>
        {starts && <h3 className="studio-topics-band">{w(starts)}</h3>}
        <TopicRow className="studio-region-row" data-studio-region={region.id} title={w(region.label)} group={{ id: region.id, title: w(title), icon: hidden ? "hidden" : "box", hint: hidden ? "Hidden on this screen" : hint && w(hint) }}
          onClick={() => sizes.size === 1 ? onPick(group.id, region.label, regionFieldDevice(matches[0].key)) : onPick(group.id, region.label)} />
      </section>;
    })}</div>
  </div>;
}
