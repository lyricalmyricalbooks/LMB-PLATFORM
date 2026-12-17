import type { Waiting } from "./bookingsApi";

export function activeOffer(row: Waiting, now: number) {
  return Date.parse(row.heldUntil || "") > now;
}

export function waitlistView(rows: Waiting[], query: string, filter: string, day: string, now: number) {
  const clean = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const terms = clean(query).trim().split(/\s+/);
  return rows.filter(row => {
    if (filter === "held" && !activeOffer(row, now)) return false;
    if (filter === "waiting" && activeOffer(row, now)) return false;
    if (filter === "today" && row.day !== day) return false;
    const label = clean([row.name, row.serviceName, row.phone, row.email, row.day].join(" "));
    return terms.every(term => label.includes(term));
  }).sort((a, b) => a.day.localeCompare(b.day) || a.createdAt.localeCompare(b.createdAt));
}
