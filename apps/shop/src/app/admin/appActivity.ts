// Settings › Apps (platform plan 26.5): what installed apps changed in this shop. Each change an app asks for is an
// `appRequests/<id>` document, written by the platform and answered by the shop's own checks
// (functions/appRequests.js); admins can read them (firestore.rules), nobody can write them from the browser.
import type { WrittenPage } from "./writtenHelp";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { functionFetch } from "../lib/functionsBase";

export type AppRequestDoc = {
  op?: string; appName?: string; appId?: string; createdAt?: string; answeredAt?: string;
  status?: "done" | "refused"; reason?: string; result?: unknown;
  input?: { orderId?: string; trackingCarrier?: string; trackingNumber?: string; shipped?: boolean; productId?: string; variantId?: string; change?: number };
};
export type ActivityRow = { id: string; app: string; what: string; when: string; state: "done" | "refused" | "waiting" | "missed"; reason: string };

export const ACTIVITY_LIMIT = 50;

/** One request in plain words. */
export function activityRow(id: string, doc: AppRequestDoc): ActivityRow {
  const input = doc.input ?? {};
  let what = "Asked for a change the shop doesn't know";
  if (doc.op === "order.dispatch") {
    what = input.shipped === false
      ? `Added tracking to order ${input.orderId ?? ""}`
      : `Marked order ${input.orderId ?? ""} sent (${input.trackingCarrier ?? ""} ${input.trackingNumber ?? ""})`;
  } else if (doc.op === "inventory.adjust") {
    const n = Number(input.change) || 0;
    const title = (doc.result as { title?: string } | null)?.title;
    const item = `${title || input.productId || ""}${input.variantId ? ` (${input.variantId})` : ""}`;
    what = `${n > 0 ? "Added" : "Took away"} ${Math.abs(n)} of ${item}`;
  }
  return {
    id, app: doc.appName || doc.appId || "An app", what: what.replace(/\s+/g, " ").trim(), when: doc.createdAt ?? "",
    state: doc.status === "done" || doc.status === "refused" ? doc.status : "waiting",
    reason: doc.status === "refused" ? doc.reason ?? "" : "",
  };
}

export const appActivityApi = {
  async recent(): Promise<ActivityRow[]> {
    const snap = await getDocs(query(collection(db, "appRequests"), orderBy("createdAt", "desc"), limit(ACTIVITY_LIMIT)));
    // What the owner's own AI prepared is in the Helper's Activity, where it waits for a yes.
    return snap.docs.map((d) => ({ id: d.id, doc: d.data() as AppRequestDoc })).filter(({ doc }) => doc.op !== "helper.propose").map(({ id, doc }) => activityRow(id, doc));
  },
};

// ── The store and the installed apps, through the platform's app store door (functions/appsLink.js) ──

export type AppPermission = { scope: string; words: string; personal: boolean };
/** `own`: the short name of one of Colophon's own apps (chitchats, mailchimp…), which apps/catalog.ts describes. */
export type InstalledApp = { appId: string; own?: string; name: string; tagline: string; category: string; brand?: string; permissions: AppPermission[]; installedAt?: string; supportEmail: string; website: string; testing?: boolean };
export type StoreApp = { appId: string; own?: string; name: string; tagline: string; description: string; category: string; brand?: string; categoryName: string; permissions: AppPermission[]; supportEmail: string; website: string; installAddress: string; blockName?: string };
export type StoreAnswer = { apps: StoreApp[]; categories: Array<{ id: string; name: string }> };

/** One app the platform connects for this shop, and how it's doing (services/connectors/states.js). */
export type AppConnection = {
  /** The company's own sign-in can be used, so nothing has to be copied. */
  signIn?: boolean;
  state: "off" | "choose" | "working" | "fix"; problem?: string; lastAt?: string | null; count?: number; counts?: "readers" | "orders";
  account?: string; choice?: { id: string; name: string } | null; choices?: Array<{ id: string; name: string }>;
  /** One order that didn't go, while everything else works. */
  note?: string;
  /** What it got lately, newest first, with up to 20 still to go (`failed` and `waiting` count them all; services/connectors/connectors.js `remember`). */
  recent?: SentLine[];
  /** Orders given up on until the owner sends them again, and ones waiting for the next try. */
  failed?: number; waiting?: number;
};
/** Fired after an owner connects, fixes, sends again or disconnects, so the alert about it goes or comes at once (Dashboard.tsx). */
export const APPS_CHANGED = "colophon-apps-changed";

/** One order an app got or didn't, or how many readers went that day. Never what was bought or by whom. */
export type SentLine = {
  key: string; state: "sent" | "waiting" | "failed" | "tracked" | "untracked"; at: string;
  orderId?: string; number?: string; topic?: string; words?: string; readers?: number;
};
/** What "Send again" did, order by order. */
export type SentAgain = { sent: number; gone: number; waiting: number; failed: number };

/** Where Add sends the press: the app's own start address with this shop, as the big platforms do. */
export function addAddress(app: Pick<StoreApp, "installAddress" | "website">, shopId: string): string {
  if (!app.installAddress) return app.website;
  const url = new URL(app.installAddress);
  url.searchParams.set("shop", shopId);
  return url.href;
}

async function door(payload: Record<string, unknown>): Promise<any> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again as the shop administrator.");
  let res: Response;
  try {
    res = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ action: "apps", ...payload }),
    });
  } catch {
    throw new Error("Couldn't reach the shop's server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data?.error || "Couldn't reach the app store just now."), { code: data?.code });
  return data;
}

export const appsApi = {
  installed: async (): Promise<InstalledApp[]> => (await door({ step: "installed" })).apps ?? [],
  store: async (): Promise<StoreAnswer> => { const d = await door({ step: "store" }); return { apps: d.apps ?? [], categories: d.categories ?? [] }; },
  /** Every app the platform can connect for this shop, by its short name. */
  connections: async (): Promise<Record<string, AppConnection>> => (await door({ step: "connections" })).apps ?? {},
  remove: async (appId: string): Promise<void> => { await door({ step: "remove", appId }); },
  /** The apps connected by pasting one thing. What's pasted goes to the platform, which checks it with the company first. */
  connect: async (app: string, values: Record<string, string>): Promise<AppConnection> => (await door({ step: "connect", app, values })).connection,
  /** The company's own sign-in page; it comes back here with a one-use ticket for finish (apps/signInReturn.ts). */
  signIn: async (app: string, returnUrl: string): Promise<string> => (await door({ step: "signIn", app, returnUrl })).url ?? "",
  finish: async (app: string, ticket: string): Promise<AppConnection> => (await door({ step: "finish", app, ticket })).connection,
  choose: async (app: string, choice: string): Promise<AppConnection> => (await door({ step: "choose", app, choice })).connection,
  test: async (app: string): Promise<void> => { await door({ step: "test", app }); },
  /** Sends one order that didn't go, or every one, now. */
  again: async (app: string, key?: string): Promise<SentAgain> => (await door({ step: "again", app, ...(key ? { key } : {}) })).connection?.said ?? { sent: 0, gone: 0, waiting: 0, failed: 0 },
  disconnect: async (app: string): Promise<void> => { await door({ step: "disconnect", app }); },
  phrase: async (app: string): Promise<string> => (await door({ step: "phrase", app })).phrase ?? "",
  /** Help pages Colophon wrote since this version, and what owners say about Help (writtenHelp.ts). */
  helpPages: async (): Promise<WrittenPage[]> => (await door({ step: "helpPages" })).pages ?? [],
  helpLooked: async (text: string): Promise<void> => { await door({ step: "helpLooked", text }); },
  helpVoted: async (id: string, helped: boolean): Promise<void> => { await door({ step: "helpVoted", id, helped }); },
  activity: () => appActivityApi.recent(),
};
export type AppsApi = typeof appsApi;
