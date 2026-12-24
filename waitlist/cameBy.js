// How a visitor came to Colophon's website: one of a short list of kinds, worked out on the page from where the browser
// says the visit came from. The address itself is never sent or kept. Shared by the pages (visit.js), the platform's
// door (signup/visits.js) and the control room (growth.js).
export const CAME_BY = Object.freeze(["invite", "campaign", "google", "search", "instagram", "facebook", "tiktok", "youtube", "pinterest", "reddit", "assistant", "link", "typed"]);

const WORDS = Object.freeze({
  invite: "Another shop’s invite", campaign: "One of your campaigns", google: "Google", search: "Another search page", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok",
  youtube: "YouTube", pinterest: "Pinterest", reddit: "Reddit", assistant: "An AI assistant", link: "A link on another website", typed: "Typed the address",
});
export const cameByWords = (id) => WORDS[id] ?? WORDS.link;

/** A campaign's own link is /go/<name> (control-room/marketing.js). The name travels on in the address as `?go=<name>`. */
export const GO_NAME = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

const PLACES = [
  [/(^|\.)google\.[a-z.]+$/, "google"], [/(^|\.)(bing|duckduckgo|ecosia|yahoo|brave|qwant)\.[a-z.]+$/, "search"],
  [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)(facebook\.com|fb\.com|messenger\.com)$/, "facebook"], [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"], [/(^|\.)(pinterest\.[a-z.]+|pin\.it)$/, "pinterest"], [/(^|\.)(reddit\.com|redd\.it)$/, "reddit"],
  [/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/, "assistant"],
];

/** The kind of visit, or null when the visitor was already on this website. `search` is the page's own "?…". */
export function cameBy({ referrer = "", host = "", search = "" } = {}) {
  const asked = new URLSearchParams(search);
  if (asked.get("from")) return "invite";
  if (GO_NAME.test(asked.get("go") ?? "")) return "campaign";
  let place = "";
  try { place = new URL(referrer).hostname.toLowerCase(); } catch { /* none: typed, or an app that doesn't say */ }
  if (place && place === host.toLowerCase()) return null;
  // Our own posts can say where they are, for apps that open links without saying so (?utm_source=instagram).
  const said = (asked.get("utm_source") ?? "").toLowerCase();
  if (CAME_BY.includes(said)) return said;
  if (!place) return "typed";
  if (place === "gemini.google.com") return "assistant";
  return PLACES.find(([test]) => test.test(place))?.[1] ?? "link";
}
