import { isOwnFont } from "./ownFonts";

/**
 * Curated Google Fonts for the Studio font pickers (Style › Typography).
 * The Riso Press trio comes first. `weights` lists only weights Google actually
 * serves for that family — requesting a missing one makes the whole stylesheet 400.
 */
export interface FontChoice { name: string; weights: number[]; note?: string; /** Also load the true italics (quotes and captions set in italic). */ italic?: boolean }

export const FONT_CHOICES: FontChoice[] = [
  { name: "Anton", weights: [400], note: "Poster display" },
  { name: "Archivo", weights: [400, 500, 600, 700, 800], note: "Plain sans" },
  { name: "DM Mono", weights: [400, 500], note: "Typewriter labels" },
  { name: "Archivo Black", weights: [400] },
  { name: "Archivo Narrow", weights: [400, 500, 600, 700] },
  { name: "Bebas Neue", weights: [400] },
  { name: "Big Shoulders Display", weights: [400, 600, 700, 800, 900] },
  { name: "Saira Extra Condensed", weights: [400, 500, 600, 700, 800, 900], note: "Tall and very narrow (Mural)" },
  { name: "Oswald", weights: [400, 500, 600, 700] },
  { name: "Space Grotesk", weights: [400, 500, 600, 700] },
  { name: "Space Mono", weights: [400, 700] },
  { name: "IBM Plex Mono", weights: [400, 500, 600] },
  { name: "Inter", weights: [400, 500, 600, 700, 800] },
  { name: "Albert Sans", weights: [400, 500, 600, 700], note: "Even and quiet (Homeware)" },
  { name: "Work Sans", weights: [400, 500, 600, 700, 800] },
  { name: "Syne", weights: [400, 500, 600, 700, 800] },
  { name: "Unbounded", weights: [400, 500, 600, 700, 800, 900], note: "Wide display (Warehouse)" },
  { name: "Cormorant Garamond", weights: [400, 500, 600, 700] },
  { name: "Playfair Display", weights: [400, 500, 600, 700, 800] },
  { name: "Libre Baskerville", weights: [400, 700] },
  { name: "DM Serif Display", weights: [400] },
  { name: "DM Sans", weights: [400, 500, 600, 700] },
  { name: "Familjen Grotesk", weights: [400, 500, 600, 700] },
  { name: "Fredoka", weights: [400, 500, 600, 700] },
  { name: "Nunito", weights: [400, 600, 700, 800, 900] },
  { name: "Nunito Sans", weights: [400, 600, 700, 800] },
  { name: "Instrument Serif", weights: [400] },
  { name: "Newsreader", weights: [400, 500, 600, 700, 800] },
  { name: "Manrope", weights: [400, 500, 600, 700, 800] },
  { name: "Marcellus", weights: [400], note: "Calm serif display (Salon)" },
  { name: "Outfit", weights: [400, 500, 600, 700] },
  { name: "EB Garamond", weights: [400, 500, 600], italic: true, note: "Book serif with real italics (Commission)" },
  { name: "Young Serif", weights: [400] },
  { name: "Schibsted Grotesk", weights: [400, 500, 600, 700] },
  { name: "Hedvig Letters Serif", weights: [400], note: "Soft serif display (Ritual)" },
  { name: "Gantari", weights: [400, 500, 600, 700], note: "Rounded sans (Residence)" },
  { name: "Bodoni Moda", weights: [400, 500, 600, 700], note: "Fashion serif (Wardrobe)" },
  { name: "Saira", weights: [400, 500, 600, 700, 800], note: "Technical sans (Toolroom)" },
  { name: "Figtree", weights: [400, 500, 600, 700, 800] },
  { name: "IBM Plex Sans", weights: [400, 500, 600, 700] },
  { name: "Libre Franklin", weights: [400, 500, 600, 700, 800] },
  { name: "Hanken Grotesk", weights: [400, 500, 600, 700, 800] },
  { name: "Source Sans 3", weights: [400, 500, 600, 700] },
  { name: "Bitter", weights: [400, 500, 600, 700, 800], note: "Sturdy serif" },
];

export const FONT_SELECT_OPTIONS = FONT_CHOICES.map(f => ({ value: f.name, label: f.note ? `${f.name} — ${f.note}` : f.name }));

/** Google Fonts CSS URL for a family; unknown (typed-in) families get the safe common set. Nothing for the shop's own font: its faces come with StorefrontOverrides. */
export function googleFontHref(name: string): string {
  if (isOwnFont(name)) return "data:text/css,";
  const known = FONT_CHOICES.find(f => f.name === name);
  const weights = known ? known.weights : [400, 700];
  const fam = name.trim().replace(/\s+/g, "+");
  if (known?.italic) return `https://fonts.googleapis.com/css2?family=${fam}:ital,wght@${[0, 1].flatMap(i => weights.map(w => `${i},${w}`)).join(";")}&display=swap`;
  return `https://fonts.googleapis.com/css2?family=${fam}:wght@${weights.join(";")}&display=swap`;
}
