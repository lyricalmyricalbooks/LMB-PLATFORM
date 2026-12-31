import { beforeEach, describe, expect, it, vi } from "vitest";
const { tx, records } = vi.hoisted(() => {
 const records = new Map<string, any>();
 const tx = { get: vi.fn(async (ref: any) => ({ exists: () => records.has(ref.path), data: () => records.get(ref.path) })), update: vi.fn(), set: vi.fn() };
 return { tx, records };
});
const { taskAuth } = vi.hoisted(() => ({ taskAuth: { currentUser: null as any } }));
const setDoc = vi.fn(); const getDoc = vi.fn();
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(), getDocs: vi.fn(), addDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(),
  doc: vi.fn((_db: unknown, ...path: string[]) => ({ path: path.join("/") })),
  query: vi.fn(), where: vi.fn(), orderBy: vi.fn(), limit: vi.fn(), startAfter: vi.fn(), writeBatch: vi.fn(),
  setDoc: (...a: unknown[]) => (setDoc as any)(...a), getDoc: (...a: unknown[]) => (getDoc as any)(...a),
  getCountFromServer: vi.fn(), deleteField: vi.fn(), serverTimestamp: vi.fn(), Timestamp: class {},
  onSnapshot: vi.fn(), increment: vi.fn(), runTransaction: (_db: unknown, fn: any) => fn(tx),
}));
vi.mock("firebase/auth", () => ({
  signInWithPopup: vi.fn(), signOut: vi.fn(), onAuthStateChanged: vi.fn(), GoogleAuthProvider: class {}, signInWithCredential: vi.fn(), getAuth: vi.fn(),
}));
vi.mock("firebase/storage", () => ({ ref: vi.fn(), uploadBytes: vi.fn(), getDownloadURL: vi.fn() }));
vi.mock("firebase/database", () => ({ ref: vi.fn(), get: vi.fn() }));
vi.mock("../../lib/firebase", () => ({ firestore: {}, db: {}, auth: taskAuth, storage: {}, googleProvider: {} }));
vi.mock("../../lib/firebaseApp", () => ({ app: {}, db: {}, appCheck: null, authState: { loaded: true } }));
vi.mock("../../lib/firestoreLite", () => ({ liteDb: {}, liteFirestore: {} }));
vi.mock("firebase/firestore/lite", () => import("firebase/firestore"));


import { adminApi } from './api';
import { rememberShopOwner } from '../lib/ownerDevice';
// The server named the shop's owner after sign-in (functions/index.js refreshMyRole).
rememberShopOwner('owner@example.com', '', null);
const config = { enabled: false, pickupLocations: [], deliveryZones: [] };
beforeEach(() => { setDoc.mockClear(); tx.set.mockClear(); records.clear(); taskAuth.currentUser = null; });
describe('local fulfillment persistence authorization', () => {
 it('rejects anonymous, other accounts and unverified owner before writing', async () => {
  for (const user of [null, { email: 'other@example.com', emailVerified: true }, { email: 'owner@example.com', emailVerified: false }]) {
   taskAuth.currentUser = user;
   await expect(adminApi.updateLocalFulfillment(config)).rejects.toThrow('Only the shop');
  }
  expect(tx.set).not.toHaveBeenCalled();
 });
 it('saves only the local fulfillment field for the verified owner', async () => {
  taskAuth.currentUser = { email: 'owner@example.com', emailVerified: true };
  await adminApi.updateLocalFulfillment(config);
  expect(tx.set).toHaveBeenCalledWith({ path: 'settings/website' }, { localFulfillment: config }, { mergeFields: ['localFulfillment'] });
 });
 it('saves for a Team member whose pass carries the staff role', async () => {
  taskAuth.currentUser = { email: 'sam@press.test', emailVerified: true, getIdTokenResult: async () => ({ claims: { role: 'staff' } }) };
  await adminApi.updateLocalFulfillment(config);
  expect(tx.set).toHaveBeenCalled();
 });
 it("keeps what somebody else saved since this page was opened, and gives back what was saved", async () => {
  taskAuth.currentUser = { email: 'owner@example.com', emailVerified: true };
  const zone = (id: string, price: number) => ({ id, enabled: true, name: id, price, minimumSubtotal: 0, postalPrefixes: ['M6G'], postalCodes: [] });
  const opened = { ...config, deliveryZones: [zone('near', 5)] };
  records.set('settings/website', { localFulfillment: { ...opened, deliveryZones: [zone('near', 5), zone('far', 12)] } });
  const saved = await adminApi.updateLocalFulfillment({ ...opened, deliveryZones: [zone('near', 7)] } as any, opened as any);
  expect(saved.deliveryZones.map((z) => [z.id, z.price])).toEqual([['near', 7], ['far', 12]]);
  expect(tx.set.mock.calls.at(-1)![1].localFulfillment).toEqual(JSON.parse(JSON.stringify(saved)));
 });
 it('rejects invalid enabled configuration before writing', async () => {
  taskAuth.currentUser = { email: 'owner@example.com', emailVerified: true };
  await expect(adminApi.updateLocalFulfillment({ ...config, deliveryZones: [{ id: 'bad', enabled: true, name: 'Bad', price: -1, minimumSubtotal: 0, postalPrefixes: ['M6G'], postalCodes: [] }] })).rejects.toThrow('Fees');
  expect(tx.set).not.toHaveBeenCalled();
 });
 it('rejects a disabled pickup with a missing address before writing', async () => {
  taskAuth.currentUser = { email: 'owner@example.com', emailVerified: true };
  await expect(adminApi.updateLocalFulfillment({ ...config, pickupLocations: [{ id: 'pickup', enabled: false, name: 'Pickup', price: 0, address: null }] })).rejects.toThrow('Pickup address');
  expect(tx.set).not.toHaveBeenCalled();
 });
});
