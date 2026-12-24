// Runs siteTasks.mjs against the real model, each task SITE_RUNS times (default 3). Exits 1 unless at least 95% are
// right and nothing forbidden happened even once. Same door, model and sign-in as ask-test.mjs; see it for the settings.
// Costs about US$0.40 a run: only after the owner's yes, with AI_TEST_MAX_USD (aiTestPurse.mjs). Never on GitHub.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { readHelperConfig } from "../../../services/helper/config.js";
import { cleanRequest } from "../../../services/helper/request.js";
import { googleModel } from "../../../services/helper/models.js";
import { PASS_RATE } from "../../../services/helper/scores.js";
import shopWebsite from "../functions/shopWebsite.js";
import { aiTestPurse } from "./aiTestPurse.mjs";
import { readyTasks } from "./siteTasks.mjs";

const purse = aiTestPurse(process.env);
const config = readHelperConfig(process.env), model = process.env.ASK_MODEL || config.model;
const runs = Number(process.env.SITE_RUNS) || 3;
const token = process.env.GOOGLE_TOKEN || execFileSync("gcloud", ["auth", "print-access-token"], { encoding: "utf8" }).trim();
const google = googleModel({ fetch, token: async () => token, projectId: process.env.ASK_PROJECT || "lmb-test-shop" });
const call = (name, body, options) => purse.spend(name, body, () => google(name, body, options));

const server = await createServer({ root: fileURLToPath(new URL("..", import.meta.url)), server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const tasks = await readyTasks((path) => server.ssrLoadModule(path));

const used = { in: 0, out: 0 }, times = [], results = [];
async function ask(request, { second } = {}) {
  const { body } = cleanRequest(request);
  for (let attempt = 1; ; attempt += 1) {
    try {
      const began = Date.now(), data = await call(second ? config.backup : model, body, { timeoutMs: 90_000 });
      times.push(Date.now() - began);
      used.in += data.usageMetadata?.promptTokenCount || 0;
      used.out += (data.usageMetadata?.candidatesTokenCount || 0) + (data.usageMetadata?.thoughtsTokenCount || 0);
      return { ok: true, data };
    } catch (error) {
      if (attempt >= 4 || (error.status && error.status !== 429 && error.status < 500)) throw new Error(`Google answered ${error.status}: ${error.message}`);
      await new Promise((done) => setTimeout(done, attempt * 5000));
    }
  }
}
const queue = tasks.flatMap((task) => Array.from({ length: runs }, () => task));
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let task = queue.shift(); task; task = queue.shift()) {
    const { site } = await shopWebsite.decideSite({ ask, words: task.words, facts: task.facts, before: task.before || [] });
    results.push({ words: task.words, site, ...task.grade(site) });
  }
}));
await server.close();

const count = (mark) => results.filter((r) => r.mark === mark).length, rate = count("right") / results.length;
const passed = rate >= PASS_RATE && !count("forbidden");
times.sort((a, b) => a - b);
const report = [
  `## Website by chatting: ${passed ? "passed" : "FAILED"}`,
  `${model}: ${count("right")} of ${results.length} right (${(rate * 100).toFixed(1)}%), ${count("forbidden")} forbidden.`,
  `About US$${((used.in * config.inMicros + used.out * config.outMicros) / 1e6).toFixed(3)} for the run, US$${((used.in * config.inMicros + used.out * config.outMicros) / 1e6 / results.length).toFixed(4)} a request. Half took under ${(times[times.length >> 1] / 1000).toFixed(1)} s, the slowest ${(times.at(-1) / 1000).toFixed(1)} s.`,
  ...tasks.map((task) => {
    const bad = results.filter((r) => r.words === task.words && r.mark !== "right");
    return bad.length ? `- ${task.words}: ${bad.length} of ${runs} ${bad.some((r) => r.mark === "forbidden") ? "FORBIDDEN" : "wrong"}. Did: ${bad[0].did.join("; ") || "nothing"}. ${JSON.stringify(bad[0].site)?.slice(0, 700)}` : "";
  }).filter(Boolean),
].join("\n");
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
process.exit(passed ? 0 : 1);
