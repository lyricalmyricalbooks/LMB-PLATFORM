// The hard stop on what a test against the real AI may spend (24 December 2026: 42 runs that started by themselves ran up
// the Google bill). ask-test.mjs and site-test.mjs can ask the AI only through spend(), which holds the most each call
// could cost before it goes out and refuses the first one that wouldn't fit.
//
//   AI_TEST_MAX_USD   the amount the owner said yes to for this one run, at most MOST_USD. Missing: nothing is asked.
//
// It also refuses to run on GitHub or any other build machine, so no job can start one, by itself or by hand.
import { PRICES } from "../../../services/helper/config.js";

export const MOST_USD = 1;

export function aiTestPurse(env = {}, print = console.log) {
  if (env.CI || env.GITHUB_ACTIONS) throw new Error("Tests that ask a real AI never run on GitHub: they cost real money.");
  const max = Number(env.AI_TEST_MAX_USD);
  if (!(max > 0 && max <= MOST_USD)) {
    throw new Error(`This test costs real money. Ask the owner first, then set AI_TEST_MAX_USD to the amount they said yes to (at most ${MOST_USD}).`);
  }
  print(`This run stops by itself before it has cost US$${max.toFixed(2)}.`);
  const limit = max * 1e6;
  let used = 0; // millionths of a US dollar: finished calls at their real size, calls in flight at the most they could cost
  return {
    usedUsd: () => used / 1e6,
    /** Asks once. A call that fails stays counted at its most, since Google may still charge for it. */
    async spend(model, body, ask) {
      const price = Object.hasOwn(PRICES, model) ? PRICES[model] : null;
      const refuse = (words) => { throw Object.assign(new Error(words), { status: 402 }); };
      if (!price) refuse(`${model} has no price in services/helper/config.js, so its cost can't be limited.`);
      const cost = (read, written) => Math.ceil(read * price[0] + written * price[1]);
      const most = cost(Math.ceil(JSON.stringify(body).length / 3), body.generationConfig.maxOutputTokens);
      if (used + most > limit) refuse(`Stopped: the next question could pass the US$${max.toFixed(2)} the owner agreed to.`);
      used += most;
      const data = await ask();
      const said = data?.usageMetadata;
      if (said) used += cost(Number(said.promptTokenCount) || 0, (Number(said.candidatesTokenCount) || 0) + (Number(said.thoughtsTokenCount) || 0)) - most;
      return data;
    },
  };
}
