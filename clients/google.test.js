import { test } from "node:test";
import assert from "node:assert/strict";
import { BACKUP_ROLE, PROBE_FILE, STORAGE_RULES_ROLE, googleClients } from "./google.js";
import { scriptedFetch, token } from "./fake-fetch.js";

const P = "lmb-test-shop";
const sleep = async () => {};
const clients = (script) => {
  const fetch = scriptedFetch(script);
  return { fetch, google: googleClients({ fetch, token, sleep, today: () => "2026-10-28" }) };
};
const notFound = { status: 404, json: { error: { code: 404, status: "NOT_FOUND", message: "not found" } } };
const RM = "https://cloudresourcemanager.googleapis.com/v3";
const FB = "https://firebase.googleapis.com/v1beta1";
const BUCKET = `${P}.firebasestorage.app`;
const defaultBucket = { method: "GET", url: `https://firebasestorage.googleapis.com/v1beta/projects/${P}/defaultBucket`, json: { name: `projects/${P}/defaultBucket`, location: "NORTHAMERICA-NORTHEAST1", bucket: { name: `projects/${P}/buckets/${BUCKET}` } } };
const firebaseProject = { method: "GET", url: `${FB}/projects/${P}`, json: { projectId: P, projectNumber: "123456789012" } };

test("projects: a missing project is null; create waits for Google's operation", async () => {
  const { fetch, google } = clients([
    { method: "GET", url: `${RM}/projects/${P}`, ...notFound },
    { method: "POST", url: `${RM}/projects`, body: { projectId: P, displayName: "Test Press", parent: "folders/1", labels: { "lmb-shop": P } }, json: { name: "operations/cp.1", done: false } },
    { method: "GET", url: `${RM}/operations/cp.1`, json: { name: "operations/cp.1", done: true, response: { projectId: P } } },
    { method: "GET", url: `${RM}/projects/${P}`, json: { name: "projects/1", projectId: P, state: "ACTIVE", parent: "folders/1", displayName: "x" } },
  ]);
  assert.equal(await google.projects.get(P), null);
  await google.projects.create({ projectId: P, displayName: "Test Press", parent: "folders/1", labels: { "lmb-shop": P } });
  assert.deepEqual(await google.projects.get(P), { projectId: P, state: "ACTIVE", parent: "folders/1" });
  fetch.done();
});

test("an operation that ends in error throws Google's message", async () => {
  const { google } = clients([
    { method: "POST", url: `${RM}/projects`, json: { name: "operations/cp.2", done: false } },
    { method: "GET", url: `${RM}/operations/cp.2`, json: { done: true, error: { code: 6, message: "project id already taken" } } },
  ]);
  await assert.rejects(google.projects.create({ projectId: P, displayName: "x", parent: "folders/1", labels: {} }), /already taken/);
});

test("billing: read and link", async () => {
  const URL = `https://cloudbilling.googleapis.com/v1/projects/${P}/billingInfo`;
  const { fetch, google } = clients([
    { method: "GET", url: URL, json: { name: `projects/${P}/billingInfo`, projectId: P } },
    { method: "PUT", url: URL, body: { billingAccountName: "billingAccounts/0-0-0" }, json: {} },
  ]);
  assert.deepEqual(await google.billing.get(P), { billingEnabled: false, billingAccountName: "" });
  await google.billing.link(P, "billingAccounts/0-0-0");
  fetch.done();
});

test("firebase: add, list web apps across pages, create one and read its settings", async () => {
  const { fetch, google } = clients([
    { method: "GET", url: `${FB}/projects/${P}`, ...notFound },
    { method: "POST", url: `${FB}/projects/${P}:addFirebase`, body: {}, json: { name: "operations/fb.1", done: true, response: {} } },
    { method: "GET", url: `${FB}/projects/${P}/webApps`, json: { apps: [{ appId: "1:1:web:a", displayName: "Other", name: "x" }], nextPageToken: "n" } },
    { method: "GET", url: `${FB}/projects/${P}/webApps?pageToken=n`, json: { apps: [{ appId: "1:1:web:b", displayName: "Shop" }] } },
    { method: "POST", url: `${FB}/projects/${P}/webApps`, body: { displayName: "Shop" }, json: { name: "operations/fb.2", done: false } },
    { method: "GET", url: `${FB}/operations/fb.2`, json: { done: true, response: { appId: "1:1:web:c", displayName: "Shop" } } },
    { method: "GET", url: `${FB}/projects/${P}/webApps/1:1:web:c/config`, json: { apiKey: "AIzaK", authDomain: `${P}.firebaseapp.com`, projectId: P, storageBucket: BUCKET, messagingSenderId: "1", appId: "1:1:web:c", locationId: "x" } },
  ]);
  assert.equal(await google.firebase.getProject(P), null);
  await google.firebase.addFirebase(P);
  assert.deepEqual(await google.firebase.listWebApps(P), [{ appId: "1:1:web:a", displayName: "Other" }, { appId: "1:1:web:b", displayName: "Shop" }]);
  assert.deepEqual(await google.firebase.createWebApp(P, "Shop"), { appId: "1:1:web:c" });
  assert.deepEqual(await google.firebase.getWebAppConfig(P, "1:1:web:c"), { apiKey: "AIzaK", authDomain: `${P}.firebaseapp.com`, projectId: P, storageBucket: BUCKET, messagingSenderId: "1", appId: "1:1:web:c" });
  fetch.done();
});

test("services: the enabled list, and enabling in batches of twenty", async () => {
  const U = `https://serviceusage.googleapis.com/v1/projects/${P}/services`;
  const names = Array.from({ length: 21 }, (_, i) => `s${i}.googleapis.com`);
  const { fetch, google } = clients([
    { method: "GET", url: `${U}?filter=state%3AENABLED&pageSize=200`, json: { services: [{ name: `projects/1/services/firestore.googleapis.com`, config: { name: "firestore.googleapis.com" } }] } },
    { method: "POST", url: `${U}:batchEnable`, body: { serviceIds: names.slice(0, 20) }, json: { name: "operations/su.1", done: false } },
    { method: "GET", url: "https://serviceusage.googleapis.com/v1/operations/su.1", json: { done: true, response: {} } },
    { method: "POST", url: `${U}:batchEnable`, body: { serviceIds: names.slice(20) }, json: { name: "operations/su.2", done: true, response: {} } },
  ]);
  assert.deepEqual(await google.services.listEnabled(P), ["firestore.googleapis.com"]);
  await google.services.enable(P, names);
  fetch.done();
});

test("firestore: the database is made in Montréal with delete protection", async () => {
  const D = `https://firestore.googleapis.com/v1/projects/${P}/databases`;
  const { fetch, google } = clients([
    { method: "GET", url: `${D}/(default)`, ...notFound },
    { method: "POST", url: `${D}?databaseId=%28default%29`, body: { locationId: "northamerica-northeast1", type: "FIRESTORE_NATIVE", deleteProtectionState: "DELETE_PROTECTION_ENABLED", pointInTimeRecoveryEnablement: "POINT_IN_TIME_RECOVERY_ENABLED" }, json: { name: `projects/${P}/databases/(default)/operations/op1`, done: false } },
    { method: "GET", url: `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/operations/op1`, json: { done: true, response: {} } },
    { method: "GET", url: `${D}/(default)`, json: { locationId: "northamerica-northeast1", type: "FIRESTORE_NATIVE", deleteProtectionState: "DELETE_PROTECTION_ENABLED", pointInTimeRecoveryEnablement: "POINT_IN_TIME_RECOVERY_ENABLED" } },
  ]);
  assert.equal(await google.firestore.getDatabase(P), null);
  await google.firestore.createDatabase(P, { locationId: "northamerica-northeast1", type: "FIRESTORE_NATIVE", deleteProtection: true, pointInTimeRecovery: true });
  assert.deepEqual(await google.firestore.getDatabase(P), { locationId: "northamerica-northeast1", type: "FIRESTORE_NATIVE", deleteProtection: true, pointInTimeRecovery: true });
  fetch.done();
});

test("firestore: seven-day recovery is switched on for an existing database, and a collection can be counted (plan 13.5)", async () => {
  const D = `https://firestore.googleapis.com/v1/projects/${P}/databases`;
  const { fetch, google } = clients([
    { method: "PATCH", url: `${D}/(default)?updateMask=pointInTimeRecoveryEnablement`, body: { pointInTimeRecoveryEnablement: "POINT_IN_TIME_RECOVERY_ENABLED" }, json: { name: `projects/${P}/databases/(default)/operations/op2`, done: false } },
    { method: "GET", url: `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/operations/op2`, json: { done: true, response: {} } },
    { method: "POST", url: `${D}/drill-2026-01-02/documents:runAggregationQuery`, body: { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: "orders" }] }, aggregations: [{ alias: "n", count: {} }] } }, json: [{ result: { aggregateFields: { n: { integerValue: "41" } } } }] },
    // In the shared system a shop's collection sits under its folder, so the count names that folder as the parent.
    { method: "POST", url: `${D}/(default)/documents/shops/moth-press:runAggregationQuery`, body: { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: "orders" }] }, aggregations: [{ alias: "n", count: {} }] } }, json: [{ result: { aggregateFields: { n: { integerValue: "7" } } } }] },
  ]);
  await google.firestore.enablePointInTimeRecovery(P);
  assert.equal(await google.firestore.count(P, "drill-2026-01-02", "orders"), 41);
  assert.equal(await google.firestore.count(P, "(default)", "orders", { parent: "shops/moth-press" }), 7);
  await assert.rejects(google.firestore.count(P, "(default)", "orders", { parent: "addresses/x" }), /shop's folder/);
  fetch.done();
});

test("backups: only a drill database can be removed (plan 13.5)", async () => {
  const { google } = clients([]);
  await assert.rejects(google.backups.removeScratch(P, "(default)"), /not a drill database/);
  await assert.rejects(google.backups.removeScratch(P, "stockroom"), /not a drill database/);
});

test("backups: a scratch copy whose restore fails is removed again", async () => {
  const D = `https://firestore.googleapis.com/v1/projects/${P}/databases`;
  const { fetch, google } = clients([
    defaultBucket,
    { method: "GET", url: `https://storage.googleapis.com/storage/v1/b/${BUCKET}/o?prefix=backups%2F2026-10-27%2Fexport%2F`, json: { items: [{ name: "backups/2026-10-27/export/x.overall_export_metadata" }] } },
    { method: "GET", url: `${D}/(default)`, json: { locationId: "northamerica-northeast1" } },
    { method: "GET", url: `${D}/drill-2026-10-28`, ...notFound },
    { method: "POST", url: `${D}?databaseId=drill-2026-10-28`, json: { done: true, response: {} } },
    { method: "POST", url: `${D}/drill-2026-10-28:importDocuments`, body: { inputUriPrefix: `gs://${BUCKET}/backups/2026-10-27/export` }, status: 403, json: { error: { code: 403, status: "PERMISSION_DENIED", message: "no reading the export" } } },
    { method: "DELETE", url: `${D}/drill-2026-10-28`, json: { done: true, response: {} } },
  ]);
  await assert.rejects(google.backups.restoreScratch(P, { folder: "backups/2026-10-27/" }), /no reading the export/);
  fetch.done();
});

test("backups: removing the scratch copy is tried again while Google is busy with it, and says why when refused", async () => {
  const url = `https://firestore.googleapis.com/v1/projects/${P}/databases/drill-2026-10-28`;
  const busy = { method: "DELETE", url, status: 409, json: { error: { code: 409, status: "ABORTED", message: "busy" } } };
  const op = `projects/${P}/databases/drill-2026-10-28/operations/op1`;
  const { fetch, google } = clients([
    busy, busy, { method: "DELETE", url, json: { name: op, done: false } }, { method: "GET", url: `https://firestore.googleapis.com/v1/${op}`, ...notFound },
    { method: "DELETE", url, status: 403, json: { error: { code: 403, status: "PERMISSION_DENIED", message: "not allowed" } } },
  ]);
  await google.backups.removeScratch(P, "drill-2026-10-28");
  await assert.rejects(google.backups.removeScratch(P, "drill-2026-10-28"), /not allowed/);
  fetch.done();
});

test("storage: the default bucket is read and made through Firebase Storage", async () => {
  const { fetch, google } = clients([
    { method: "GET", url: defaultBucket.url, ...notFound },
    { method: "POST", url: `https://firebasestorage.googleapis.com/v1beta/projects/${P}/defaultBucket`, body: { location: "northamerica-northeast1" }, json: {} },
    defaultBucket,
  ]);
  assert.equal(await google.storage.getDefaultBucket(P), null);
  await google.storage.createDefaultBucket(P, { location: "northamerica-northeast1" });
  assert.deepEqual(await google.storage.getDefaultBucket(P), { name: BUCKET, location: "NORTHAMERICA-NORTHEAST1" });
  fetch.done();
});

test("storage: the stockroom's own bucket is ours, someone else's, or missing; made with uniform access and added to Firebase", async () => {
  const GCS = "https://storage.googleapis.com/storage/v1";
  const name = `${P}-stockroom`;
  const { fetch, google } = clients([
    { method: "GET", url: `${GCS}/b/${name}`, ...notFound },
    { method: "POST", url: `${GCS}/b?project=${P}`, body: { name, location: "northamerica-northeast1", iamConfiguration: { uniformBucketLevelAccess: { enabled: true } } }, json: { name } },
    { method: "POST", url: `https://firebasestorage.googleapis.com/v1beta/projects/${P}/buckets/${name}:addFirebase`, body: {}, json: { name: `projects/${P}/buckets/${name}` } },
    { method: "GET", url: `${GCS}/b/${name}`, json: { name, location: "NORTHAMERICA-NORTHEAST1", projectNumber: "123456789012" } },
    firebaseProject,
    { method: "GET", url: `${GCS}/b/${name}`, json: { name, location: "US", projectNumber: "999" } },
    firebaseProject,
    { method: "GET", url: `${GCS}/b/${name}`, status: 403, json: { error: { code: 403, message: "no access" } } },
  ]);
  assert.equal(await google.storage.getBucket(P, name), null);
  await google.storage.createBucket(P, { name, location: "northamerica-northeast1" });
  assert.deepEqual(await google.storage.getBucket(P, name), { name, location: "NORTHAMERICA-NORTHEAST1", project: P });
  assert.deepEqual(await google.storage.getBucket(P, name), { name, location: "US", project: null });
  assert.deepEqual(await google.storage.getBucket(P, name), { name, location: "", project: null });
  fetch.done();
});

test("realtime database: the default instance is found across locations, and made in the location asked", async () => {
  const RTDB = "https://firebasedatabase.googleapis.com/v1beta";
  const { fetch, google } = clients([
    { method: "GET", url: `${RTDB}/projects/${P}/locations/-/instances`, json: {} },
    { method: "POST", url: `${RTDB}/projects/${P}/locations/us-central1/instances?databaseId=${P}-default-rtdb`, body: { type: "DEFAULT_DATABASE" }, json: { name: `projects/123/locations/us-central1/instances/${P}-default-rtdb`, type: "DEFAULT_DATABASE" } },
    { method: "GET", url: `${RTDB}/projects/${P}/locations/-/instances`, json: { instances: [{ name: "projects/123/locations/europe-west1/instances/extra", type: "USER_DATABASE" }], nextPageToken: "n" } },
    { method: "GET", url: `${RTDB}/projects/${P}/locations/-/instances?pageToken=n`, json: { instances: [{ name: `projects/123/locations/us-central1/instances/${P}-default-rtdb`, type: "DEFAULT_DATABASE" }] } },
  ]);
  assert.equal(await google.realtimeDatabase.getInstance(P), null);
  await google.realtimeDatabase.createInstance(P, { location: "us-central1" });
  assert.deepEqual(await google.realtimeDatabase.getInstance(P), { name: `${P}-default-rtdb`, location: "us-central1" });
  fetch.done();
});

test("storage rules: Google's storage service may read the shop's record, given once", async () => {
  const member = "serviceAccount:service-123456789012@gcp-sa-firebasestorage.iam.gserviceaccount.com";
  const bindings = [{ role: "roles/owner", members: ["user:owner@example.com"] }];
  const read = (list) => ({ method: "POST", url: `${RM}/projects/${P}:getIamPolicy`, body: { options: { requestedPolicyVersion: 3 } }, json: { version: 1, etag: "e1", bindings: list } });
  const given = [...bindings, { role: STORAGE_RULES_ROLE, members: [member] }];
  const { fetch, google } = clients([
    firebaseProject, read(bindings),
    firebaseProject, read(bindings),
    { method: "POST", url: `${RM}/projects/${P}:setIamPolicy`, body: { policy: { version: 3, etag: "e1", bindings: given }, updateMask: "bindings,etag" }, json: {} },
    firebaseProject, read(given),
  ]);
  assert.equal(await google.storageRules.hasPermission(P), false);
  await google.storageRules.grantPermission(P);
  assert.equal(await google.storageRules.hasPermission(P), true);
  fetch.done();
});

test("backups: the functions' account gets the export role once, keeping every other binding", async () => {
  const member = "serviceAccount:123456789012-compute@developer.gserviceaccount.com";
  const policy = { version: 1, etag: "e1", bindings: [{ role: "roles/owner", members: ["user:owner@example.com"] }] };
  const { fetch, google } = clients([
    firebaseProject,
    { method: "POST", url: `${RM}/projects/${P}:getIamPolicy`, body: { options: { requestedPolicyVersion: 3 } }, json: policy },
    firebaseProject,
    { method: "POST", url: `${RM}/projects/${P}:getIamPolicy`, body: { options: { requestedPolicyVersion: 3 } }, json: policy },
    { method: "POST", url: `${RM}/projects/${P}:setIamPolicy`, body: { policy: { version: 3, etag: "e1", bindings: [...policy.bindings, { role: BACKUP_ROLE, members: [member] }] }, updateMask: "bindings,etag" }, json: {} },
  ]);
  assert.equal(await google.backups.hasPermission(P), false);
  await google.backups.grantPermission(P);
  fetch.done();
});

test("backups: the latest backup day is read from the bucket, and a backup is an export into today's folder", async () => {
  const { fetch, google } = clients([
    defaultBucket,
    { method: "GET", url: `https://storage.googleapis.com/storage/v1/b/${BUCKET}/o?prefix=backups%2F&delimiter=%2F`, json: { prefixes: ["backups/2026-10-01/", "backups/2026-10-27/", "backups/notes/"] } },
    defaultBucket,
    { method: "POST", url: `https://firestore.googleapis.com/v1/projects/${P}/databases/(default):exportDocuments`, body: { outputUriPrefix: `gs://${BUCKET}/backups/2026-10-28/export`, collectionIds: [] }, json: { name: `projects/${P}/databases/(default)/operations/ex1`, done: true, response: {} } },
  ]);
  assert.deepEqual(await google.backups.latest(P), { name: "backups/2026-10-27/" });
  assert.deepEqual(await google.backups.run(P), { name: "backups/2026-10-28/" });
  fetch.done();
});

test("backups: another database's export goes next to the shop's", async () => {
  const { fetch, google } = clients([
    defaultBucket,
    { method: "POST", url: `https://firestore.googleapis.com/v1/projects/${P}/databases/stockroom:exportDocuments`, body: { outputUriPrefix: `gs://${BUCKET}/backups/2026-10-28/stockroom-export`, collectionIds: [] }, json: { name: `projects/${P}/databases/stockroom/operations/ex2`, done: true, response: {} } },
  ]);
  assert.deepEqual(await google.backups.run(P, { database: "stockroom" }), { name: "backups/2026-10-28/" });
  fetch.done();
});

test("storage probe: the test file is written with the platform's token and read with none", async () => {
  const object = `https://storage.googleapis.com/storage/v1/b/${BUCKET}/o/${encodeURIComponent(PROBE_FILE)}`;
  const { fetch, google } = clients([
    defaultBucket,
    { method: "GET", url: object, ...notFound },
    defaultBucket,
    { method: "POST", url: `https://storage.googleapis.com/upload/storage/v1/b/${BUCKET}/o?uploadType=media&name=${encodeURIComponent(PROBE_FILE)}` },
    defaultBucket,
    { method: "GET", url: `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(PROBE_FILE)}?alt=media`, auth: false, status: 403, json: { error: { code: 403, message: "Permission denied." } } },
  ]);
  assert.equal(await google.storageProbe.hasTestFile(P), false);
  await google.storageProbe.writeTestFile(P);
  assert.equal(fetch.seen[3].headers["Content-Type"], "text/plain");
  assert.match(fetch.seen[3].body, /must be refused/);
  assert.deepEqual(await google.storageProbe.readUnsigned(P), { status: 403 });
  fetch.done();
});

test("hosting: a press's domain is added once and read back; a missing one is null", async () => {
  const CD = `https://firebasehosting.googleapis.com/v1beta1/projects/${P}/sites/${P}/customDomains`;
  const exists = { status: 409, json: { error: { code: 409, status: "ALREADY_EXISTS", message: "exists" } } };
  const domain = { name: `projects/${P}/sites/${P}/customDomains/shop.mothpress.example`, hostState: "HOST_UNHOSTED" };
  const { fetch, google } = clients([
    { method: "GET", url: `${CD}/shop.mothpress.example`, ...notFound },
    { method: "POST", url: `${CD}?customDomainId=shop.mothpress.example`, body: {}, json: { name: "operations/1" } },
    { method: "POST", url: `${CD}?customDomainId=shop.mothpress.example`, body: {}, ...exists },
    { method: "GET", url: `${CD}/shop.mothpress.example`, json: domain },
    { method: "GET", url: `${CD}/shop.mothpress.example`, json: domain },
  ]);
  assert.equal(await google.hosting.getDomain(P, "shop.mothpress.example"), null);
  await google.hosting.addDomain(P, "shop.mothpress.example");
  await google.hosting.addDomain(P, "shop.mothpress.example");
  assert.deepEqual(await google.hosting.getDomain(P, "shop.mothpress.example"), domain);
  fetch.done();
});

test("hosting: an address removed in the last 30 days is brought back when added again, and reads as gone until then", async () => {
  const CD = `https://firebasehosting.googleapis.com/v1beta1/projects/${P}/sites/${P}/customDomains`;
  const exists = { status: 409, json: { error: { code: 409, status: "ALREADY_EXISTS", message: "exists" } } };
  const deleted = { name: `projects/${P}/sites/${P}/customDomains/mothpress.example`, deleteTime: "2026-11-10T00:00:00Z", redirectTarget: "www.mothpress.example" };
  const { fetch, google } = clients([
    { method: "GET", url: `${CD}/mothpress.example`, json: deleted },
    { method: "POST", url: `${CD}?customDomainId=mothpress.example`, body: {}, ...exists },
    { method: "GET", url: `${CD}/mothpress.example`, json: deleted },
    { method: "POST", url: `${CD}/mothpress.example:undelete`, body: {}, json: { name: "operations/3" } },
    { method: "PATCH", url: `${CD}/mothpress.example?updateMask=redirectTarget`, body: { redirectTarget: "" }, json: { name: "operations/4" } },
  ]);
  assert.equal(await google.hosting.getDomain(P, "mothpress.example"), null);
  await google.hosting.addDomain(P, "mothpress.example");
  fetch.done();
});

test("sign-in list: an address a shop let go is taken off, and one not listed changes nothing", async () => {
  const CONFIG = `https://identitytoolkit.googleapis.com/v2/projects/${P}/config`;
  const { fetch, google } = clients([
    { method: "GET", url: CONFIG, json: { authorizedDomains: ["lmb-test-shop.web.app", "mothpress.example"] } },
    { method: "PATCH", url: `${CONFIG}?updateMask=authorizedDomains`, body: { authorizedDomains: ["lmb-test-shop.web.app"] }, json: {} },
    { method: "GET", url: CONFIG, json: { authorizedDomains: ["lmb-test-shop.web.app"] } },
  ]);
  assert.deepEqual(await google.authConfig.forgetDomain(P, "mothpress.example"), { changed: true });
  assert.deepEqual(await google.authConfig.forgetDomain(P, "mothpress.example"), { changed: false });
  fetch.done();
});

test("hosting: removing a press's domain deletes it, and one already gone is fine", async () => {
  const CD = `https://firebasehosting.googleapis.com/v1beta1/projects/${P}/sites/${P}/customDomains`;
  const { fetch, google } = clients([
    { method: "DELETE", url: `${CD}/shop.mothpress.example`, json: { name: "operations/2" } },
    { method: "DELETE", url: `${CD}/shop.mothpress.example`, ...notFound },
  ]);
  await google.hosting.removeDomain(P, "shop.mothpress.example");
  await google.hosting.removeDomain(P, "shop.mothpress.example");
  fetch.done();
});

test("secrets: a missing key is null; adding creates the secret once, then a version", async () => {
  const SM = `https://secretmanager.googleapis.com/v1/projects/${P}/secrets`;
  const value = "a".repeat(64);
  const data = Buffer.from(value).toString("base64");
  const exists = { status: 409, json: { error: { code: 409, status: "ALREADY_EXISTS", message: "exists" } } };
  const { fetch, google } = clients([
    { method: "GET", url: `${SM}/PLATFORM_SERVICE_KEY/versions/latest:access`, ...notFound },
    { method: "POST", url: `${SM}?secretId=PLATFORM_SERVICE_KEY`, body: { replication: { automatic: {} } }, json: { name: "x" } },
    { method: "POST", url: `${SM}/PLATFORM_SERVICE_KEY:addVersion`, body: { payload: { data } }, json: { name: "x/versions/1" } },
    { method: "POST", url: `${SM}?secretId=PLATFORM_SERVICE_KEY`, body: { replication: { automatic: {} } }, ...exists },
    { method: "POST", url: `${SM}/PLATFORM_SERVICE_KEY:addVersion`, body: { payload: { data } }, json: { name: "x/versions/2" } },
    { method: "GET", url: `${SM}/PLATFORM_SERVICE_KEY/versions/latest:access`, json: { name: "x/versions/2", payload: { data } } },
  ]);
  assert.equal(await google.secrets.latest(P, "PLATFORM_SERVICE_KEY"), null);
  await google.secrets.add(P, "PLATFORM_SERVICE_KEY", value);
  await google.secrets.add(P, "PLATFORM_SERVICE_KEY", value);
  assert.equal(await google.secrets.latest(P, "PLATFORM_SERVICE_KEY"), value);
  fetch.done();
});

test("scheduler: lists every page of jobs by id and deletes one; a job already gone is fine (plan 15.16)", async () => {
  const base = `https://cloudscheduler.googleapis.com/v1/projects/${P}/locations/northamerica-northeast1/jobs`;
  const name = (id) => `projects/${P}/locations/northamerica-northeast1/jobs/${id}`;
  const { fetch, google } = clients([
    { method: "GET", url: `${base}?pageSize=100`, json: { jobs: [{ name: name("firebase-schedule-a-northamerica-northeast1") }], nextPageToken: "n" } },
    { method: "GET", url: `${base}?pageSize=100&pageToken=n`, json: { jobs: [{ name: name("firebase-schedule-b-northamerica-northeast1") }] } },
    { method: "DELETE", url: `${base}/firebase-schedule-a-northamerica-northeast1`, json: {} },
    { method: "DELETE", url: `${base}/firebase-schedule-b-northamerica-northeast1`, ...notFound },
  ]);
  const region = "northamerica-northeast1";
  assert.deepEqual(await google.scheduler.listJobs(P, region), ["firebase-schedule-a-northamerica-northeast1", "firebase-schedule-b-northamerica-northeast1"]);
  await google.scheduler.deleteJob(P, region, "firebase-schedule-a-northamerica-northeast1");
  await google.scheduler.deleteJob(P, region, "firebase-schedule-b-northamerica-northeast1");
  fetch.done();
});

test("build cleanup: the rule is added next to others and the dry run is turned off (plan 15.16)", async () => {
  const url = `https://artifactregistry.googleapis.com/v1/projects/${P}/locations/northamerica-northeast1/repositories/gcf-artifacts`;
  const region = "northamerica-northeast1";
  const rule = { id: "colophon-delete-old-builds", action: "DELETE", condition: { tagState: "ANY", olderThan: "86400s" } };
  const { fetch, google } = clients([
    { method: "GET", url, ...notFound },
    { method: "GET", url, json: { name: "x", cleanupPolicies: { keepers: { id: "keepers", action: "KEEP" } }, cleanupPolicyDryRun: true } },
    { method: "GET", url, json: { name: "x", cleanupPolicies: { keepers: { id: "keepers", action: "KEEP" } }, cleanupPolicyDryRun: true } },
    { method: "PATCH", url: `${url}?updateMask=cleanupPolicies%2CcleanupPolicyDryRun`, body: { cleanupPolicies: { keepers: { id: "keepers", action: "KEEP" }, [rule.id]: rule }, cleanupPolicyDryRun: false }, json: {} },
    { method: "GET", url, json: { name: "x", cleanupPolicies: { [rule.id]: rule }, cleanupPolicyDryRun: false } },
  ]);
  assert.equal(await google.buildCleanup.has(P, region), null, "no repository yet");
  assert.equal(await google.buildCleanup.has(P, region), false, "another rule only, still a dry run");
  await google.buildCleanup.set(P, region);
  assert.equal(await google.buildCleanup.has(P, region), true);
  fetch.done();
});

test("budgets: lists every page by name and creates one (plan 15.17)", async () => {
  const base = "https://billingbudgets.googleapis.com/v1/billingAccounts/0-0-0/budgets";
  const { fetch, google } = clients([
    { method: "GET", url: `${base}?pageSize=100`, json: { budgets: [{ name: "billingAccounts/0-0-0/budgets/b1", displayName: `shop:${P}` }], nextPageToken: "n" } },
    { method: "GET", url: `${base}?pageSize=100&pageToken=n`, json: { budgets: [{ name: "billingAccounts/0-0-0/budgets/b2", displayName: `cap:${P}`, spendCap: { inputState: "CONFIGURED" } }] } },
    { method: "POST", url: base, body: { displayName: "x" }, json: { name: "billingAccounts/0-0-0/budgets/b3" } },
    firebaseProject,
  ]);
  assert.deepEqual((await google.budgets.list("billingAccounts/0-0-0")).map((b) => [b.id, b.displayName, b.cap]), [["b1", `shop:${P}`, false], ["b2", `cap:${P}`, true]]);
  assert.deepEqual(await google.budgets.create("billingAccounts/0-0-0", { displayName: "x" }), { id: "b3", name: "billingAccounts/0-0-0/budgets/b3" });
  assert.equal(await google.budgets.projectNumber(P), "123456789012");
  fetch.done();
});

test("app check: the token lifetime is read in minutes (60 when unset), null without a configuration, and set as seconds (plan 15.18)", async () => {
  const cfg = "https://firebaseappcheck.googleapis.com/v1/projects/123456789012/apps/1:1:web:a/recaptchaEnterpriseConfig";
  const { fetch, google } = clients([
    firebaseProject, { method: "GET", url: cfg, ...notFound },
    firebaseProject, { method: "GET", url: cfg, json: { siteKey: "k" } },
    firebaseProject, { method: "GET", url: cfg, json: { siteKey: "k", tokenTtl: "43200s" } },
    firebaseProject, { method: "PATCH", url: `${cfg}?updateMask=tokenTtl`, body: { tokenTtl: "43200s" }, json: {} },
  ]);
  assert.equal(await google.appCheck.tokenMinutes(P, "1:1:web:a"), null);
  assert.equal(await google.appCheck.tokenMinutes(P, "1:1:web:a"), 60);
  assert.equal(await google.appCheck.tokenMinutes(P, "1:1:web:a"), 720);
  await google.appCheck.setTokenMinutes(P, "1:1:web:a", 720);
  fetch.done();
});

test("monitoring: the month's assessments are summed from the metric (plan 15.18)", async () => {
  const url = `https://monitoring.googleapis.com/v3/projects/${P}/timeSeries?filter=metric.type%3D%22recaptchaenterprise.googleapis.com%2Fassessment_count%22&interval.startTime=2026-11-01T00%3A00%3A00.000Z&interval.endTime=2026-11-02T00%3A00%3A00.000Z&aggregation.alignmentPeriod=86400s&aggregation.perSeriesAligner=ALIGN_SUM&aggregation.crossSeriesReducer=REDUCE_SUM`;
  const { fetch, google } = clients([
    { method: "GET", url, json: { timeSeries: [{ points: [{ value: { int64Value: "120" } }, { value: { int64Value: "30" } }] }] } },
    { method: "GET", url, json: {} },
  ]);
  const range = { from: "2026-11-01T00:00:00.000Z", to: "2026-11-02T00:00:00.000Z" };
  assert.equal(await google.monitoring.assessments(P, range), 150);
  assert.equal(await google.monitoring.assessments(P, range), 0);
  fetch.done();
});

test("authConfig: a shared project is allowed sign-in lists, leaving its other settings alone", async () => {
  const { fetch, google } = clients([
    { method: "PATCH", url: `https://identitytoolkit.googleapis.com/v2/projects/${P}/config?updateMask=multiTenant.allowTenants`, body: { multiTenant: { allowTenants: true } }, json: { name: `projects/${P}/config`, multiTenant: { allowTenants: true } } },
  ]);
  await google.authConfig.allowTenants(P);
  fetch.done();
});

test("photo access: the bucket answers browsers for reads only, and says whether it already does", async () => {
  const bucket = `https://storage.googleapis.com/storage/v1/b/${BUCKET}`;
  const rule = { origin: ["*"], method: ["GET", "HEAD"], responseHeader: ["Content-Type"], maxAgeSeconds: 3600 };
  const { fetch, google } = clients([
    defaultBucket, { method: "GET", url: `${bucket}?fields=cors`, json: {} },
    defaultBucket, { method: "PATCH", url: bucket, body: { cors: [rule] }, json: {} },
    defaultBucket, { method: "GET", url: `${bucket}?fields=cors`, json: { cors: [rule] } },
  ]);
  assert.equal(await google.photoAccess.has(P), false);
  await google.photoAccess.set(P);
  assert.equal(await google.photoAccess.has(P), true);
  fetch.done();
});

test("backups: a project whose bucket Firebase doesn't list as the default is found by its name", async () => {
  const probe = (name, answer) => ({ method: "GET", url: `https://storage.googleapis.com/storage/v1/b/${name}/o?maxResults=1&fields=kind`, ...answer });
  const { fetch, google } = clients([
    { method: "GET", url: defaultBucket.url, ...notFound },
    probe(`${P}.firebasestorage.app`, { status: 403, json: { error: { code: 403, message: "no access" } } }),
    probe(`${P}.appspot.com`, { json: { kind: "storage#objects" } }),
    { method: "POST", url: `https://firestore.googleapis.com/v1/projects/${P}/databases/stockroom:exportDocuments`, body: { outputUriPrefix: `gs://${P}.appspot.com/backups/2026-10-28/stockroom-export`, collectionIds: [] }, json: { name: `projects/${P}/databases/stockroom/operations/ex3`, done: true, response: {} } },
    { method: "GET", url: defaultBucket.url, ...notFound },
    probe(`${P}.firebasestorage.app`, notFound),
    probe(`${P}.appspot.com`, notFound),
  ]);
  assert.deepEqual(await google.backups.run(P, { database: "stockroom" }), { name: "backups/2026-10-28/" });
  await assert.rejects(google.backups.run(P), /has no storage bucket yet/);
  fetch.done();
});

test("backup lifecycle: deletes root backups/ after 30 days and preserves existing rules", async () => {
  const bucket = `https://storage.googleapis.com/storage/v1/b/${BUCKET}`;
  const rule = { action: { type: "Delete" }, condition: { age: 30, matchesPrefix: ["backups/"] } };
  const other = { action: { type: "Delete" }, condition: { age: 90, matchesPrefix: ["tmp/"] } };
  const { fetch, google } = clients([
    defaultBucket, { method: "GET", url: `${bucket}?fields=lifecycle`, json: {} },
    defaultBucket, { method: "GET", url: `${bucket}?fields=lifecycle`, json: { lifecycle: { rule: [other] } } },
    { method: "PATCH", url: bucket, body: { lifecycle: { rule: [other, rule] } }, json: {} },
    defaultBucket, { method: "GET", url: `${bucket}?fields=lifecycle`, json: { lifecycle: { rule: [other, rule] } } },
  ]);
  assert.equal(await google.backupLifecycle.has(P), false);
  await google.backupLifecycle.set(P);
  assert.equal(await google.backupLifecycle.has(P), true);
  fetch.done();
});
