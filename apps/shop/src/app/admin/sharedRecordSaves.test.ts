// Records two pages write to: a save changes only what its own page changed, and a page that couldn't read never wipes.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { records, save, DELETE } = vi.hoisted(() => {
  const records = new Map<string, any>();
  const DELETE = { __delete: true };
  /** What the database does with a whole write, `merge` and `mergeFields`. */
  const save = (path: string, data: any, options?: any) => {
    if (!options) { records.set(path, structuredClone(data)); return; }
    const kept = structuredClone(records.get(path) || {});
    for (const field of options.mergeFields || Object.keys(data)) {
      const parts = field.split("."), last = parts.pop();
      let from = data, into = kept;
      for (const p of parts) { from = from[p]; into = into[p] ||= {}; }
      if (from[last].__delete) delete into[last]; else into[last] = structuredClone(from[last]);
    }
    records.set(path, kept);
  };
  return { records, save, DELETE };
});
vi.mock("firebase/firestore", () => ({
  collection: vi.fn((_db: unknown, ...path: string[]) => ({ path: path.join("/") })),
  collectionGroup: vi.fn(), getDocs: vi.fn(), addDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(),
  doc: vi.fn((_db: unknown, ...path: string[]) => ({ path: path.join("/") })),
  query: vi.fn(), where: vi.fn(), orderBy: vi.fn(), limit: vi.fn(), startAfter: vi.fn(), writeBatch: vi.fn(),
  setDoc: vi.fn(async (ref: any, data: any, options?: any) => save(ref.path, data, options)), getDoc: vi.fn(async (ref: any) => ({ exists: () => records.has(ref.path), data: () => structuredClone(records.get(ref.path)) })), getCountFromServer: vi.fn(), deleteField: vi.fn(() => DELETE), serverTimestamp: vi.fn(), Timestamp: class {},
  documentId: vi.fn(), onSnapshot: vi.fn(), increment: vi.fn(), runTransaction: vi.fn(),
}));
vi.mock("firebase/auth", () => ({
  signInWithPopup: vi.fn(), signOut: vi.fn(), onAuthStateChanged: vi.fn(), GoogleAuthProvider: class {}, signInWithCredential: vi.fn(), getAuth: vi.fn(),
}));
vi.mock("firebase/app", () => ({ getApp: vi.fn(() => ({})) }));
vi.mock("firebase/storage", () => ({ getStorage: vi.fn(() => ({})), ref: vi.fn(), uploadBytes: vi.fn(), getDownloadURL: vi.fn() }));
vi.mock("firebase/database", () => ({ ref: vi.fn(), get: vi.fn() }));
vi.mock("../../lib/firebase", () => ({ firestore: {}, db: {}, auth: { currentUser: null }, storage: {}, googleProvider: {} }));
vi.mock("../../lib/firebaseApp", () => ({ app: {}, db: {}, appCheck: null, authState: { loaded: true } }));
import { getDoc, runTransaction } from "firebase/firestore";
import { adminApi } from "./api";
import { changedFields } from "./changedFields";
import { COLLECTIONS_SAVED } from "./settingsDirty";
import { customerGroupsStore } from "./customerGroupsStore";
import { removeGroup, saveGroup } from "./customerGroups";

beforeEach(() => records.clear());

describe("the emails' settings", () => {
  const EMAILS = "settings/notifications";
  it("writes only what the page changed, so a choice made elsewhere since stays", async () => {
    const read = { brand: { brandColor: "#111", resendApiKeyStored: false }, welcome_offer: { enabled: false, subject: "Hello" }, order_confirmation: { subject: "Thanks", fr: { subject: "Merci" } } };
    // Since this page was opened: the welcome offer went on under Newsletter, and the look changed.
    records.set(EMAILS, { brand: { brandColor: "#111", emailTheme: "market" }, welcome_offer: { enabled: true, subject: "Hello", days: 30 }, order_confirmation: { subject: "Thanks", fr: { subject: "Merci" } } });
    await adminApi.saveNotificationSettings({ ...read, order_confirmation: { subject: "Thank you" } }, read);
    expect(records.get(EMAILS)).toEqual({ brand: { brandColor: "#111", emailTheme: "market", resendApiKey: "" }, welcome_offer: { enabled: true, subject: "Hello", days: 30 }, order_confirmation: { subject: "Thank you" } });
  });

  it("tells the website of the welcome offer as it is saved, only when it changed here", async () => {
    records.set(EMAILS, { welcome_offer: { enabled: false, offer: { type: "percentage", value: 15 }, days: 30 } });
    const read = { welcome_offer: { enabled: false, subject: "Hello" }, missed_you: { enabled: false } };
    await adminApi.saveNotificationSettings({ ...read, missed_you: { enabled: true } }, read);
    expect(records.has("settings/website")).toBe(false);
    await adminApi.saveNotificationSettings({ ...read, welcome_offer: { ...read.welcome_offer, enabled: true } }, read);
    expect(records.get(EMAILS).welcome_offer).toEqual({ enabled: true, offer: { type: "percentage", value: 15 }, days: 30 });
    expect(records.get("settings/website").welcomeOffer).toEqual({ type: "percentage", value: 15 });
  });

  it("finds nothing to write when only the order of the fields differs", () => {
    expect(changedFields({ a: { x: 1, y: { p: 1, q: 2 } } }, { a: { y: { q: 2, p: 1 }, x: 1 } }, DELETE)).toEqual({ data: {}, paths: [] });
  });
});

describe("saved customer groups", () => {
  const filters = { seg: "vip", q: "", consent: "all", tag: "", country: "", sort: "spent" } as any;
  it("adds to and takes from what is saved now", async () => {
    await customerGroupsStore.change((was) => saveGroup(was, "One", filters, () => "1"));
    await customerGroupsStore.change((was) => saveGroup(was, "Two", filters, () => "2"));
    await customerGroupsStore.change((was) => removeGroup(was, "1"));
    expect((await customerGroupsStore.load()).map((g) => g.name)).toEqual(["Two"]);
  });

  it("saves nothing when the groups can't be read", async () => {
    await customerGroupsStore.change((was) => saveGroup(was, "One", filters, () => "1"));
    vi.mocked(getDoc).mockRejectedValueOnce(new Error("offline"));
    await expect(customerGroupsStore.change((was) => saveGroup(was, "Two", filters, () => "2"))).rejects.toThrow("offline");
    expect((await customerGroupsStore.load()).map((g) => g.name)).toEqual(["One"]);
  });
});

describe("collections", () => {
  it("tells the open admin what was saved, so the designer lists a new one at once", async () => {
    records.set("settings/website", { shopName: "Your Press", collections: [] });
    vi.mocked(runTransaction).mockImplementationOnce(async (_db: any, run: any) => run({ get: async (ref: any) => ({ data: () => records.get(ref.path) }), set: (ref: any, data: any, options: any) => save(ref.path, data, options) }));
    const heard: any[] = [], target = new EventTarget();
    vi.stubGlobal("window", target);
    target.addEventListener(COLLECTIONS_SAVED, (e) => heard.push((e as CustomEvent).detail));
    try {
      const saved = await adminApi.changeCollections((live) => [...live, { id: "col-1", name: "Gifts", slug: "gifts", productIds: [] } as any], "Added");
      expect(heard).toEqual([saved]);
      expect(records.get("settings/website")).toMatchObject({ shopName: "Your Press", collections: [{ slug: "gifts" }] });
    } finally { vi.unstubAllGlobals(); }
  });
});
