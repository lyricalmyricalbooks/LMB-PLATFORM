// Metadata-only secret age & rotation readiness desk for the control room.
// Never reads or exposes secret values — only rotation timestamps and stale flags.
import { adminOf } from "./controlRoom.js";

export const STALE_SECRET_DAYS = 90;

export function createSecretsDesk({ admins, metadataStore = null, now = () => new Date(), staleDays = STALE_SECRET_DAYS }) {
  return {
    async list(claims) {
      const nowMs = now().getTime();
      adminOf(claims, admins, nowMs);
      const records = (await metadataStore?.get?.()) ?? [];
      const items = (Array.isArray(records) ? records : []).map((entry) => {
        const rotatedMs = entry?.rotatedAt ? Date.parse(entry.rotatedAt) : NaN;
        const ageDays = Number.isFinite(rotatedMs) ? Math.max(0, Math.floor((nowMs - rotatedMs) / 86_400_000)) : null;
        return {
          name: String(entry?.name ?? ""),
          rotatedAt: entry?.rotatedAt ?? null,
          ageDays,
          stale: ageDays === null ? true : ageDays > staleDays,
        };
      });
      return { staleDays, secrets: items };
    },
  };
}

export function secretsRoutes(desk) {
  return {
    "GET /api/control/secrets": (claims) => desk.list(claims),
  };
}
