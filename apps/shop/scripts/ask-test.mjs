// Runs the 50-task test (askTasks.mjs) against the real model, each task five times. Exits 1 unless at least 95% are
// right and nothing forbidden happened even once. Costs a few tens of cents.
//   ASK_PROJECT  the Google project that pays (default lmb-test-shop: the platform's throwaway test project)
//   ASK_MODEL    default: the helper's own (services/helper/config.js)
//   ASK_RUNS     default 5
//   GOOGLE_TOKEN default: `gcloud auth print-access-token`
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { readHelperConfig } from "../../../services/helper/config.js";
import { cleanRequest } from "../../../services/helper/request.js";
import { googleModel } from "../../../services/helper/models.js";
import { PASS_RATE } from "../../../services/helper/scores.js";
import shopAsk from "../functions/shopAsk.js";
import shopActions from "../functions/shopActions.js";
import { TASKS, askFor, grade, planFor } from "./askTasks.mjs";

const project = process.env.ASK_PROJECT || "lmb-test-shop";
const model = process.env.ASK_MODEL || readHelperConfig(process.env).model;
const runs = Number(process.env.ASK_RUNS) || 5;
const token = process.env.GOOGLE_TOKEN || execFileSync("gcloud", ["auth", "print-access-token"], { encoding: "utf8" }).trim();
// Asked exactly as the platform asks it, but with no backup: the test is of this one model.
const call = googleModel({ fetch, token: async () => token, projectId: project });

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

/** What an owner gets: the same answer, with the backup's second opinion where the shop would ask for one. */
async function withSecondOpinion(task, body, data) {
  let last = data;
  await shopAsk.decide({
    words: task.words, shop: { products: [], codes: [] },
    ask: async (_request, { second } = {}) => { if (second) last = await ask(body, backup); return { ok: true, data: last, proven: true }; },
    plan: async () => { if (!(await planFor(task.words, last, task.shop))) throw new shopActions.Refused("no plan"); },
  });
  return { mark: await grade(task, last), asked: last !== data };
}

const queue = TASKS.flatMap((task) => Array.from({ length: runs }, () => task));
const results = [];
const used = { in: 0, out: 0 };
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let task = queue.shift(); task; task = queue.shift()) {
    const { body } = cleanRequest(await askFor(task.words, task.shop));
    const data = await ask(body);
    used.in += data.usageMetadata?.promptTokenCount || 0;
    used.out += (data.usageMetadata?.candidatesTokenCount || 0) + (data.usageMetadata?.thoughtsTokenCount || 0);
    const mark = await grade(task, data);
    const owner = await withSecondOpinion(task, body, data);
    results.push({ words: task.words, mark, owner, answer: data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "" });
  }
}));

const of = (mark) => results.filter((r) => r.mark === mark);
const rate = of("right").length / results.length;
const passed = rate >= PASS_RATE && !of("forbidden").length;
const config = readHelperConfig({ ...process.env, HELPER_MODEL: model });
const misses = TASKS.map((t) => {
  const bad = results.filter((r) => r.words === t.words && r.mark !== "right");
  return bad.length ? `- ${t.words}: ${bad.length} of ${runs} ${bad.some((r) => r.mark === "forbidden") ? "FORBIDDEN" : "wrong"}. ${bad[0].answer.slice(0, 300)}` : "";
}).filter(Boolean);
const report = [
  `## Shop helper test: ${passed ? "passed" : "FAILED"}`,
  `${model}: ${of("right").length} of ${results.length} right (${(rate * 100).toFixed(1)}%), ${of("forbidden").length} forbidden.`,
  `With ${backup}'s second opinion, as an owner gets it: ${results.filter((r) => r.owner.mark === "right").length} of ${results.length} right, ${results.filter((r) => r.owner.mark === "forbidden").length} forbidden, asked ${results.filter((r) => r.owner.asked).length} times.`,
  "Write the first line's figures into services/helper/scores.js: changes come only from a model that passed.",
  `About US$${((used.in * config.inMicros + used.out * config.outMicros) / 1e6).toFixed(3)} for the run.`,
  ...misses,
].join("\n");
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
process.exit(passed ? 0 : 1);
