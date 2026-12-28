// A pretend platform for the tests of messages from the control room (letters.test.js, letterRules.test.js): five shops
// at made-up addresses, a waiting list, and an email service that only writes down what it was given.
import { createLetters, letterPublicRoutes, letterRoutes } from "./letters.js";
import { fakeLetterPhotos, fakeLetters } from "./lettersFakes.js";
import { createPressMessages } from "./messages.js";
import { fakePressMessages } from "./messagesFakes.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakeActivity, fakeInviteStore, fakePlatformState, fakeWaitlist } from "./fakes.js";
import { fakeAuditLog, fakeRegistry } from "../setup/fakes.js";
import { fakeShopData } from "../accounts/fakes.js";
import { fakeVerifyIdToken } from "../signup/fakes.js";
import { createApi } from "../signup/api.js";
import { platformSettings } from "../services/settings.js";
import { TEMPLATES } from "../services/email/templates.js";

// 13:00 in London, 08:00 in Toronto, 05:00 in Vancouver.
export const START = Date.parse("2027-01-05T13:00:00Z");
export const DAY = 86_400_000;
export const TILE = { id: "top", kind: "tile", title: "Gift cards are here", art: "gift", tint: "sky" };
export const WORDS = { id: "words", kind: "words", text: "Hello {name},\n\n{shop} can sell gift cards now." };
export const BUTTON = { id: "go", kind: "button", words: "Try it", to: "giftCards" };

export async function world({ undoMs = 0, asked = true, waiting = [], address = "PO Box 1, Halifax", emailFails = () => false } = {}) {
  let clock = START;
  const now = () => new Date(clock);
  const registry = fakeRegistry();
  const shopData = fakeShopData();
  const shops = [
    ["northline", { country: "CA", timeZone: "America/Vancouver", billing: { status: "active" }, sales: { at: "x", earlier: 0, firstOrderOn: "2026-11-02", days: { "2026-11-02": { orders: 2 }, "2026-12-10": { orders: 7 } } }, sitePictures: { id: "20261201000000" } }],
    ["moth", { country: "CA", billing: { status: "trialing", language: "fr" }, language: "fr" }],
    ["harbor", { country: "US", timeZone: "America/New_York", billing: { status: "active" } }],
    ["tester", { testShop: true }],
    ["making", { status: "creating" }],
  ];
  for (const [shopId, more] of shops) {
    await registry.createShop(shopId, { shopId, projectId: shopId, pressName: shopId[0].toUpperCase() + shopId.slice(1), ownerEmail: `${shopId}@example.com`, plan: "both", status: "live", createdAt: "2026-10-01T12:00:00.000Z", ...(asked ? { newsAskedAt: "2026-12-01T12:00:00.000Z", newsAskedBy: `${shopId}@example.com` } : {}), ...more });
    await registry.saveProfile(shopId, { siteUrl: `https://${shopId}.example` });
  }
  await shopData.set("harbor", "firstWeek/start", { sells: "services" });
  await shopData.set("moth", "settings/website", { design: { showUnderConstruction: false } });
  const auditLog = fakeAuditLog();
  const sent = [];
  const email = { sendPlatform: async (message) => { if (emailFails(message)) throw new Error("no"); sent.push({ ...message, parts: TEMPLATES[message.kind](message.data, { settings: { ...platformSettings({}), mailingAddress: address } }) }); } };
  const pressStore = fakePressMessages();
  const admins = controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" });
  const messages = createPressMessages({ store: pressStore, registry, auditLog, shopData, email, admins, now });
  const store = fakeLetters();
  const state = fakePlatformState();
  const invites = fakeInviteStore();
  const parts = {
    store, photos: fakeLetterPhotos(), state, undoMs, waitlist: fakeWaitlist(waiting), invites, registry, shopData, auditLog, email, messages, activity: fakeActivity(), admins, now, log: () => {},
    signups: { list: async () => [{ shopId: "northline", ownerName: "Maya Chen" }] }, settings: { platformUrl: "https://platform.example", mailingAddress: address },
  };
  const letters = createLetters(parts);
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), routes: letterRoutes(letters), publicRoutes: letterPublicRoutes(letters), log: () => {} });
  const claims = () => ({ uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(clock / 1000) });
  const ask = async (path, body, who = claims()) => (await api({ method: body === undefined ? "GET" : "POST", path: `/api/control/letters${path}`, body, headers: { Authorization: `Bearer ${JSON.stringify(who)}` } }));
  const write = async (more = {}, kind = "new") => {
    const { letter } = (await ask("/start", { kind })).body;
    return (await ask("/save", { ...letter, subject: "Sell gift cards", blocks: [TILE, WORDS, BUTTON], ...more })).body.letter;
  };
  const open = (path, headers = {}, method = "GET") => api({ method, path, headers });
  return { parts, state, invites, registry, shopData, auditLog, sent, store, pressStore, letters, ask, write, open, now, pass: (ms) => { clock += ms; }, claims };
}
