// How a setting's choices are shown (settings by thing, 24 December 2026). Pictures where a word can't say it, two or three
// short words side by side, and otherwise a drop-down that says only the choice's name, with what it means under it. A name is
// never cut off. Used by every settings panel through SectionFieldEditor.
import { type ReactNode } from "react";
import { PHOTO_OUTLINES } from "../../features/site/photoShapes";

export type Choice = { value: string; label: string };

const WEIGHTS: Record<string, string> = { "300": "Light", "400": "Regular", "500": "Medium", "600": "Half bold", "700": "Bold", "800": "Extra bold", "900": "Heaviest" };

/** "Quiet line: name on the left, a softer price on the right" is called "Quiet line"; the rest says what it means. */
export function choiceName(label: string): { name: string; note: string } {
  if (WEIGHTS[label]) return { name: WEIGHTS[label], note: "" };
  const plain = label.replace(/^\s*—\s*|\s*—\s*$/g, "").replace(/^Inherit(ed)?$/, "Automatic").replace(/\s*\((default|recommended)\)\s*/i, "").trim();
  const at = [plain.indexOf(": "), plain.indexOf(" ("), plain.search(/ — | – /)].filter(i => i > 0).sort((a, b) => a - b)[0];
  if (!at) return { name: plain, note: "" };
  const note = plain.slice(at).replace(/^(: | \(| — | – )/, "").replace(/\)$/, "");
  return { name: plain.slice(0, at), note: note ? note[0].toUpperCase() + note.slice(1) : "" };
}

/** Two or three choices of a word or two each sit side by side. */
export const inSegments = (options: Choice[]): boolean => options.length > 1 && options.length <= 3 && options.every(o => choiceName(o.label).name.length <= 12 && !choiceName(o.label).note);

const card = (kind: string) => (value: string) => <span className="sc-card" data-kind={kind} data-look={value || "plain"}><i /><b /><em /></span>;
const photo = (value: string) => { const [w, h] = value.split(":").map(Number); return <span className="sc-frame" style={{ aspectRatio: `${w}/${h}`, ...(w > h ? { width: "78%" } : { height: "84%" }) }} />; };
const outline = (value: string) => { const o = PHOTO_OUTLINES[value]; return <span className="sc-frame" style={{ width: "52%", height: "84%", borderRadius: o?.radius || (value === "default" ? 3 : 0), clipPath: o?.clip?.replace(/28px/g, "9px") }} />; };

/** Settings whose choices are pictures. `few`: the everyday ones, with every other choice in the drop-down under them. */
export const CHOICE_ART: Record<string, { draw: (value: string) => ReactNode; names?: Record<string, string>; few?: string[] }> = {
  cardDesign: { draw: card("design"), names: { framed: "Framed", centred: "Centred" } },
  soldOutBadgeStyle: { draw: card("sold"), names: { tag: "Corner tag", stamp: "Ink stamp", band: "Band", classic: "Small box", pill: "Rounded" } },
  soldOutBadgePosition: { draw: card("corner") },
  cardTagStyle: { draw: card("tag"), names: { "": "Boxes", pill: "Rounded" } },
  quickAddStyle: { draw: card("add"), names: { "": "Under the card", round: "Round +" } },
  catalogPriceStyle: { draw: card("price"), names: { boxed: "In a tag", plain: "Plain" } },
  cardShadowDepth: { draw: card("shadow"), names: { "": "None" } },
  catalogImageFit: { draw: card("fit"), names: { cover: "Fill the space", contain: "Whole photo" } },
  imageAspectRatio: { draw: photo, few: ["2:3", "3:4", "4:5", "1:1", "4:3", "3:2"], names: { "2:3": "Tall", "3:4": "Portrait", "4:5": "Cover", "1:1": "Square", "4:3": "Landscape", "3:2": "Wide" } },
  photoOutline: { draw: outline, names: { default: "None", tallArch: "Tall arch" } },
};
CHOICE_ART.productPhotoOutline = { ...CHOICE_ART.photoOutline, names: { ...CHOICE_ART.photoOutline.names, grid: "Same as cards" } };

/** Nothing picked: the website decides, and the owner is told so. */
const Unset = ({ options, value }: { options: Choice[]; value: string }) => (options.some(o => o.value === value) ? null : <small className="studio-choice-note">Automatic until you pick one</small>);

export function ChoicePictures({ field, options, value, onChange }: { field: { key: string; label: string }; options: Choice[]; value: string; onChange: (v: string) => void }) {
  const art = CHOICE_ART[field.key];
  const shown = art.few ? options.filter(o => art.few!.includes(o.value)) : options;
  return <><div className="studio-choice-pictures" role="group" aria-label={field.label} data-choice={field.key}>
    {shown.map(o => <button key={o.value} type="button" aria-pressed={value === o.value} data-value={o.value} title={choiceName(o.label).note || undefined} onClick={() => { if (value !== o.value) onChange(o.value); }}>
      <span className="studio-choice-art" aria-hidden="true">{art.draw(o.value)}</span><span>{art.names?.[o.value] || choiceName(o.label).name}</span>
    </button>)}
  </div>{!art.few && <Unset options={options} value={value} />}</>;
}

export function ChoiceSegments({ field, options, value, onChange }: { field: { key: string; label: string }; options: Choice[]; value: string; onChange: (v: string) => void }) {
  return <><div className="studio-segments studio-row-segments" role="group" aria-label={field.label} data-choice={field.key}>
    {options.map(o => <button key={o.value} type="button" aria-pressed={value === o.value} data-value={o.value} onClick={() => { if (value !== o.value) onChange(o.value); }}>{choiceName(o.label).name}</button>)}
  </div><Unset options={options} value={value} /></>;
}

/** A drop-down that says the choice's name. The list it opens still explains every choice. */
export function ChoiceList({ field, options, value, unset, onChange, label = field.label }: { field: { key: string; label: string }; options: Choice[]; value: string; /** Said when nothing is chosen. */ unset?: string; onChange: (v: string) => void; label?: string }) {
  const picked = options.find(o => o.value === value), said = picked ? choiceName(picked.label) : { name: unset || "", note: "" };
  return <span className="studio-choice-list" data-note={said.note ? "" : undefined}>
    <span className="studio-choice-list-box">
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
        {unset !== undefined && <option value="" disabled>{unset}</option>}
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <span aria-hidden="true">{said.name}</span>
    </span>
    {said.note && <small>{said.note}</small>}
  </span>;
}
