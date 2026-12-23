import { describe, expect, it } from "vitest";
import { STOCKROOM_ITEM_PREFIX, STOCKROOM_PAGES } from "../combined";
import { pageLook } from "./areas";
import { NAV, navPages } from "./nav";

describe("every page has its picture", () => {
  it.each(navPages(NAV).map((p) => p.id))("%s", (id) => { expect(pageLook(id).icon).toBeTruthy(); });
  it("stockroom pages too, each with its own look", () => {
    for (const page of STOCKROOM_PAGES) expect(pageLook(STOCKROOM_ITEM_PREFIX + page.id).icon, page.id).toBeTruthy();
  });
});
