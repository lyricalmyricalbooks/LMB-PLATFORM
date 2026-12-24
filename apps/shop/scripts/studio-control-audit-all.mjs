// Every designer setting, checked by four designers side by side on one machine (AUDIT_WORKERS) that share one dev server.
//   node scripts/studio-control-audit-all.mjs                    compares with scripts/studio-control-baseline/
//   AUDIT_UPDATE=1 node scripts/studio-control-audit-all.mjs     writes the baseline again
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer } from "vite";

const workers = Number(process.env.AUDIT_WORKERS || 4);
const out = mkdtempSync(path.join(tmpdir(), "audit-"));
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "silent" });
await server.listen();
const url = server.resolvedUrls.local[0].replace(/\/$/, "");
const run = (k) => new Promise((done) => {
  const child = spawn(process.execPath, ["scripts/studio-control-audit.mjs"], { env: { ...process.env, STUDIO_URL: url, AUDIT_SHARD: `${k}/${workers}`, AUDIT_OUT: path.join(out, `${k}.json`), ...(process.env.AUDIT_UPDATE ? {} : { AUDIT_CHECK: "1" }) } });
  let said = "";
  child.stdout.on("data", (d) => { said += d; }); child.stderr.on("data", (d) => { said += d; });
  child.on("close", (code) => { console.log(`\n── ${k} of ${workers} ──\n${said.split("\n").filter((l) => !/^\d+\/\d+ /.test(l)).join("\n").trim()}`); done(code); });
});
const codes = await Promise.all(Array.from({ length: workers }, (_, i) => run(i + 1)));
await server.close();
process.exit(codes.some(Boolean) ? 1 : 0);
