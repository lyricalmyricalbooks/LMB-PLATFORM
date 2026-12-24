// Nothing may start spending on AI by accident (24 December 2026: tests that started by themselves after merges ran up the
// Google bill). Made for a mistake, not for someone set on getting round it: the lists below are in this same repository, so
// adding to one needs the owner's yes (AGENTS.md, Rules).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** A paid AI's address or package, or the platform's own door to one (services/helper/models.js googleModel). */
const PAID_AI = new RegExp([
  String.raw`aiplatform\.googleapis`, String.raw`generativelanguage\.googleapis`, String.raw`openrouter\.ai/api`,
  String.raw`api\.(openai|anthropic|deepseek|mistral|groq|perplexity|together|x)\.(com|ai|xyz)`,
  String.raw`["'](@anthropic-ai/|@google/gen|@google-cloud/(aiplatform|vertexai)|@ai-sdk/|openai["'])`,
  "googleModel", String.raw`helper/models\.js`,
].join("|"));

/** Every file that can reach one, and what stops it spending without end. */
const MAY_REACH = {
  "services/helper/models.js": "the one door to Google's AI, called only by services/helper/index.js",
  "services/helper/index.js": "each shop's monthly limit, the trial's limit and the ceiling for all shops, held before each call",
  "server/world.js": "hands the door to services/helper/index.js",
  "server/deploy.js": "switches Google's AI on in the platform's project; asks nothing",
  "apps/shop/functions/aiWriter.js": "a shop's own key, on that shop's own account; without one, services/helper",
  "apps/shop/scripts/ask-test.mjs": "scripts/aiTestPurse.mjs: nothing without the owner's amount, US$1 at most, never on GitHub",
  "apps/shop/scripts/site-test.mjs": "scripts/aiTestPurse.mjs, the same",
  "apps/stockroom/apps-script/Code.gs": "the owner's own key, in their own Google Sheet",
  "apps/stockroom/public/gas-code.txt": "the copy of Code.gs the owner pastes",
  "apps/stockroom/src/features/receipts.js": "the owner's own key, when they add a receipt",
  "apps/stockroom/src/lib/gemini-chat.js": "the owner's own key, when they ask",
  "apps/stockroom/src/lib/gemini-quota.js": "the owner's own key, when they ask",
  "apps/stockroom/src/lib/openrouter-chat.js": "the owner's own key, when they ask",
};

/** The workflows that may sign in to Google, because they deploy. The checks on a pull request never can. */
const SIGN_IN = ["deploy.yml", "pages-to-app.yml", "send-to-shops.yml", "shared-system.yml", "shop-pages.yml", "test-shop.yml", "update-test-shop.yml"];

const files = execFileSync("git", ["ls-files"], { encoding: "utf8", maxBuffer: 1 << 26 }).split("\n").filter(Boolean);
const read = (file) => readFileSync(file, "utf8");
const isCode = (file) => /\.([cm]?[jt]sx?|gs|py|sh|html|ya?ml|txt)$/.test(file) && !/\.test\.[cm]?[jt]sx?$|(^|\/)tests\//.test(file) && file !== "paid-ai.test.js";
const workflows = files.filter((f) => /^\.github\/.*\.ya?ml$/.test(f)).map((f) => [f.split("/").pop(), read(f)]);
/** What in a job would let it spend on AI. */
const paidIn = (text) => text.match(new RegExp(`${PAID_AI.source}|(ask|site)-test\\b|aiTestPurse|AI_TEST_MAX_USD|\\b\\w*(GEMINI|OPENROUTER|ANTHROPIC|OPENAI|DEEPSEEK|VERTEX)\\w*\\b`))?.[0] ?? "";

test("only the known files can reach a paid AI, each with something that limits it", () => {
  assert.deepEqual(files.filter((f) => isCode(f) && PAID_AI.test(read(f))).sort(), Object.keys(MAY_REACH).sort());
});

test("no GitHub job asks a paid AI, holds a key for one or runs a test that does", () => {
  assert.ok(workflows.length > 5);
  for (const [name, text] of workflows) assert.equal(paidIn(text), "", `${name} could spend on AI`);
  for (const f of files.filter((name) => /(^|\/)package\.json$/.test(name))) assert.equal(paidIn(JSON.stringify(JSON.parse(read(f)).scripts ?? {})), "", `${f} starts a paid test`);
});

test("the check notices the job that ran up the bill, and other ways to do the same", () => {
  for (const bad of ["run: node apps/shop/scripts/ask-test.mjs", "run: gcloud services enable aiplatform.googleapis.com", "OPENROUTER_API_KEY: ${{ secrets.OPENROUTER_API_KEY }}", "run: curl https://api.anthropic.com/v1/messages"]) assert.notEqual(paidIn(bad), "", bad);
  assert.equal(paidIn("run: npm test"), "");
});

test("only the jobs that deploy can sign in to Google", () => {
  assert.deepEqual(workflows.filter(([, text]) => /id-token:\s*write|permissions:\s*write-all|google-github-actions\/auth/.test(text)).map(([name]) => name).sort(), SIGN_IN);
  assert.doesNotMatch(read(".github/workflows/ci.yml"), /\$\{\{\s*secrets\./);
});
