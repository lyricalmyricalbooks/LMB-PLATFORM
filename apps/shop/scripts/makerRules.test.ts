import { expect, it } from "vitest";
// @ts-ignore - plain ESM build script
import { makerRulesCurrent } from "./build-maker-rules.mjs";

it("the server's copy of the maker page's figures is up to date (node scripts/build-maker-rules.mjs)", async () => {
  expect(await makerRulesCurrent()).toBe(true);
});
