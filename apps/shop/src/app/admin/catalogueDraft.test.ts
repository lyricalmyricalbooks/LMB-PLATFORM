import { expect, it, vi } from "vitest";
import { fileKey, matchSession, packMatches, unpackMatches } from "./catalogueDraft";

it("restores matches without saving headings or assigning identifiers", async () => {
  const headings = ["Private label"];
  const saved = packMatches(headings, { "Private label": "title" });
  expect(saved).not.toContain("Private");
  expect(unpackMatches(headings, [], saved)).toEqual({ "Private label": "title" });
  expect(() => unpackMatches(headings, ["title"], saved)).toThrow();
  expect(() => unpackMatches(headings, [], '[[0,"id"]]')).toThrow();
  expect(await fileKey("a", headings)).not.toEqual(await fileKey("b", headings));
});
it("orders changes and stops after another device saves", async () => {
  const save = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  const change = matchSession({ read: vi.fn(), save }, "file", null);
  expect(await Promise.all([change("a"), change("b"), change("c")])).toEqual([true,false,false]);
  expect(save.mock.calls).toEqual([["file",null,"a"],["file","a","b"]]);
});
