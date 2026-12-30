// The shop card in Google Wallet (30 December 2026). Colophon is the one issuer Google knows; each shop is one "class"
// (its name, colour and picture) and each customer who presses the button gets one card in it. Shops never hold a sign-in:
// the shop's own server (apps/shop/functions/walletCards.js) asks through the shop door below, as it does for texts.
//
// The shop door: POST /api/wallet/shop, `X-Shop-Id` + `Authorization: Bearer <service key>`, body { op, args }.
//
//   wallet.status                    { google }                    can customers add their card now?
//   wallet.add     { look, person }  { ok: true, link } | { ok: false, retryable }   the customer pressed the button
//   wallet.change  { look?, person? } { ok: true, there? } | …     points, a gift card, a visit or the look changed
//   wallet.say     { note, keys? }   { ok: true, reached } | …     a note on their lock screen: these people, or everyone
//   wallet.forget  { key }           { ok: true } | …              the customer asked to be forgotten
//
//   look    { name, colour "#rrggbb", picture, logo, site, place? }   picture and logo: https addresses of a PNG or JPG;
//                                                               place { lat, lng }: phones passing it are shown the card
//   note    { id, title, text }                                   on the card for a week; the same id is the same note
//   person  { key: sha256 of their email, code, name, points: { label, value } | null, lines: [{ label, value }] (3),
//             tell?: true }                                       tell: Google says on their phone that the points changed
//
// Nothing about the customer is kept here: it goes to Google when they ask for the card, and only what the card shows.
// A card's id carries the shop's id, so one shop can never reach another's. Off until config.js says on.
import { serviceKeyMatches } from "../email/http.js";
import { SignupError } from "../../signup/signup.js";
import { readWalletConfig } from "./config.js";
import { walletClient } from "./google.js";

export { WALLET_ACCOUNT_NAME, WALLET_SETTING } from "./config.js";

const header = (headers, name) => {
  const found = Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name);
  return typeof found?.[1] === "string" ? found[1] : "";
};
const words = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const web = (value) => (typeof value === "string" && value.length <= 2000 && /^https:\/\/[^\s"'<>\\]+$/.test(value) ? value : "");
const image = (uri, about) => ({ sourceUri: { uri }, contentDescription: { defaultValue: { language: "en", value: about } } });
const LINES = ["one", "two", "three"];
const field = (path) => ({ firstValue: { fields: [{ fieldPath: path }] } });
/** Their name beside their points, then what else the shop shows, as on the card in their account. */
const TEMPLATE = { cardTemplateOverride: { cardRowTemplateInfos: [
  { twoItems: { startItem: field("object.accountName"), endItem: field("object.loyaltyPoints.balance") } },
  { threeItems: { startItem: field("object.textModulesData['one']"), middleItem: field("object.textModulesData['two']"), endItem: field("object.textModulesData['three']") } },
] } };

/** Where the shop stands, as Google takes it: none when the shop doesn't say. */
const placeOf = (place) => (Number.isFinite(place?.lat) && Number.isFinite(place?.lng) && Math.abs(place.lat) <= 90 && Math.abs(place.lng) <= 180 ? [{ latitude: place.lat, longitude: place.lng }] : []);

/** A shop's look as Google keeps it, or null when a part Google insists on is missing. Pure. */
export function classOf(issuer, shopId, look) {
  const name = words(look?.name, 60), logo = web(look?.logo), picture = web(look?.picture), site = web(look?.site);
  if (!name || !logo || !/^#[0-9a-f]{6}$/.test(look?.colour ?? "")) return null;
  return {
    id: `${issuer}.${shopId}`, issuerName: name, programName: name, reviewStatus: "UNDER_REVIEW",
    programLogo: image(logo, name), hexBackgroundColor: look.colour, ...(picture ? { heroImage: image(picture, name) } : {}),
    ...(site ? { homepageUri: { uri: site, description: name } } : {}), multipleDevicesAndHoldersAllowedStatus: "ONE_USER_ALL_DEVICES", merchantLocations: placeOf(look.place), classTemplateInfo: TEMPLATE,
  };
}

const KEY = /^[0-9a-f]{64}$/;
const objectId = (issuer, shopId, key) => `${issuer}.${shopId}.${key}`;
/** One customer's card as Google keeps it, or null when it isn't one. Pure. */
export function objectOf(issuer, shopId, person) {
  if (!KEY.test(person?.key ?? "") || !/^CARD-[2-9A-HJ-NP-Z]{20}$/.test(person?.code ?? "")) return null;
  const points = person.points && words(person.points.value, 20);
  const lines = (Array.isArray(person.lines) ? person.lines : []).map((l) => ({ header: words(l?.label, 40), body: words(l?.value, 60) })).filter((l) => l.header && l.body).slice(0, 3);
  return {
    id: objectId(issuer, shopId, person.key), classId: `${issuer}.${shopId}`, state: "ACTIVE",
    accountName: words(person.name, 60), barcode: { type: "QR_CODE", value: person.code },
    loyaltyPoints: points ? { label: words(person.points.label, 30), balance: { string: points } } : null,
    textModulesData: lines.map((line, i) => ({ id: LINES[i], ...line })),
    ...(person.tell === true && points ? { notifyPreference: "NOTIFY_ON_UPDATE" } : {}),
  };
}

const NOTE_DAYS = 7, MAX_KEYS = 100, AT_ONCE = 10;
/** A note as Google keeps it, or null when it isn't one. It leaves the card after a week. Pure. */
export function messageOf(note, nowMs) {
  const header = words(note?.title, 60), body = words(note?.text, 200);
  if (!header || !body || !/^[A-Za-z0-9_-]{4,60}$/.test(note?.id ?? "")) return null;
  return { id: note.id, header, body, displayInterval: { start: { date: new Date(nowMs).toISOString() }, end: { date: new Date(nowMs + NOTE_DAYS * 86_400_000).toISOString() } } };
}

export function createWallet({ env = process.env, fetch = globalThis.fetch, token = null, registry, client = null, log = () => {}, now = () => Date.now() } = {}) {
  if (!registry?.getShop) throw new Error("Wallet cards need the shop registry");
  const config = readWalletConfig(env);
  const google = client ?? (config.on && token ? walletClient({ fetch, token, account: config.account, now }) : null);
  const available = config.on && Boolean(google);
  const stopped = (row) => row?.status === "abandoned" || ["paused", "closed"].includes(row?.billing?.access);
  const REFUSED = { ok: false, retryable: false };
  const issuer = config.issuer;

  const OPS = {
    "wallet.status": async (_shopId, _args, row) => ({ google: available && !stopped(row) }),
    "wallet.add": async (shopId, { look, person }, row) => {
      const shop = classOf(issuer, shopId, look), card = objectOf(issuer, shopId, person);
      if (stopped(row) || !shop || !card) return REFUSED;
      await google.keep("loyaltyClass", shop);
      await google.keep("loyaltyObject", card);
      return { ok: true, link: await google.saveLink(card) };
    },
    "wallet.change": async (shopId, { look, person }) => {
      const shop = look ? classOf(issuer, shopId, look) : null, card = person ? objectOf(issuer, shopId, person) : null;
      if ((look && !shop) || (person && !card) || (!shop && !card)) return REFUSED;
      const found = [];
      if (shop) found.push(await google.change("loyaltyClass", shop));
      if (card) found.push(await google.change("loyaltyObject", card));
      return { ok: true, there: found.every(Boolean) };
    },
    "wallet.say": async (shopId, { note, keys }, row) => {
      const message = messageOf(note, now());
      if (stopped(row) || !message || (keys !== undefined && (!Array.isArray(keys) || !keys.length || keys.length > MAX_KEYS || !keys.every((key) => KEY.test(key ?? ""))))) return REFUSED;
      if (!keys) return { ok: true, reached: (await google.say("loyaltyClass", `${issuer}.${shopId}`, message)) ? null : 0 };
      let reached = 0, trouble = null;
      for (let i = 0; i < keys.length; i += AT_ONCE) {
        for (const one of await Promise.allSettled(keys.slice(i, i + AT_ONCE).map((key) => google.say("loyaltyObject", objectId(issuer, shopId, key), message)))) {
          if (one.status === "rejected") trouble = one.reason; else if (one.value) reached += 1;
        }
      }
      // Some phones have it: sending it all again would show it to them twice.
      if (trouble && !reached) throw trouble;
      return { ok: true, reached };
    },
    "wallet.forget": async (shopId, { key }) => {
      if (!KEY.test(key ?? "")) return REFUSED;
      await google.change("loyaltyObject", { id: objectId(issuer, shopId, key), state: "INACTIVE", accountName: "", barcode: null, loyaltyPoints: null, textModulesData: [] });
      return { ok: true };
    },
  };

  return {
    available,
    async shopCall(request = {}) {
      const shopId = header(request.headers, "x-shop-id").trim();
      const row = /^[a-z0-9][a-z0-9-]{1,62}$/i.test(shopId) ? await registry.getShop(shopId) : null;
      // One answer for "no such shop" and "wrong key", so the door can't be used to find shop ids.
      if (!row || !serviceKeyMatches(header(request.headers, "authorization").replace(/^Bearer\s+/i, ""), row.serviceKeyHash)) throw new SignupError(401, "This shop can't make wallet cards through the platform.");
      const body = request.body && typeof request.body === "object" ? request.body : {};
      const op = Object.hasOwn(OPS, body.op) ? OPS[body.op] : null;
      if (!op) throw new SignupError(400, "Unknown call.");
      if (!available && body.op !== "wallet.status") return REFUSED;
      try {
        return await op(shopId, body.args && typeof body.args === "object" && !Array.isArray(body.args) ? body.args : {}, row);
      } catch (error) {
        log({ severity: "WARNING", message: "Google Wallet card failed", shopId, op: body.op, error: String(error?.message ?? error).slice(0, 300) });
        return { ok: false, retryable: error?.retryable !== false };
      }
    },
  };
}

export const walletShopDoorRoutes = (wallet) => ({ "POST /api/wallet/shop": (request) => wallet.shopCall(request) });
