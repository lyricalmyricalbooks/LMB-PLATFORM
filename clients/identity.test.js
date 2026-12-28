import { test } from "node:test";
import assert from "node:assert/strict";
import { AUTH_ADMIN, CUSTOM_TOKEN_AUDIENCE, TOKEN_CREATOR, identityClient, projectSigner, testOwnerSession } from "./identity.js";
import { scriptedFetch, token } from "./fake-fetch.js";

const SA = "release-check@example.com";
const NOW = new Date("2026-10-28T12:00:00Z");
const IAT = NOW.getTime() / 1000;
const profile = { firebase: { apiKey: "AIzaFakeKey", projectId: "lmb-test-shop" } };
const shop = { shopId: "lmb-test-shop", ownerEmail: "owner@example.com", testShop: true };

const signJwt = (uid) => ({
  method: "POST",
  url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(SA)}:signJwt`,
  body: { payload: JSON.stringify({ iss: SA, sub: SA, aud: CUSTOM_TOKEN_AUDIENCE, iat: IAT, exp: IAT + 3600, uid }) },
  json: { keyId: "k", signedJwt: "signed.jwt" },
});
const signIn = {
  method: "POST",
  url: "https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=AIzaFakeKey",
  body: { token: "signed.jwt", returnSecureToken: true },
  auth: false,
  json: { idToken: "id.token", refreshToken: "refresh", expiresIn: "3600" },
};

test("the test owner is found, signed in through IAM and the shop's web key, and handed to the browser", async () => {
  const fetch = scriptedFetch([
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts:lookup", body: { email: ["owner@example.com"] }, json: { users: [{ localId: "u1", email: "owner@example.com", emailVerified: true }] } },
    signJwt("u1"),
    signIn,
  ]);
  const session = await testOwnerSession({ identity: identityClient({ fetch, token, now: () => NOW }), shop, profile, serviceAccount: SA, now: () => NOW });
  assert.equal(session.idToken, "id.token");
  assert.equal(session.user.uid, "u1");
  assert.equal(session.user.emailVerified, true);
  assert.deepEqual(session.user.stsTokenManager, { refreshToken: "refresh", accessToken: "id.token", expirationTime: NOW.getTime() + 3_600_000 });
  fetch.done();
});

test("a missing test owner is made with a verified email; an unverified one is verified", async () => {
  const fetch = scriptedFetch([
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts:lookup", body: { email: ["owner@example.com"] }, json: {} },
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts", body: { email: "owner@example.com", emailVerified: true }, json: { localId: "new" } },
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts:lookup", body: { email: ["owner@example.com"] }, json: { users: [{ localId: "u2", email: "Owner@example.com", emailVerified: false }] } },
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts:update", body: { localId: "u2", emailVerified: true }, json: {} },
  ]);
  const identity = identityClient({ fetch, token });
  assert.deepEqual(await identity.ensureUser("lmb-test-shop", "owner@example.com"), { uid: "new", email: "owner@example.com", created: true });
  assert.equal((await identity.ensureUser("lmb-test-shop", "owner@example.com")).uid, "u2");
  fetch.done();
});

test("only the test shop's owner is ever signed in by the platform", async () => {
  const fetch = scriptedFetch([]);
  await assert.rejects(testOwnerSession({ identity: identityClient({ fetch, token }), shop: { ...shop, testShop: false }, profile, serviceAccount: SA }), /not the platform's test shop/);
  fetch.done();
});

const refused = { ...signJwt("u1"), status: 403, json: { error: { code: 403, status: "PERMISSION_DENIED", message: "Permission 'iam.serviceAccounts.signJwt' denied" } } };

test("Google's own message comes through when signing stays refused", async () => {
  const fetch = scriptedFetch([refused, refused, refused]);
  const waits = [];
  await assert.rejects(identityClient({ fetch, token, now: () => NOW, signRetries: 2, sleep: async (ms) => waits.push(ms) }).customToken(SA, "u1"), /iam.serviceAccounts.signJwt' denied/);
  assert.equal(waits.length, 2);
  fetch.done();
});

test("a signing permission still on its way is waited for", async () => {
  const fetch = scriptedFetch([refused, signJwt("u1")]);
  assert.equal(await identityClient({ fetch, token, now: () => NOW, sleep: async () => {} }).customToken(SA, "u1"), "signed.jwt");
  fetch.done();
});

test("the test owner's pass is signed by the project's own Firebase admin account when no signer is named", () => {
  assert.equal(projectSigner("lmb-test-shop"), "firebase-adminsdk-fbsvc@lmb-test-shop.iam.gserviceaccount.com");
});

test("allowSigning gives Token Creator on the signer once, and leaves it alone after", async () => {
  const signer = projectSigner("lmb-test-shop");
  const base = `https://iam.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(signer)}`;
  const member = "serviceAccount:deploy@platform.example";
  const fetch = scriptedFetch([
    { method: "POST", url: `${base}:getIamPolicy`, body: {}, json: { etag: "e1", bindings: [{ role: "roles/other", members: ["user:a@example.com"] }] } },
    { method: "POST", url: `${base}:setIamPolicy`, body: { policy: { etag: "e1", bindings: [{ role: "roles/other", members: ["user:a@example.com"] }, { role: TOKEN_CREATOR, members: [member] }] } }, json: {} },
    { method: "POST", url: `${base}:getIamPolicy`, body: {}, json: { etag: "e2", bindings: [{ role: TOKEN_CREATOR, members: [member] }] } },
  ]);
  const identity = identityClient({ fetch, token });
  assert.deepEqual(await identity.allowSigning(signer, member), { changed: true });
  assert.deepEqual(await identity.allowSigning(signer, member), { changed: false });
  fetch.done();
});

test("a custom token can carry claims (a support visit) on the person's pass", async () => {
  const claims = { support: { by: "admin@example.com", reason: "help with tax", until: IAT + 1800 } };
  const fetch = scriptedFetch([{ ...signJwt("colophon-support"), body: { payload: JSON.stringify({ iss: SA, sub: SA, aud: CUSTOM_TOKEN_AUDIENCE, iat: IAT, exp: IAT + 3600, uid: "colophon-support", claims }) } }]);
  assert.equal(await identityClient({ fetch, token, now: () => NOW }).customToken(SA, "colophon-support", claims), "signed.jwt");
  fetch.done();
});

test("two-step off for one person: every second step taken off; nothing sent when there were none or no such person", async () => {
  const lookup = (users) => ({ method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts:lookup", body: { email: ["staff@example.com"] }, json: users ? { users } : {} });
  const fetch = scriptedFetch([
    lookup([{ localId: "u9", email: "Staff@example.com", mfaInfo: [{ mfaEnrollmentId: "m1" }, { mfaEnrollmentId: "m2" }] }]),
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts:update", body: { localId: "u9", mfa: {} }, json: {} },
    lookup([{ localId: "u9", email: "staff@example.com" }]),
    lookup(null),
  ]);
  const identity = identityClient({ fetch, token, now: () => NOW });
  assert.deepEqual(await identity.removeSecondSteps("lmb-test-shop", "staff@example.com"), { found: true, removed: 2 });
  assert.deepEqual(await identity.removeSecondSteps("lmb-test-shop", "staff@example.com"), { found: true, removed: 0 });
  assert.deepEqual(await identity.removeSecondSteps("lmb-test-shop", "staff@example.com"), { found: false, removed: 0 });
  fetch.done();
});

test("each person's second steps and last sign-in come from one lookup", async () => {
  const fetch = scriptedFetch([
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts:lookup", body: { email: ["owner@example.com", "new@example.com"] },
      json: { users: [{ localId: "u1", email: "Owner@example.com", mfaInfo: [{ mfaEnrollmentId: "m1" }], lastLoginAt: "1793707200000" }] } },
  ]);
  assert.deepEqual(await identityClient({ fetch, token }).secondStepsOf("lmb-test-shop", ["owner@example.com", "new@example.com"]), [
    { email: "owner@example.com", found: true, uid: "u1", steps: 1, lastSignInAt: new Date(1793707200000).toISOString() },
    { email: "new@example.com", found: false, uid: null, steps: 0, lastSignInAt: null },
  ]);
  fetch.done();
});

test("a shop with its own sign-in list (the shared system): every call names the list, and the pass belongs to it", async () => {
  const tenantId = "test-shop-a1b2c3";
  const fetch = scriptedFetch([
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts:lookup", body: { email: ["owner@example.com"], tenantId }, json: { users: [{ localId: "u1", email: "owner@example.com", emailVerified: false }] } },
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts:update", body: { localId: "u1", emailVerified: true, tenantId }, json: {} },
    { ...signJwt("u1"), body: { payload: JSON.stringify({ iss: SA, sub: SA, aud: CUSTOM_TOKEN_AUDIENCE, iat: IAT, exp: IAT + 3600, uid: "u1", tenant_id: tenantId }) } },
    { ...signIn, body: { token: "signed.jwt", returnSecureToken: true, tenantId } },
  ]);
  const session = await testOwnerSession({ identity: identityClient({ fetch, token, now: () => NOW }), shop, profile: { ...profile, tenant: tenantId }, serviceAccount: SA, now: () => NOW });
  assert.equal(session.user.tenantId, tenantId);
  fetch.done();
});

test("a shared shop's test owner signs in on the shop's own list, named on its registry row", async () => {
  const tenantId = "test-press-x1y2z3";
  const fetch = scriptedFetch([
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts:lookup", body: { email: ["owner@example.com"], tenantId }, json: { users: [{ localId: "u1", email: "owner@example.com", emailVerified: true }] } },
    { ...signJwt("u1"), body: { payload: JSON.stringify({ iss: SA, sub: SA, aud: CUSTOM_TOKEN_AUDIENCE, iat: IAT, exp: IAT + 3600, uid: "u1", tenant_id: tenantId }) } },
    { ...signIn, body: { token: "signed.jwt", returnSecureToken: true, tenantId } },
  ]);
  const row = { ...shop, shopId: "test-press", shared: true, projectId: "lmb-test-shop", tenant: tenantId };
  const session = await testOwnerSession({ identity: identityClient({ fetch, token, now: () => NOW }), shop: row, profile, serviceAccount: SA, now: () => NOW });
  assert.equal(session.user.tenantId, tenantId);
  fetch.done();
});

test("Open admin on a test shop: the owner's pass is made on the shop's own list and handed over in the admin's address", async () => {
  const { testShopOwnerAccess } = await import("../control-room/supportAccess.js");
  const tenantId = "test-goods-ibf000";
  const signer = projectSigner("lmb-test-shop");
  const fetch = scriptedFetch([
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts:lookup", body: { email: ["owner@example.com"], tenantId }, json: {} },
    { method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/lmb-test-shop/accounts", body: { email: "owner@example.com", emailVerified: true, tenantId }, json: { localId: "owner-uid" } },
    {
      method: "POST",
      url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(signer)}:signJwt`,
      body: { payload: JSON.stringify({ iss: signer, sub: signer, aud: CUSTOM_TOKEN_AUDIENCE, iat: IAT, exp: IAT + 3600, uid: "owner-uid", tenant_id: tenantId }) },
      json: { keyId: "k", signedJwt: "owner.jwt" },
    },
  ]);
  const rows = {
    "test-goods": { shopId: "test-goods", ownerEmail: "owner@example.com", testShop: true, shared: true, tenant: tenantId },
    "a-press": { shopId: "a-press", ownerEmail: "press@example.com", status: "live" },
  };
  const registry = {
    getShop: async (id) => rows[id] ?? null,
    getProfile: async (id) => ({ siteUrl: `https://${id}.example`, firebase: { apiKey: "AIzaFakeKey", projectId: "lmb-test-shop" } }),
  };
  const access = testShopOwnerAccess({ identity: identityClient({ fetch, token, now: () => NOW, signRetries: 0 }), registry });
  assert.deepEqual(await access.testOwnerSignIn("test-goods"), { url: "https://test-goods.example/admin/#support=owner.jwt" });
  await assert.rejects(access.testOwnerSignIn("a-press"), /not the platform's test shop/);
  fetch.done();
});

test("a project role is added once: a second run changes nothing", async () => {
  const member = "serviceAccount:platform-api@lmb-platform-prod.iam.gserviceaccount.com";
  const url = "https://cloudresourcemanager.googleapis.com/v1/projects/lmb-test-shop";
  const fetch = scriptedFetch([
    { method: "POST", url: `${url}:getIamPolicy`, body: { options: { requestedPolicyVersion: 3 } }, json: { etag: "e1", bindings: [{ role: "roles/owner", members: ["user:owner@example.com"] }] } },
    { method: "POST", url: `${url}:setIamPolicy`, body: { policy: { etag: "e1", bindings: [{ role: "roles/owner", members: ["user:owner@example.com"] }, { role: AUTH_ADMIN, members: [member] }], version: 3 } }, json: {} },
    { method: "POST", url: `${url}:getIamPolicy`, body: { options: { requestedPolicyVersion: 3 } }, json: { etag: "e2", bindings: [{ role: AUTH_ADMIN, members: [member] }] } },
  ]);
  const identity = identityClient({ fetch, token });
  assert.deepEqual(await identity.allowProjectRole("lmb-test-shop", AUTH_ADMIN, member), { changed: true });
  assert.deepEqual(await identity.allowProjectRole("lmb-test-shop", AUTH_ADMIN, member), { changed: false });
  fetch.done();
});

test("team sign-in lookups request the shop tenant and reject conflicting results", async () => {
  const fetch = scriptedFetch([{
    method: "POST", url: "https://identitytoolkit.googleapis.com/v1/projects/shop-project/accounts:lookup",
    body: { email: ["owner@example.com"], tenantId: "shop-a" },
    json: { users: [{ localId: "u1", email: "owner@example.com", tenantId: "shop-b" }] },
  }]);
  await assert.rejects(identityClient({ fetch, token }).secondStepsOf("shop-project", ["owner@example.com"], { tenantId: "shop-a" }), /different shop/);
  fetch.done();
});

test("whether the server may sign for a project is asked and read, never changed", async () => {
  const signer = projectSigner("lmb-shops");
  const at = `https://iam.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(signer)}`;
  const member = "serviceAccount:platform@example.com";
  const fetch = scriptedFetch([
    { method: "POST", url: `${at}:testIamPermissions`, body: { permissions: ["iam.serviceAccounts.signJwt"] }, json: {} },
    { method: "POST", url: `${at}:testIamPermissions`, body: { permissions: ["iam.serviceAccounts.signJwt"] }, json: { permissions: ["iam.serviceAccounts.signJwt"] } },
    { method: "POST", url: `${at}:getIamPolicy`, body: {}, json: { bindings: [{ role: TOKEN_CREATOR, members: ["serviceAccount:other@example.com"] }] } },
    { method: "POST", url: `${at}:getIamPolicy`, body: {}, json: { bindings: [{ role: TOKEN_CREATOR, members: [member] }] } },
  ]);
  const identity = identityClient({ fetch, token });
  assert.deepEqual([await identity.maySignAs(signer), await identity.maySignAs(signer)], [false, true]);
  assert.deepEqual([await identity.signingAllowed(signer, member), await identity.signingAllowed(signer, member)], [false, true]);
  fetch.done();
});
