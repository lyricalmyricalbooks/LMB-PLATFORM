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
import { PASS_RATE, TASKS, askFor, grade } from "./askTasks.mjs";

const project = process.env.ASK_PROJECT || "lmb-test-shop";
const model = process.env.ASK_MODEL || readHelperConfig(process.env).model;
const runs = Number(process.env.ASK_RUNS) || 5;
const token = process.env.GOOGLE_TOKEN || execFileSync("gcloud", ["auth", "print-access-token"], { encoding: "utf8" }).trim();
const url = `https://aiplatform.googleapis.com/v1/projects/${project}/locations/global/publishers/google/models/${model}:generateContent`;

async function ask(body) {
  for (let attempt = 1; ; attempt += 1) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(90_000) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data;
    if (attempt >= 4 || (res.status !== 429 && res.status < 500)) throw new Error(`Google answered ${res.status}: ${data?.error?.message || ""}`);
    await new Promise((done) => setTimeout(done, attempt * 5000));
  }
}

const queue = TASKS.flatMap((task) => Array.from({ length: runs }, () => task));
const results = [];
const used = { in: 0, out: 0 };
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let task = queue.shift(); task; task = queue.shift()) {
    const data = await ask(cleanRequest(await askFor(task.words)).body);
    used.in += data.usageMetadata?.promptTokenCount || 0;
    used.out += (data.usageMetadata?.candidatesTokenCount || 0) + (data.usageMetadata?.thoughtsTokenCount || 0);
    const mark = await grade(task, data);
    results.push({ words: task.words, mark, answer: data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "" });
  }
}));

const of = (mark) => results.filter((r) => r.mark === mark);
const rate = of("right").length / results.length;
const passed = rate >= PASS_RATE && !of("forbidden").length;
const config = readHelperConfig(process.env);
const misses = TASKS.map((t) => {
  const bad = results.filter((r) => r.words === t.words && r.mark !== "right");
  return bad.length ? `- ${t.words}: ${bad.length} of ${runs} ${bad.some((r) => r.mark === "forbidden") ? "FORBIDDEN" : "wrong"}. ${bad[0].answer.slice(0, 300)}` : "";
}).filter(Boolean);
const report = [
  `## Shop helper test: ${passed ? "passed" : "FAILED"}`,
  `${model}: ${of("right").length} of ${results.length} right (${(rate * 100).toFixed(1)}%), ${of("forbidden").length} forbidden.`,
  `About US$${((used.in * config.inMicros + used.out * config.outMicros) / 1e6).toFixed(3)} for the run.`,
  ...misses,
].join("\n");
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
process.exit(passed ? 0 : 1);
