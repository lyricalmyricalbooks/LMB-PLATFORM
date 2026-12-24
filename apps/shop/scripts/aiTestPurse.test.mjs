// The stop on real AI tests, tried with made-up answers: nothing here asks an AI.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { aiTestPurse, MOST_USD } from "./aiTestPurse.mjs";

const MODEL = "deepseek-ai/deepseek-v4.1-flash-maas";
const quiet = () => {};
const body = { contents: [{ role: "user", parts: [{ text: "x".repeat(30_000) }] }], generationConfig: { maxOutputTokens: 8192 } };
const answer = (read, written) => ({ usageMetadata: { promptTokenCount: read, candidatesTokenCount: written } });

describe("the stop on real AI tests", () => {
  it("asks nothing without an agreed amount, above the most, or on GitHub", () => {
    for (const env of [{}, { AI_TEST_MAX_USD: "" }, { AI_TEST_MAX_USD: "lots" }, { AI_TEST_MAX_USD: "0" }, { AI_TEST_MAX_USD: String(MOST_USD + 0.01) }]) {
      expect(() => aiTestPurse(env, quiet)).toThrow(/costs real money/);
    }
    expect(() => aiTestPurse({ AI_TEST_MAX_USD: "0.5", GITHUB_ACTIONS: "true" }, quiet)).toThrow(/never run on GitHub/);
    expect(() => aiTestPurse({ AI_TEST_MAX_USD: "0.5", CI: "true" }, quiet)).toThrow(/never run on GitHub/);
  });

  it("stops a run that would go on for ever, before the amount is passed", async () => {
    const purse = aiTestPurse({ AI_TEST_MAX_USD: "0.10" }, quiet);
    let asked = 0;
    const run = async () => { for (;;) await purse.spend(MODEL, body, async () => { asked += 1; return answer(10_000, 2_000); }); };
    await expect(Promise.all([run(), run(), run(), run()])).rejects.toThrow(/Stopped/);
    expect(asked).toBeGreaterThan(5);
    expect(purse.usedUsd()).toBeLessThanOrEqual(0.1);
  });

  it("counts a failed call at its most, and won't ask a model without a price", async () => {
    const purse = aiTestPurse({ AI_TEST_MAX_USD: "0.02" }, quiet);
    await expect(purse.spend(MODEL, body, async () => { throw new Error("timed out"); })).rejects.toThrow("timed out");
    await expect(purse.spend(MODEL, body, async () => answer(1, 1))).rejects.toThrow(/Stopped/);
    await expect(purse.spend("someone/new-model", body, async () => answer(1, 1))).rejects.toThrow(/no price/);
  });

  it("is really in front of both tests: started without a yes, they end before anything is asked", () => {
    for (const name of ["ask-test.mjs", "site-test.mjs"]) {
      const { AI_TEST_MAX_USD: _yes, ...env } = process.env;
      let words = "";
      // A made-up sign-in: were the stop missing, Google would refuse this and the words would be different.
      try { execFileSync(process.execPath, [fileURLToPath(new URL(name, import.meta.url))], { env: { ...env, GOOGLE_TOKEN: "made-up" }, encoding: "utf8", stdio: "pipe", timeout: 60_000 }); } catch (error) { words = error.stderr; }
      expect(words).toMatch(/costs? real money/);
    }
  }, 130_000);
});
