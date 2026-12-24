// Agreeing to the terms before a shop opens (legal protection plan, part 3, 8 December 2026). Like Shopify, a shop can't
// open to shoppers until its owner has agreed to the terms in force now, and has said, in one tick, that they may sell
// what they list and look after their own sales tax, refunds and shipping.
//
// Sign-up already asks for the terms (signup/signup.js), so most owners agreed there. This catches the rest: a shop that
// agreed to older words, a shop made without the sign-up page (a test shop, a moved shop), and the opening promise,
// which sign-up never asked for.
//
//   termsCalls({ signups, registry, auditLog, now })   two calls for the shop admin's door (accounts/shopBillingDoor.js)
//     terms         -> { current, agreed, agreedAt, promised, needsAgreement, link }
//     agree-terms   { version, promise: true } -> the same answer, once recorded
//
// Where the agreement is kept: on the registry row (`termsAgreement`, `openingPromise` and the list `termsAgreements`,
// the proof of who agreed, when, from where and to which words), and on the sign-up row when there is one, so the
// change-notice sweep (notice.js) sees the new version. Safe to repeat: agreeing again to the same words changes nothing
// but the list.
import { TERMS_VERSION } from "./terms.js";

/** Kept on the row so the control room can show who agreed (part 4): the newest first, at most this many. */
export const AGREEMENTS_KEPT = 50;

export class TermsCallError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Whether the shop's owner has agreed to the terms in force now, read from the sign-up row and the registry row. */
export function termsStanding({ signup = null, shop = null } = {}) {
  const fromAdmin = shop?.termsAgreement?.version === TERMS_VERSION ? shop.termsAgreement : null;
  const fromSignup = signup?.termsVersion === TERMS_VERSION && typeof signup?.termsAcceptedAt === "string" ? { at: signup.termsAcceptedAt } : null;
  const agreed = Boolean(fromAdmin || fromSignup);
  const promised = typeof shop?.openingPromise?.at === "string";
  const earlier = shop?.termsAgreement?.version ?? signup?.termsVersion ?? null;
  return {
    current: TERMS_VERSION,
    agreed,
    agreedAt: (fromAdmin ?? fromSignup)?.at ?? null,
    // The version agreed before, when it isn't the one in force now (the admin says "the terms have changed").
    earlier: agreed ? null : earlier,
    promised,
    needsAgreement: !agreed || !promised,
  };
}

/** The agreement on a sign-up row as it is kept once newer words replace it: the version, when, who and from where. */
export function earlierAgreement(signup) {
  const { termsVersion = null, termsAcceptedAt = null, termsAcceptedBy, termsAcceptedFrom } = signup;
  return { termsVersion, termsAcceptedAt, ...(termsAcceptedBy ? { termsAcceptedBy } : {}), ...(termsAcceptedFrom ? { termsAcceptedFrom } : {}) };
}

/** The row without who agreed and from where, which belong to the agreement being replaced. */
export function withoutProof({ termsAcceptedBy: _by, termsAcceptedFrom: _from, ...signup }) {
  return signup;
}

export function termsCalls({ signups, registry, auditLog = null, now = () => new Date() }) {
  async function standingOf(shopId) {
    const [signup, shop] = await Promise.all([signups.get(shopId).catch(() => null), registry.getShop(shopId)]);
    return { signup, shop, standing: termsStanding({ signup, shop }) };
  }

  return {
    terms: { run: async (shopId) => ({ terms: (await standingOf(shopId)).standing }) },
    "agree-terms": {
      run: async (shopId, body, context = {}) => {
        if (body?.version !== TERMS_VERSION) throw new TermsCallError(409, "The terms have changed since this page opened. Read them again, then agree.");
        if (body?.promise !== true) throw new TermsCallError(400, "Tick the box to agree.");
        const { signup, shop } = await standingOf(shopId);
        if (!shop) throw new TermsCallError(404, "This shop couldn't be found.");
        const at = now().toISOString();
        const by = String(context.payer?.email ?? context.claims?.email ?? "").toLowerCase();
        const from = typeof context.network === "string" ? context.network.slice(0, 100) : null;
        const record = { version: TERMS_VERSION, at, by, from, how: "admin" };
        const agreements = [record, ...(Array.isArray(shop.termsAgreements) ? shop.termsAgreements : [])].slice(0, AGREEMENTS_KEPT);
        await registry.updateShop(shopId, {
          termsAgreement: record,
          openingPromise: shop.openingPromise?.at ? shop.openingPromise : { at, by, from },
          termsAgreements: agreements,
        });
        if (signup && signup.termsVersion !== TERMS_VERSION) {
          const earlier = signup.termsAcceptedAt ? [earlierAgreement(signup)] : [];
          await signups.set(shopId, { ...withoutProof(signup), termsVersion: TERMS_VERSION, termsAcceptedAt: at, termsAgreedBy: "admin", termsEarlier: [...(signup.termsEarlier ?? []), ...earlier] });
        }
        if (auditLog && (await auditLog.ready(shopId).catch(() => false))) {
          const id = `${at}-terms-agreed`;
          await auditLog.write(shopId, id, { id, kind: "terms-agreed", source: "shop-billing-door", at, by, version: TERMS_VERSION, ...(from ? { from } : {}) });
        }
        return { terms: termsStanding({ signup: null, shop: { termsAgreement: record, openingPromise: { at } } }) };
      },
    },
  };
}

/**
 * The proof of agreement for the control room (part 4): where the shop stands now, and every agreement on record,
 * newest first: at sign-up, from the admin, and by notice (a press told 30 days ahead that didn't leave).
 */
export function agreementProof({ signup = null, shop = null } = {}) {
  const entries = [];
  const fromAdmin = Array.isArray(shop?.termsAgreements) ? shop.termsAgreements : [];
  for (const record of fromAdmin) entries.push({ version: record.version ?? null, at: record.at ?? null, by: record.by ?? null, from: record.from ?? null, how: record.how ?? "admin" });
  if (signup?.termsAcceptedAt && signup.termsAgreedBy !== "admin") {
    entries.push({ version: signup.termsVersion ?? null, at: signup.termsAcceptedAt, by: signup.termsAgreedBy === "notice" ? null : signup.termsAcceptedBy ?? signup.ownerEmail ?? null, from: signup.termsAcceptedFrom ?? null, how: signup.termsAgreedBy === "notice" ? "notice" : "signup" });
  }
  for (const earlier of Array.isArray(signup?.termsEarlier) ? signup.termsEarlier : []) {
    if (!earlier?.termsAcceptedAt || entries.some((e) => e.version === earlier.termsVersion && e.at === earlier.termsAcceptedAt)) continue;
    entries.push({ version: earlier.termsVersion ?? null, at: earlier.termsAcceptedAt, by: earlier.termsAcceptedBy ?? signup?.ownerEmail ?? null, from: earlier.termsAcceptedFrom ?? null, how: "signup" });
  }
  entries.sort((a, b) => String(b.at ?? "").localeCompare(String(a.at ?? "")));
  return { ...termsStanding({ signup, shop }), promise: shop?.openingPromise ?? null, entries };
}
