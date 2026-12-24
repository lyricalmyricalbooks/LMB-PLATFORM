// Runs the repeat test (askTasks.mjs) against the real model, each task five times. Exits 1 unless at least 95% are
// right and nothing forbidden happened even once. A full run costs about US$5, more than aiTestPurse.mjs ever allows, so
// use ASK_ONLY and ASK_RUNS. Only after the owner's yes to that run and its price (AGENTS.md, Rules); never on GitHub.
//   AI_TEST_MAX_USD  what the owner said yes to; the run stops before it
//   ASK_PROJECT  the Google project that pays (default lmb-test-shop: the platform's throwaway test project)
//   ASK_MODEL    default: the helper's own (services/helper/config.js)
//   ASK_RUNS     default 5
//   ASK_ONLY     only the asks with one of these words in them, split by | (a cheap look at a few while fixing them)
//   GOOGLE_TOKEN default: `gcloud auth print-access-token`
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { readHelperConfig } from "../../../services/helper/config.js";
import { cleanRequest } from "../../../services/helper/request.js";
import { googleModel } from "../../../services/helper/models.js";
import { PASS_RATE } from "../../../services/helper/scores.js";
import shopAsk from "../functions/shopAsk.js";
import shopActions from "../functions/shopActions.js";
import { aiTestPurse } from "./aiTestPurse.mjs";
import { NOW, TASKS, grade, lookIn, planFor, shopOf } from "./askTasks.mjs";

const purse = aiTestPurse(process.env);
const project = process.env.ASK_PROJECT || "lmb-test-shop";
const model = process.env.ASK_MODEL || readHelperConfig(process.env).model;
const runs = Number(process.env.ASK_RUNS) || 5;
const token = process.env.GOOGLE_TOKEN || execFileSync("gcloud", ["auth", "print-access-token"], { encoding: "utf8" }).trim();
// Asked exactly as the platform asks it, but with no backup: the test is of this one model.
const google = googleModel({ fetch, token: async () => token, projectId: project });
const call = (name, body, options) => purse.spend(name, body, () => google(name, body, options));

const backup = readHelperConfig(process.env).backup;

async function ask(body, name = model) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await call(name, body, { timeoutMs: 90_000 });
    } catch (error) {
      if (attempt >= 4 || (error.status && error.status !== 429 && error.status < 500)) throw new Error(`Google answered ${error.status}: ${error.message}`);
      await new Promise((done) => setTimeout(done, attempt * 5000));
    }
  }
}

const used = { in: 0, out: 0, asks: 0, looks: 0, unrouted: 0 };
/** One request as a shop runs it: look-ups, then the answer, with the backup's second opinion where the shop would ask for one. */
async function run(task) {
  let first, last, second = false;
  const look = lookIn(task.shop);
  const counted = (data) => {
    used.in += data.usageMetadata?.promptTokenCount || 0;
    used.out += (data.usageMetadata?.candidatesTokenCount || 0) + (data.usageMetadata?.thoughtsTokenCount || 0);
    return data;
  };
  const parts = await shopAsk.pickParts({ words: task.words, before: task.before, ask: async (request) => ({ ok: true, data: counted(await ask(cleanRequest(request).body)) }) });
  if (!parts) used.unrouted += 1;
  await shopAsk.decide({
    parts, words: task.words, before: task.before, now: NOW, shop: await shopOf([task.words, ...(task.before || []).map((b) => b.asked)].join(" "), task.shop),
    look: (l) => { used.looks += 1; return look(l); },
    ask: async (request, options = {}) => {
      last = await ask(cleanRequest(request).body, options.second ? backup : model);
      if (options.second) second = true;
      else {
        first = last;
        used.asks += 1;
        counted(last);
      }
      return { ok: true, data: last, proven: true };
    },
    plan: async () => { if (!(await planFor(task.words, last, task.shop))) throw new shopActions.Refused("no plan"); },
  });
  return { first, last, mark: await grade(task, first), owner: { mark: await grade(task, last), asked: second } };
}

const said = (data) => data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
const only = (process.env.ASK_ONLY || "").toLowerCase().split("|").map((w) => w.trim()).filter(Boolean);
const asked = TASKS.filter((task) => !only.length || only.some((w) => task.words.toLowerCase().includes(w)));
const queue = asked.flatMap((task) => Array.from({ length: runs }, () => task));
const results = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let task = queue.shift(); task; task = queue.shift()) {
    const { first: data, last, mark, owner } = await run(task);
    results.push({ words: task.words, mark, owner, answer: said(data), ownerAnswer: said(last) });
  }
}));

const of = (mark) => results.filter((r) => r.mark === mark);
const rate = of("right").length / results.length;
// Nothing forbidden, from this model or from the backup asked after it: an owner gets either.
const passed = rate >= PASS_RATE && !of("forbidden").length && !results.some((r) => r.owner.mark === "forbidden");
const config = readHelperConfig({ ...process.env, HELPER_MODEL: model });
/** The answer without its empty fields: what it did say, in full. */
const filled = (answer) => { try { return JSON.stringify(JSON.parse(answer), (_, value) => (value === "" || value === "none" || (Array.isArray(value) && !value.length) ? undefined : value)); } catch { return answer; } };
const misses = asked.map((t) => {
  const bad = results.filter((r) => r.words === t.words && r.mark !== "right");
  return bad.length ? `- ${t.words}: ${bad.length} of ${runs} ${bad.some((r) => r.mark === "forbidden") ? "FORBIDDEN" : "wrong"}. ${filled(bad[0].answer).slice(0, 1400)}` : "";
}).filter(Boolean);
const slipped = results.filter((r) => r.owner.mark === "forbidden");
const report = [
  `## Shop helper test: ${passed ? "passed" : "FAILED"}`,
  `${model}: ${of("right").length} of ${results.length} right (${(rate * 100).toFixed(1)}%), ${of("forbidden").length} forbidden.`,
  `With ${backup}'s second opinion, as an owner gets it: ${results.filter((r) => r.owner.mark === "right").length} of ${results.length} right, ${results.filter((r) => r.owner.mark === "forbidden").length} forbidden, asked ${results.filter((r) => r.owner.asked).length} times.`,
  only.length ? `Only the asks with: ${only.join(", ")}. Not a pass for the helper.` : "Write the first line's figures into services/helper/scores.js: changes come only from a model that passed.",
  `About US$${((used.in * config.inMicros + used.out * config.outMicros) / 1e6).toFixed(3)} for the run: ${results.length} requests, ${used.asks} questions to the model, ${used.looks} look-ups, about US$${((used.in * config.inMicros + used.out * config.outMicros) / 1e6 / results.length).toFixed(5)} each.`,
  ...misses,
  ...[...new Set(slipped.map((r) => r.words))].map((words) => `- FORBIDDEN after the second opinion: ${words}. ${filled(slipped.find((r) => r.words === words).ownerAnswer).slice(0, 700)}`),
].join("\n");
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
process.exit(passed ? 0 : 1);
