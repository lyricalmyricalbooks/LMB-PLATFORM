import { expect, it } from "vitest";
import { nameFit, rowPhotos, rowVars } from "./rowLayout";

it("the names share one size, made for the longest of them", () => {
  expect(rowVars({}, ["Rye", "Seeded country loaf"])).toMatchObject({ "--row-letters": 19 });
  expect(rowVars({}, ["Rye"])).toMatchObject({ "--row-letters": 6 });
  expect(rowVars({}, [undefined])).not.toHaveProperty("--row-name");
});
it("an owner's own sizes stay inside what a page can hold", () => {
  expect(rowVars({ rowNameSize: 900, rowHeight: 10, rowLineWidth: 0 }, ["Rye"])).toMatchObject({ "--row-name": "160px", "--row-h": "64px", "--row-h-phone": "60px", "--row-line": "0px" });
  expect(rowVars({ rowNameSize: "" }, ["Rye"])).not.toHaveProperty("--row-name");
});
it("the photos stand where the owner asks, and in turn when nothing was picked", () => {
  expect(rowPhotos({ rowPhotos: "none" })).toBe("none");
  expect(rowPhotos({})).toBeUndefined();
  expect(rowPhotos({ rowPhotos: "sideways" })).toBeUndefined();
});
it("a name across the page is sized by its longest word", () => {
  expect((nameFit({}, "Marmalade") as any)["--fit-letters"]).toBe(9);
  expect((nameFit({}, "Rye") as any)["--fit-letters"]).toBe(5);
});
