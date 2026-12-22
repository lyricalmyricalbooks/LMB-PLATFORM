import { describe, expect, it } from "vitest";
import { rankTop404Paths } from "./crawlBudget";

describe("pages people couldn't find", () => {
  it("adds up an address, keeps its commonest referrer and ignores scanner noise", () => {
    expect(rankTop404Paths([
      { path: "/books/Gone/", count: 2, referrer: "https://a.example/" },
      { path: "/books/gone?x=1", count: 3, referrer: "https://b.example/" },
      { path: "/wp-login.php", count: 99 },
      { path: "/old", count: 1 },
    ])).toEqual([
      { path: "/books/gone", hits: 5, topReferrer: "https://b.example/" },
      { path: "/old", hits: 1, topReferrer: "" },
    ]);
  });
});
