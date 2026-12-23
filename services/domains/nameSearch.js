// "Find your name" (plan "Get your web address", step three, 23 December 2026): which names are free, and what each
// costs every year, before the press goes to a seller to buy one. Colophon sells nothing: the press buys in its own
// name at a seller, and we notice when it's done (domains.js `watchFor`).
//
// Each registry is asked directly (its public RDAP answer: 404 is "nobody has it", 200 is "taken"), which is free and
// takes about a tenth of a second. A registry that is busy or down reads as "unknown", never as free. A registry
// doesn't say that a free name is a costly "premium" one, so the seller's own price is always the last word.
import { domainProblem, normalDomain } from "./names.js";

/**
 * The endings we look at: the registry's public address, and the yearly price in US dollars at Cloudflare, which sells
 * at cost, so it is the lowest honest price (`null`: Cloudflare doesn't sell it, so no price is shown). The yearly
 * price is the renewal, never a first-year offer. Checked on 23 December 2026 at cfdomainpricing.com.
 */
export const ENDINGS = Object.freeze({
  com: { registry: "https://rdap.verisign.com/com/v1/", yearly: 11.17, note: "The one everyone knows" },
  ca: { registry: "https://rdap.ca.fury.ca/rdap/", yearly: 9.19, note: "For shops in Canada", only: ["CA"] },
  "co.uk": { registry: "https://rdap.nominet.uk/uk/", yearly: 5.3, note: "For shops in Britain", only: ["GB"] },
  fr: { registry: "https://rdap.nic.fr/", yearly: null, note: "For shops in France", only: ["FR"] },
  nl: { registry: "https://rdap.sidn.nl/", yearly: null, note: "For shops in the Netherlands", only: ["NL"] },
  "com.au": { registry: "https://rdap.cctld.au/rdap/", yearly: null, note: "For shops in Australia", only: ["AU"] },
  shop: { registry: "https://rdap.gmoregistry.net/rdap/", yearly: 30.2, note: "Says what you do" },
  store: { registry: "https://rdap.radix.host/rdap/", yearly: 42.2, note: "Says what you do" },
  studio: { registry: "https://rdap.identitydigital.services/rdap/", yearly: 40.2, note: "For makers and services" },
  org: { registry: "https://rdap.publicinterestregistry.org/rdap/", yearly: 11.2, note: "For groups and causes" },
  net: { registry: "https://rdap.verisign.com/net/v1/", yearly: 11.86, note: "Close to .com" },
});
const LOCAL = Object.freeze({ CA: "ca", GB: "co.uk", FR: "fr", NL: "nl", AU: "com.au" });

/** The ending we know of a full name, or null. */
export const endingOf = (name) => Object.keys(ENDINGS).sort((a, b) => b.length - a.length).find((e) => String(name).endsWith(`.${e}`)) ?? null;

const plain = (text) => String(text ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’]/g, "");
const wordsOf = (text) => plain(text).split(/[^a-z0-9]+/).filter(Boolean);
const FILLER = new Set(["and", "the", "of", "a", "an", "inc", "ltd", "llc", "co"]);
const MOST = 9;

/**
 * Names to look up for what was typed, best first. A whole address ("fernandkiln.ca") is looked up as typed, with the
 * same name under the other endings after it.
 */
export function nameIdeas(query, { country = "", kind = "" } = {}) {
  const typed = normalDomain(String(query ?? "").trim().toLowerCase().replace(/\s+/g, "")).replace(/^www\./, "");
  const ending = typed.includes(".") ? endingOf(typed) : null;
  const words = wordsOf(ending ? typed.slice(0, -ending.length - 1) : query);
  const base = words.join("").slice(0, 50);
  if (base.length < 2) return [];
  const short = words.filter((w) => !FILLER.has(w)).join("").slice(0, 50);
  const local = LOCAL[String(country).toUpperCase()];
  const tail = kind === "services" ? "studio" : "shop";
  const ideas = [
    ...(ending ? [`${base}.${ending}`] : []),
    ...(local ? [`${base}.${local}`] : []),
    `${base}.com`,
    ...(kind === "services" ? [`${base}.studio`] : [`${base}.shop`]),
    ...(base.endsWith(tail) ? [] : [`${base}${tail}.com`, ...(local ? [`${base}${tail}.${local}`] : [])]),
    ...(short.length > 2 && short !== base ? [`${short}.com`, ...(local ? [`${short}.${local}`] : [])] : []),
    ...(words.length > 1 ? [`${words.join("-").slice(0, 50)}.com`] : []),
    `${base}.${kind === "services" ? "org" : "store"}`,
  ];
  return [...new Set(ideas)].filter((n) => !domainProblem(n)).slice(0, MOST);
}

/** `ask(name)` -> "free" | "taken" | "unknown", remembered for ten minutes. */
export function registryClient({ fetch, resolveNs = null, timeoutMs = 4000, now = () => Date.now(), rememberMs = 600_000, most = 2000 }) {
  const known = new Map();
  async function look(name) {
    const ending = endingOf(name);
    if (ending) {
      try {
        const response = await fetch(`${ENDINGS[ending].registry}domain/${encodeURIComponent(name)}`, { headers: { Accept: "application/rdap+json, application/json" }, redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
        await response.body?.cancel?.();
        if (response.status === 404) return "free";
        if (response.ok) return "taken";
      } catch { /* asked another way below */ }
    }
    // A name with servers is taken. One without may be taken too (just bought, say), so that is no answer.
    try { if ((await resolveNs?.(name))?.length) return "taken"; } catch { /* no answer */ }
    return "unknown";
  }
  return {
    async ask(name, { fresh = false } = {}) {
      const have = known.get(name);
      if (!fresh && have && now() - have.at < rememberMs) return have.state;
      const state = await look(name);
      if (state !== "unknown") {
        if (known.size >= most) known.delete(known.keys().next().value);
        known.set(name, { state, at: now() });
      }
      return state;
    },
  };
}

/** The list the press picks from: free names first, then ones we couldn't check, then what it asked for but is taken. */
export async function searchNames({ query, country = "", kind = "", registries }) {
  const ideas = nameIdeas(query, { country, kind });
  const found = await Promise.all(ideas.map(async (name, i) => {
    const { yearly, note } = ENDINGS[endingOf(name)];
    return { name, state: await registries.ask(name), yearly: yearly === null ? null : Math.round(yearly), currency: "USD", note, i };
  }));
  const rank = { free: 0, unknown: 1, taken: 2 };
  const sorted = found.sort((a, b) => rank[a.state] - rank[b.state] || a.i - b.i);
  // Only the first taken names are worth saying: the ones the press most likely wanted.
  const taken = sorted.filter((n) => n.state === "taken").slice(0, 2);
  // What an ending is for is said once, on the first name with it.
  const said = new Set();
  return [...sorted.filter((n) => n.state !== "taken").slice(0, 5), ...taken].map(({ i, ...name }) => {
    const note = said.has(name.note) ? "" : name.note;
    said.add(name.note);
    return { ...name, note };
  });
}
