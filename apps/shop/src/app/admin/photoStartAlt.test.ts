import { describe, expect, it } from "vitest";
import { followPhotoAlts, isStartingAlt, needsDescribing, startingAlt, startingView } from "./photoStartAlt";

describe("starting photo descriptions (sizes and colours plan step 13)", () => {
  it("describes a photo from the name, the colour and one tap on a view", () => {
    expect(startingAlt("Linen work shirt")).toBe("Linen work shirt");
    expect(startingAlt("Linen work shirt", "Red", "back")).toBe("Linen work shirt in red, from the back");
    expect(startingAlt("Mug", "RAL 9005")).toBe("Mug in RAL 9005");
    expect(startingAlt("", "Red")).toBe("");
    expect(startingView("Linen work shirt in red, from the back", "Linen work shirt", "Red")).toBe("back");
  });
  it("still asks for words when a photo only has the product's name", () => {
    const photo = (altText: string, more = {}) => ({ url: "https://x.example/a.webp", altText, ...more });
    expect(needsDescribing(photo("Mug"), "Mug")).toBe(true);
    expect(needsDescribing(photo("IMG_1234"), "Mug")).toBe(true);
    expect(needsDescribing(photo("A speckled mug held in two hands"), "Mug")).toBe(false);
    expect(needsDescribing(photo("", { videoUrl: "https://x.example/a.mp4" }), "Mug")).toBe(false);
  });
  it("treats blanks, file names and its own words as following, never the owner's", () => {
    expect(isStartingAlt("", "Shirt")).toBe(true);
    expect(isStartingAlt("IMG_1234", "Shirt")).toBe(true);
    expect(isStartingAlt("Shirt, close up", "Shirt")).toBe(true);
    expect(isStartingAlt("Ana wearing the shirt by the lake", "Shirt")).toBe(false);
  });
  it("follows a rename and a colour picked, keeping the view", () => {
    const prev: any = { title: "Shirt", photos: [{ id: "a", url: "/a.jpg", altText: "Shirt, from the back" }, { id: "b", url: "/b.jpg", altText: "My own words" }, { id: "v", videoUrl: "/v.mp4", altText: "" }] };
    const renamed = followPhotoAlts(prev, { ...prev, title: "Linen shirt" });
    expect(renamed.photos.map((p: any) => p.altText)).toEqual(["Linen shirt, from the back", "My own words", ""]);
    const coloured = followPhotoAlts(renamed, { ...renamed, photos: renamed.photos.map((p: any) => (p.id === "a" ? { ...p, choice: "Oat" } : p)) });
    expect(coloured.photos[0].altText).toBe("Linen shirt in oat, from the back");
    expect(followPhotoAlts(prev, { ...prev, price: 5 })).toEqual({ ...prev, price: 5 });
  });
});
