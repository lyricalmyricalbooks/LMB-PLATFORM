// What Products › Launches reads and saves. Who is waiting comes from the shop's server (functions/launches.js); a
// launch itself is a Coming soon product, saved the way the product editor saves one. One object so the admin
// fixture can swap in sample answers.
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";
import { adminApi } from "../api";
import { toCsv } from "../spreadsheetFile";

export type LaunchRow = { id: string; title: string; slug: string; photo: string };
export type ComingLaunch = LaunchRow & { launchAt: string; waiting: number };
export type PastLaunch = LaunchRow & { launchedAt: string; waited: number | null };
export type JoinWeek = { from: string; n: number };
export type LaunchList = { upcoming: ComingLaunch[]; past: PastLaunch[]; weeks: JoinWeek[] };
export type LaunchPerson = { email: string; name: string; joinedAt: string; best: boolean };
export type OneLaunch = LaunchRow & { upcoming: boolean; launchAt: string; launchedAt: string; waiting: number; weeks: JoinWeek[]; newest: LaunchPerson[]; people: LaunchPerson[] };

async function ask(body: Record<string, unknown>): Promise<any> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again to see your launches.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ action: "launches", ...body }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Your launches couldn't be loaded.");
  return data;
}

/** Saves only these fields on the product, over whatever anyone else changed meanwhile. */
async function change(id: string, patch: Record<string, unknown>, log: string) {
  const live = await adminApi.getBook(id);
  if (!live) throw new Error("This product isn't in your shop any more.");
  await adminApi.updateBook(id, patch, live, { quiet: true });
  await adminApi.recordAuditLog("catalog", log).catch(() => {});
}

export const launchesApi = {
  list: (): Promise<LaunchList> => ask({}),
  one: (id: string): Promise<OneLaunch> => ask({ op: "one", id }),
  /** The product shows as Coming soon until `launchAt` (ISO), or until the owner says so when it is "". */
  plan: (id: string, title: string, launchAt: string) => change(id, { comingSoon: true, preorder: false, launchAt, status: "published" }, `Planned a launch: ${title}`),
  setDate: (id: string, title: string, launchAt: string) => change(id, { launchAt }, `Changed the launch date: ${title}`),
  sellNow: (id: string, title: string) => change(id, { comingSoon: false, launchAt: "" }, `Put on sale: ${title}`),
  callOff: (id: string, title: string) => change(id, { status: "draft", launchAt: "" }, `Called off a launch: ${title}`),
};

/** A name or an address a stranger typed never runs as a sum when the list opens in a spreadsheet. */
const plain = (text: string) => (/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);
/** The list as a spreadsheet: who, their address and the day they joined. */
export const peopleCsv = (people: LaunchPerson[]) =>
  toCsv([["Name", "Email", "Joined", "Best customer"], ...people.map((p) => [plain(p.name), plain(p.email), p.joinedAt.slice(0, 10), p.best ? "Yes" : ""])]);
