import { expect, it } from "vitest";
import { moveCorner } from "./WallSetting";

it("moves one corner, never past the opposite one or off the photo", () => {
  const crop = { x: 0.2, y: 0.2, w: 0.6, h: 0.6 };
  expect(moveCorner(crop, "tl", 0.1, 0.3)).toEqual({ x: 0.1, y: 0.3, w: 0.7, h: 0.5 });
  expect(moveCorner(crop, "br", 2, 2)).toEqual({ x: 0.2, y: 0.2, w: 0.8, h: 0.8 });
  expect(moveCorner(crop, "tr", 0, 0.99)).toEqual({ x: 0.2, y: 0.72, w: 0.08, h: 0.08 });
});
