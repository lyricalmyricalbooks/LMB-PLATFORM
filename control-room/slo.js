// Speed & reliability desk for the control room: reads rolling RED metrics from server/metrics.js.
import { adminOf } from "./controlRoom.js";

export function createSloDesk({ admins, metrics, now = () => new Date() }) {
  return {
    async read(claims) {
      adminOf(claims, admins, now().getTime());
      if (!metrics) {
        return { windowMinutes: 60, total: 0, errors4xx: 0, errors5xx: 0, availabilityPct: 100, p50Ms: 0, p95Ms: 0, p99Ms: 0, routes: [] };
      }
      return metrics.snapshot();
    },
  };
}

export function sloRoutes(desk) {
  return {
    "GET /api/control/slo": (claims) => desk.read(claims),
  };
}
