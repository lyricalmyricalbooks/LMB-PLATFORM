// Saves the public status (summary.js) to publicStatus/current in the platform project, the one document the status
// page reads and the platform's rules let anyone read (waitlist/firestore.rules). Run after each health run:
//   node status/publish.js
// The registry is read and the document written with the platform's token; no key is read from a file.
import { pathToFileURL } from "node:url";
import { statusSummary } from "./summary.js";
import { INCIDENTS_RECORD, publicIncidents } from "../control-room/incidents.js";
import { PLANNED_RECORD, publicPlanned } from "../control-room/plannedWork.js";

export const STATUS_DOC = "publicStatus/current";

/**
 * `publishStatus({ registry, platform, now, note })`: `platform` is the platform project's Firestore client. `note` is
 * the team's note about a known problem (the run book's status note, control-room/runbook.js), `{ text, at }` or none;
 * it is shown above the checks' own words.
 */
export async function publishStatus({ registry, platform, now = () => new Date(), note = null, incidents = null, planned = null }) {
  const summary = { ...statusSummary(await registry.listShops(), { now }), incidents: publicIncidents(incidents, { now }), planned: publicPlanned(planned, { now }) };
  const out = note?.text ? { ...summary, note: { text: String(note.text).slice(0, 500), at: note.at ?? summary.updatedAt } } : summary;
  await platform.set(STATUS_DOC, out);
  return out;
}

/**
 * Publishes again with what the platform's state holds now: the team's note and the incidents (control room). Run after
 * each health run and whenever an incident is opened, updated or fixed, so the page never waits for the next run.
 */
export async function republishStatus({ registry, platform, state, now = () => new Date() }) {
  const read = (key) => Promise.resolve(state?.get(key)).catch(() => null);
  const [note, incidents, planned] = await Promise.all([read("statusNote"), read(INCIDENTS_RECORD), read(PLANNED_RECORD)]);
  return publishStatus({ registry, platform, now, note, incidents: incidents?.items ?? null, planned: planned?.items ?? null });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { firestoreClient } = await import("../clients/firestore.js");
  const { firestoreRegistry } = await import("../clients/registry.js");
  const { gcloudToken } = await import("../release-check/run.js");
  const { PLATFORM_PROJECT } = await import("../setup/real.js");
  const platform = firestoreClient({ fetch: globalThis.fetch, token: gcloudToken, projectId: PLATFORM_PROJECT });
  const { firestorePlatformState } = await import("../clients/stores.js");
  const summary = await republishStatus({ registry: firestoreRegistry(platform), platform, state: firestorePlatformState(platform) });
  console.log(`Status: ${summary.overall} (${summary.parts.map((p) => `${p.id} ${p.affected}/${p.total}`).join(", ")})`);
}
