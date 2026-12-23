// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { asMoveFile, fileWords, matchPhotos, needsLook, readDropped } from "./readFiles";

const photo = (name: string) => new File(["x"], name, { type: "image/jpeg" });

describe("photos dropped at the end", () => {
  const items = [{ id: "1", title: "Clay vase" }, { id: "2", title: "Clay vase, tall" }, { id: "3", title: "Café cup" }];
  it("go to the product they are named after, the longest name first, and the rest are left over", () => {
    const { pairs, left } = matchPhotos(["clay-vase_front.jpg", "clay-vase-tall.jpg", "Cafe_Cup 2.jpg", "Cafe_Cup 1.jpg", "IMG_2041.jpg"].map(photo), items);
    expect(Object.fromEntries(pairs.map((p) => [p.product.id, p.photos.map((f) => f.name)]))).toEqual({ 1: ["clay-vase_front.jpg"], 2: ["clay-vase-tall.jpg"], 3: ["Cafe_Cup 1.jpg", "Cafe_Cup 2.jpg"] });
    expect(left.map((f) => f.name)).toEqual(["IMG_2041.jpg"]);
  });
});

describe("files dropped in", () => {
  it("photos wait for the end, and a folder of files says what to do", async () => {
    const got = await readDropped([photo("a.jpg"), new File(["x"], "export.zip"), new File(["Name,Price\nBlue mug,20\n"], "mugs.csv")]);
    expect(got.photos).toHaveLength(1);
    expect(got.problems).toEqual(["export.zip is a folder of files. Open it on your computer and drop in the files inside."]);
    expect(got.files.map((f) => [f.kind, fileWords(f).title])).toEqual([["products", "1 product"]]);
  });

  it("only a list with something we couldn't place needs a look", () => {
    expect(needsLook(asMoveFile("a.csv", "Name,Price,In stock\nBlue mug,20,3\n"))).toBe(false);
    expect(needsLook(asMoveFile("b.csv", "What it is,Price,Notes to self\nBlue mug,20,window\n"))).toBe(true);
  });
});
