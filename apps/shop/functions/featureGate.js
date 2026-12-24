// Whether the platform's control room leaves a feature on for this shop, asked on the server before anything new starts
// (shared/featureSwitches.ts has the list; settings/website `featuresOff` is what the control room wrote).
"use strict";
const { featureOn, featuresOff } = require("./shared/featureSwitches");

/** settings/website as it is saved; {} when it can't be read, so a hiccup never switches a shop's features off. */
async function websiteOf(db) {
  try { return (await db.collection("settings").doc("website").get())?.data?.() || {}; } catch { return {}; }
}
/** True when every one of these features is on for the shop. */
async function shopHas(db, ...ids) {
  const website = await websiteOf(db);
  return ids.every((id) => featureOn(website, id));
}

/** The emails each feature sends to customers: none go while it is off, whatever the owner's own switch says. */
const FEATURE_EMAILS = {
  reviews: ["review_request"],
  bringback: ["first_hello", "missed_you", "still_thinking", "price_drop", "abandoned_cart", "abandoned_cart_step2", "abandoned_cart_step3"],
  points: ["birthday_treat"],
  welcome: ["welcome_offer"],
  newsletter: ["welcome_offer"],
  launches: ["launch_joined", "launch_early", "launch_out"],
};
/** The email settings with those switched off. Never save what this returns. */
function withoutFeatureEmails(notifications, website) {
  const next = { ...notifications };
  for (const id of featuresOff(website)) for (const key of FEATURE_EMAILS[id] || []) next[key] = { ...next[key], enabled: false };
  return next;
}

module.exports = { shopHas, websiteOf, withoutFeatureEmails, FEATURE_EMAILS };
