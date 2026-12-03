// The AI crawler switch (search helpers plan, 3 December 2026; Marketing › Search › Let AI tools read my shop).
// One setting, `aiCrawlers` in settings/website: missing or true lets AI tools read the shop (the default, as on Shopify
// and Squarespace); false asks the known AI readers to stay away in robots.txt and takes llms.txt down. Google Search,
// Google Shopping and the social feeds are never named here, so turning it off never hides the shop from them.
// Pure: the publish run (scripts/sitemapData.mjs, generate-sitemap.mjs) and the front door (functions/frontDoor.js)
// both use the generated copy in functions/shared/aiCrawlers.js, so the file a shop publishes and the one it is served
// always agree.

/**
 * The AI companies' own reader names, from each company's published crawler list. Google-Extended and
 * Applebot-Extended only say "don't use this for AI": Google Search and Apple's search keep reading the shop.
 */
export const AI_CRAWLERS = [
  "GPTBot", "ChatGPT-User", "OAI-SearchBot",
  "ClaudeBot", "Claude-User", "Claude-SearchBot", "anthropic-ai",
  "PerplexityBot", "Perplexity-User",
  "Google-Extended", "Applebot-Extended",
  "CCBot", "Bytespider", "Amazonbot", "meta-externalagent", "cohere-ai", "Diffbot", "MistralAI-User",
] as const;

/** Whether the shop lets AI tools read it: only an explicit `false` turns it off. */
export function aiCrawlersAllowed(settings: unknown): boolean {
  return (settings as { aiCrawlers?: unknown } | null | undefined)?.aiCrawlers !== false;
}

const BLOCK_START = "# AI tools: this shop asked not to be read (Marketing › Search)";

/**
 * robots.txt with the AI readers asked to stay away, added before the Sitemap line (or at the end). Each reader gets
 * its own group, which it follows instead of the `User-agent: *` one; everyone else reads the file as before.
 * Safe to run twice: a file that already has the block comes back unchanged.
 */
export function withAiCrawlersBlocked(robots: string): string {
  const text = String(robots || "");
  if (text.includes(BLOCK_START)) return text;
  const block = `${BLOCK_START}\n${AI_CRAWLERS.map((name) => `User-agent: ${name}\nDisallow: /\n`).join("\n")}`;
  const at = text.search(/^Sitemap:/m);
  if (at === -1) return `${text.replace(/\n*$/, "\n")}\n${block}`;
  return `${text.slice(0, at).replace(/\n*$/, "\n")}\n${block}\n${text.slice(at)}`;
}

/** The robots.txt to publish or serve for these settings. */
export function robotsFor(robots: string, settings: unknown): string {
  return aiCrawlersAllowed(settings) ? String(robots || "") : withAiCrawlersBlocked(robots);
}
