// The front door's server side (code plan 18.4, the five-screen flow in docs/plans/1-front-door-v2.md): email, the
// six-digit code, four questions, then the admin. One sign-in path for new and returning presses.
//
//   POST /api/code/send   { email }            emails a six-digit code (public; the same answer for any address)
//   POST /api/code/check  { email, code }      checks it; on a match, answers { link }: a one-time Firebase sign-in
//                                              link for that address, which the page signs in with at once
//                                              (signInWithEmailLink). The link is never emailed: the code was the proof.
//   POST /api/press       {}                   makes the press's setup record, or gives back the one still in setup
//   GET  /api/press                            the signed-in person's presses
//   POST /api/press/setup { pressId, plan?, pressName?, sells?, sellingToday?, country?, look?, lookStyle?, adminLook?, design?, moving?, language? }
//                                              saves answers while the press is in setup
//   POST /api/press/old-shop { pressId, address }
//   POST /api/press/domain { pressId, domain }   the press's own domain for its shop ("" takes it off)
//   POST /api/press/free-name { pressId, name }  checks a name for the free address while the press types it:
//                                              { name, address, problem, available } (nothing is saved)
//                                              reads the old shop's public product list (23.2) and answers it as a
//                                              product file { host, csv, products, notes } for the browser to preview
//
// Only Open my shop (18.8, POST /api/press/open) starts a trial and makes a shop. Since 10 November 2026 (design
// handoff "Colophon platform") the front door (join/) calls it straight after the three sign-up questions, with the
// whole trial ("both"), so the store exists from sign-up; the plan is picked later in the store's Billing. Setup mode's
// Create my shop still calls it for a press that set up before that.
//
// Clients passed in:
//   presses   get(pressId); create(pressId, record) -> bool; listByOwner(ownerUid); listByFreeName(name) (optional);
//             update(pressId, change) -> change's result, read and written in one transaction
//   codes     the sign-in code store (signInCode.js): get(key); set(key, row)
//   email     sendPlatform({ kind, to, data, idempotencyKey })
//   auth      signInLink(email, { url }) -> link (clients/signInLinks.js in the platform project)
//   settings  { platformUrl }
//   freeNameTaken  optional: (address) -> boolean, whether a shop already has that free address (freeAddress.js
//             freeAddressTaken over the registry)
import { createHash, randomBytes } from "node:crypto";
import { SignupError, randomSuffix } from "./signup.js";
import { createSignInCode } from "./signInCode.js";
import { createAccountStart } from "./accountStart.js";
import { LANGUAGE_CHOICES, MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, SETUP_FIELDS, advanceStatus, importPathFor, setupChange } from "./pressRecord.js";
import { validShopZone, countryFromTimeZone, COUNTRIES, PUBLISHES, SHOP_TYPES, cleanAlsoSells, cleanProductGroups, isEmail, isServiceSells } from "./form.js";
import { offerOf, validKinds } from "./kinds.js";
import { readOldShop as readPublicShop } from "../services/moving/oldShop.js";
import { domainProblem, normalDomain } from "../services/domains/names.js";
import { whereToChange } from "../services/domains/sellers.js";
import { FALLBACK_HANDLE, baseHandle, cleanHandle, freeAddressPreview, handleProblem, pickedByAnotherPress } from "../services/domains/freeAddress.js";

/** The page the front door lives on, under the platform's address. */
export const START_PAGE = "join";

// A partial answer is never a completed setup step or a record of consent.
const DRAFT_CONFLICT = "Setup changed on another device. Reload the latest answers before continuing.";
function draftFields(body) {
  const { pressName, country, shopType = "", does = "", language, catalogue, timeZone, look, lookStyle, kinds, otherSells } = body;
  const id = value => typeof value === "string" && value.length <= 40 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
  if (look !== undefined || lookStyle !== undefined) {
    if (!(look === "" || id(look)) || !(lookStyle === "" || (look && id(lookStyle)))) {
      throw new SignupError(400, "Pick a look from the choices.");
    }
  }
  if (!(kinds === undefined || validKinds(kinds)) || !(otherSells === undefined || (typeof otherSells === "string" && otherSells.length <= 80))) {
    throw new SignupError(400, "Pick from the choices.");
  }
  if (typeof pressName !== "string" || pressName.length > 120 ||
      !(country === "" || (typeof country === "string" && Object.hasOwn(COUNTRIES, country))) ||
      !(timeZone === undefined || timeZone === "" || (validShopZone(timeZone) && countryFromTimeZone(timeZone) === country)) ||
      !(language === undefined || LANGUAGE_CHOICES.includes(language)) ||
      !(catalogue === undefined || catalogue === "" || PUBLISHES.options.some(item => item.id === catalogue && !isServiceSells(item.id))) ||
      !(shopType === "" || SHOP_TYPES.some(type => type.id === shopType)) ||
      !(does === "" || (typeof does === "string" && isServiceSells(does)))) {
    throw new SignupError(400, "Check your business name, country and type.");
  }
  return { pressName, country, shopType,
    ...(kinds !== undefined ? { kinds } : {}),
    ...(otherSells !== undefined ? { otherSells } : {}),
    ...(look !== undefined ? { look, lookStyle } : {}),
    ...(timeZone !== undefined ? { timeZone } : {}),
    ...(language !== undefined ? { language } : {}),
    ...(catalogue !== undefined ? { catalogue: shopType === "products" ? catalogue : "" } : {}),
    does: shopType === "services" || shopType === "both" ? does : "" };
}

/** What a press sees of its own record: never the owner's uid or the platform's own fields. */
const shownRecord = (record, shopDomain = "") => ({
  // The free address the shop would get (moth-press.<shop domain>, or the name the press picked, `freeName`; a number
  // is added if it's taken), or "".
  freeAddress: freeAddressPreview(record.pressName ?? "", shopDomain, record.freeName ?? ""), freeName: record.freeName ?? "",
  // The press's name can't be an address (a big brand's, a rude word, one the platform keeps): setup asks for a name.
  freeNameNeeded: Boolean(shopDomain && record.pressName && !record.freeName && baseHandle(record.pressName) === FALLBACK_HANDLE),
  pressId: record.pressId, status: record.status, plan: record.plan ?? "", shopId: record.shopId ?? "",
  // How the shop is starting once opened (18.8): "queued", or "in-line" with the words saying why it waits.
  shopStatus: record.shopStatus ?? "", shopMessage: record.shopMessage ?? "",
  // When Open my shop was pressed: setup mode says so plainly if the store is still in line long after (making.js).
  openedAt: record.openedAt ?? "",
  // Once the shop is ready (18.9): the way into its admin.
  openUrl: record.openUrl ?? "", pressName: record.pressName, sells: record.sells, sellingToday: record.sellingToday ?? "", alsoSells: cleanAlsoSells(record.alsoSells), productGroups: cleanProductGroups(record.productGroups), sellsProducts: record.sellsProducts === true && isServiceSells(record.sells), kinds: record.kinds ?? "", otherSells: record.otherSells ?? "", country: record.country,
  look: record.look ?? "", lookStyle: record.lookStyle ?? "", adminLook: record.adminLook ?? "",
  // The website designed before the store was made (/design/studio), or null.
  design: record.design ?? null, from: record.from ?? "", cameBy: record.cameBy ?? "", go: record.go ?? "", moving: record.moving ?? "", language: record.language ?? "", timeZone: record.timeZone ?? "",
  // "Your web address" (setup guide): the answer, the press's own domain and where it was bought.
  domainChoice: record.domainChoice ?? "", domain: record.domain ?? "", domainSeller: record.domainSeller ?? "", domainEasy: record.domainEasy === true,
  // What the press sees of its kept file: never the path.
  stagedImport: record.stagedImport ? { name: record.stagedImport.name, size: record.stagedImport.size, rows: record.stagedImport.rows, at: record.stagedImport.at } : null,
});

/** Why a press's record can't change now (inside a store update): not the owner's, or no longer in setup. Null when it can. */
function setupRefusal(current, claims) {
  if (!current || current.ownerUid !== claims?.uid) return { ok: false, status: 404, message: "We couldn't find that press." };
  if (current.status !== "setup") return { ok: false, status: 409, message: "Your shop is already opening, so setup is locked." };
  return null;
}

// A press that pressed Open my shop holds the opening for this long, so a double click or a second tab waits for the
// first instead of starting a second shop. After it, a call that died part way can be tried again.
const OPENING_HOLD_MS = 2 * 60_000;
// How often a visit to setup is written down (myPresses): enough for a 60-day clock, without a write on every load.
const SEEN_EVERY_MS = 60 * 60_000;
const OPENING_WORDS = "Your shop is already being opened. Give it a moment.";
/** Is Open my shop running for this record right now? Its answers stay as they are until it finishes. */
const holding = (record, at) => !!record?.openingSince && at - Date.parse(record.openingSince) < OPENING_HOLD_MS;
const OPEN_NEEDS = Object.freeze({
  pressName: "Add your shop's name in Settings › Your shop first.",
  country: "Choose where your shop is in Settings › Your shop first.",
});

const TOO_BIG = "That file is larger than 5 MB. Split it into smaller files: bring one now and the rest once your shop is open.";
// Upload links last long enough for a slow connection, and no longer.
const UPLOAD_MINUTES = 15;

/**
 * `stagedFiles` keeps each press's product file until its shop exists (18.7): uploadUrl(path, { contentType, size,
 * expiresAt }) -> { url, method, headers }, a link that accepts exactly one upload of that size and nothing else;
 * stat(path) -> { size } | null; remove(path), which is fine when nothing is there. The shop maker (18.9) reads it.
 *
 * `signup` is sign-up's own start (signup.js createSignup): Open my shop (18.8) hands the press's answers to it, so the
 * daily cap, the countries that are open, invites, the free trial (billing.startTrial) and the shop maker's queue work
 * exactly as they do for every shop.
 *
 * `making` is the shop maker's progress (shopMaker.js `progress`): (shopId) -> { status, done, total, now, message,
 * canRetry, openUrl } | null. Listing the presses (setup mode follows it while the shop is made) adds it to each opening press,
 * and moves the record to `open` the first time it reads `ready` (18.9), keeping the way into the admin.
 *
 * `startMaking(shopId)`, optional, starts the shop maker now once Open my shop queued a shop (server/jobsNudge.js on
 * the hosted server, the shop maker's own `make` in the walkthrough). Without it the minute's sweep makes the shop.
 *
 * `makingOn`, a boolean or () -> boolean: whether anything makes shops here (server/world.js: the shared system's
 * settings are saved). While it is off, Open my shop starts no trial and queues nothing (the press stays in setup and
 * is told its store starts soon), and a press already opening is shown as "soon" instead of a bar that never moves
 * (3 December 2026: a sign-up sat on "Waiting" for good because the live server had no shop maker switched on).
 */
export const SOON_WORDS = "Shop creation is paused. Return to this page to finish opening your shop when setup resumes.";
export const SOON_SAVED_WORDS = "Shop creation is paused. Your request is already in the queue. You can close this page and return to check progress.";

export function createFrontDoor({ presses, codes, email, auth, settings, stagedFiles, signup = null, making = null, now = () => new Date(), suffix = randomSuffix, random = null, readOldShop = readPublicShop, domainLookup = null, freeNameTaken = null, live = null, startMaking = null, makingOn = true, trialOf = null, blockList = null }) {
  const isMakingOn = () => (typeof makingOn === "function" ? Boolean(makingOn()) : makingOn !== false);
  const shown = (record) => {
    const info = shownRecord(record, settings?.shopAddressDomain ?? "");
    if (record.status === "setup" && !isMakingOn()) info.openingAvailable = false;
    if (record.status === "setup" && record.draftVersion) {
      info.draftVersion = record.draftVersion;
      const draft = record.setupDraft;
      if (draft && Date.parse(draft.expiresAt) > now().getTime()) info.setupDraft = draftFields(draft);
    }
    return info;
  };
  /** The days a campaign promised somebody who came then, or null when that can't be read just now (asked again as they open). */
  const trialFrom = async (go, when) => {
    if (!trialOf) return null;
    try { return await trialOf(go, when); } catch (error) { console.error(`The free trial of campaign ${go} couldn't be read:`, error?.message ?? error); return null; }
  };
  // A name for the free address held by another press still setting up (or opening), or a shop that has it already.
  /** Endings tried, in order, to suggest a free name close to a taken one. */
  const NAME_ENDINGS = ["shop", "studio", "co", "2", "3"];

  async function freeNameHeld(pressId, name) {
    if (!name) return false;
    if (await pickedByAnotherPress(presses, name, pressId)) return true;
    const address = settings?.shopAddressDomain ? `${name}.${settings.shopAddressDomain}` : "";
    if (address && freeNameTaken) {
      try { return await freeNameTaken(address); } catch { return false; }
    }
    return false;
  }
  const signInCode = createSignInCode({
    store: codes,
    now,
    random,
    // Each code is its own email: a new code replaces the stored one, so its email must never be skipped as a repeat.
    sendEmail: ({ to, code, language }) => email.sendPlatform({
      kind: "sign-in-code",
      ...(language ? { language } : {}),
      to,
      data: { code },
      idempotencyKey: `signin-code/${createHash("sha256").update(to).digest("hex").slice(0, 32)}/${now().toISOString()}/${randomBytes(4).toString("hex")}`,
    }),
  });
  const accountStart = createAccountStart({ presses, now, suffix });

  const addressOf = (value) => {
    if (!isEmail(value)) throw new SignupError(400, "Enter your email address.", { email: "Enter your email address." });
    return value.trim().toLowerCase();
  };

  async function ownPress(claims, pressId) {
    const record = typeof pressId === "string" && pressId ? await presses.get(pressId) : null;
    // Someone else's press reads the same as no press, so ids can't be probed.
    if (!record || record.ownerUid !== claims?.uid) throw new SignupError(404, "We couldn't find that press.");
    return record;
  }

  /** An opening press as its owner sees it, with how far its shop has got; a shop found ready opens the record. */
  async function withProgress(record, claims) {
    if (record.status !== "opening" || !record.shopId || !making) return shown(record);
    if (!isMakingOn()) return { ...shown(record), making: { status: "soon", done: 0, total: 1, now: "", message: SOON_SAVED_WORDS, canRetry: false } };
    const progress = await Promise.resolve().then(() => making(record.shopId)).catch(() => null);
    if (!progress) return shown(record);
    const live = { status: progress.status, done: progress.done, total: progress.total, now: progress.now ?? "", message: progress.message ?? "", canRetry: !!progress.canRetry, ...(progress.waitingReason ? { waitingReason: progress.waitingReason } : {}), ...(progress.staleMaking ? { staleMaking: true } : {}), ...(progress.marks ? { marks: progress.marks } : {}) };
    const freeAddress = progress.address ?? "";
    if (progress.status !== "ready") return { ...shown(record), freeAddress, making: live };
    const opened = await presses.update(record.pressId, (current) => {
      if (!current || current.ownerUid !== claims.uid || current.status !== "opening" || current.shopId !== record.shopId) return { row: null, result: current };
      const moved = advanceStatus(current, "open");
      if (!moved.ok) return { row: null, result: current };
      const row = { ...current, status: moved.status, shopStatus: "ready", shopMessage: "", openUrl: progress.openUrl ?? "", readyAt: now().toISOString() };
      return { row, result: row };
    });
    return { ...shown(opened ?? record), freeAddress, making: live };
  }

  return {
    async sendCode(body = {}) {
      const to = addressOf(body.email);
      const sent = await signInCode.send(to, body.language);
      if (!sent.ok) throw new SignupError(429, sent.message);
      return {};
    },

    async checkCode(body = {}) {
      const to = addressOf(body.email);
      const code = String(body.code ?? "").replace(/\s+/g, "");
      if (!/^\d{6}$/.test(code)) throw new SignupError(400, "Enter the six numbers from the email.", { code: "Enter the six numbers from the email." });
      const checked = await signInCode.check(to, code);
      if (!checked.ok) throw new SignupError(400, checked.message, { code: checked.message });
      const link = await auth.signInLink(to, { url: `${settings.platformUrl}/${START_PAGE}/?finish=1` });
      return { link };
    },

    async startPress(claims, body = {}) {
      const shut = claims?.email ? await blockList?.refusal(claims.email) : null;
      if (shut) throw new SignupError(403, shut);
      const { pressId } = await accountStart.start(claims, { another: body.another === true });
      return { press: shown(await presses.get(pressId)) };
    },

    async myPresses(claims) {
      if (!claims?.uid) throw new SignupError(401, "Sign in first.");
      // A setup that ran out (setupClock.js) has nothing left to open: the person starts again with a new one.
      const mine = (await presses.listByOwner(claims.uid)).filter((r) => r.status !== "expired");
      // Opening setup counts as a visit (18.11): it restarts the 60 days, at most once an hour per press.
      const at = now();
      for (const record of mine.filter((r) => r.status === "setup" && at - Date.parse(r.lastSeenAt ?? "") >= SEEN_EVERY_MS)) {
        await presses.update(record.pressId, (current) => (current?.status === "setup" && current.ownerUid === claims.uid
          ? { row: { ...current, lastSeenAt: at.toISOString() }, result: null } : { row: null, result: null }));
      }
      const listed = [];
      for (const record of mine.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))) listed.push(await withProgress(record, claims));
      return { presses: listed };
    },

    async saveDraft(claims, body = {}) {
      const record = await ownPress(claims, body.pressId);
      const fields = draftFields(body);
      const at = now();
      const saved = await presses.update(record.pressId, current => {
        const refused = setupRefusal(current, claims);
        if (refused) return { row: null, result: refused };
        if (holding(current, at.getTime())) return { row: null, result: { status: 409, message: OPENING_WORDS } };
        const version = current.draftVersion ?? 0;
        if (version !== body.draftVersion) {
          // A successful write whose response was lost may be retried verbatim.
          if (version === body.draftVersion + 1 && Date.parse(current.setupDraft?.expiresAt) > at.getTime() &&
              Object.entries(fields).every(([key, value]) => current.setupDraft[key] === value)) {
            return { row: null, result: { draftVersion: version } };
          }
          return { row: null, result: { status: 409, message: DRAFT_CONFLICT } };
        }
        const setupDraft = { ...fields, expiresAt: new Date(at.getTime() + 86400000).toISOString() };
        return { row: { ...current, setupDraft, draftVersion: version + 1, lastSeenAt: at.toISOString() },
          result: { draftVersion: version + 1 } };
      });
      if (saved.status) throw new SignupError(saved.status, saved.message);
      return saved;
    },

    async saveSetup(claims, body = {}) {
      const record = await ownPress(claims, body.pressId);
      const change = {};
      for (const key of SETUP_FIELDS) if (key in body) change[key] = body[key];
      // The choices on the page are the only answers taken; an empty answer is a skipped question.
      if (typeof change.sells === "string" && change.sells && !PUBLISHES.options.some((o) => o.id === change.sells)) {
        throw new SignupError(400, "Pick one of the choices.", { sells: "Pick one of the choices." });
      }
      // A services shop (a salon, a studio) can only be picked while the control room has "Services shops can sign
      // up" on; a press that already holds a services answer keeps it. Settings that can't be read count as off.
      if (isServiceSells(change.sells) && change.sells !== record.sells) {
        const open = live ? (await Promise.resolve().then(live).catch(() => null))?.servicesShops === true : false;
        if (!open) throw new SignupError(400, "Services shops aren't open yet. Pick a bookshop or a product shop.", { sells: "Services shops aren't open yet. Pick a bookshop or a product shop." });
      }
      if (typeof change.country === "string" && change.country && !(change.country in COUNTRIES)) {
        throw new SignupError(400, "Pick your country from the list.", { country: "Pick your country from the list." });
      }
      // A name for the free address another press (or shop) already holds is refused, so two presses never pick one.
      if (typeof change.freeName === "string" && change.freeName && await freeNameHeld(record.pressId, cleanHandle(change.freeName))) {
        throw new SignupError(409, "Another shop already has that name. Try another one.", { freeName: "Another shop already has that name. Try another one." });
      }
      // The longer trial of the campaign that brought them, written down the day they came, so it is still theirs if the
      // campaign ends or changes before they open. Never taken from what the page sends. The longest one promised stands.
      const came = change.go ? now().toISOString() : null;
      const goTrial = came ? await trialFrom(change.go, came) : null;
      // Read and written in one step, so a save can never put back a status the platform has just moved on.
      const saved = await presses.update(record.pressId, (current) => {
        if (!current || current.ownerUid !== claims.uid) return { row: null, result: { ok: false, status: 404, message: "We couldn't find that press." } };
        // While Open my shop is running, the answers it is opening with stay as they are.
        if (holding(current, now().getTime())) return { row: null, result: { ok: false, status: 409, message: OPENING_WORDS } };
        if ("draftVersion" in body && body.draftVersion !== (current.draftVersion ?? 0)) {
          return { row: null, result: { ok: false, status: 409, message: DRAFT_CONFLICT } };
        }
        const checked = setupChange(current, change);
        if (!checked.ok) return { row: null, result: { ...checked, status: 409 } };
        const updated = { ...current, ...checked.fields, ...(goTrial !== null ? { goTrial: Math.max(goTrial, current.goTrial ?? 0) } : came ? { goAt: came } : {}), lastSeenAt: now().toISOString() };
        if ("draftVersion" in body || ["pressName", "country", "sells", "sellsProducts", "kinds", "timeZone", "language"].some(key => key in change)) {
          updated.setupDraft = null;
          updated.draftVersion = (current.draftVersion ?? 0) + 1;
        }
        return { row: updated, result: { ok: true, press: shown(updated) } };
      });
      if (!saved.ok) throw new SignupError(saved.status, saved.message);
      return { press: saved.press };
    },

    // The product file (18.7). The browser reads and previews it first; these only keep it.
    async startImport(claims, body = {}) {
      const record = await ownPress(claims, body.pressId);
      if (record.status !== "setup") throw new SignupError(409, "Your shop is already opening, so setup is locked.");
      const size = Number(body.size);
      if (!Number.isInteger(size) || size < 1) throw new SignupError(400, "Choose a file with your products in it.");
      if (size > MAX_IMPORT_BYTES) throw new SignupError(400, TOO_BIG);
      // A path of its own for this upload, noted on the record as the one waiting to be kept.
      const uploadId = body.bindUpload === true ? randomBytes(16).toString("hex") : "";
      const path = importPathFor(record.pressId, randomBytes(8).toString("hex"));
      const noted = await presses.update(record.pressId, (current) => {
        const refused = setupRefusal(current, claims);
        if (refused) return { row: null, result: refused };
        return { row: { ...current, pendingImportPath: path, pendingUploadId: uploadId }, result: { ok: true, earlier: current.pendingImportPath || "" } };
      });
      if (!noted.ok) throw new SignupError(noted.status, noted.message);
      // An earlier upload that was never kept is thrown away.
      if (noted.earlier && noted.earlier !== record.stagedImportPath) await stagedFiles.remove(noted.earlier);
      const expiresAt = new Date(now().getTime() + UPLOAD_MINUTES * 60_000);
      const upload = await stagedFiles.uploadUrl(path, { contentType: "text/csv", size, expiresAt });
      return uploadId ? { upload, uploadId } : { upload };
    },

    async keepImport(claims, body = {}) {
      const record = await ownPress(claims, body.pressId);
      const name = String(body.name ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120) || "products.csv";
      const rows = Number(body.rows);
      if (!Number.isInteger(rows) || rows < 1 || rows > MAX_IMPORT_ROWS) {
        throw new SignupError(400, `A file brings between 1 and ${MAX_IMPORT_ROWS.toLocaleString("en")} products.`);
      }
      const uploadId = body.uploadId ?? "";
      if (uploadId && uploadId === record.keptUploadId && record.stagedImport && !record.pendingImportPath) {
        return { press: shown(record) };
      }
      if (uploadId !== (record.pendingUploadId ?? "")) {
        throw new SignupError(409, "Another file was chosen since. Choose the file again.");
      }
      const path = record.pendingImportPath;
      const file = path ? await stagedFiles.stat(path) : null;
      if (!file) throw new SignupError(409, "The file didn't finish sending. Try again.");
      if (file.size > MAX_IMPORT_BYTES) {
        await stagedFiles.remove(path);
        throw new SignupError(400, TOO_BIG);
      }
      const at = now().toISOString();
      const saved = await presses.update(record.pressId, (current) => {
        const refused = setupRefusal(current, claims);
        if (refused) return { row: null, result: refused };
        // Another upload started since this one: that one is the file waiting now, so this one isn't kept.
        if (current.pendingImportPath !== path) return { row: null, result: { ok: false, status: 409, message: "Another file was chosen since. Choose the file again." } };
        const updated = { ...current, stagedImportPath: path, keptUploadId: uploadId, pendingUploadId: "", pendingImportPath: "", stagedImport: { name, size: file.size, rows, at }, lastSeenAt: at };
        return { row: updated, result: { ok: true, press: shown(updated), earlier: current.stagedImportPath || "" } };
      });
      if (!saved.ok) throw new SignupError(saved.status, saved.message);
      // The file it replaces goes only once the new one is kept.
      if (saved.earlier && saved.earlier !== path) await stagedFiles.remove(saved.earlier);
      return { press: saved.press };
    },

    // Bring a shop over from its address (23.2): only the press's owner, only in setup. Nothing is kept here: the
    // browser previews the file and keeps it through startImport/keepImport like any chosen file.
    async oldShop(claims, body = {}) {
      const record = await ownPress(claims, body.pressId);
      if (record.status !== "setup") throw new SignupError(409, "Your shop is already opening, so setup is locked.");
      const read = await readOldShop(String(body.address ?? ""));
      if (!read.ok) throw new SignupError(400, read.message, { address: read.message });
      return { host: read.host, csv: read.csv, products: read.products, ...(typeof read.forSale === "number" ? { forSale: read.forSale } : {}), ...(typeof read.stockShown === "boolean" ? { stockShown: read.stockShown } : {}), notes: read.notes };
    },

    // "Your web address" (setup guide): the press's own domain, kept until the shop is made, when the shop maker
    // connects it (shopMaker.js). Where it was bought is looked up now (public, services/domains/sellers.js), so
    // setup can say "you'll press Allow once at GoDaddy" before anything is connected. A lookup that fails only means
    // the seller isn't named. An empty domain takes it off.
    async saveDomain(claims, body = {}) {
      const record = await ownPress(claims, body.pressId);
      if (record.status !== "setup") throw new SignupError(409, "Your shop is already opening, so setup is locked.");
      const name = normalDomain(String(body.domain ?? "")).replace(/^www\.(?=[^.]+\.[^.]+$)/, "");
      let fields = { domain: "", domainSeller: "", domainEasy: false, domainChoice: "" };
      if (name) {
        const problem = domainProblem(name, { platformDomain: settings?.domain ?? "" });
        if (problem) throw new SignupError(400, problem, { domain: problem });
        // An address on the platform's own shop domain is a free address, never a domain the press owns.
        const shopDomain = settings?.shopAddressDomain ?? "";
        if (shopDomain && (name === shopDomain || name.endsWith(`.${shopDomain}`))) {
          const words = "That address belongs to Colophon. Use an address you own.";
          throw new SignupError(400, words, { domain: words });
        }
        let found = null;
        if (domainLookup) {
          try { found = await domainLookup.lookup(name); } catch { found = null; }
        }
        const seller = whereToChange(found).seller ?? "";
        fields = { domain: name, domainSeller: seller, domainEasy: found?.domainConnect?.hasTemplate === true, domainChoice: "own" };
      }
      const saved = await presses.update(record.pressId, (current) => {
        const refused = setupRefusal(current, claims);
        if (refused) return { row: null, result: refused };
        if (holding(current, now().getTime())) return { row: null, result: { ok: false, status: 409, message: OPENING_WORDS } };
        const updated = { ...current, ...fields, lastSeenAt: now().toISOString() };
        return { row: updated, result: { ok: true, press: shown(updated) } };
      });
      if (!saved.ok) throw new SignupError(saved.status, saved.message);
      return { press: saved.press };
    },

    // A name for the free address, checked as the press types it (freeAddress.js): cleaned, refused when the platform
    // keeps it or it's a brand's or rude, and `available: false` when a shop already has it (`freeNameTaken`, the
    // registry). Nothing is saved: Use this name saves `freeName` through saveSetup.
    async checkFreeName(claims, body = {}) {
      await ownPress(claims, body.pressId);
      const shopDomain = settings?.shopAddressDomain ?? "";
      const name = cleanHandle(String(body.name ?? "").slice(0, 60));
      const problem = handleProblem(name);
      const address = shopDomain && name ? `${name}.${shopDomain}` : "";
      const available = !problem && !(await freeNameHeld(body.pressId, name));
      // A taken name comes back with up to three free ones close to it, so the press picks instead of guessing.
      const suggestions = [];
      if (name && !problem && !available) {
        for (const ending of NAME_ENDINGS) {
          if (suggestions.length >= 3) break;
          const candidate = `${name.slice(0, 30 - ending.length - 1).replace(/-+$/, "")}-${ending}`;
          if (!handleProblem(candidate) && !(await freeNameHeld(body.pressId, candidate))) suggestions.push(candidate);
        }
      }
      return { name, address, problem, available, suggestions };
    },

    async removeImport(claims, body = {}) {
      const record = await ownPress(claims, body.pressId);
      // The record lets go first, then the files: at worst a file is left with nothing pointing at it.
      const saved = await presses.update(record.pressId, (current) => {
        const refused = setupRefusal(current, claims);
        if (refused) return { row: null, result: refused };
        const updated = { ...current, stagedImportPath: "", keptUploadId: "", pendingUploadId: "", pendingImportPath: "", stagedImport: null, lastSeenAt: now().toISOString() };
        return { row: updated, result: { ok: true, press: shown(updated), paths: [current.stagedImportPath, current.pendingImportPath].filter(Boolean) } };
      });
      if (!saved.ok) throw new SignupError(saved.status, saved.message);
      for (const path of saved.paths) await stagedFiles.remove(path);
      return { press: saved.press };
    },

    /**
     * Open my shop (18.8): the press's answers go to sign-up's start, which starts the plan (the free trial when the
     * account hasn't had one) and queues the shop. Only then does the record become `opening`, so a refusal (a plan or
     * payment problem, the terms, a country that hasn't opened yet) leaves the press in setup with everything it typed.
     * Pressing twice opens one shop: sign-up finds the press's own row by `pressId`.
     */
    async openShop(claims, body = {}, { network = null } = {}) {
      if (!signup) throw new SignupError(503, "Opening a shop isn't switched on yet. Everything you've set up is saved.");
      const record = await ownPress(claims, body.pressId);
      // Already opening: the same shop, whatever the second press of the button says.
      if (record.status !== "setup") return { press: shown(record) };
      // One plan for every shop (10 November 2026): whatever an older page sends, the shop opens with both apps.
      const plan = "both";
      for (const [field, words] of Object.entries(OPEN_NEEDS)) if (!record[field]) throw new SignupError(400, words, { [field]: words });
      // Nothing makes shops here yet: no trial clock, nothing queued. The press keeps its answers and presses again later.
      if (!isMakingOn()) return { press: shown(record), shop: { status: "soon", trialEnd: null, message: SOON_WORDS } };
      const hold = now().toISOString();
      const held = await presses.update(record.pressId, (current) => {
        const refused = setupRefusal(current, claims);
        if (refused) return { row: null, result: refused };
        if ((current.draftVersion ?? 0) !== (body.draftVersion ?? record.draftVersion ?? 0)) {
          return { row: null, result: { ok: false, status: 409, message: DRAFT_CONFLICT } };
        }
        if (holding(current, Date.parse(hold))) return { row: null, result: { ok: false, status: 409, message: OPENING_WORDS } };
        return { row: { ...current, openingSince: hold }, result: { ok: true } };
      });
      if (!held.ok) throw new SignupError(held.status, held.message);
      // Lets go of this call's hold; `fields` are written with it (the words of a press asked to wait).
      const release = (fields = {}) => presses.update(record.pressId, (current) => (current?.openingSince === hold
        ? { row: { ...current, ...fields, openingSince: "" }, result: null } : { row: null, result: null }));
      const trialDays = Math.max(record.goTrial ?? 0, record.go && record.goAt ? (await trialFrom(record.go, record.goAt)) ?? 0 : 0);
      let started;
      try {
        started = await signup.start(claims, {
          pressName: record.pressName, plan, country: record.country, publishes: record.sells || null,
          // "Where do you sell today?" (front door): the setup guide's first steps follow it.
          ...(record.sellingToday ? { sellingToday: record.sellingToday } : {}),
          // "Anything else you'll sell?" (form.js ALSO_SELLS): the ways to sell the press asked for.
          ...(cleanAlsoSells(record.alsoSells).length ? { alsoSells: cleanAlsoSells(record.alsoSells) } : {}),
          // "What do you sell? Pick all that fit." (form.js PRODUCT_GROUPS): a product shop's kinds of things.
          ...(cleanProductGroups(record.productGroups).length && (!isServiceSells(record.sells) || record.sellsProducts === true) ? { productGroups: cleanProductGroups(record.productGroups) } : {}),
          // Both (form.js SHOP_TYPES): a services shop that sells products too.
          ...(record.sellsProducts === true && isServiceSells(record.sells) ? { sellsProducts: true } : {}),
          // The tiles picked at the front door, the owner's own words and which side leads (kinds.js).
          ...offerOf(record),
          // The language chosen for the platform's emails, if any (pressRecord.js LANGUAGE_CHOICES).
          ...(record.timeZone ? { timeZone: record.timeZone } : {}),
          ...(record.language ? { language: record.language } : {}),
          // The shop whose invite was opened (Refer a shop).
          ...(record.from ? { from: record.from } : {}),
          termsAccepted: body.termsAccepted === true, termsVersion: body.termsVersion,
        }, { pressId: record.pressId, network, trialDays });
      } catch (error) {
        // Nothing was opened: the press can fix what was wrong and press again.
        await release();
        throw error;
      }
      // Its country hasn't opened yet: no plan started and no shop is made, so the press stays in setup and can press
      // again (or change its country) later.
      if (started.status === "later") {
        await release({ plan });
        return { press: shown({ ...(await presses.get(record.pressId)) }), shop: { status: started.status, trialEnd: null, message: started.message } };
      }
      const saved = await presses.update(record.pressId, (current) => {
        if (!current) return { row: null, result: { ok: false, status: 404, message: "We couldn't find that press." } };
        if (current.status !== "setup") return { row: null, result: { ok: true, press: shown(current) } };
        const moved = advanceStatus(current, "opening");
        if (!moved.ok) return { row: null, result: { ok: false, status: 409, message: moved.message } };
        const updated = {
          ...current, status: moved.status, plan, shopId: started.shopId, shopStatus: started.status, shopMessage: started.message ?? "",
          setupDraft: null, openingSince: "", openedAt: now().toISOString(), lastSeenAt: now().toISOString(),
        };
        return { row: updated, result: { ok: true, press: shown(updated) } };
      });
      if (!saved.ok) throw new SignupError(saved.status, saved.message);
      // No wait (sign-up plan, move 3): a queued shop starts being made now, not at the next minute's sweep. A nudge
      // that fails changes nothing; the sweep still makes it.
      if (started.status === "queued" && startMaking) {
        try { await startMaking(started.shopId); } catch { /* the sweep makes it */ }
      }
      return { press: saved.press, shop: { status: started.status, trialEnd: started.trialEnd ?? null, ...(started.message ? { message: started.message } : {}) } };
    },
  };
}

/** The routes anyone may call: sending and checking a code. */
export const frontDoorPublicRoutes = (door) => ({
  "POST /api/code/send": (request) => door.sendCode(request.body ?? {}),
  "POST /api/code/check": (request) => door.checkCode(request.body ?? {}),
});

/** The signed-in routes: the press's setup record. */
export const frontDoorRoutes = (door) => ({
  "POST /api/press": (claims, request) => door.startPress(claims, request?.body ?? {}),
  "GET /api/press": (claims) => door.myPresses(claims),
  "POST /api/press/draft": (claims, request) => door.saveDraft(claims, request.body ?? {}),
  "POST /api/press/setup": (claims, request) => door.saveSetup(claims, request.body ?? {}),
  "POST /api/press/import": (claims, request) => door.startImport(claims, request.body ?? {}),
  "POST /api/press/import/kept": (claims, request) => door.keepImport(claims, request.body ?? {}),
  "POST /api/press/import/remove": (claims, request) => door.removeImport(claims, request.body ?? {}),
  "POST /api/press/old-shop": (claims, request) => door.oldShop(claims, request.body ?? {}),
  "POST /api/press/domain": (claims, request) => door.saveDomain(claims, request.body ?? {}),
  "POST /api/press/free-name": (claims, request) => door.checkFreeName(claims, request.body ?? {}),
  "POST /api/press/open": (claims, request) => door.openShop(claims, request.body ?? {}, { network: request.network }),
});
