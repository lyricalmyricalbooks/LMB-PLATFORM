import { expect, it } from "vitest";
import { reviewPages, reviewPicks } from "./searchReview";

const line = (key: string, to: string, over = {}) => ({ key, kind: key.split(":")[0], product: key.split(":")[1], productId: "", variantId: "", field: "", label: "Google title", from: "", to, ...over });
const change = { changes: [line("home:home:title", "Kiln: mugs"), line("home:home:title", "Kiln: mugs", { twin: true }), line("home:home:description", "Mugs by hand."), line("page:about:title", "Our studio")] } as any;

it("shows each page once, without the line that only keeps Studio in step", () => {
  expect(reviewPages(change).map((p) => [p.key, p.lines.length])).toEqual([["home:home", 2], ["page:about", 1]]);
});

it("sends only the ticked pages, with the owner's own words where they typed some", () => {
  expect(reviewPicks(change, { off: ["page:about"], own: { "home:home:title": "Kiln, Halifax", "home:home:description": "Mugs by hand.", "page:about:title": "Unused" } }))
    .toEqual([{ key: "home:home:title", to: "Kiln, Halifax" }, { key: "home:home:description" }]);
});
