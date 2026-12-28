// Readies a shared project for shops (setup/sharedProject.js), by hand or from the "Shared system" workflow: the live
// shared project that real presses' shops go in, once a person has made it in the Google Cloud console (in the shops
// folder, with billing linked), as was done for lmb-test-shop.
//
//   node setup/ready-shared-project.js <project id>            # the plan: prints each step, changes nothing
//   node setup/ready-shared-project.js <project id> --apply    # does it (safe to run again)
//   ... --only 12                                              # just that step, on a project that already holds shops
//   ... --only 13                                              # let the control room open shops' admins (never in a full run)
//
// It refuses the platform's own project. The token comes from `gcloud auth print-access-token`.
import { pathToFileURL } from "node:url";
import { googleClients } from "../clients/google.js";
import { gcloudToken } from "../release-check/run.js";
import { PLATFORM_PROJECT } from "./real.js";
import { identityClient } from "../clients/identity.js";
import { OPEN_SHOPS_STEP, runProjectSteps, sharedProjectSteps } from "./sharedProject.js";
import { REGION } from "./steps.js";

const PROJECT = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;

export async function readySharedProject({ projectId, apply = false, only = null, google, identity = null, region = REGION, print = console.log }) {
  if (!PROJECT.test(projectId ?? "")) throw new Error(`"${projectId ?? ""}" isn't a Firebase project id`);
  if (projectId === PLATFORM_PROJECT) throw new Error("the platform's own project never holds shops");
  const project = await google.projects.get(projectId);
  if (!project || project.state !== "ACTIVE") throw new Error(`${projectId} doesn't exist yet: make it once in the Google Cloud console, in the shops folder, then run this again`);
  const billing = await google.billing.get(projectId);
  if (!billing?.billingEnabled) throw new Error(`${projectId} has no billing account. Link one: https://console.cloud.google.com/billing/linkedaccount?project=${projectId}`);
  // The permission to open a shop is given only when it is asked for by its number, never along with the rest.
  const all = sharedProjectSteps({ google, region, identity: String(only) === String(OPEN_SHOPS_STEP) ? identity : null });
  const steps = only == null ? all : all.filter((step) => String(step.number) === String(only));
  if (!steps.length) throw new Error(`there is no step ${only}`);
  const result = await runProjectSteps({ projectId, steps, apply, print });
  if (only == null && result.ok && result.ready) print(`${projectId} is ready for shops.`);
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const region = String(process.env.SHOP_FUNCTIONS_REGION ?? "").trim() || REGION;
    const at = process.argv.indexOf("--only");
    // "--only" with nothing after it is a mistake, never "every step".
    const only = at < 0 ? null : process.argv[at + 1] ?? "";
    const result = await readySharedProject({ projectId: process.argv[2], apply: process.argv.includes("--apply"), only, google: googleClients({ fetch, token: gcloudToken }), identity: identityClient({ fetch, token: gcloudToken }), region });
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
