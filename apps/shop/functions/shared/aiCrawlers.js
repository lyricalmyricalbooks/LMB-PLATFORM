// GENERATED from src/shared/aiCrawlers.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// The AI crawler switch (search helpers plan, 3 December 2026; Marketing › Search › Let AI tools read my shop).
// One setting, `aiCrawlers` in settings/website: missing or true lets AI tools read the shop (the default, as on Shopify
// and Squarespace); false asks the known AI readers to stay away in robots.txt and takes llms.txt down. Google Search,
// Google Shopping and the social feeds are never named here, so turning it off never hides the shop from them.
// Pure: the publish run (scripts/sitemapData.mjs, generate-sitemap.mjs) and the front door (functions/frontDoor.js)
// both use the generated copy in functions/shared/aiCrawlers.js, so the file a shop publishes and the one it is served
// always agree.
Object.defineProperty(exports, "__esModule", { value: true });
exports.AI_CRAWLERS = exports.AI_TRAINING_CRAWLERS = exports.AI_SEARCH_CRAWLERS = void 0;
exports.aiCrawlersAllowed = aiCrawlersAllowed;
exports.aiSearchAllowed = aiSearchAllowed;
exports.aiTrainingAllowed = aiTrainingAllowed;
exports.withAiCrawlersBlocked = withAiCrawlersBlocked;
exports.withCrawlerListBlocked = withCrawlerListBlocked;
exports.robotsFor = robotsFor;
/**
 * The AI companies' own reader names, from each company's published crawler list. Google-Extended and
 * Applebot-Extended only say "don't use this for AI": Google Search and Apple's search keep reading the shop.
 */
/** AI search engines that cite and link shoppers to products. */
exports.AI_SEARCH_CRAWLERS = [
    "OAI-SearchBot", "ChatGPT-User",
    "PerplexityBot", "Perplexity-User",
    "Claude-SearchBot", "Claude-User",
    "MistralAI-User",
];
/** AI model-training scrapers that ingest content without driving direct shopping clicks. */
exports.AI_TRAINING_CRAWLERS = [
    "GPTBot", "ClaudeBot", "anthropic-ai",
    "Google-Extended", "Applebot-Extended",
    "CCBot", "Bytespider", "Amazonbot", "meta-externalagent", "cohere-ai", "Diffbot",
];
exports.AI_CRAWLERS = [
    "GPTBot", "ChatGPT-User", "OAI-SearchBot",
    "ClaudeBot", "Claude-User", "Claude-SearchBot", "anthropic-ai",
    "PerplexityBot", "Perplexity-User",
    "Google-Extended", "Applebot-Extended",
    "CCBot", "Bytespider", "Amazonbot", "meta-externalagent", "cohere-ai", "Diffbot", "MistralAI-User",
];
/** Whether the shop lets AI tools read it: only an explicit `false` turns it off. */
function aiCrawlersAllowed(settings) {
    return settings?.aiCrawlers !== false;
}
/** Whether AI search & recommendation crawlers (ChatGPT Search, Perplexity, Claude Search) are allowed. */
function aiSearchAllowed(settings) {
    const s = settings;
    if (typeof s?.aiSearchCrawlers === "boolean")
        return s.aiSearchCrawlers;
    return aiCrawlersAllowed(s);
}
/** Whether AI model-training scrapers (GPTBot, CCBot, Google-Extended, etc.) are allowed. */
function aiTrainingAllowed(settings) {
    const s = settings;
    if (typeof s?.aiTrainingCrawlers === "boolean")
        return s.aiTrainingCrawlers;
    return aiCrawlersAllowed(s);
}
const BLOCK_START = "# AI tools: this shop asked not to be read (Marketing › Search)";
const TRAINING_BLOCK_START = "# AI training scrapers blocked; AI search engines remain welcome (Marketing › Search)";
function insertBeforeSitemap(robots, block) {
    const text = String(robots || "");
    const at = text.search(/^Sitemap:/m);
    if (at === -1)
        return `${text.replace(/\n*$/, "\n")}\n${block}`;
    return `${text.slice(0, at).replace(/\n*$/, "\n")}\n${block}\n${text.slice(at)}`;
}
/**
 * robots.txt with the AI readers asked to stay away, added before the Sitemap line (or at the end). Each reader gets
 * its own group, which it follows instead of the `User-agent: *` one; everyone else reads the file as before.
 * Safe to run twice: a file that already has the block comes back unchanged.
 */
function withAiCrawlersBlocked(robots) {
    const text = String(robots || "");
    if (text.includes(BLOCK_START))
        return text;
    const block = `${BLOCK_START}\n${exports.AI_CRAWLERS.map((name) => `User-agent: ${name}\nDisallow: /\n`).join("\n")}`;
    return insertBeforeSitemap(text, block);
}
/** Blocks only listed crawler user-agents (used for splitting AI search vs AI training scrapers). */
function withCrawlerListBlocked(robots, crawlers, header = TRAINING_BLOCK_START) {
    const text = String(robots || "");
    if (!crawlers.length || text.includes(header) || text.includes(BLOCK_START))
        return text;
    const block = `${header}\n${crawlers.map((name) => `User-agent: ${name}\nDisallow: /\n`).join("\n")}`;
    return insertBeforeSitemap(text, block);
}
/** The robots.txt to publish or serve for these settings. Supports granular search vs training split. */
function robotsFor(robots, settings) {
    const searchOk = aiSearchAllowed(settings);
    const trainOk = aiTrainingAllowed(settings);
    if (searchOk && trainOk)
        return String(robots || "");
    if (!searchOk && !trainOk)
        return withAiCrawlersBlocked(robots);
    const toBlock = searchOk ? exports.AI_TRAINING_CRAWLERS : exports.AI_SEARCH_CRAWLERS;
    const header = searchOk ? TRAINING_BLOCK_START : "# AI search bots blocked (Marketing › Search)";
    return withCrawlerListBlocked(robots, toBlock, header);
}
