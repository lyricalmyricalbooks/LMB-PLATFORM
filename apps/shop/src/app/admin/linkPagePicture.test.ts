import { expect, test } from "vitest";
import { storyLines, storyLook } from "./linkPagePicture";

const width = (line: string) => line.length;
test("breaks words into lines that fit, and says when there was more", () => {
  expect(storyLines("New in the shop", 10, width)).toEqual(["New in the", "shop"]);
  expect(storyLines("one two three four", 5, width, 2)).toEqual(["one", "two…"]);
  expect(storyLines("Extraordinary", 5, width)).toEqual(["Extraordinary"]);
});
test("wears the website's own colours", () => {
  expect(storyLook({ backgroundColor: "#fff8ee", textColor: "#201a14", bodyFont: "Inter" })).toEqual({ back: "#fff8ee", ink: "#201a14", heading: "Inter", body: "Inter" });
});
