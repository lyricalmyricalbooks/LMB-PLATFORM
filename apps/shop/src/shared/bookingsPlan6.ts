// Bookings Plan 6: Recurring series expansion, auto-waitlist FIFO, verified video links, and two-way calendar sync payloads.
// Pure: no Firebase, no DOM, no network.

export type RecurringFrequency = "weekly" | "biweekly" | "monthly";

/** Expands a recurring booking series (up to 52 occurrences), skipping ISO calendar dates in `exceptions`. */
export function expandRecurringSeries(input: {
  startIso: string;
  durationMinutes: number;
  frequency: RecurringFrequency;
  count: number;
  exceptions?: string[];
}): Array<{ startIso: string; endIso: string }> {
  const startMs = Date.parse(input.startIso);
  if (!Number.isFinite(startMs)) throw new Error("Invalid recurring start time.");
  const durationMs = Math.max(5, Math.min(24 * 60, Math.floor(Number(input.durationMinutes) || 60))) * 60_000;
  const maxCount = Math.max(1, Math.min(52, Math.floor(Number(input.count) || 1)));
  const skipDates = new Set((input.exceptions || []).map((d) => String(d).slice(0, 10)));

  const out: Array<{ startIso: string; endIso: string }> = [];
  const base = new Date(startMs);
  for (let i = 0; i < maxCount; i++) {
    const occ = new Date(base.getTime());
    if (input.frequency === "weekly") {
      occ.setUTCDate(base.getUTCDate() + i * 7);
    } else if (input.frequency === "biweekly") {
      occ.setUTCDate(base.getUTCDate() + i * 14);
    } else if (input.frequency === "monthly") {
      occ.setUTCMonth(base.getUTCMonth() + i);
    }
    const iso = occ.toISOString();
    if (skipDates.has(iso.slice(0, 10))) continue;
    out.push({ startIso: iso, endIso: new Date(occ.getTime() + durationMs).toISOString() });
  }
  return out;
}

export type WaitlistEntry = {
  id: string;
  email: string;
  serviceId: string;
  staffId?: string | null;
  partySize?: number;
  status: "waiting" | "offered" | "claimed" | "expired";
  createdAt: string;
};

/** Picks the oldest waiting entry matching the opened slot's service, staff (if pinned), and party size. */
export function pickNextWaitlistCandidate(
  entries: WaitlistEntry[],
  slot: { serviceId: string; staffId?: string | null; maxPartySize?: number },
  nowMs: number = Date.now(),
  claimMinutes = 30,
): { entry: WaitlistEntry; claimExpiresAt: string } | null {
  const maxParty = Math.max(1, Math.floor(Number(slot.maxPartySize) || 10));
  const sorted = [...(entries || [])]
    .filter((e) => e && e.status === "waiting" && e.serviceId === slot.serviceId)
    .filter((e) => !slot.staffId || !e.staffId || e.staffId === slot.staffId)
    .filter((e) => (Number(e.partySize) || 1) <= maxParty)
    .sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));

  if (!sorted.length) return null;
  const expiresMs = nowMs + Math.max(5, Math.min(24 * 60, Math.floor(claimMinutes))) * 60_000;
  return {
    entry: sorted[0],
    claimExpiresAt: new Date(expiresMs).toISOString(),
  };
}

const ALLOWED_VIDEO_HOSTS = [
  /^([a-z0-9-]+\.)*zoom\.us$/i,
  /^meet\.google\.com$/i,
  /^teams\.microsoft\.com$/i,
  /^([a-z0-9-]+\.)*whereby\.com$/i,
  /^meet\.jit\.si$/i,
];

/** Validates an HTTPS video meeting link against trusted conferencing providers. */
export function cleanVideoMeetingLink(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  if (!raw || raw.length > 500) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  if (!ALLOWED_VIDEO_HOSTS.some((re) => re.test(host))) return null;
  return u.toString();
}

/** Builds a normalized two-way external calendar upsert/cancel payload. */
export function buildCalendarUpsertEvent(
  booking: {
    id: string;
    serviceName: string;
    customerName?: string;
    startIso: string;
    endIso: string;
    cancelled?: boolean;
    meetingUrl?: string | null;
    location?: string;
  },
  shopInfo: { name: string },
) {
  const safeVideo = booking.meetingUrl ? cleanVideoMeetingLink(booking.meetingUrl) : null;
  const location = safeVideo || booking.location || shopInfo?.name || "";
  return {
    uid: `colophon-booking-${booking.id}`,
    summary: booking.customerName ? `${booking.serviceName} — ${booking.customerName}` : booking.serviceName,
    description: safeVideo ? `Video session: ${safeVideo}` : `Booked with ${shopInfo?.name || "Shop"}`,
    startIso: booking.startIso,
    endIso: booking.endIso,
    status: booking.cancelled ? ("CANCELLED" as const) : ("CONFIRMED" as const),
    ...(location ? { location } : {}),
  };
}
