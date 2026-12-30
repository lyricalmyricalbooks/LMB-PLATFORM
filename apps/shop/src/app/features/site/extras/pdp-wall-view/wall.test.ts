import { describe, expect, it } from "vitest";
import { asItLies, frameOf, hang, keepIn, pixelsPerCm, readSize, ROOM_SPOT, sheetOf, sizeOption, sizeRows, sizeText, startSizes, wallGap, wallSize, wallToSave, wallViewOf, WHOLE } from "./wall";

const photo = { url: "https://x.example/a.jpg" };
const options = [{ name: "Frame", values: ["No frame", "Oak"] }, { name: "Size", values: ["30 × 40 cm", "50 × 70 cm"] }];
const variants = options[1].values.flatMap((Size) => options[0].values.map((Frame) => ({ id: Size + Frame, name: `${Frame} / ${Size}`, options: { Frame, Size }, price: 40 })));
const print = { photos: [photo], options, variants, wallView: { on: true, photo: photo.url, ratio: 0.75, crop: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 }, sizes: [] as any[] } };

describe("reading a size from words", () => {
  it.each([
    ["50 × 70 cm", 50, 70], ["18x24 in", 45.72, 60.96], ['8.5" x 11"', 21.59, 27.94], ["300 x 400 mm", 30, 40], ["A3 print", 29.7, 42], ["11 1/2 × 14 in", 29.21, 35.56], ["29,7 x 42 cm", 29.7, 42], ["12½ by 16 inches", 31.75, 40.64],
  ])("%s", (words, w, h) => expect(readSize(words)).toEqual({ w, h }));
  it("counts no unit as the shop's own, and reads nothing into other words", () => {
    expect([readSize("8 x 10", "in"), readSize("8 x 10", "cm")]).toEqual([{ w: 20.32, h: 25.4 }, { w: 8, h: 10 }]);
    expect([readSize("Large"), readSize("0 x 10 cm"), readSize("5000 x 9000 cm"), readSize(null)]).toEqual([null, null, null, null]);
  });
  it("turns the size the way the picture lies", () => {
    expect(asItLies({ w: 30, h: 40 }, WHOLE, 1.5)).toEqual({ w: 40, h: 30 });
    expect(asItLies({ w: 30, h: 40 }, WHOLE, 0.7)).toEqual({ w: 30, h: 40 });
  });
});

describe("a product's setting", () => {
  it("fills the sizes from the choices, saves only what is filled in, and then shows", () => {
    expect(sizeOption(print)).toBe("Size");
    const saved: any = wallToSave(print, "cm");
    expect(saved.wallView.sizes).toEqual([{ key: "30 × 40 cm", w: 30, h: 40 }, { key: "50 × 70 cm", w: 50, h: 70 }]);
    const view = wallViewOf(saved)!;
    expect(wallSize(view, { Size: "50 × 70 cm", Frame: "Oak" }, null)).toMatchObject({ w: 50, h: 70 });
    expect(wallSize(view, {}, null)).toMatchObject({ w: 30 });
    expect(wallSize(view, { Size: "gone" }, null)).toBeNull();
  });
  it("keeps what the owner typed, an emptied box included", () => {
    const typed = { ...print, wallView: { ...print.wallView, sizes: [{ key: "30 × 40 cm", w: 31, h: 41 }, { key: "50 × 70 cm", w: 0, h: 70 }] } };
    expect(startSizes(typed, WHOLE, 0.75, "cm").map((s) => [s.w, s.h])).toEqual([[31, 41], [0, 70]]);
    expect((wallToSave(typed, "cm") as any).wallView.sizes).toHaveLength(1);
  });
  it("stays away until it is on, marked, sized and its photo is still there", () => {
    const good = wallToSave(print, "cm") as any;
    expect(wallViewOf(good)).not.toBeNull();
    for (const bad of [{ on: false }, { sizes: [] }, { photo: "https://x.example/gone.jpg" }, { ratio: 0 }, { crop: { x: 0.9, y: 0, w: 0.5, h: 1 } }]) expect(wallViewOf({ ...good, wallView: { ...good.wallView, ...bad } })).toBeNull();
    expect(wallViewOf({})).toBeNull();
    const one = { photos: [photo], wallView: { on: true, photo: photo.url, ratio: 1, crop: WHOLE, sizes: [] } };
    expect([wallGap(one, "cm"), wallGap(good, "cm"), wallGap({ ...one, photos: [] }, "cm")]).toEqual(["size", "", "photo"]);
    const off = { wallView: { on: false } };
    expect(wallToSave(off, "cm")).toBe(off);
  });
  it("sizes one product once, editions each, and one size for all when the owner says no option changes it", () => {
    expect(sizeRows({})).toEqual([{ key: "", name: "" }]);
    expect(sizeRows({ variants: [{ id: "a", name: "A3" }, { id: "b", name: "A2", notMade: true }] })).toEqual([{ key: "a", name: "A3" }]);
    expect(sizeRows(print, "")).toEqual([{ key: "", name: "" }]);
    const all: any = { ...print, wallView: { ...print.wallView, option: "", sizes: [{ key: "", w: 20, h: 30 }] } };
    expect(wallSize(wallViewOf(all)!, { Size: "50 × 70 cm" }, variants[3])).toMatchObject({ w: 20 });
  });
});

describe("drawing it", () => {
  it("draws a frame only when the choice is a framed one", () => {
    expect([frameOf({ Frame: "No frame" }), frameOf({ Frame: "Oak" }), frameOf({ Frame: "Black metal" }), frameOf({ Finish: "Unframed" }), frameOf({ Finish: "Framed" }), frameOf({ Colour: "Black" }), frameOf({}, "Framed, white"), frameOf({ Cadre: "Sans cadre" }), frameOf({ Frame: "Natural color" })])
      .toEqual(["", "oak", "black", "", "oak", "", "white", "", "oak"]);
  });
  it("never hangs a big picture behind the furniture or off the top or sides", () => {
    for (const room of Object.keys(ROOM_SPOT) as (keyof typeof ROOM_SPOT)[]) for (const [w, h] of [[20, 30], [100, 70], [120, 180], [300, 90]]) for (const shape of [0.8, 1.6]) {
      const at = hang(room, w, h, shape);
      expect(at.y - h / 2).toBeGreaterThan(ROOM_SPOT[room].top);
      expect(at.y + h / 2).toBeLessThan(at.span - 36);
      expect(Math.abs(at.x) + w / 2).toBeLessThan((at.span * shape) / 2);
    }
  });
  it("works out the size of a photo from two marks, and refuses marks on top of each other", () => {
    expect(pixelsPerCm({ x: 10, y: 0 }, { x: 10, y: 406 }, 203)).toBe(2);
    expect([pixelsPerCm({ x: 0, y: 0 }, { x: 0, y: 5 }, 203), pixelsPerCm({ x: 0, y: 0 }, { x: 0, y: 500 }, 0), pixelsPerCm({ x: 0, y: 0 }, { x: 0, y: 500 }, NaN)]).toEqual([0, 0, 0]);
    expect(keepIn({ x: -5, y: 900 }, 100, 800)).toEqual({ x: 0, y: 800 });
    expect([sheetOf("CA"), sheetOf("FR")]).toEqual([27.94, 29.7]);
    expect([sizeText({ w: 45.72, h: 60.96 }, "in"), sizeText({ w: 50, h: 70 }, "cm")]).toEqual(["18 × 24 in", "50 × 70 cm"]);
  });
});
