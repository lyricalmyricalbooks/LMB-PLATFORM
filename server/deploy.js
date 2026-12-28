// Puts the hosted server live in the platform project: the same image as two Cloud Run services, then the Hosting
// rewrite that sends the platform's /api addresses to it. Prints every command first; only --apply runs them, in order,
// stopping at the first that fails. Every step is safe to run again (an account or image store already there is left
// as it is; a deploy of the same image changes nothing a press sees).
//
//   node server/deploy.js             # prints the plan and the settings each service gets; runs nothing
//   node server/deploy.js --apply     # does it (needs gcloud signed in as a project owner, and server/env.yaml)
//
// Settings that aren't secret come from server/env.yaml (copy server/env.example.yaml; it is never committed). Keys come
// from Secret Manager (SECRETS below), which Cloud Run reads into each service's environment; this script never sees
// one. Test billing is the default. A live deployment must name its approved target project.
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { API_SERVICE, JOBS_SERVICE, REGION, schedulerAccount } from "./schedules.js";
import { DRAWING_ACCOUNT, drawingAccount, packagesBucket } from "../services/release-runner/drawing.js";
import { DEFAULT_PROJECT } from "./world.js";
import { MAIL_ACCOUNT_NAME } from "../services/email/index.js";
import { LIVE_PAYMENT_SECRETS, PAYMENTS_SECRETS } from "../services/payments/index.js";
import { BILLING_SECRETS } from "../services/billing/index.js";
import { GOOGLE_SECRETS } from "../google/config.js";
import { ACCOUNTING_SECRETS } from "../services/accounting/config.js";
import { SOCIAL_SECRETS } from "../services/social/config.js";
import { MARKETPLACE_SECRETS } from "../services/marketplaces/config.js";
import { BANK_FEED_SECRETS } from "../services/bankfeed/config.js";
import { TEXTS_SECRETS } from "../services/texts/config.js";
import { GITHUB_START_SECRETS } from "../services/release-runner/githubRuns.js";

/**
 * Colophon's Mailchimp app (services/mailchimp): its registration on Mailchimp's Registered Apps page. Optional: until
 * both are there, the app stays off the store (services/apps/ownApps.js).
 */
export const MAILCHIMP_SECRETS = Object.freeze([
  { env: "MAILCHIMP_CLIENT_ID", secret: "mailchimp-client-id", api: true, jobs: true },
  { env: "MAILCHIMP_CLIENT_SECRET", secret: "mailchimp-client-secret", api: true, jobs: true },
]);

/**
 * Connect Shippo (services/shippo/link.js): Colophon's Shippo partner registration. Optional: until both are there,
 * every shop's Live rates and labels card says it opens soon. SHIPPO_UTM_SOURCE (Shippo's tracking word) is plain settings.
 */
export const SHIPPO_SECRETS = Object.freeze([
  { env: "SHIPPO_CLIENT_ID", secret: "shippo-client-id", api: true, jobs: false },
  { env: "SHIPPO_CLIENT_SECRET", secret: "shippo-client-secret", api: true, jobs: false },
]);

/**
 * Colophon's own registrations with Klaviyo and Discord, for "Continue with Klaviyo" and "Continue with Discord"
 * (services/connectors/signIn.js). Optional: until they're there, those apps are connected by pasting. The nightly and
 * ten-minute jobs renew Klaviyo's pass, so they need its two as well.
 */
export const SIGN_IN_SECRETS = Object.freeze([
  { env: "KLAVIYO_CLIENT_ID", secret: "klaviyo-client-id", api: true, jobs: true },
  { env: "KLAVIYO_CLIENT_SECRET", secret: "klaviyo-client-secret", api: true, jobs: true },
  { env: "DISCORD_CLIENT_ID", secret: "discord-client-id", api: true, jobs: false },
]);

/** The Firebase command line, pinned like the waitlist's README. */
export const FIREBASE_TOOLS = "firebase-tools@15.32.1";
export const IMAGE_STORE = "platform";
export const accountOf = (name, project) => `${name}@${project}.iam.gserviceaccount.com`;

/**
 * Each key the services read, the Secret Manager secret it comes from, and which service needs it. The Stripe keys'
 * names come from their own services, the only places that may name them. Email has no key: it goes through Google
 * (services/email/gmail.js) as the platform-mail account below.
 */
export const SECRETS = Object.freeze([
  ...PAYMENTS_SECRETS,
  ...BILLING_SECRETS,
  ...GOOGLE_SECRETS,
  { env: "TRIAL_TIPS_SECRET", secret: "trial-tips-secret", api: true, jobs: true },
  { env: "CHECKUP_SECRET", secret: "checkup-secret", api: true, jobs: true },
  ...MAILCHIMP_SECRETS,
  ...SIGN_IN_SECRETS,
  ...SHIPPO_SECRETS,
  ...ACCOUNTING_SECRETS,
  ...SOCIAL_SECRETS,
  ...MARKETPLACE_SECRETS,
  ...BANK_FEED_SECRETS,
  ...TEXTS_SECRETS,
  // Starts updates at once from the control room (server/README.md, "Start updates at once").
  ...GITHUB_START_SECRETS,
]);

/**
 * The keys the server can start without (owner, 9 November 2026: open the platform before Stripe and email are
 * connected). Without them sign-in by Google, the control room and every page work; email and Stripe answer "not
 * connected" until their secret is added and the deploy runs again, and Connect Google says "coming soon". The two link phrases are always needed.
 */
export const OPTIONAL_SECRETS = Object.freeze(new Set([...PAYMENTS_SECRETS, ...BILLING_SECRETS, ...GOOGLE_SECRETS, ...MAILCHIMP_SECRETS, ...SIGN_IN_SECRETS, ...SHIPPO_SECRETS, ...ACCOUNTING_SECRETS, ...SOCIAL_SECRETS, ...MARKETPLACE_SECRETS, ...BANK_FEED_SECRETS, ...TEXTS_SECRETS, ...GITHUB_START_SECRETS].map((s) => s.secret)));

/** The services' own accounts and the roles each holds in the platform project. */
export const ACCOUNTS = Object.freeze([
  { name: API_SERVICE, words: "The platform's web door", roles: ["roles/datastore.user", "roles/firebaseauth.admin", "roles/secretmanager.secretAccessor", "roles/aiplatform.user"] },
  { name: JOBS_SERVICE, words: "The platform's scheduled jobs", roles: ["roles/datastore.user", "roles/secretmanager.secretAccessor"] },
  { name: "platform-scheduler", words: "Calls the platform's scheduled jobs", roles: [] },
  // Holds no project roles: the Workspace admin lets it send as the platform's mailbox (domain-wide delegation, scope
  // gmail.send, plus gmail.modify for receipts by email), and the two services may sign as it (MAIL_SENDERS below).
  { name: MAIL_ACCOUNT_NAME, words: "Sends the platform's emails through Google", roles: [] },
]);

/**
 * What the drawing account holds in each shared shops' project: it reads the shops it draws and writes their published
 * files (services/release-runner/drawing.js). It has no access to any key.
 */
export const DRAWING_ROLES = Object.freeze(["roles/datastore.viewer", "roles/storage.objectAdmin", "roles/firebasestorage.viewer", "roles/serviceusage.serviceUsageConsumer"]);

/** The steps that let the jobs server start drawing runs. None of them ever stops a release: GitHub's schedule draws too. */
export function drawingSteps({ project, region, shopProjects }) {
  const at = [`--project=${project}`];
  const account = drawingAccount(project);
  const jobs = accountOf(JOBS_SERVICE, project);
  const bucket = `gs://${packagesBucket(project)}`;
  const give = (where, member, role) => ({ title: `Give ${member} ${role} in ${where}`, args: ["projects", "add-iam-policy-binding", where, `--member=serviceAccount:${member}`, `--role=${role}`, "--condition=None", "--quiet"] });
  return [
    {
      title: `Make the ${DRAWING_ACCOUNT} account (once)`, args: ["iam", "service-accounts", "create", DRAWING_ACCOUNT, "--display-name=Draws changed shops' pages again", ...at],
      unless: { command: "gcloud", args: ["iam", "service-accounts", "describe", account, ...at] },
    },
    give(project, account, "roles/datastore.user"),
    give(project, account, "roles/logging.logWriter"),
    ...shopProjects.flatMap((where) => DRAWING_ROLES.map((role) => give(where, account, role))),
    give(project, jobs, "roles/cloudbuild.builds.editor"),
    { title: "Let the jobs server start runs as it", args: ["iam", "service-accounts", "add-iam-policy-binding", account, `--member=serviceAccount:${jobs}`, "--role=roles/iam.serviceAccountUser", "--condition=None", "--quiet", ...at] },
    {
      title: "Make the private store of release packages (once)", args: ["storage", "buckets", "create", bucket, ...at, `--location=${region}`, "--uniform-bucket-level-access", "--public-access-prevention"],
      unless: { command: "gcloud", args: ["storage", "buckets", "describe", bucket, ...at] },
    },
    ...[account, jobs].map((member) => ({ title: `Let ${member} read the packages`, args: ["storage", "buckets", "add-iam-policy-binding", bucket, `--member=serviceAccount:${member}`, "--role=roles/storage.objectViewer", "--quiet"] })),
  ].map((step) => ({ command: "gcloud", optional: true, ...step }));
}

/** The services that send email as the mail account. */
export const MAIL_SENDERS = Object.freeze([API_SERVICE, JOBS_SERVICE]);

/** Set by this script for each service; server/env.yaml may not set them. */
const SET_HERE = new Set(["PLATFORM_ROLE", "PLATFORM_PROJECT", "BILLING_MODE", "PORT"]);
const LOOKS_SECRET = /(KEY|SECRET|TOKEN|PASSWORD)/;

/** Reads server/env.yaml: one `NAME: value` a line (quotes optional), # for notes. Refuses anything that looks secret. */
export function readEnvFile(text) {
  const env = {};
  for (const [i, raw] of String(text).split("\n").entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^([A-Z][A-Z0-9_]*):\s*(.*)$/.exec(line);
    if (!m) throw new Error(`server/env.yaml line ${i + 1} isn't NAME: value`);
    const [, name, rest] = m;
    if (SET_HERE.has(name)) throw new Error(`server/env.yaml can't set ${name}: the deploy sets it`);
    if (LOOKS_SECRET.test(name)) throw new Error(`${name} looks like a key: put it in Secret Manager, not server/env.yaml`);
    let value = rest.trim();
    if (/^".*"$/.test(value)) value = JSON.parse(value);
    else if (/^'.*'$/.test(value)) value = value.slice(1, -1);
    env[name] = value;
  }
  return env;
}

/** One service's environment file for gcloud (--env-vars-file): YAML with every value quoted. */
export const envYaml = (env) => `${Object.entries(env).map(([k, v]) => `${k}: ${JSON.stringify(String(v))}`).join("\n")}\n`;

export function serviceEnv(role, settings, project) {
  const mode = settings.DEPLOY_BILLING_MODE ?? "test";
  if (!["test", "live"].includes(mode)) throw new Error("Invalid DEPLOY_BILLING_MODE");
  if (mode === "live") {
    if (settings.LIVE_MODE_APPROVED !== "true" || !project || settings.LIVE_BILLING_PROJECT !== project)
      throw new Error("Live billing requires approval for this project");
    if (settings.GMAIL_SENDING !== "on" || !settings.SHARED_SHOPS_DOMAIN || !settings.SHARED_SHOPS_PROJECT ||
        !settings.PLATFORM_URL?.startsWith("https://")) throw new Error("Incomplete live billing settings");
  }
  return { ...settings, PLATFORM_ROLE: role, PLATFORM_PROJECT: project, BILLING_MODE: mode };
}

const liveBilling = { ...BILLING_SECRETS[0], secret: "stripe-billing-webhook-secret-live" };
function deploymentSecrets(mode) {
  if (mode === "test") return SECRETS;
  if (mode !== "live") throw new Error("Invalid billing mode");
  return [...SECRETS.filter((s) => s.env !== liveBilling.env), ...LIVE_PAYMENT_SECRETS, liveBilling];
}
const secretsFor = (role, present, bindings) => bindings.filter((s) => s[role] && present.has(s.secret)).map((s) => `${s.env}=${s.secret}:latest`).join(",");

export const canaryDeployArgs = (name, { project = DEFAULT_PROJECT, region = REGION, image, envFile, secrets = "" }) => [
  "run", "deploy", name, `--project=${project}`, `--region=${region}`, `--image=${image}`,
  `--service-account=${accountOf(name, project)}`, "--cpu=1", "--memory=256Mi", "--min-instances=0",
  "--allow-unauthenticated", "--max-instances=4", "--concurrency=40", "--timeout=60",
  "--no-traffic", "--tag=canary",
  `--env-vars-file=${envFile}`, `--set-secrets=${secrets}`,
];

export const shiftTrafficArgs = (name, { project = DEFAULT_PROJECT, region = REGION, percent = 10 }) => [
  "run", "services", "update-traffic", name, `--project=${project}`, `--region=${region}`, `--to-tags=canary=${percent}`,
];

export const promoteArgs = (name, { project = DEFAULT_PROJECT, region = REGION }) => [
  "run", "services", "update-traffic", name, `--project=${project}`, `--region=${region}`, "--to-latest",
];

export const rollbackArgs = (name, { project = DEFAULT_PROJECT, region = REGION, revision }) => [
  "run", "services", "update-traffic", name, `--project=${project}`, `--region=${region}`, `--to-revisions=${revision}=100`,
];

/**
 * The plan: [{ title, command, args, cwd?, unless? }]. `unless` is a read-only command that, when it works, means the
 * step is already done (an account or image store that is there).
 */
export function deployPlan({ project = DEFAULT_PROJECT, region = REGION, version, envFiles, mode = "test", present = new Set(deploymentSecrets(mode).map((s) => s.secret)), canary = false, shopProjects = [] }) {
  if (!/^[0-9a-f]{7,40}$/.test(version ?? "")) throw new Error("the version must be a commit id");
  const bindings = deploymentSecrets(mode);
  const image = `${region}-docker.pkg.dev/${project}/${IMAGE_STORE}/server:${version}`;
  const at = [`--project=${project}`];
  const steps = [];
  // The shop helper asks Google's AI in this project (services/helper). Turning it on never stops a release: until it
  // is on, the helper answers "busy" and everything else works.
  steps.push({ title: "Turn on Google's AI in the platform project", command: "gcloud", args: ["services", "enable", "aiplatform.googleapis.com", ...at], optional: true });
  for (const account of ACCOUNTS) {
    steps.push({
      title: `Make the ${account.name} account (once)`,
      command: "gcloud", args: ["iam", "service-accounts", "create", account.name, `--display-name=${account.words}`, ...at],
      unless: { command: "gcloud", args: ["iam", "service-accounts", "describe", accountOf(account.name, project), ...at] },
    });
    for (const role of account.roles) {
      steps.push({ title: `Give ${account.name} ${role}`, command: "gcloud", args: ["projects", "add-iam-policy-binding", project, `--member=serviceAccount:${accountOf(account.name, project)}`, `--role=${role}`, "--condition=None", "--quiet"] });
    }
  }
  steps.push(...drawingSteps({ project, region, shopProjects }));
  // Email: both services may sign as the mail account, and the log shows its client id for the Workspace admin's
  // domain-wide delegation (server/README.md, "Email through Google").
  const mail = accountOf(MAIL_ACCOUNT_NAME, project);
  for (const sender of MAIL_SENDERS) {
    steps.push({ title: `Let ${sender} send email as ${MAIL_ACCOUNT_NAME}`, command: "gcloud", args: ["iam", "service-accounts", "add-iam-policy-binding", mail, `--member=serviceAccount:${accountOf(sender, project)}`, "--role=roles/iam.serviceAccountTokenCreator", "--condition=None", "--quiet", ...at] });
  }
  steps.push({ title: `Show ${MAIL_ACCOUNT_NAME}'s client id (for Google Workspace's domain-wide delegation)`, command: "gcloud", args: ["iam", "service-accounts", "describe", mail, "--format=value(oauth2ClientId)", ...at], show: true });
  for (const { secret } of bindings.filter((s) => !OPTIONAL_SECRETS.has(s.secret) || (mode === "live" && PAYMENTS_SECRETS.includes(s)))) {
    // Never made here: a secret's value is typed by a person (README.md). This only checks it is there.
    steps.push({ title: `Check the ${secret} secret is there`, command: "gcloud", args: ["secrets", "describe", secret, ...at] });
  }
  steps.push({
    title: "Make the image store (once)",
    command: "gcloud", args: ["artifacts", "repositories", "create", IMAGE_STORE, "--repository-format=docker", `--location=${region}`, ...at],
    unless: { command: "gcloud", args: ["artifacts", "repositories", "describe", IMAGE_STORE, `--location=${region}`, ...at] },
  });
  // Every deploy stores a new image; only the newest three are kept (server/image-cleanup.json), so the store's bill
  // doesn't grow with each merge.
  steps.push({
    title: "Keep only the newest three images",
    command: "gcloud", args: ["artifacts", "repositories", "set-cleanup-policies", IMAGE_STORE, `--location=${region}`, ...at, "--policy=server/image-cleanup.json", "--no-dry-run"],
  });
  // The build logs to Cloud Logging only (server/cloudbuild.yaml) and gcloud doesn't stream it: reading the default logs
  // bucket needs Viewer on the whole project, which the deploy account doesn't hold. gcloud still waits for the build and
  // fails when it fails (its log is in the console).
  steps.push({ title: "Build the image", command: "gcloud", args: ["builds", "submit", ...at, `--region=${region}`, "--config=server/cloudbuild.yaml", "--ignore-file=server/.gcloudignore", "--suppress-logs", `--substitutions=_IMAGE=${image}`, "."] });
  const common = (name) => ["run", "deploy", name, ...at, `--region=${region}`, `--image=${image}`, `--service-account=${accountOf(name, project)}`, "--cpu=1", "--memory=256Mi", "--min-instances=0"];
  if (canary) {
    steps.push({
      title: "Stage the web door as a canary (platform-api, 0% traffic)",
      command: "gcloud",
      args: canaryDeployArgs(API_SERVICE, { project, region, image, envFile: envFiles.api, secrets: secretsFor("api", present, bindings) }),
    });
    steps.push({
      title: "Send 10% of traffic to the canary (platform-api)",
      command: "gcloud",
      args: shiftTrafficArgs(API_SERVICE, { project, region, percent: 10 }),
    });
    steps.push({
      title: "Promote the web door to 100% traffic (platform-api)",
      command: "gcloud",
      args: promoteArgs(API_SERVICE, { project, region }),
    });
  } else {
    steps.push({
      title: "Put the web door live (platform-api)",
      command: "gcloud",
      args: [...common(API_SERVICE), "--allow-unauthenticated", "--max-instances=4", "--concurrency=40", "--timeout=60", `--env-vars-file=${envFiles.api}`, `--set-secrets=${secretsFor("api", present, bindings)}`],
    });
  }
  steps.push({
    title: "Put the jobs server live (platform-jobs, private)",
    command: "gcloud",
    args: [...common(JOBS_SERVICE), "--no-allow-unauthenticated", "--max-instances=2", "--concurrency=4", "--timeout=1800", `--env-vars-file=${envFiles.jobs}`, `--set-secrets=${secretsFor("jobs", present, bindings)}`],
  });
  steps.push({
    title: "Let only the scheduler call the jobs server",
    command: "gcloud", args: ["run", "services", "add-iam-policy-binding", JOBS_SERVICE, ...at, `--region=${region}`, `--member=serviceAccount:${schedulerAccount(project)}`, "--role=roles/run.invoker"],
  });
  // Open my shop runs the shop maker at once (server/jobsNudge.js, sign-up plan move 3): the web door may call the jobs server.
  steps.push({
    title: "Let the web door start a job now (the shop maker on Open my shop)",
    command: "gcloud", args: ["run", "services", "add-iam-policy-binding", JOBS_SERVICE, ...at, `--region=${region}`, `--member=serviceAccount:${accountOf(API_SERVICE, project)}`, "--role=roles/run.invoker"],
  });
  // The whole platform site (site/build.js), now with its /api addresses sent to the web door.
  steps.push({ title: "Build the platform's pages with the server's addresses on", command: "node", args: ["site/build.js", "--api"] });
  steps.push({ title: "Send the platform's /api addresses to the web door (Hosting)", command: "npx", args: ["--yes", FIREBASE_TOOLS, "deploy", "--only", "hosting", "--project", project], cwd: "site/out" });
  return { image, steps };
}

const shellLine = ({ command, args, cwd }) => `${cwd ? `(cd ${cwd} && ` : ""}${[command, ...args].map((a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, "'\\''")}'`)).join(" ")}${cwd ? ")" : ""}`;

/** `run(command, args, { cwd })` -> { ok, output }. The real one runs the program and never throws. */
export const commandRunner = () => async (command, args, { cwd } = {}) => {
  try {
    const { stdout, stderr } = await promisify(execFile)(command, args, { cwd, maxBuffer: 64 * 1024 * 1024 });
    return { ok: true, output: `${stdout}${stderr}` };
  } catch (error) {
    return { ok: false, output: `${error.stdout ?? ""}${error.stderr ?? ""}${error.message}` };
  }
};

/**
 * Prints the plan, or with `apply` runs it. `settingsText` is server/env.yaml's text. Returns { ok, image, done }.
 */
export async function deploy({ project = DEFAULT_PROJECT, region = REGION, version, settingsText, apply = false, canary = false, run = commandRunner(), print = console.log, writeEnv }) {
  const settings = readEnvFile(settingsText ?? "");
  for (const needed of ["PLATFORM_ADMIN_EMAILS", "HEALTH_ALERT_TO", "PLATFORM_URL"]) {
    if (!settings[needed]) throw new Error(`server/env.yaml needs ${needed} (see server/env.example.yaml)`);
  }
  const envs = { api: serviceEnv("api", settings, project), jobs: serviceEnv("jobs", settings, project) };
  const envFiles = writeEnv ? writeEnv(envs) : (() => {
    const dir = mkdtempSync(join(tmpdir(), "platform-env-"));
    const files = { api: join(dir, "api.yaml"), jobs: join(dir, "jobs.yaml") };
    writeFileSync(files.api, envYaml(envs.api));
    writeFileSync(files.jobs, envYaml(envs.jobs));
    return files;
  })();
  // An optional key that isn't in Secret Manager yet is left out (its part says "not connected"); the plan without
  // --apply shows every key.
  const mode = envs.api.BILLING_MODE;
  const bindings = deploymentSecrets(mode);
  const present = new Set(bindings.map((s) => s.secret));
  if (apply) {
    for (const secret of OPTIONAL_SECRETS) {
      if (!present.has(secret)) continue;
      if (!(await run("gcloud", ["secrets", "describe", secret, `--project=${project}`], {})).ok) present.delete(secret);
    }
  }
  if (mode === "live" && PAYMENTS_SECRETS.some((s) => !present.has(s.secret))) throw new Error("Live deployment requires test checkout for shop setup");
  const missing = bindings.filter((s) => !present.has(s.secret)).map((s) => s.secret);
  if (missing.length) print(`Not connected yet (no secret): ${missing.join(", ")}. The server starts without them.`);
  const { image, steps } = deployPlan({ project, region, version, envFiles, mode, present, canary, shopProjects: [...new Set([settings.SHARED_SHOPS_TEST_PROJECT || "lmb-test-shop", settings.SHARED_SHOPS_PROJECT].filter(Boolean))] });
  print(`${apply ? "Putting" : "Plan: put"} the platform's server live in ${project} (${region}), image ${image}`);
  for (const role of ["api", "jobs"]) print(`  ${role} settings: ${Object.keys(envs[role]).sort().join(", ")}; keys from Secret Manager: ${bindings.filter((s) => s[role] && present.has(s.secret)).map((s) => s.secret).join(", ")}`);
  const done = [];
  for (const [i, step] of steps.entries()) {
    print(`${i + 1}. ${step.title}${step.unless ? " (skipped when it is there already)" : ""}`);
    print(`   ${shellLine(step)}`);
    if (!apply) continue;
    if (step.unless && (await run(step.unless.command, step.unless.args, {})).ok) {
      print("   already there");
      done.push({ title: step.title, skipped: true });
      continue;
    }
    const result = await run(step.command, step.args, { cwd: step.cwd });
    if (!result.ok && step.optional) {
      print(`   This step didn't work; the release carries on:\n${result.output.trim()}`);
      done.push({ title: step.title, skipped: true });
      continue;
    }
    if (!result.ok) {
      print(`   This step didn't work, so nothing after it ran:\n${result.output.trim()}`);
      return { ok: false, image, done, failed: step.title };
    }
    if (step.show) print(`   ${result.output.trim()}`);
    done.push({ title: step.title });
  }
  print(apply
    ? "Done. Next: node server/setup-schedules.js --apply, then node server/smoke.js --jobs-url <the platform-jobs address>."
    : "Nothing was changed. Run again with --apply to do it.");
  return { ok: true, image, done };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const apply = process.argv.includes("--apply");
  const canary = process.argv.includes("--canary");
  const run = commandRunner();
  try {
    let file = new URL("./env.yaml", import.meta.url);
    if (!existsSync(file)) {
      if (apply) throw new Error("Copy server/env.example.yaml to server/env.yaml and fill it in first.");
      console.log("(No server/env.yaml yet: showing the plan with server/env.example.yaml's made-up settings.)");
      file = new URL("./env.example.yaml", import.meta.url);
    }
    const head = await run("git", ["rev-parse", "--short=12", "HEAD"]);
    if (!head.ok) throw new Error("Run this from the platform's repository (git couldn't say which commit this is).");
    const result = await deploy({ project: process.env.PLATFORM_PROJECT || DEFAULT_PROJECT, version: head.output.trim(), settingsText: readFileSync(file, "utf8"), apply, canary, run });
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
