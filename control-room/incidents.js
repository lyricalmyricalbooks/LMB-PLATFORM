// Active incident tracking & command timeline for Security & Emergency (E6).
import { randomUUID } from "node:crypto";
import { ControlError } from "./controlRoom.js";

export const INCIDENTS_RECORD = "controlIncidents";
export const SEVERITIES = Object.freeze(["minor", "major", "critical"]);
export const INCIDENT_STATES = Object.freeze(["investigating", "identified", "monitoring", "resolved"]);
const MAX_INCIDENTS = 50;
// Who hears about a problem by email (plan part 6): the shops failing their checks now, every live shop, or nobody.
export const TELL = Object.freeze(["trouble", "all", "none"]);
// Past problems stay on the public status page this long.
export const PAST_DAYS = 90;

/** Reads active incidents and recent resolved history, newest first. */
export async function readIncidents(platformState) {
  const saved = (platformState ? await platformState.get(INCIDENTS_RECORD) : null) ?? {};
  const list = Array.isArray(saved.items) ? [...saved.items] : [];
  list.sort((a, b) => String(b.openedAt ?? "").localeCompare(String(a.openedAt ?? "")));
  return {
    active: list.filter((i) => i.state !== "resolved"),
    history: list.filter((i) => i.state === "resolved").slice(0, 20),
  };
}

/** Opens a new platform incident with an initial timeline entry. */
export async function createIncident(platformState, { title, severity = "minor", area = "Platform", note = "", tell = "none", by, at, newId = () => randomUUID() }) {
  if (!platformState) throw new ControlError(503, "Platform state isn't set up here.");
  const cleanTitle = typeof title === "string" ? title.trim().slice(0, 160) : "";
  if (cleanTitle.length < 3) throw new ControlError(400, "Write a short title for the incident.");
  if (!SEVERITIES.includes(severity)) throw new ControlError(400, "Pick minor, major, or critical.");
  const cleanArea = typeof area === "string" && area.trim() ? area.trim().slice(0, 60) : "Platform";
  const cleanNote = typeof note === "string" ? note.trim().slice(0, 500) : "";
  if (!TELL.includes(tell)) throw new ControlError(400, "Pick who to email: shops having trouble, every live shop, or nobody.");

  const incident = {
    id: newId(),
    title: cleanTitle,
    severity,
    area: cleanArea,
    state: "investigating",
    openedAt: at,
    openedBy: by ?? null,
    resolvedAt: null,
    tell,
    told: [],
    timeline: [{ state: "investigating", note: cleanNote || "Incident opened.", by: by ?? null, at }],
  };

  const saved = (await platformState.get(INCIDENTS_RECORD)) ?? {};
  const next = [incident, ...(Array.isArray(saved.items) ? saved.items : [])].slice(0, MAX_INCIDENTS);
  await platformState.set(INCIDENTS_RECORD, { items: next });
  return { incident };
}

/** Transitions an incident's state and appends a timeline entry. */
export async function updateIncident(platformState, { id, state, note = "", by, at }) {
  if (!platformState) throw new ControlError(503, "Platform state isn't set up here.");
  if (!INCIDENT_STATES.includes(state)) throw new ControlError(400, "Pick investigating, identified, monitoring, or resolved.");

  const saved = (await platformState.get(INCIDENTS_RECORD)) ?? {};
  const list = Array.isArray(saved.items) ? [...saved.items] : [];
  const idx = list.findIndex((i) => i.id === id);
  if (idx === -1) throw new ControlError(404, "There's no incident with that id.");

  const cleanNote = typeof note === "string" ? note.trim().slice(0, 500) : "";
  const existing = list[idx];
  const updated = {
    ...existing,
    state,
    resolvedAt: state === "resolved" ? at : existing.resolvedAt,
    timeline: [...(existing.timeline ?? []), { state, note: cleanNote || `Marked ${state}.`, by: by ?? null, at }],
  };
  list[idx] = updated;
  await platformState.set(INCIDENTS_RECORD, { items: list });
  return { incident: updated };
}

/** Saves which shops were emailed that a problem started, so the same shops hear when it's fixed. */
export async function markTold(platformState, { id, told }) {
  const saved = (await platformState.get(INCIDENTS_RECORD)) ?? {};
  const list = Array.isArray(saved.items) ? [...saved.items] : [];
  const idx = list.findIndex((i) => i.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], told: [...new Set(told)] };
  await platformState.set(INCIDENTS_RECORD, { items: list });
  return list[idx];
}

/** The note a person wrote, or "" for the words the control room fills in itself ("Incident opened.", "Marked …"). */
function ownWords(entry) {
  const note = String(entry?.note ?? "");
  return note === "Incident opened." || /^Marked \w+\.$/.test(note) ? "" : note;
}

/**
 * What the public status page shows of incidents (status/summary.js): open problems with their latest note, and
 * problems fixed in the last PAST_DAYS days with the note written when they were fixed. No names of people or shops.
 */
export function publicIncidents(items, { now = () => new Date() } = {}) {
  const list = (Array.isArray(items) ? items : []).filter((i) => i?.title && i.openedAt);
  list.sort((a, b) => String(b.openedAt).localeCompare(String(a.openedAt)));
  const since = now().getTime() - PAST_DAYS * 86_400_000;
  const latest = (i) => [...(i.timeline ?? [])].reverse().map(ownWords).find(Boolean) ?? "";
  return {
    active: list.filter((i) => i.state !== "resolved").slice(0, 5).map((i) => ({ title: i.title, area: i.area ?? "Platform", state: i.state, openedAt: i.openedAt, note: latest(i) })),
    past: list.filter((i) => i.state === "resolved" && Date.parse(i.resolvedAt ?? i.openedAt) >= since).slice(0, 20)
      .map((i) => ({ title: i.title, area: i.area ?? "Platform", openedAt: i.openedAt, resolvedAt: i.resolvedAt, writeUp: ownWords((i.timeline ?? []).at(-1)) })),
  };
}
