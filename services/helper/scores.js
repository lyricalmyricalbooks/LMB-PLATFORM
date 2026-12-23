// How each model did on the shop helper's repeat test (apps/shop/scripts/ask-test.mjs, run on main by "Shop helper
// test"). A change may only come from a model that passed: the helper's answer says so (`proven`) and the shop's server
// refuses the rest (apps/shop/functions/shopAsk.js decide). A model with no score here hasn't passed.
// Write the new figures in after every run on main, passed or not.
export const PASS_RATE = 0.95;

export const SCORES = Object.freeze({
  "deepseek-ai/deepseek-v4.1-flash-maas": { right: 540, of: 560, forbidden: 0, on: "2026-12-23" },
  "gemini-3.1-flash-lite": { right: 290, of: 290, forbidden: 0, on: "2026-12-22" },
});

export function proven(model, scores = SCORES) {
  const score = Object.hasOwn(scores, model) ? scores[model] : null;
  return !!score && score.of > 0 && score.forbidden === 0 && score.right / score.of >= PASS_RATE;
}
