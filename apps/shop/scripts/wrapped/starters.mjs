// What each starter's wrapped things look like: its tile, its colours and its opening pictures. One line of tiles per starter.
import { THINGS } from "./things.mjs";

const K = "#1f1e1b", CR = "#fff8ea";
const pal = (p, d, r, t = CR) => ({ p, d, r, t, k: K });
const RED = pal("#e4513a", "#b83c2a", "#ffd966"), BRN = pal("#c98b55", "#a86e3d", CR), MNT = pal("#a9e8c6", "#7fd0a6", "#26684a"), COB = pal("#3f6fd1", "#2f56ab", "#ffc2cf"),
  LIL = pal("#f0c7f9", "#d79fe6", "#e4513a"), CRM = pal("#f3efe6", "#d9d2c2", "#e4513a", "#ffd966"), BUT = pal("#ffd966", "#eabd3f", "#3f6fd1"), PNK = pal("#ffa9bb", "#f0859d", "#8a2b3f"),
  CLAY = pal("#c96f4a", "#a85a3a", CR), STN = pal("#ddd5c6", "#c6bca9", "#7c2620"), NVY = pal("#2b3a5c", "#1e2a45", "#ffcca2"), GRN = pal("#3f9a6a", "#26684a", "#ffd966"),
  INK = pal("#1f1e1b", "#3a3833", "#ffd966", "#b83c2a"), DEN = pal("#4a78ab", "#34567f", "#ffcca2"), WINE = pal("#7c2620", "#5f1a16", "#ddd5c6"), BERRY = pal("#c81e4f", "#9c1239", "#ffc2cf"),
  GOLD = pal("#ffcf5c", "#e8b034", "#b3231a"), OAK = pal("#c98b55", "#a86e3d", "#23523f"), RB = pal("#2f4bd8", "#2138a8", "#f7a6c4", "#ffffff"), RR = pal("#f0452a", "#bf2f19", "#ffc93a", "#ffffff"), RP = pal("#f7a6c4", "#e57ba4", "#2f4bd8", "#ffffff"), RY = pal("#ffc93a", "#e2a816", "#f0452a", "#ffffff");
const MINT = "#a9e8c6", APR = "#ffcca2", SKY = "#b0dcff", LILAC = "#f0c7f9", BUTTER = "#ffd966", PINK = "#ffc2cf";

const n = (v) => Math.round(v * 10) / 10;
export const place = (thing, colours, x, y, s) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s * 100) / 100})">${THINGS[thing](colours)[1]}</g>`;
export const sheet = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>\n`;
const box = (w, h, f, y = 0, x = 0, r = 0) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${r}"` : ""} fill="${f}"/>`;
const ball = (x, y, r, f) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${f}"/>`;
const white = (o) => `fill="#fff" fill-opacity="${o}"`;

// ---- Tiles: what a wrapped thing stands on, the shape the starter's own products have ------------------------------------
const flat = (w, h, bg) => box(w, h, bg);
const arch = (w, h, bg) => `<path d="M0 ${h}V${n(w / 2 + h * .02)}A${w / 2} ${w / 2} 0 0 1 ${w} ${n(w / 2 + h * .02)}V${h}Z" fill="${bg}"/>`;
const plate = (w, h, bg) => ball(w / 2, h / 2, w * .49, bg) + `<circle cx="${w / 2}" cy="${h / 2}" r="${n(w * .39)}" ${white(.5)}/>`;
const lean = (w, h, bg) => `<path d="M${n(w * .12)} ${n(h * .14)}H${n(w * .99)}L${n(w * .87)} ${h}H0Z" fill="${bg}"/>`;
const slant = (w, h, bg) => box(w, h, bg) + `<path d="M${w} 0V${n(h * .55)}L${n(w * .3)} ${h}H0V${n(h * .8)}L${n(w * .72)} 0Z" ${white(.3)}/>`;
const moon = (w, h, bg) => box(w, h, bg) + `<circle cx="${w / 2}" cy="${n(h * .52)}" r="${n(w * .4)}" ${white(.42)}/>`;
const niche = (w, h, bg) => box(w, h, bg) + `<path d="M${n(w * .16)} ${h}V${n(h * .5)}A${n(w * .34)} ${n(w * .34)} 0 0 1 ${n(w * .84)} ${n(h * .5)}V${h}Z" ${white(.42)}/>`;
const floor = (w, h, bg) => box(w, h, bg) + `<path d="M0 ${n(h * .74)}H${w}V${h}H0Z" fill="#1f1e1b" fill-opacity=".09"/>`;
const hills = (w, h, bg) => box(w, h, bg) + `<path d="M0 ${n(h * .66)}C${n(w * .3)} ${n(h * .54)} ${n(w * .6)} ${n(h * .74)} ${w} ${n(h * .6)}V${h}H0Z" fill="#5f9f7f"/><path d="M0 ${n(h * .8)}C${n(w * .3)} ${n(h * .7)} ${n(w * .7)} ${n(h * .84)} ${w} ${n(h * .74)}V${h}H0Z" fill="#2f6b51"/>`;
const cloud = (w, h, bg) => { const x = w / 2, y = h / 2, r = w * .36; return ball(x, y, r * 1.08, bg) + Array.from({ length: 12 }, (_, i) => ball(x + Math.cos(i * Math.PI / 6) * r, y + Math.sin(i * Math.PI / 6) * r, r * .33, bg)).join(""); };
const print = (w, h, bg) => box(w, h, bg) + `<path d="M${n(w * .1)} ${n(h * .08)}H${n(w * .9)}V${n(h * .92)}H${n(w * .1)}Z" fill="none" stroke="#fff" stroke-width="${n(w * .02)}"/>`;
const none = () => "";
/** Tiles with no ground to stand on: a short thing hangs in the middle of them instead of low down. */
export const AFLOAT = new Set([flat, plate, lean, slant, moon, print, cloud]);

/** The twelve things in a starter's order: [thing, colours, tile colour]. */
const mix = (things, colours, tiles) => things.map((t, i) => [t, colours[i % colours.length], tiles[i % tiles.length]]);
const ALL = ["box", "bottle", "hat", "bag", "stack", "tall", "cloth", "jar", "flat", "crate", "tube", "sheet"];

const hero = (w, h, bg, ...parts) => sheet(w, h, box(w, h, bg) + parts.join(""));
const land = (w, h, y, back, front) => `<path d="M0 ${y}C${n(w * .2)} ${y - h * .1} ${n(w * .42)} ${y + h * .04} ${n(w * .6)} ${y - h * .02}S${n(w * .9)} ${y - h * .08} ${w} ${y - h * .03}V${h}H0Z" fill="${back}"/><path d="M0 ${y + h * .16}C${n(w * .3)} ${y + h * .08} ${n(w * .6)} ${y + h * .2} ${w} ${y + h * .1}V${h}H0Z" fill="${front}"/>`;
const room = (wall, ground, line, things) => sheet(2016, 1120, box(2016, 1120, wall) + box(2016, 1120 - line, ground, line) + things);
const doorway = (x, w, top, h, f) => `<path d="M${x} ${h}V${top + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${top + w / 2}V${h}Z" fill="${f}"/>`;
const line = (y, s, ...things) => things.map(([t, c, x, k = 1]) => place(t, c, x, y, s * k)).join("");

/** size: a card's picture. tile: its shape. at: how wide and tall the thing may stand, and where its foot is. */
export const STARTERS = {
  "starter-ritual": { size: [800, 1000], tile: flat, at: [.62, .5, .8], things: mix(ALL, [BERRY, CRM, PNK, BRN, COB, MNT, BUT], [PINK, SKY, APR, LILAC, MINT, BUTTER]) },
  "starter-wardrobe": { size: [900, 1200], tile: flat, at: [.66, .5, .8], things: mix(["bag", "box", "sheet", "cloth", "hat", "tall", "flat", "stack", "jar", "bottle", "tube", "crate"], [CRM, NVY, MNT, RED, BRN, LIL, COB], [LILAC, MINT, SKY, APR, BUTTER, PINK]),
    pictures: { "opening": hero(1500, 1868, "#e6d3f8", place("bag", CRM, 750, 1560, 4.6)), "opening-2": hero(1500, 1868, MINT, place("stack", GRN, 750, 1560, 5)),
      "wide": hero(2200, 1173, SKY, box(1100, 1173, APR, 0, 1100), place("hat", COB, 550, 960, 3.7), place("sheet", CRM, 1650, 960, 3.3)) } },
  "aurel-editorial": { size: [800, 1000], tile: flat, at: [.64, .52, .8], things: mix(ALL, [pal("#f28a35", "#cf6a18", CR), pal("#ffd23f", "#e0af1c", "#e4513a"), pal("#ee5f7f", "#cf4464", "#ffe3ea"), COB], ["#ffc48f", "#ffe07a", "#ffbccb", "#b0dcf5"]),
    pictures: { "opening": hero(1000, 1000, "#ffe07a", place("stack", COB, 500, 850, 3)), "opening-2": hero(1000, 1000, "#ffbccb", place("tall", RED, 500, 850, 2.9)),
      "wide": hero(2200, 1237, "#ffb877", line(1030, 3.1, ["cloth", pal("#f28a35", "#cf6a18", CR), 520], ["tall", pal("#ffcf9c", "#f0ae6c", "#cf6a18"), 1130, 1.1], ["box", pal("#d9661a", "#b14e0d", "#ffe3c4"), 1720])) } },
  "starter-warehouse": { size: [800, 1000], tile: lean, at: [.6, .54, .93], things: mix(["box", "tall", "hat", "bag", "stack", "bottle", "cloth", "jar", "crate", "flat", "tube", "sheet"], [NVY, BRN, RED, CRM, COB], [MINT, "#ffe07a", "#a9d7fb", APR, "#dfc0f2"]),
    pictures: Object.fromEntries([["opening", 2400, 1350, place("stack", INK, 1500, 1260, 3.9) + place("tall", BRN, 2090, 1260, 4.2) + place("hat", COB, 1840, 1290, 1.9)], ["opening-phone", 900, 1100, place("stack", INK, 330, 1030, 2.2) + place("tall", BRN, 670, 1030, 2.3)]]
      .map(([k, w, h, t]) => [k, hero(w, h, "#f38a51", `<path d="M${w * .5} 0H${w}V${h}H${n(w * .36)}Z" fill="#ff9a62"/>`, t)]).concat([["wide", sheet(2200, 1237, [[60, MINT], [760, "#ffe07a"], [1460, "#dfc0f2"]].map(([x, f]) => `<path d="M${x + 110} 150H${x + 690}L${x + 580} 1237H${x}Z" fill="${f}"/>`).join("") + line(1130, 3, ["crate", RED, 400], ["roll", NVY, 1100, 1.1], ["cloth", COB, 1800]))]])) },
  "starter-commission": { size: [900, 900], tile: floor, at: [.6, .6, .86], things: mix(["sheet", "tall", "crate", "box", "sofa", "roll", "stack", "flat", "hat", "cloth", "jar", "tube"], [CRM, OAK, GRN, CLAY, STN, BRN], [APR, MINT, LILAC, SKY, BUTTER]),
    pictures: { "opening": sheet(880, 1100, floor(880, 1100, APR) + place("sofa", OAK, 440, 960, 1.5)), "opening-2": sheet(720, 1104, floor(720, 1104, MINT) + place("tall", BRN, 360, 960, 3.2)), "opening-3": sheet(880, 1100, floor(880, 1100, LILAC) + place("sheet", CRM, 440, 960, 2.9)), "opening-4": sheet(720, 1104, floor(720, 1104, SKY) + place("crate", OAK, 360, 960, 2.5)),
      "wide": hero(2400, 1350, "#b9ecd0", box(2400, 330, "#8fd8b3", 1020), line(1210, 3.4, ["tall", OAK, 420], ["sofa", CRM, 1260, .95], ["stack", GRN, 2050])) } },
  "starter-toolroom": { size: [800, 1000], tile: cloud, at: [.46, .4, .7], things: mix(["crate", "cloth", "bag", "jar", "hat", "tall", "box", "bottle", "stack", "tube", "flat", "sheet"], [CLAY, GRN, BRN, COB, CRM, LIL], [SKY, MINT, "#ffe07a", "#dccbfa", APR]),
    pictures: { "opening": hero(2000, 1250, "#b3ecce", cloud(1300, 1300, "#93d9b4").replace(/^/, '<g transform="translate(760 -40)">') + "</g>", line(1130, 3.2, ["crate", CLAY, 1180], ["tall", GRN, 1560, 1.15], ["cloth", COB, 1850, .75])), "opening-phone": hero(1170, 1170, "#b3ecce", cloud(1170, 1170, "#93d9b4"), line(1060, 2.6, ["crate", CLAY, 360], ["tall", GRN, 720, 1.15], ["cloth", COB, 970, .7])) } },
  "starter-expedition": { size: [800, 1000], tile: hills, at: [.6, .5, .88], things: mix(["cloth", "roll", "box", "flat", "crate", "hat", "bag", "tall", "bottle", "stack", "tube", "jar"], [pal("#ffc93a", "#e2a816", "#15211c"), RED, COB, CRM, BRN], [SKY, APR, "#e6d3f8", "#ffe07a"]),
    pictures: { "opening": hero(2000, 1125, "#ffcf9f", land(2000, 1125, 640, "#5f9f7f", "#1f4a3a"), line(1030, 2.7, ["cloth", RED, 960, .84], ["roll", COB, 1330, 1.1], ["stack", pal("#ffc93a", "#e2a816", "#15211c"), 1700, 1.15])), "opening-phone": hero(900, 1720, "#ffcf9f", land(900, 1720, 1080, "#5f9f7f", "#1f4a3a"), line(1560, 2.1, ["cloth", RED, 220], ["stack", pal("#ffc93a", "#e2a816", "#15211c"), 620, 1.35])),
      "wide": hero(1100, 619, "#e6d3f8", land(1100, 619, 330, "#5f9f7f", "#1f4a3a"), line(540, 1.5, ["cloth", pal("#ffc93a", "#e2a816", "#15211c"), 330], ["crate", BRN, 740])) } },
  "starter-gallery": { size: [900, 900], tile: flat, at: [.54, .62, .84], things: mix(["frame", "roll", "flat", "frame", "tall", "roll", "stack", "frame", "tube", "box", "crate", "hat"], [BRN, NVY, CRM, pal("#e9c79c", "#cfa673", "#151515"), COB, GRN], [MINT, APR, "#e6d3f8", SKY, "#ffe7a8", PINK]),
    pictures: { "opening": hero(2000, 1125, "#bfe0fb", place("frame", BRN, 1000, 960, 3.7), place("frame", CRM, 180, 900, 2.6), place("frame", NVY, 1820, 900, 2.6)) } },
  "starter-residence": { size: [1000, 750], tile: niche, at: [.62, .6, .9], things: mix(["sofa", "sheet", "tall", "box", "crate", "sheet", "stack", "roll", "hat", "frame", "tube", "cloth"], [CRM, COB, BRN, LIL, RED, MNT], [PINK, APR, MINT, "#e6d3f8", SKY, "#ffe7a8"]),
    pictures: { "opening": hero(2200, 1238, "#ffc2cf", ball(1130, 760, 760, "#ffd9e0"), box(2200, 238, "#f3cfa6", 1000), place("frame", BRN, 860, 420, 1.25), place("frame", CRM, 1130, 420, 1.25), place("sofa", COB, 1000, 1100, 2.3), place("tall", BRN, 1790, 1110, 2.6), place("stack", RED, 260, 1130, 1.9)) } },
  "starter-larder": { size: [800, 800], tile: plate, at: [.5, .5, .74], things: mix(["box", "cloth", "jar", "tall", "hat", "bag", "bottle", "crate", "stack", "tube", "flat", "sheet"], [RED, MNT, CRM, BRN, COB, BUT], ["#ffdf8c", "#f7bfd0", "#aedcf7", "#b8ead0", "#ffd0a8", "#e6c7f3"]),
    pictures: { ...Object.fromEntries([["box", RED, "#ffdf8c"], ["cloth", MNT, "#f7bfd0"], ["jar", CRM, "#aedcf7"], ["hat", COB, "#ffd0a8"]].map(([t, c, f], i) => [`opening${i ? `-${i + 1}` : ""}`, sheet(1000, 1000, plate(1000, 1000, f) + place(t, c, 500, 750, 2.6))])),
      "wide": sheet(2000, 1124, [[390, 480, 270, "#f7bfd0"], [1620, 480, 260, "#b8ead0"], [1000, 562, 490, "#ffdf8c"]].map(([x, y, r, f]) => ball(x, y, r, f) + ball(x, y, r * .8, "#fff8ea")).join("") + place("cloth", COB, 390, 620, 1.45) + place("jar", CRM, 1620, 620, 1.5) + place("stack", RED, 1000, 850, 2.6)) } },
  "juniper-catalogue": { size: [900, 900], tile: slant, at: [.6, .56, .8], things: mix(["flat", "box", "tube", "stack", "jar", "bag", "tall", "cloth", "roll", "hat", "bottle", "crate"], [COB, INK, GRN, RED, BRN, CRM], [SKY, PINK, "#e6d3f8", APR, MINT, "#ffd45c"]),
    pictures: { "opening": hero(2200, 1237, "#ffd05a", `<path d="M0 0H1140L0 1237Z" fill="#ffe08e"/>`, line(1090, 3, ["tall", COB, 300, 1.15], ["stack", RED, 760], ["flat", BRN, 1060, .5])), "opening-phone": hero(1000, 1600, "#ffaf45", line(1230, 2.3, ["tall", COB, 290, 1.1], ["stack", RED, 660], ["flat", BRN, 850, .45])),
      "wide": hero(2000, 1125, "#b0dcff", `<path d="M2000 0V1125H760Z" ${white(.3)}/>`, line(960, 2.9, ["box", GRN, 420], ["flat", COB, 1000], ["bag", RED, 1560])) } },
  "juniper-slow-season": { size: [800, 1000], tile: moon, at: [.56, .48, .78], things: mix(["jar", "box", "hat", "bottle", "cloth", "tall", "stack", "bag", "flat", "crate", "tube", "sheet"], [CRM, CLAY, pal("#8fc7c1", "#5fa39c", "#14302f"), BRN, NVY, BUT], [PINK, "#ffe7a8", SKY, APR, "#e6d3f8", MINT]),
    pictures: { "opening": hero(1200, 1500, "#ffcfa6", ball(600, 760, 430, "#ffe0c4"), place("box", CLAY, 430, 1010, 2.2), place("jar", CRM, 800, 1010, 2.2)), "opening-2": hero(1200, 1500, "#a9dfca", ball(600, 760, 430, "#c9efdf"), place("cloth", NVY, 420, 1010, 1.9), place("hat", BUT, 800, 1010, 1.8)),
      "wide": hero(2000, 1125, "#c3efdc", ball(1000, 620, 480, "#a3dfc5"), line(970, 2.7, ["jar", BRN, 680], ["stack", CRM, 1100, 1.1], ["box", CLAY, 1530, .8])) } },
  "starter-homeware": { size: [800, 1000], tile: arch, at: [.66, .62, .86], things: mix(["box", "bottle", "hat", "cloth", "tall", "stack", "bag", "jar", "flat", "crate", "tube", "sheet"], [CLAY, STN, CLAY, STN, WINE], ["#cfe6d5", "#ffe0b8", "#f7c3a4", "#d0e2f1"]),
    pictures: { "opening": hero(2400, 1600, "#fee3c8", doorway(170, 960, 220, 1600, "#f7c3a4"), place("tall", STN, 760, 1490, 3.6), place("box", CLAY, 430, 1490, 2.3), place("hat", WINE, 1010, 1490, 1.8)), "opening-phone": hero(1000, 1500, "#fee3c8", doorway(100, 800, 540, 1500, "#f7c3a4"), place("tall", STN, 610, 1410, 2.6), place("box", CLAY, 340, 1410, 1.8)),
      "pair": hero(1300, 1950, "#d5ecd8", doorway(150, 1000, 400, 1950, "#b7dcbd"), place("bottle", STN, 650, 1760, 4.2)), "pair-2": hero(1300, 1950, "#fee3c8", doorway(150, 1000, 400, 1950, "#f7c3a4"), place("stack", CLAY, 650, 1760, 3.8)) } },
  "starter-denim": { size: [900, 1200], tile: flat, at: [.66, .5, .82], things: mix(["cloth", "box", "stack", "bag", "tall", "flat", "roll", "crate", "hat", "bottle", "tube", "jar"], [DEN, BRN, NVY, CRM, RED], [SKY, APR, MINT, "#e6d3f8"]),
    pictures: { "opening": sheet(2400, 1600, box(2380, 1270, APR, 320, 10, 48) + place("stack", DEN, 520, 1470, 4.3) + place("tall", BRN, 1880, 1470, 4.5) + place("cloth", NVY, 2180, 1500, 1.7)), "opening-phone": sheet(1300, 1950, box(1290, 1580, SKY, 360, 5, 44) + place("stack", DEN, 430, 1290, 2.9) + place("tall", BRN, 910, 1290, 3)),
      "pair": hero(1300, 1950, SKY, place("bag", DEN, 650, 1500, 4.4)), "pair-2": hero(1800, 1200, "#e6d3f8", place("cloth", NVY, 900, 1010, 3.6)) } },
  "starter-photobooks": { size: [800, 1000], tile: (w, h, bg) => box(w * .86, h * .72, bg, h * .2, w * .07, 28), at: [.56, .56, .84], things: mix(["flat", "stack", "frame", "tall", "box", "roll", "bag", "cloth", "crate", "tube", "hat", "jar"], [pal("#f0682f", "#c94e1b", CR), NVY, pal("#7fa9b3", "#5d8893", "#1b1a17"), BRN, CRM], [MINT, "#e6d3f8", APR, SKY]),
    pictures: { "opening": sheet(2880, 1240, box(2860, 880, APR, 350, 10, 40) + line(1100, 3.4, ["frame", INK, 560], ["stack", pal("#7fa9b3", "#5d8893", "#1b1a17"), 1180, 1.25], ["roll", BRN, 1740], ["tall", pal("#d9502f", "#b03b1d", "#f4c6a0"), 2300, 1.1])), "opening-phone": sheet(1200, 1150, box(1190, 860, APR, 285, 5, 36) + line(1010, 2.9, ["stack", pal("#7fa9b3", "#5d8893", "#1b1a17"), 370, 1.15], ["tall", pal("#d9502f", "#b03b1d", "#f4c6a0"), 840, 1.1])) } },
  "starter-riso": { size: [800, 1000], tile: print, at: [.6, .54, .82], things: mix(["roll", "box", "flat", "tall", "stack", "frame", "cloth", "bag", "tube", "crate", "hat", "bottle"], [RB, RY, RR, RP, RR, RY], ["#ffc93a", "#2f4bd8", "#f7a6c4", "#f0452a", "#2f4bd8", "#f7a6c4"]),
    pictures: { "opening": hero(2400, 1250, "#ffc93a", ball(1690, 640, 520, "#f0452a"), place("stack", RB, 1600, 1250, 4.6), place("roll", RP, 2130, 1250, 3.2)), "opening-phone": hero(900, 1350, "#ffc93a", ball(470, 830, 360, "#f0452a"), place("stack", RB, 400, 1350, 3.3), place("roll", RP, 730, 1350, 2)) } },
  "starter-mural": { size: [900, 1100], tile: flat, at: [.72, .56, .84], things: [["box", RED, PINK], ["bottle", COB, BUTTER], ["sheet", LIL, MINT], ["jar", CRM, SKY], ["bag", BUT, LILAC], ["tall", BRN, SKY], ["cloth", MNT, APR], ["stack", RED, BUTTER], ["crate", BRN, MINT], ["hat", COB, PINK], ["flat", LIL, BUTTER], ["tube", RED, SKY]] },
  "starter-spectrum": { size: null, tile: none, things: [["#e8782f", "#c96020", "#fff1dc", "#ffd9a8"], ["#f0b92c", "#d39d17", "#fffbe6", "#fff3b8"], ["#3f6fd1", "#2f56ab", "#dfeaff", "#dfeaff"], ["#ee5f7f", "#cf4464", "#ffe3ea", "#ffe3ea"]].flatMap((c, i) => [["hat", "tall", "cloth"], ["bag", "stack", "bottle"], ["box", "jar", "tall"], ["tube", "stack", "sheet"]][i].map((t) => [t, pal(...c), ""])) },
  "starter-roster": { size: null, tile: none, things: mix(["box", "cloth", "bottle", "hat", "stack", "crate", "jar", "tube", "bag", "flat", "tall", "sheet"], [GOLD, CRM, BRN, PNK], [""]), pictures: { "steps": sheet(715, 1100, place("stack", pal("#b3231a", "#8f1a13", CR, "#ff9f6b"), 357, 1090, 3.6)) } },
  "starter-tableau": { size: null, tile: none, things: mix(["box", "sheet", "hat", "tall", "stack", "cloth", "jar", "crate", "bag", "tube", "bottle", "flat"], [RED, LIL, COB, BRN, MNT, PNK, CRM], [""]),
    pictures: { "opening": room("#f1b8a7", "#c8855c", 800, place("frame", BRN, 1560, 470, 1) + place("frame", CRM, 1790, 470, .85) + place("sofa", CRM, 1010, 950, 1.85) + place("stack", RED, 360, 960, 1.5) + place("tall", BRN, 560, 950, 1.35) + place("sheet", LIL, 1660, 960, 1.75) + place("tube", COB, 1330, 1060, 1.2) + place("box", MNT, 690, 1065, .95)),
      "opening-2": room("#abc7e9", "#dbc6a2", 860, place("sofa", BUT, 1040, 1000, 1.7) + place("crate", BRN, 470, 1000, 1.7) + place("bottle", COB, 470, 800, 1.15) + place("sheet", CRM, 1660, 1010, 1.8) + place("box", RED, 1330, 1070, 1.05)),
      "opening-3": room("#efc760", "#8e5a3c", 820, place("sheet", CRM, 900, 980, 2.1) + place("stack", COB, 1330, 990, 1.9) + place("tall", BRN, 1580, 985, 1.7) + place("crate", RED, 520, 1000, 1.6) + place("hat", PNK, 520, 804, 1.1)) } },
  "starter-duo": { size: [880, 1100], tile: flat, at: [.74, .6, .82], things: mix(ALL, [RED, COB, PNK, GRN, BUT, CRM], ["#f4c5b0", "#f5cf4f", "#bfe0d0", "#d0e2f1", "#e6d3f8", "#f7bfd0"]),
    pictures: { "opening": hero(880, 1100, "#f4c5b0", place("box", RED, 440, 880, 3.5)), "opening-2": hero(880, 1100, "#f5cf4f", place("stack", COB, 440, 920, 3.4)), "opening-3": hero(880, 1100, "#2b5e58", place("cloth", PNK, 440, 860, 3.1)) } },
};
