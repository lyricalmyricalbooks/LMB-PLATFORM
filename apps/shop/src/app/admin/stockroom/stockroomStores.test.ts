import { beforeEach, describe, expect, it, vi } from "vitest";

const connectFs = vi.fn();
const connectRt = vi.fn();
const stores = new Map<string, object>();
const store = (key: string) => { if (!stores.has(key)) stores.set(key, {}); return stores.get(key); };
vi.mock("firebase/firestore", () => ({ connectFirestoreEmulator: connectFs, getFirestore: (_app: unknown, name?: string) => store(`fs:${name ?? ""}`) }));
vi.mock("firebase/database", () => ({ connectDatabaseEmulator: connectRt, getDatabase: (_app: unknown, url: string) => store(`rt:${url}`) }));
vi.mock("../../../lib/firebase", () => ({ app: {} }));

const demo = { host: "127.0.0.1", ports: { auth: 9099, firestore: 8080, storage: 9199, database: 9000, functions: 5001 } } as const;

describe("the stockroom's databases", () => {
  beforeEach(() => { connectFs.mockClear(); connectRt.mockClear(); stores.clear(); });

  it("points both at the demo emulators, once", async () => {
    const { stockroomFirestore, stockroomDatabase } = await import("./stockroomStores");
    stockroomFirestore("stockroom", demo);
    stockroomFirestore("stockroom", demo);
    stockroomDatabase("https://demo.firebaseio.com", demo);
    stockroomDatabase("https://demo.firebaseio.com", demo);
    expect(connectFs.mock.calls.map((c) => c.slice(1))).toEqual([["127.0.0.1", 8080]]);
    expect(connectRt.mock.calls.map((c) => c.slice(1))).toEqual([["127.0.0.1", 9000]]);
  });

  it("never touches a real shop's databases", async () => {
    const { stockroomFirestore, stockroomDatabase } = await import("./stockroomStores");
    stockroomFirestore("stockroom", null);
    stockroomFirestore(undefined, demo);
    stockroomDatabase("https://real.firebaseio.com", null);
    expect(connectFs).not.toHaveBeenCalled();
    expect(connectRt).not.toHaveBeenCalled();
  });
});
