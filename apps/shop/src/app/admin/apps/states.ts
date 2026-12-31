// How every app on the Apps page is doing (23 December 2026): connected and working, needing the owner, not connected, or
// not ready yet. Each kind of app keeps its own record: the platform's connections (`apps.connections` on the store door),
// the Google link, the IDs in settings/website, Shippo and QuickBooks. This is the one place that reads them all, so the store
// cards, the Connected list and an app's own page always agree.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { adPixelsApi } from "../AdPixelsCard";
import { clarityApi } from "../clarityAdmin";
import { tawkApi } from "../tawkAdmin";
import { useGoogleConnect, type GoogleStatus } from "../googleConnect";
import { combinedAdmin } from "../combined";
import { CATALOG, type AppEntry } from "./catalog";
import { AD_APPS, AD_APP_IDS, type AdAppId, type AppId } from "./appIds";
import { shopCountry } from "../../../lib/shopProfile";
import type { AppConnection, AppsApi, InstalledApp, StoreApp } from "../appActivity";

/** "resend": it works, and some orders didn't go. "quiet": it's saved, and can't run while the cookie banner is off. */
export type AppStatus = "checking" | "off" | "soon" | "choose" | "working" | "fix" | "resend" | "quiet";
export type AppState = { status: AppStatus; words?: string; connection?: AppConnection; storeApp?: StoreApp; installed?: InstalledApp };
export type AppStates = Partial<Record<AppId, AppState>>;
export type QuickBooksStatus = { enabled: boolean; connected?: boolean; companyName?: string | null };

/** functions/shippoLink.js `status`: `available` once Shippo's own sign-in can be used, `practice` with a test code. */
export type ShippoStatus = { connected?: boolean; available?: boolean; practice?: boolean };

type Load<T> = { state: "loading" } | { state: "ready"; value: T } | { state: "failed"; off: boolean };
export type PlatformAnswer = { store: StoreApp[]; installed: InstalledApp[]; connections: Record<string, AppConnection> };
export type PublicIds = Record<"tawk" | "clarity" | AdAppId, string>;

const plural = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** "12 minutes ago", "yesterday"; the date once it's over a week old. */
export function ago(iso: string | null | undefined, now = Date.now()): string {
  const t = Date.parse(iso ?? "");
  if (!Number.isFinite(t)) return "";
  const minutes = Math.max(0, Math.round((now - t) / 60_000));
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? "an hour ago" : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 8) return `${days} days ago`;
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/** Orders an app hasn't got: given up on, and (while it's stopped) the ones waiting too. */
export const leftWords = (n: number) => `${plural(n, "order", "orders")} didn't go`;

/** A connection as it was before its list of orders, for a shop whose control room has `applog` off. */
export function withoutLog(c: AppConnection): AppConnection {
  const { recent: _recent, failed: _failed, waiting: _waiting, ...rest } = c;
  return rest;
}

/** A platform connection's own line: what it has sent and when, or what's wrong. */
export function connectionWords(c: AppConnection): string {
  if (c.state === "fix") return c.problem || "It stopped working. Connect it again.";
  if (c.state === "working" && c.failed) return leftWords(c.failed);
  const last = ago(c.lastAt);
  const readers = c.counts === "readers";
  if (typeof c.count === "number" && c.count > 0) {
    const what = readers ? plural(c.count, "reader", "readers") : plural(c.count, "order", "orders");
    return last ? `${what}, last sent ${last}` : what;
  }
  if (c.state === "choose") return "One more step: choose where they go";
  return readers ? "Ready for your next reader" : "Ready for your next order";
}

export function googleState(mode: string, status: GoogleStatus | null): { google: AppState | null; sheets: AppState | null } {
  if (mode === "loading") return { google: { status: "checking" }, sheets: { status: "checking" } };
  // A shop that isn't run by Colophon keeps its older Google cards on the Google page, with no one sign-in to read.
  if (mode === "own") return { google: { status: "off" }, sheets: null };
  if (mode === "error" || !status?.enabled) return { google: null, sheets: null };
  if (!status.connected) return { google: { status: "off" }, sheets: { status: "off" } };
  const drive = status.extrasChosen?.includes("drive");
  const again = "Sign in again to carry on";
  const sent = ago(status.sheet?.writtenAt);
  return {
    google: status.needsReconnect ? { status: "fix", words: again } : { status: "working", words: status.accountEmail || undefined },
    sheets: !drive ? { status: "off" }
      : status.needsReconnect ? { status: "fix", words: again }
        : status.sheet?.url ? { status: "working", words: sent ? `Last sent ${sent}` : undefined } : { status: "off" },
  };
}

/** Every app's state from what was read. An app with no entry isn't offered in this shop. */
export function appStates({ platform, google, ids, quickbooks, shippo, parcels, stockroom, country, banner = true }: {
  platform: Load<PlatformAnswer>; google: ReturnType<typeof googleState>; ids: Load<PublicIds>; quickbooks: Load<QuickBooksStatus> | null; shippo?: Load<ShippoStatus>; parcels: boolean; stockroom: boolean;
  /** The shop's own country: a courier that only works elsewhere isn't offered. */
  country?: "CA" | "US";
  /** False when the shop's cookie banner is off: nobody can say yes, so nothing that waits for a yes runs. */
  banner?: boolean;
}): AppStates {
  const out: AppStates = {};
  const put = (id: AppId, state: AppState | null) => { if (state) out[id] = state; };
  put("google", google.google);
  if (stockroom) put("googlesheets", google.sheets);
  for (const id of ["tawk", "clarity", ...AD_APP_IDS] as const) {
    // Couldn't be read: never "not connected", which would offer to connect what is already on.
    put(id, ids.state !== "ready" ? { status: "checking" } : !ids.value[id] ? { status: "off" }
      : banner ? { status: "working", words: "On, for shoppers who say yes to cookies" } : { status: "quiet", words: "Not running, because your cookie banner is off" });
  }
  if (quickbooks) {
    put("quickbooks", quickbooks.state === "loading" ? { status: "checking" }
      : quickbooks.state === "ready" && quickbooks.value.enabled
        ? quickbooks.value.connected ? { status: "working", words: quickbooks.value.companyName || undefined } : { status: "off" }
        : { status: "soon" });
  }
  if (shippo?.state === "ready") {
    const { connected, available, practice } = shippo.value;
    put("shippo", {
      status: connected ? "working" : "off", connection: { state: connected ? "working" : "off", ...(available ? { signIn: true } : {}) },
      ...(connected ? { words: practice ? "Practice code: its labels have no real postage" : "Ready for your next label" } : {}),
    });
  } else if (shippo?.state === "loading") put("shippo", { status: "checking" });
  // Their places are kept while the platform answers, so the page doesn't jump when it does.
  if (platform.state === "loading") for (const entry of CATALOG) if ((entry.connect === "page" || entry.connect === "paste") && !out[entry.id] && entry.id !== "shippo") put(entry.id, { status: "checking" });
  if (platform.state === "ready") {
    const { store, installed, connections } = platform.value;
    for (const entry of CATALOG) {
      if (entry.connect === "page") {
        const storeApp = store.find((a) => a.own === entry.id);
        const mine = installed.find((a) => a.own === entry.id);
        const connection = connections[entry.id];
        const base = { ...(storeApp ? { storeApp } : {}), ...(mine ? { installed: mine } : {}), ...(connection ? { connection } : {}) };
        if (connection && connection.state !== "off") put(entry.id, { ...base, status: statusOf(connection), words: connectionWords(connection) });
        else if (mine) put(entry.id, { ...base, status: "fix", words: "One more step: finish connecting" });
        else if (storeApp) put(entry.id, { ...base, status: "off" });
      } else if (entry.connect === "paste" && connections[entry.id]) {
        const connection = connections[entry.id];
        // Colophon's own app inside Zapier: signed in there, with no address here.
        const storeApp = entry.listed && store.find((a) => a.own === entry.id);
        const mine = entry.listed && installed.find((a) => a.own === entry.id);
        if (connection.state === "off" && (storeApp || mine)) {
          put(entry.id, { ...(storeApp ? { storeApp } : {}), ...(mine ? { installed: mine, status: "working", words: "Your Zaps can use your shop" } : { status: "off" }) });
          continue;
        }
        put(entry.id, { status: statusOf(connection), connection, ...(connection.state === "off" ? {} : { words: connectionWords(connection) }) });
      }
    }
  }
  for (const entry of CATALOG) if (entry.only && country && entry.only !== country && !isConnected(out[entry.id])) delete out[entry.id];
  if (!parcels) for (const entry of CATALOG) if (entry.parcels) delete out[entry.id];
  return out;
}
const statusOf = (c: AppConnection): AppStatus => (c.state === "off" ? "off" : c.state === "choose" ? "choose" : c.state === "fix" ? "fix" : c.failed ? "resend" : "working");

const ON: ReadonlySet<AppStatus> = new Set(["working", "fix", "choose", "resend", "quiet"]);
export const isConnected = (s: AppState | undefined) => !!s && ON.has(s.status);
export const needsOwner = (s: AppState | undefined) => isConnected(s) && s!.status !== "working";

/** Another maker's apps: on the store or installed, and not one of ours. */
export const otherApps = <T extends { own?: string }>(apps: T[]) => apps.filter((a) => !a.own);

/** Zapier once Colophon's own app is what this shop uses there: its page's steps, with nothing to paste. */
export const asListed = (entry: AppEntry, state: AppState | undefined): AppEntry =>
  entry.listed && !state?.connection && (state?.storeApp || state?.installed) ? { ...entry, connect: "page", steps: entry.listed, fields: undefined, test: undefined } : entry;

function useRead<T>(read: () => Promise<T>): [Load<T>, () => Promise<void>, (value: T) => void] {
  const [load, setLoad] = useState<Load<T>>({ state: "loading" });
  // Only the newest read counts: a slow older answer never replaces it.
  const latest = useRef(0);
  const run = useCallback(() => {
    const mine = ++latest.current;
    const keep = (next: Load<T>) => { if (mine === latest.current) setLoad(next); };
    return read().then((value) => keep({ state: "ready", value }), (e: any) => keep({ state: "failed", off: e?.code === "not_available" }));
  }, [read]);
  useEffect(() => { void run(); }, [run]);
  return [load, run, (value) => { latest.current += 1; setLoad({ state: "ready", value }); }];
}

export const readIds = async (): Promise<PublicIds> => {
  const [tawk, clarity, ads] = await Promise.all([tawkApi.load(), clarityApi.load(), adPixelsApi.load()]);
  return { tawk, clarity, ...(Object.fromEntries(AD_APP_IDS.map((id) => [id, ads[AD_APPS[id]]])) as Record<AdAppId, string>) };
};

/** Whether the shop's cookie banner shows. Read only when an app that waits for a yes is on; unread counts as on. */
function useCookieBanner(ids: PublicIds | null, read: () => Promise<any>): [boolean, () => void] {
  const [on, setOn] = useState(true);
  const needed = !!ids && Object.values(ids).some(Boolean);
  useEffect(() => {
    if (!needed) return;
    let live = true;
    Promise.resolve().then(read).then((design) => { if (live) setOn(design?.showCookieBanner !== false); }, () => {});
    return () => { live = false; };
  }, [needed, read]);
  return [on, useCallback(() => setOn(true), [])];
}

export function useAppStates({ api, quickbooks, shippo: readShippo, design, servicesOnly, log = true }: {
  api: Pick<AppsApi, "installed" | "store" | "connections">; quickbooks?: () => Promise<QuickBooksStatus>; shippo: () => Promise<ShippoStatus>;
  /** The website's live design, for its cookie banner. */
  design: () => Promise<any>; servicesOnly: boolean;
  /** Each app's list of what it got (control room switch `applog`). */
  log?: boolean;
}) {
  const readPlatform = useCallback(async (): Promise<PlatformAnswer> => {
    const [store, installed, connections] = await Promise.all([api.store(), api.installed(), api.connections()]);
    return { store: store.apps, installed, connections: log ? connections : Object.fromEntries(Object.entries(connections).map(([id, c]) => [id, withoutLog(c)])) };
  }, [api, log]);
  const noQuickBooks = useCallback(async (): Promise<QuickBooksStatus> => ({ enabled: false }), []);
  const [platform, reloadPlatform] = useRead(readPlatform);
  const [ids, reloadIds, setIds] = useRead(readIds);
  const [banner, bannerIsOn] = useCookieBanner(ids.state === "ready" ? ids.value : null, design);
  const [qb] = useRead(quickbooks ?? noQuickBooks);
  const [shippo, reloadShippo] = useRead(readShippo);
  const google = useGoogleConnect();
  const hasQuickBooks = Boolean(quickbooks);
  const states = useMemo(
    () => appStates({ platform, google: googleState(google.mode, google.status), ids, quickbooks: hasQuickBooks ? qb : null, shippo, parcels: !servicesOnly, stockroom: combinedAdmin(), country: shopCountry(), banner }),
    [platform, google.mode, google.status, ids, qb, hasQuickBooks, shippo, servicesOnly, banner],
  );
  return {
    states, platform, idsFailed: ids.state === "failed", reloadIds, bannerIsOn, ids: ids.state === "ready" ? ids.value : null, setIds, reloadPlatform, reloadShippo,
    others: platform.state === "ready" ? { store: otherApps(platform.value.store), installed: otherApps(platform.value.installed) } : { store: [], installed: [] },
    checking: platform.state === "loading" || google.mode === "loading" || ids.state === "loading",
  };
}
