// Active incident tracking & command timeline for Security & Emergency (E6).
import { randomUUID } from "node:crypto";
import { ControlError } from "./controlRoom.js";

export const INCIDENTS_RECORD = "controlIncidents";
export const SEVERITIES = Object.freeze(["minor", "major", "critical"]);
export const INCIDENT_STATES = Object.freeze(["investigating", "identified", "monitoring", "resolved"]);
const MAX_INCIDENTS = 50;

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
export async function createIncident(platformState, { title, severity = "minor", area = "Platform", note = "", by, at, newId = () => randomUUID() }) {
  if (!platformState) throw new ControlError(503, "Platform state isn't set up here.");
  const cleanTitle = typeof title === "string" ? title.trim().slice(0, 160) : "";
  if (cleanTitle.length < 3) throw new ControlError(400, "Write a short title for the incident.");
  if (!SEVERITIES.includes(severity)) throw new ControlError(400, "Pick minor, major, or critical.");
  const cleanArea = typeof area === "string" && area.trim() ? area.trim().slice(0, 60) : "Platform";
  const cleanNote = typeof note === "string" ? note.trim().slice(0, 500) : "";

  const incident = {
    id: newId(),
    title: cleanTitle,
    severity,
    area: cleanArea,
    state: "investigating",
    openedAt: at,
    openedBy: by ?? null,
    resolvedAt: null,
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
