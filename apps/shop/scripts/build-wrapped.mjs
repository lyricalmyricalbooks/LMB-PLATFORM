// Writes the wrapped things a new shop shows until its products are in: public/starters/wrapped/<starter>/1.svg to 12.svg and
// the opening pictures. The drawings are scripts/wrapped/things.mjs, the starters' colours scripts/wrapped/starters.mjs.
// `node scripts/build-wrapped.mjs` writes them (openingDay.test.ts says when they are out of date).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AFLOAT, STARTERS, place, sheet } from "./wrapped/starters.mjs";
import { THINGS } from "./wrapped/things.mjs";
import { SIGNS } from "./wrapped/signs.mjs";

const OUT = fileURLToPath(new URL("../public/starters/wrapped/", import.meta.url));

/** Every picture by its path under public/starters/wrapped. */
export function wrappedPictures() {
  const files = {};
  for (const [id, { size, tile, at, things, pictures = {} }] of Object.entries(STARTERS)) {
    things.forEach(([thing, colours, bg], i) => {
      const [, , wide, tall] = THINGS[thing](colours)[0];
      if (size) {
        const [w, h] = size, s = Math.min((w * at[0]) / wide, (h * at[1]) / tall);
        files[`${id}/${i + 1}.svg`] = sheet(w, h, tile(w, h, bg) + place(thing, colours, w / 2, Math.min(h * at[2], AFLOAT.has(tile) ? h * .52 + (tall * s) / 2 : h), s));
      } else {
        // It stands on the page itself: the picture is exactly as big as the thing.
        const s = 700 / Math.max(wide, tall);
        files[`${id}/${i + 1}.svg`] = sheet(Math.ceil(wide * s) + 4, Math.ceil(tall * s) + 2, place(thing, colours, wide * s / 2 + 2, tall * s + 1, s));
      }
    });
    for (const [name, svg] of Object.entries(pictures)) files[`${id}/${name}.svg`] = svg;
  }
  for (const [id, svg] of Object.entries(SIGNS)) files[`${id}/sign.svg`] = svg;
  // The owner's welcome in the designer (admin/studio/StudioWelcome.tsx).
  const red = { p: "#e4513a", d: "#b83c2a", r: "#ffd966", t: "#fff8ea", k: "#1f1e1b" };
  files["welcome.svg"] = sheet(520, 210, `<rect width="520" height="210" fill="#a9e8c6"/><path d="M0 178H520V210H0Z" fill="#7fd0a6"/>`
    + place("crate", { ...red, p: "#c98b55", d: "#a86e3d", r: "#fff8ea" }, 86, 190, .62) + place("stack", red, 216, 190, .72)
    + place("sheet", { ...red, p: "#f3efe6", d: "#d9d2c2", r: "#e4513a", t: "#ffd966" }, 342, 190, .68) + place("bottle", { ...red, p: "#3f6fd1", d: "#2f56ab", r: "#ffc2cf" }, 444, 190, .6));
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = wrappedPictures();
  // Only what changed is written, so a running preview keeps its pictures.
  const had = fs.existsSync(OUT) ? fs.readdirSync(OUT, { recursive: true }).map(String).filter((f) => f.endsWith(".svg")) : [];
  for (const old of had) if (!files[old.replace(/\\/g, "/")]) fs.rmSync(OUT + old);
  for (const [name, svg] of Object.entries(files)) {
    if (fs.existsSync(OUT + name) && fs.readFileSync(OUT + name, "utf8") === svg) continue;
    fs.mkdirSync(path.dirname(OUT + name), { recursive: true });
    fs.writeFileSync(OUT + name, svg);
  }
  console.log(`${Object.keys(files).length} pictures written`);
}
