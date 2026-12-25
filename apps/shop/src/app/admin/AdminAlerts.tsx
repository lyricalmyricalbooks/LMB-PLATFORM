import { useRef, useState } from "react";
import type { AdminAlert } from "./adminAlerts";
import { hideAlert, isHidden, newerHides, NO_HIDES, readHides, showAlert, showAllAlerts, type AlertHides } from "./alertHides";
import { alertHidesStore, type AlertHidesStore } from "./alertHidesStore";
import "./alerts.css";

// Alerts have their own page (Julian, 12 November 2026): no banner stack above every page any more. The top bar shows
// one pill with the count ("3 alerts") that opens #alerts, where each alert is a tile like Home's To do (v4 mockup).

const KEY = "admin-dismissed-alerts";
const readDevice = (): AlertHides => { try { return readHides(localStorage.getItem(KEY) || ""); } catch { return NO_HIDES; } };
const writeDevice = (hides: AlertHides) => { try { localStorage.setItem(KEY, JSON.stringify(hides)); } catch { /* private mode */ } };

const RANK: Record<string, number> = { danger: 0, warning: 1 };
/** The alerts still showing (not hidden for now), urgent first, then in the order they came. Pure. */
export function visibleAlerts(alerts: AdminAlert[], hides: AlertHides, now = Date.now()): AdminAlert[] {
  return alerts
    .filter((a) => !isHidden(hides, a, now))
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (RANK[x.a.tone] ?? 2) - (RANK[y.a.tone] ?? 2) || x.i - y.i)
    .map(({ a }) => a);
}

/**
 * The hidden list, shared by the top bar, Home and the Alerts page so all count the same alerts. A change shows at once,
 * then joins whatever another device saved last. When the account can't be reached (offline, a support visit) the
 * device's own copy holds. `sync` picks up another device's changes; the Dashboard calls it with each alert check.
 */
export function useAlertDismissals(store: AlertHidesStore = alertHidesStore) {
  const [hides, setHides] = useState<AlertHides>(readDevice);
  const now = useRef(hides);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const keep = (next: AlertHides) => { now.current = next; writeDevice(next); setHides(next); };
  const change = (apply: (was: AlertHides) => AlertHides) => {
    const before = now.current;
    keep(apply(before));
    queue.current = queue.current.then(async () => {
      const next = apply(newerHides(before, await store.load()));
      await store.save(next);
      keep(newerHides(now.current, next));
    }).catch(() => {});
  };
  const sync = () => {
    queue.current = queue.current.then(async () => { const account = await store.load(); if (account) keep(newerHides(now.current, account)); }).catch(() => {});
  };
  return { hides, dismiss: (a: AdminAlert) => change((was) => hideAlert(was, a)), show: (a: AdminAlert) => change((was) => showAlert(was, a)), showAll: () => change(() => showAllAlerts()), sync };
}

/** The top bar's way to the Alerts page: nothing when all is clear, the count otherwise (red-tinted when one is urgent). */
export function AlertsPill({ alerts, onOpen }: { alerts: AdminAlert[]; onOpen: () => void }) {
  if (!alerts.length) return null;
  const urgent = alerts.some((a) => a.tone === "danger");
  const words = `${alerts.length} ${alerts.length === 1 ? "alert" : "alerts"}`;
  return (
    <a className="rp-alerts-pill" href="#alerts" data-urgent={urgent || undefined}
      aria-label={urgent ? `${words}, one or more urgent` : words}
      onClick={(e) => { e.preventDefault(); onOpen(); }}>
      <span className="rp-alerts-pill-dot" aria-hidden="true" />
      <span className="rp-alerts-pill-n">{alerts.length}</span>
      <span className="rp-alerts-pill-word">{alerts.length === 1 ? "alert" : "alerts"}</span>
    </a>
  );
}
