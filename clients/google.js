// The real `google` clients the shop maker's steps 2–11 use (shapes at the top of setup/steps.js and
// setup/later-steps.js), over Google's REST APIs. Every path and field below comes from that API's discovery document
// (https://<api>.googleapis.com/$discovery/rest?version=<v>); the method name is given with each call.
//
//   Resource Manager v3   projects.get, projects.create, operations.get, projects.getIamPolicy, projects.setIamPolicy
//   Cloud Billing v1      projects.getBillingInfo, projects.updateBillingInfo
//   Firebase Mgmt v1beta1 projects.get, projects.addFirebase, projects.webApps.list/create/getConfig, operations.get
//   Service Usage v1      services.list (filter state:ENABLED), services.batchEnable (at most 20 ids a call), operations.get
//   Firestore Admin v1    projects.databases.get/create (databaseId), databases.exportDocuments, databases.operations.get
//   Firebase Storage v1beta projects.getDefaultBucket, projects.defaultBucket.create, projects.buckets.addFirebase
//   Realtime Database Mgmt v1beta  projects.locations.instances.list (location "-"), projects.locations.instances.create
//                         (databaseId, type DEFAULT_DATABASE); the stockroom's database (plan 1.20)
//   Cloud Storage JSON v1 objects.get, objects.list (prefix, delimiter), objects.insert (simple media upload),
//                         objects.delete (a shop's own published files only, shops/<id>/site/),
//                         buckets.get, buckets.insert (project) for the stockroom's own bucket (plan 1.20)
//   Secret Manager v1     projects.secrets.versions.access ("latest"), projects.secrets.create (secretId, automatic
//                         replication), projects.secrets.addVersion: the shop's service key (setup/serviceKey.js)
//   Firebase Hosting v1beta1  projects.sites.customDomains.get, projects.sites.customDomains.create (customDomainId),
//                         projects.sites.customDomains.delete, .patch (redirectTarget): a press's own web address on the shop's default site
//                         (plan 2.9, 5.9, services/domains). Create starts a long-running setup on Google's side; its
//                         state is read back with get. Delete stops Hosting serving the shop there.
//   Cloud Scheduler v1    projects.locations.jobs.list (pageSize, pageToken), projects.locations.jobs.delete: the shop's
//                         scheduled jobs (plan 15.16). Google bills every job after the free three, a paused one too.
//   Firebase App Check v1 projects.apps.recaptchaEnterpriseConfig.get/patch (updateMask tokenTtl): how long the bot check's
//                         token lasts, 30 minutes to 7 days (plan 15.18). Cloud Monitoring v3 projects.timeSeries.list: the
//                         month's reCAPTCHA Enterprise assessment_count, which the bot check's price follows.
//   Billing Budgets v1    billingAccounts.budgets.list (pageSize, pageToken), billingAccounts.budgets.create: each shop's
//                         alerts-only budget (Pub/Sub topic) and its Cloud Run functions spend cap (plan 15.17).
//   Artifact Registry v1  projects.locations.repositories.get/patch (updateMask cleanupPolicies,cleanupPolicyDryRun): the
//                         functions' build repository `gcf-artifacts` keeps only a day of old images (plan 15.16).
//   Identity Toolkit v2   projects.getConfig, projects.updateConfig (updateMask mfa), projects.identityPlatform.initializeAuth:
//                         the shop's own sign-in allows authenticator codes (plan 22.6, setup/twoStep.js)
//                         projects.tenants.list (pageSize, pageToken), projects.tenants.create, projects.tenants.patch, projects.tenants.delete
//                         (updateMask), projects.defaultSupportedIdpConfigs.get, projects.tenants.defaultSupportedIdpConfigs
//                         .get/.create (idpId)/.patch (updateMask): each shop's own sign-in list in the shared project
//                         (docs/shared-system.md, setup/shopTenant.js)
//   Firebase Storage (the address the shop's pages read files through, where storage rules apply):
//                         GET https://firebasestorage.googleapis.com/v0/b/{bucket}/o/{name}?alt=media, with no sign-in.
//                         Not in a discovery document; it is the address Firebase's web SDK reads files from.
//
// Every create waits for Google's operation to finish, as steps.js expects. The one thing deleted here is a closed shop's own sign-in list (services/billing/eraser.js).
import { GoogleError, googleHttp, isAlreadyExists, isNotFound, waitForOperation } from "./http.js";

const RM = "https://cloudresourcemanager.googleapis.com/v3";
const BILLING = "https://cloudbilling.googleapis.com/v1";
const FIREBASE = "https://firebase.googleapis.com/v1beta1";
const USAGE = "https://serviceusage.googleapis.com/v1";
const FIRESTORE_ADMIN = "https://firestore.googleapis.com/v1";
const FIREBASE_STORAGE = "https://firebasestorage.googleapis.com/v1beta";
const GCS = "https://storage.googleapis.com/storage/v1";
const PHOTO_CORS = ["GET", "HEAD"];
const GCS_UPLOAD = "https://storage.googleapis.com/upload/storage/v1";
const FILES = "https://firebasestorage.googleapis.com/v0";
const RTDB = "https://firebasedatabase.googleapis.com/v1beta";
const SECRETS = "https://secretmanager.googleapis.com/v1";
const HOSTING = "https://firebasehosting.googleapis.com/v1beta1";
const SCHEDULER = "https://cloudscheduler.googleapis.com/v1";
const ARTIFACTS = "https://artifactregistry.googleapis.com/v1";
const APPCHECK = "https://firebaseappcheck.googleapis.com/v1";
const MONITORING = "https://monitoring.googleapis.com/v3";
const BUDGETS = "https://billingbudgets.googleapis.com/v1";
const IDENTITY = "https://identitytoolkit.googleapis.com/v2";

/** The repository 2nd-generation functions put their built images in, and the cleanup rule on it (plan 15.16). */
export const BUILD_REPOSITORY = "gcf-artifacts";
export const BUILD_CLEANUP_POLICY = Object.freeze({ id: "colophon-delete-old-builds", action: "DELETE", condition: { tagState: "ANY", olderThan: "86400s" } });
export const BACKUP_LIFECYCLE_RULE = Object.freeze({ action: { type: "Delete" }, condition: { age: 30, matchesPrefix: ["backups/"] } });

/** The role the nightly backup's account needs to export the database (the shop's runScheduledBackup). */
export const BACKUP_ROLE = "roles/datastore.importExportAdmin";
/** Lets storage.rules read the shop's record (`firestore.get`): Google's storage service agent needs it, or every upload is refused. */
export const STORAGE_RULES_ROLE = "roles/firebaserules.firestoreServiceAgent";
/** The storage test file step 11 writes, then reads without signing in. */
export const PROBE_FILE = "platform-checks/private-probe.txt";
const SERVICE_BATCH = 20;

const orNull = async (promise) => {
  try {
    return await promise;
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
};

/** A shop's published-files folder, `shops/<id>/site/`; anything else is refused. */
function siteFolder(folder) {
  if (!/^shops\/[a-z0-9][a-z0-9-]{0,62}\/site\/$/.test(String(folder))) throw new Error(`"${String(folder).slice(0, 80)}" isn't a shop's site folder`);
  return folder;
}
function inFolder(folder, name) {
  const full = String(name).startsWith(siteFolder(folder)) ? String(name) : folder + name;
  if (!full.startsWith(folder) || full.slice(folder.length).split("/").some((part) => !part || part === "." || part === "..")) throw new Error(`"${String(name).slice(0, 80)}" isn't a file in ${folder}`);
  return full;
}

/**
 * `googleClients({ fetch, token, sleep, today })`. `today()` gives the backup's folder day (YYYY-MM-DD). The backup's
 * account is the shop's functions' runtime account (2nd-generation functions run as the default compute account,
 * `<project number>-compute@developer.gserviceaccount.com`).
 */
export function googleClients({ fetch, token, sleep, today = () => new Date().toISOString().slice(0, 10), everyMs = 2000 }) {
  const call = googleHttp({ fetch, token });
  const pause = sleep ?? ((ms) => new Promise((done) => setTimeout(done, ms)));
  const wait = (operation, base) => waitForOperation(call, operation, { pollUrl: (name) => `${base}/${name}`, sleep, everyMs });

  const projectNumber = async (projectId) => {
    const project = await call("GET", `${FIREBASE}/projects/${projectId}`);
    if (!project.projectNumber) throw new Error(`Firebase gave no project number for ${projectId}`);
    return project.projectNumber;
  };
  const backupAccount = async (projectId) => `serviceAccount:${await projectNumber(projectId)}-compute@developer.gserviceaccount.com`;
  const storageAgent = async (projectId) => `serviceAccount:service-${await projectNumber(projectId)}@gcp-sa-firebasestorage.iam.gserviceaccount.com`;
  const policyOf = (projectId) => call("POST", `${RM}/projects/${projectId}:getIamPolicy`, { body: { options: { requestedPolicyVersion: 3 } } });
  const hasRole = async (projectId, role, member) => ((await policyOf(projectId)).bindings ?? []).some((b) => b.role === role && !b.condition && (b.members ?? []).includes(member));
  // Read, add one member, write back with the policy's etag: a policy changed in between is refused by Google
  // (409/ABORTED), and the step is simply run again.
  const giveRole = async (projectId, role, member) => {
    const policy = await policyOf(projectId);
    const bindings = structuredClone(policy.bindings ?? []);
    const binding = bindings.find((b) => b.role === role && !b.condition);
    if (binding?.members?.includes(member)) return;
    if (binding) binding.members = [...(binding.members ?? []), member];
    else bindings.push({ role, members: [member] });
    await call("POST", `${RM}/projects/${projectId}:setIamPolicy`, { body: { policy: { ...policy, bindings, version: 3 }, updateMask: "bindings,etag" } });
  };
  const defaultBucket = async (projectId) => {
    const found = await orNull(call("GET", `${FIREBASE_STORAGE}/projects/${projectId}/defaultBucket`));
    return found?.bucket?.name ? found.bucket.name.split("/").at(-1) : null;
  };
  // Firebase answers "no default bucket" for a project whose bucket it doesn't list as the default one (the test
  // project, 14 November 2026: every nightly backup failed while the shop's files sat in its bucket). The bucket is
  // then found by the two names Firebase gives a project's own bucket; one that lists its files for us is the one.
  // A name taken by someone else's project answers 403 or 404 and is passed over.
  const namedBucket = async (projectId) => {
    for (const name of [`${projectId}.firebasestorage.app`, `${projectId}.appspot.com`]) {
      try {
        await call("GET", `${GCS}/b/${name}/o`, { query: { maxResults: 1, fields: "kind" } });
        return name;
      } catch (error) {
        if (!(error instanceof GoogleError) || ![403, 404].includes(error.status)) throw error;
      }
    }
    return null;
  };
  const needBucket = async (projectId) => {
    const bucket = (await defaultBucket(projectId)) ?? (await namedBucket(projectId));
    if (!bucket) throw new Error(`${projectId} has no storage bucket yet (step 5)`);
    return bucket;
  };
  const siteBuckets = new Map();
  const siteBucket = (projectId) => {
    if (!siteBuckets.has(projectId)) {
      siteBuckets.set(projectId, needBucket(projectId).catch((error) => {
        siteBuckets.delete(projectId);
        throw error;
      }));
    }
    return siteBuckets.get(projectId);
  };

  return {
    projects: {
      async get(projectId) {
        const project = await orNull(call("GET", `${RM}/projects/${projectId}`));
        return project ? { projectId: project.projectId, state: project.state, parent: project.parent } : null;
      },
      async create({ projectId, displayName, parent, labels }) {
        await wait(await call("POST", `${RM}/projects`, { body: { projectId, displayName, parent, labels } }), RM);
      },
    },
    billing: {
      async get(projectId) {
        const info = await call("GET", `${BILLING}/projects/${projectId}/billingInfo`);
        return { billingEnabled: info.billingEnabled === true, billingAccountName: info.billingAccountName ?? "" };
      },
      async link(projectId, billingAccountName) {
        await call("PUT", `${BILLING}/projects/${projectId}/billingInfo`, { body: { billingAccountName } });
      },
    },
    firebase: {
      getProject: (projectId) => orNull(call("GET", `${FIREBASE}/projects/${projectId}`)),
      async addFirebase(projectId) {
        await wait(await call("POST", `${FIREBASE}/projects/${projectId}:addFirebase`, { body: {} }), FIREBASE);
      },
      async listWebApps(projectId) {
        const apps = [];
        let pageToken;
        do {
          const page = await call("GET", `${FIREBASE}/projects/${projectId}/webApps`, { query: { pageToken } });
          apps.push(...(page.apps ?? []).map(({ appId, displayName }) => ({ appId, displayName })));
          pageToken = page.nextPageToken;
        } while (pageToken);
        return apps;
      },
      async createWebApp(projectId, displayName) {
        const app = await wait(await call("POST", `${FIREBASE}/projects/${projectId}/webApps`, { body: { displayName } }), FIREBASE);
        return { appId: app.appId };
      },
      async getWebAppConfig(projectId, appId) {
        const { apiKey, authDomain, storageBucket, messagingSenderId, appId: id } = await call("GET", `${FIREBASE}/projects/${projectId}/webApps/${appId}/config`);
        return { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId: id };
      },
    },
    services: {
      async listEnabled(projectId) {
        const names = [];
        let pageToken;
        do {
          const page = await call("GET", `${USAGE}/projects/${projectId}/services`, { query: { filter: "state:ENABLED", pageSize: 200, pageToken } });
          names.push(...(page.services ?? []).map((service) => service.config?.name ?? service.name.split("/").at(-1)));
          pageToken = page.nextPageToken;
        } while (pageToken);
        return names;
      },
      async enable(projectId, names) {
        for (let i = 0; i < names.length; i += SERVICE_BATCH) {
          await wait(await call("POST", `${USAGE}/projects/${projectId}/services:batchEnable`, { body: { serviceIds: names.slice(i, i + SERVICE_BATCH) } }), USAGE);
        }
      },
    },
    firestore: {
      async getDatabase(projectId, databaseId = "(default)") {
        const database = await orNull(call("GET", `${FIRESTORE_ADMIN}/projects/${projectId}/databases/${databaseId}`));
        return database ? { locationId: database.locationId, type: database.type, deleteProtection: database.deleteProtectionState === "DELETE_PROTECTION_ENABLED", pointInTimeRecovery: database.pointInTimeRecoveryEnablement === "POINT_IN_TIME_RECOVERY_ENABLED" } : null;
      },
      async createDatabase(projectId, { locationId, type, deleteProtection, pointInTimeRecovery = false, databaseId = "(default)" }) {
        const body = {
          locationId, type, deleteProtectionState: deleteProtection ? "DELETE_PROTECTION_ENABLED" : "DELETE_PROTECTION_DISABLED",
          ...(pointInTimeRecovery ? { pointInTimeRecoveryEnablement: "POINT_IN_TIME_RECOVERY_ENABLED" } : {}),
        };
        await wait(await call("POST", `${FIRESTORE_ADMIN}/projects/${projectId}/databases`, { query: { databaseId }, body }), FIRESTORE_ADMIN);
      },
      // Seven days of "roll back to the minute" (plan 13.5): a setting on an existing database, safe to run twice.
      async enablePointInTimeRecovery(projectId, databaseId = "(default)") {
        await wait(await call("PATCH", `${FIRESTORE_ADMIN}/projects/${projectId}/databases/${databaseId}`, {
          query: { updateMask: "pointInTimeRecoveryEnablement" }, body: { pointInTimeRecoveryEnablement: "POINT_IN_TIME_RECOVERY_ENABLED" },
        }), FIRESTORE_ADMIN);
      },
      /**
       * How many documents a collection holds (an aggregation count), for the restore drill (plan 13.5). `parent` is
       * the document the collection sits under: a shop's folder `shops/<id>` in the shared system; none at the root.
       */
      async count(projectId, databaseId, collection, { parent } = {}) {
        if (parent !== undefined && !/^shops\/[a-z0-9][a-z0-9-]{0,62}$/.test(parent)) throw new Error(`"${parent}" isn't a shop's folder`);
        const at = parent ? `documents/${parent}` : "documents";
        const answer = await call("POST", `${FIRESTORE_ADMIN}/projects/${projectId}/databases/${databaseId}/${at}:runAggregationQuery`, {
          body: { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: collection }] }, aggregations: [{ alias: "n", count: {} }] } },
        });
        return Number(answer?.[0]?.result?.aggregateFields?.n?.integerValue ?? 0);
      },
    },
    storage: {
      async getDefaultBucket(projectId) {
        const found = await orNull(call("GET", `${FIREBASE_STORAGE}/projects/${projectId}/defaultBucket`));
        return found ? { name: found.bucket?.name?.split("/").at(-1) ?? "", location: found.location } : null;
      },
      async createDefaultBucket(projectId, { location }) {
        await call("POST", `${FIREBASE_STORAGE}/projects/${projectId}/defaultBucket`, { body: { location } });
      },
      // Bucket names are shared by everyone on Google Cloud. A bucket in another project answers 403 to us, or names
      // another project number: either way `project` is not this project, and step 5 stops for a person.
      async getBucket(projectId, name) {
        let bucket;
        try {
          bucket = await call("GET", `${GCS}/b/${encodeURIComponent(name)}`);
        } catch (error) {
          if (isNotFound(error)) return null;
          if (error instanceof GoogleError && error.status === 403) return { name, location: "", project: null };
          throw error;
        }
        const ours = String(bucket.projectNumber) === String(await projectNumber(projectId));
        return { name: bucket.name, location: bucket.location, project: ours ? projectId : null };
      },
      // Made with uniform access (rules decide who reads it), then added to Firebase so its storage rules apply.
      async createBucket(projectId, { name, location }) {
        await call("POST", `${GCS}/b`, { query: { project: projectId }, body: { name, location, iamConfiguration: { uniformBucketLevelAccess: { enabled: true } } } });
        await call("POST", `${FIREBASE_STORAGE}/projects/${projectId}/buckets/${name}:addFirebase`, { body: {} });
      },
    },
    // The project's default Realtime Database instance (<project id>-default-rtdb), which the stockroom uses.
    realtimeDatabase: {
      async getInstance(projectId) {
        const instances = [];
        let pageToken;
        do {
          const page = await call("GET", `${RTDB}/projects/${projectId}/locations/-/instances`, { query: { pageToken } });
          instances.push(...(page.instances ?? []));
          pageToken = page.nextPageToken;
        } while (pageToken);
        const found = instances.find((i) => i.type === "DEFAULT_DATABASE");
        if (!found) return null;
        const [, , , location, , id] = found.name.split("/");
        return { name: id, location };
      },
      async createInstance(projectId, { location }) {
        await call("POST", `${RTDB}/projects/${projectId}/locations/${location}/instances`, {
          query: { databaseId: `${projectId}-default-rtdb` },
          body: { type: "DEFAULT_DATABASE" },
        });
      },
    },
    // The storage rules' look at the shop's record (docs/shared-system.md): `firebase deploy` only offers to set this up
    // when a person is there to answer, so the setup steps do it.
    storageRules: {
      hasPermission: async (projectId) => hasRole(projectId, STORAGE_RULES_ROLE, await storageAgent(projectId)),
      grantPermission: async (projectId) => giveRole(projectId, STORAGE_RULES_ROLE, await storageAgent(projectId)),
    },
    backups: {
      hasPermission: async (projectId) => hasRole(projectId, BACKUP_ROLE, await backupAccount(projectId)),
      grantPermission: async (projectId) => giveRole(projectId, BACKUP_ROLE, await backupAccount(projectId)),
      // The shop's own backups go to backups/<day>/ in its bucket (apps/shop/functions/backupAdmin.js).
      async latest(projectId) {
        const bucket = await needBucket(projectId);
        const listing = await call("GET", `${GCS}/b/${bucket}/o`, { query: { prefix: "backups/", delimiter: "/" } });
        const days = (listing.prefixes ?? []).filter((p) => /^backups\/\d{4}-\d{2}-\d{2}\/$/.test(p)).sort();
        return days.length ? { name: days.at(-1) } : null;
      },
      // The restore drill (plan 13.5): the day's export of the shop's database is imported into a scratch database named
      // drill-<day> in the same project, to be counted and then removed. Only a database with that prefix is ever removed.
      async restoreScratch(projectId, { folder }) {
        const bucket = await needBucket(projectId);
        const listing = await call("GET", `${GCS}/b/${bucket}/o`, { query: { prefix: `${folder}export/` } });
        const metadata = (listing.items ?? []).map((item) => item.name).find((name) => name.endsWith(".overall_export_metadata"));
        if (!metadata) throw new Error(`no export metadata under ${folder}export/`);
        const database = `drill-${today()}`;
        const live = await orNull(call("GET", `${FIRESTORE_ADMIN}/projects/${projectId}/databases/(default)`));
        if (!(await orNull(call("GET", `${FIRESTORE_ADMIN}/projects/${projectId}/databases/${database}`)))) {
          await wait(await call("POST", `${FIRESTORE_ADMIN}/projects/${projectId}/databases`, {
            query: { databaseId: database }, body: { locationId: live?.locationId, type: "FIRESTORE_NATIVE", deleteProtectionState: "DELETE_PROTECTION_DISABLED" },
          }), FIRESTORE_ADMIN);
        }
        try {
          await wait(await call("POST", `${FIRESTORE_ADMIN}/projects/${projectId}/databases/${database}:importDocuments`, {
            // The export's folder, not its metadata file: Google adds the file's name itself.
            body: { inputUriPrefix: `gs://${bucket}/${metadata.slice(0, metadata.lastIndexOf("/"))}` },
          }), FIRESTORE_ADMIN);
        } catch (error) {
          // The caller never learns the name, so the half-made copy is removed here.
          await this.removeScratch(projectId, database).catch((why) => { error.message += `; the scratch copy ${database} was not removed: ${why.message}`; });
          throw error;
        }
        return { database };
      },
      async removeScratch(projectId, database) {
        if (!/^drill-\d{4}-\d{2}-\d{2}$/.test(database)) throw new Error(`${database} is not a drill database; not removing it`);
        // Google can turn a removal down while the copy is still settling, and once it is gone its operation is too.
        for (let left = 5; ; left -= 1) {
          try {
            await wait(await call("DELETE", `${FIRESTORE_ADMIN}/projects/${projectId}/databases/${database}`), FIRESTORE_ADMIN);
            return;
          } catch (error) {
            if (isNotFound(error)) return;
            if (left <= 0 || error.status === 403) throw error;
            await pause(10_000);
          }
        }
      },
      // `database` names another of the project's databases (the stockroom's, plan 1.20); its export goes next to the
      // shop's, as backups/<day>/<database>-export.
      async run(projectId, { database = "(default)" } = {}) {
        const bucket = await needBucket(projectId);
        const folder = `backups/${today()}/`;
        const out = database === "(default)" ? "export" : `${database}-export`;
        const operation = await call("POST", `${FIRESTORE_ADMIN}/projects/${projectId}/databases/${database}:exportDocuments`, {
          body: { outputUriPrefix: `gs://${bucket}/${folder}${out}`, collectionIds: [] },
        });
        await wait(operation, FIRESTORE_ADMIN);
        return { name: folder };
      },
    },
    // The shop's Functions secrets (the functions read them as environment variables). Only the service key is written
    // here; its value is never logged.
    secrets: {
      /** The newest version's value, or null when the secret or its versions don't exist. */
      async latest(projectId, name) {
        const found = await orNull(call("GET", `${SECRETS}/projects/${projectId}/secrets/${name}/versions/latest:access`));
        const data = found?.payload?.data;
        return typeof data === "string" ? Buffer.from(data, "base64").toString("utf8") : null;
      },
      /** Adds a version holding `value`, creating the secret first when it is missing. */
      async add(projectId, name, value) {
        const secret = `${SECRETS}/projects/${projectId}/secrets`;
        try {
          await call("POST", secret, { query: { secretId: name }, body: { replication: { automatic: {} } } });
        } catch (error) {
          if (!isAlreadyExists(error)) throw error;
        }
        await call("POST", `${secret}/${name}:addVersion`, { body: { payload: { data: Buffer.from(String(value), "utf8").toString("base64") } } });
      },
    },
    // A press's own web address on the shop's default Hosting site (the site id is the project id). Only the domain
    // service's remove (plan 5.9) calls removeDomain, for an address in that shop's own registry row.
    hosting: {
      /** The custom domain as Google sees it (hostState, ownershipState, cert, requiredDnsUpdates), or null. */
      async getDomain(projectId, domain) {
        const found = await orNull(call("GET", `${HOSTING}/projects/${projectId}/sites/${projectId}/customDomains/${encodeURIComponent(domain)}`));
        // Google keeps a removed address for about 30 days (`deleteTime`); to the shop it is gone.
        return found?.deleteTime ? null : found;
      },
      /**
       * Starts connecting `domain`; one that is already there is left as it is. `redirectTo`: Hosting sends visitors
       * on to that address (CustomDomain.redirectTarget), as for www.yourpress.com to yourpress.com.
       */
      async addDomain(projectId, domain, { redirectTo = null } = {}) {
        try {
          await call("POST", `${HOSTING}/projects/${projectId}/sites/${projectId}/customDomains`, { query: { customDomainId: domain }, body: redirectTo ? { redirectTarget: redirectTo } : {} });
        } catch (error) {
          if (!isAlreadyExists(error)) throw error;
          // An address removed in the last 30 days is still kept by Google as deleted: adding it again brings it back
          // (customDomains.undelete), then makes it serve or send on as asked now.
          const name = `${HOSTING}/projects/${projectId}/sites/${projectId}/customDomains/${encodeURIComponent(domain)}`;
          const found = await orNull(call("GET", name));
          if (!found?.deleteTime) return;
          await call("POST", `${name}:undelete`, { body: {} });
          if ((found.redirectTarget ?? "") !== (redirectTo ?? "")) await call("PATCH", name, { query: { updateMask: "redirectTarget" }, body: { redirectTarget: redirectTo ?? "" } });
        }
      },
      /**
       * Turns an address the shop already has into one that sends visitors on to `redirectTo` (a free address renamed:
       * the old name sends shoppers to the new one). customDomains.patch with updateMask=redirectTarget.
       */
      async redirectDomain(projectId, domain, redirectTo) {
        await call("PATCH", `${HOSTING}/projects/${projectId}/sites/${projectId}/customDomains/${encodeURIComponent(domain)}`, { query: { updateMask: "redirectTarget" }, body: { redirectTarget: redirectTo } });
      },
      /** Stops serving the shop at `domain`; one that is already gone is fine. */
      async removeDomain(projectId, domain) {
        try {
          await call("DELETE", `${HOSTING}/projects/${projectId}/sites/${projectId}/customDomains/${encodeURIComponent(domain)}`);
        } catch (error) {
          if (!isNotFound(error)) throw error;
        }
      },
    },
    // The shop's scheduled jobs (plan 15.16). Only jobs this module is asked to delete by id are deleted.
    scheduler: {
      /** The ids of every scheduled job in the region (the last part of each job's name). */
      async listJobs(projectId, region) {
        const ids = [];
        let pageToken;
        do {
          const page = await call("GET", `${SCHEDULER}/projects/${projectId}/locations/${region}/jobs`, { query: { pageSize: 100, pageToken } });
          ids.push(...(page.jobs ?? []).map((job) => job.name.split("/").at(-1)));
          pageToken = page.nextPageToken;
        } while (pageToken);
        return ids;
      },
      /** Deletes one job; one that is already gone is fine. */
      async deleteJob(projectId, region, id) {
        try {
          await call("DELETE", `${SCHEDULER}/projects/${projectId}/locations/${region}/jobs/${id}`);
        } catch (error) {
          if (!isNotFound(error)) throw error;
        }
      },
    },
    // Budgets sit on the billing account and are filtered to one project (plan 15.17, setup/spend.js).
    budgets: {
      /** Every budget on the account: { id, name, displayName, cap }. */
      async list(billingAccount) {
        const out = [];
        let pageToken;
        do {
          const page = await call("GET", `${BUDGETS}/${billingAccount}/budgets`, { query: { pageSize: 100, pageToken } });
          for (const b of page.budgets ?? []) out.push({ id: b.name.split("/").at(-1), name: b.name, displayName: b.displayName ?? "", cap: Boolean(b.spendCap) });
          pageToken = page.nextPageToken;
        } while (pageToken);
        return out;
      },
      async create(billingAccount, budget) {
        const made = await call("POST", `${BUDGETS}/${billingAccount}/budgets`, { body: budget });
        return { id: made.name.split("/").at(-1), name: made.name };
      },
      /** The project's number, which budget filters use (`projects/<number>`). */
      async projectNumber(projectId) {
        return projectNumber(projectId);
      },
    },
    // The bot check (App Check with reCAPTCHA Enterprise), plan 15.18.
    appCheck: {
      /** The token lifetime in minutes (Google's default is 60), or null when the app has no reCAPTCHA configuration yet. */
      async tokenMinutes(projectId, appId) {
        const config = await orNull(call("GET", `${APPCHECK}/projects/${await projectNumber(projectId)}/apps/${appId}/recaptchaEnterpriseConfig`));
        if (!config) return null;
        return config.tokenTtl ? Math.round(Number.parseFloat(config.tokenTtl) / 60) : 60;
      },
      async setTokenMinutes(projectId, appId, minutes) {
        await call("PATCH", `${APPCHECK}/projects/${await projectNumber(projectId)}/apps/${appId}/recaptchaEnterpriseConfig`, {
          query: { updateMask: "tokenTtl" }, body: { tokenTtl: `${Math.round(minutes * 60)}s` },
        });
      },
    },
    monitoring: {
      /** Assessments counted in the project between two times, from the metric reCAPTCHA Enterprise keeps. */
      async assessments(projectId, { from, to }) {
        const seconds = Math.max(60, Math.ceil((Date.parse(to) - Date.parse(from)) / 1000));
        const page = await call("GET", `${MONITORING}/projects/${projectId}/timeSeries`, { query: {
          filter: 'metric.type="recaptchaenterprise.googleapis.com/assessment_count"',
          "interval.startTime": from, "interval.endTime": to,
          "aggregation.alignmentPeriod": `${seconds}s`, "aggregation.perSeriesAligner": "ALIGN_SUM", "aggregation.crossSeriesReducer": "REDUCE_SUM",
        } });
        return (page.timeSeries ?? []).flatMap((series) => series.points ?? []).reduce((sum, point) => sum + Number(point.value?.int64Value ?? 0), 0);
      },
    },
    authConfig: {
      /** The project's sign-in settings (projects.getConfig): `subtype` says whether it is Identity Platform yet. */
      get: (projectId) => call("GET", `${IDENTITY}/projects/${projectId}/config`),
      /** Firebase Auth to Identity Platform (projects.identityPlatform.initializeAuth). Already done answers fine. */
      async upgrade(projectId) {
        try {
          await call("POST", `${IDENTITY}/projects/${projectId}/identityPlatform:initializeAuth`, { body: {} });
        } catch (error) {
          if (!isAlreadyExists(error)) throw error;
        }
      },
      /** Lets the project hold sign-in lists (projects.updateConfig, updateMask multiTenant.allowTenants). */
      allowTenants: (projectId) => call("PATCH", `${IDENTITY}/projects/${projectId}/config`, { query: { updateMask: "multiTenant.allowTenants" }, body: { multiTenant: { allowTenants: true } } }),
      /**
       * Lets pages at `host` sign people in (projects.updateConfig, updateMask authorizedDomains). Google refuses a
       * sign-in started from an address that isn't on this list, and only the project's own two addresses start on it.
       * The list is read first and sent back whole with the one addition. -> { changed }
       */
      async allowDomain(projectId, host) {
        const name = String(host ?? "").trim().toLowerCase();
        if (!/^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/.test(name) || !name.includes(".")) throw new Error(`"${name.slice(0, 80)}" isn't a web address`);
        const { authorizedDomains = [] } = await call("GET", `${IDENTITY}/projects/${projectId}/config`);
        if (authorizedDomains.includes(name)) return { changed: false };
        await call("PATCH", `${IDENTITY}/projects/${projectId}/config`, { query: { updateMask: "authorizedDomains" }, body: { authorizedDomains: [...authorizedDomains, name] } });
        return { changed: true };
      },
      /** Takes `host` off the sign-in list again (an address a shop let go). One that isn't listed is fine. -> { changed } */
      async forgetDomain(projectId, host) {
        const name = String(host ?? "").trim().toLowerCase();
        const { authorizedDomains = [] } = await call("GET", `${IDENTITY}/projects/${projectId}/config`);
        if (!name || !authorizedDomains.includes(name)) return { changed: false };
        await call("PATCH", `${IDENTITY}/projects/${projectId}/config`, { query: { updateMask: "authorizedDomains" }, body: { authorizedDomains: authorizedDomains.filter((d) => d !== name) } });
        return { changed: true };
      },
      /** Replaces the second-step settings (projects.updateConfig, updateMask mfa). */
      setMfa: (projectId, mfa) => call("PATCH", `${IDENTITY}/projects/${projectId}/config`, { query: { updateMask: "mfa" }, body: { mfa } }),
      /** The project's own Google sign-in settings (projects.defaultSupportedIdpConfigs.get), or null when it has none. */
      googleSignIn: (projectId) => orNull(call("GET", `${IDENTITY}/projects/${projectId}/defaultSupportedIdpConfigs/google.com`)),
    },
    tenants: {
      /** Every sign-in list in the project (projects.tenants.list, every page): [{ name, displayName, ... }]. */
      async list(projectId) {
        const all = [];
        let pageToken;
        do {
          const page = await call("GET", `${IDENTITY}/projects/${projectId}/tenants`, { query: { pageSize: 1000, ...(pageToken ? { pageToken } : {}) } });
          all.push(...(page.tenants ?? []));
          pageToken = page.nextPageToken;
        } while (pageToken);
        return all;
      },
      /** A new sign-in list (projects.tenants.create). Google picks its id; the answer's `name` ends with it. */
      create: (projectId, tenant) => call("POST", `${IDENTITY}/projects/${projectId}/tenants`, { body: tenant }),
      /** Removes a list and everyone who signs in on it (projects.tenants.delete). One already gone is done. */
      remove: (projectId, tenantId) => orNull(call("DELETE", `${IDENTITY}/projects/${projectId}/tenants/${tenantId}`)),
      /** Changes the named fields of a list (projects.tenants.patch). */
      patch: (projectId, tenantId, fields) => call("PATCH", `${IDENTITY}/projects/${projectId}/tenants/${tenantId}`, { query: { updateMask: Object.keys(fields).join(",") }, body: fields }),
      /** A list's Google sign-in settings, or null when it has none yet. */
      googleSignIn: (projectId, tenantId) => orNull(call("GET", `${IDENTITY}/projects/${projectId}/tenants/${tenantId}/defaultSupportedIdpConfigs/google.com`)),
      /** Turns Google sign-in on for a list (…defaultSupportedIdpConfigs.create, idpId google.com). */
      addGoogleSignIn: (projectId, tenantId, config) => call("POST", `${IDENTITY}/projects/${projectId}/tenants/${tenantId}/defaultSupportedIdpConfigs`, { query: { idpId: "google.com" }, body: config }),
      /** Changes a list's Google sign-in settings (…defaultSupportedIdpConfigs.patch). */
      patchGoogleSignIn: (projectId, tenantId, config) => call("PATCH", `${IDENTITY}/projects/${projectId}/tenants/${tenantId}/defaultSupportedIdpConfigs/google.com`, { query: { updateMask: Object.keys(config).join(",") }, body: config }),
    },
    buildCleanup: {
      /** Is Colophon's cleanup rule on the functions' build repository? Null when the repository doesn't exist yet. */
      async has(projectId, region) {
        const repo = await orNull(call("GET", `${ARTIFACTS}/projects/${projectId}/locations/${region}/repositories/${BUILD_REPOSITORY}`));
        if (!repo) return null;
        return Boolean(repo.cleanupPolicies?.[BUILD_CLEANUP_POLICY.id]) && repo.cleanupPolicyDryRun !== true;
      },
      /** Adds the rule next to any other, and turns the dry run off so it deletes. */
      async set(projectId, region) {
        const url = `${ARTIFACTS}/projects/${projectId}/locations/${region}/repositories/${BUILD_REPOSITORY}`;
        const repo = await call("GET", url);
        await call("PATCH", url, {
          query: { updateMask: "cleanupPolicies,cleanupPolicyDryRun" },
          body: { cleanupPolicies: { ...(repo.cleanupPolicies ?? {}), [BUILD_CLEANUP_POLICY.id]: { ...BUILD_CLEANUP_POLICY } }, cleanupPolicyDryRun: false },
        });
      },
    },
    // Lets a shop's admin copy its own public photos into the "Download your shop" zip: the bucket answers browsers
    // from any address for reads only. Photos are public already; writes and private files are untouched.
    photoAccess: {
      async has(projectId) {
        const bucket = await needBucket(projectId);
        const { cors = [] } = await call("GET", `${GCS}/b/${bucket}`, { query: { fields: "cors" } });
        return cors.some((rule) => PHOTO_CORS.every((want) => (rule.method ?? []).includes(want)) && (rule.origin ?? []).includes("*"));
      },
      async set(projectId) {
        const bucket = await needBucket(projectId);
        await call("PATCH", `${GCS}/b/${bucket}`, { body: { cors: [{ origin: ["*"], method: [...PHOTO_CORS], responseHeader: ["Content-Type"], maxAgeSeconds: 3600 }] } });
      },
    },
    // Deletes nightly root database exports under backups/ after 30 days so storage cost stays bounded.
    backupLifecycle: {
      async has(projectId) {
        const bucket = await needBucket(projectId);
        const { lifecycle } = await call("GET", `${GCS}/b/${bucket}`, { query: { fields: "lifecycle" } });
        const rules = lifecycle?.rule ?? [];
        return rules.some((r) => r?.action?.type === "Delete" && Number(r?.condition?.age) <= BACKUP_LIFECYCLE_RULE.condition.age && (r?.condition?.matchesPrefix ?? []).includes("backups/"));
      },
      async set(projectId) {
        const bucket = await needBucket(projectId);
        const { lifecycle } = await call("GET", `${GCS}/b/${bucket}`, { query: { fields: "lifecycle" } });
        const existing = (lifecycle?.rule ?? []).filter((r) => !(r?.action?.type === "Delete" && (r?.condition?.matchesPrefix ?? []).includes("backups/")));
        await call("PATCH", `${GCS}/b/${bucket}`, { body: { lifecycle: { rule: [...existing, BACKUP_LIFECYCLE_RULE] } } });
      },
    },
    // A shop's published files in the shared bucket (shops/<id>/site/, docs/shared-system.md step 5). Every call
    // names the folder, and refuses a name outside it.
    siteFiles: {
      async list(projectId, folder) {
        const bucket = await siteBucket(projectId);
        const names = [];
        let pageToken;
        do {
          const page = await call("GET", `${GCS}/b/${bucket}/o`, { query: { prefix: siteFolder(folder), fields: "items(name),nextPageToken", pageToken } });
          names.push(...(page.items ?? []).map((item) => item.name));
          pageToken = page.nextPageToken;
        } while (pageToken);
        return names;
      },
      async upload(projectId, folder, name, body, contentType) {
        const bucket = await siteBucket(projectId);
        await call("POST", `${GCS_UPLOAD}/b/${bucket}/o`, { query: { uploadType: "media", name: inFolder(folder, name) }, raw: body, contentType });
      },
      async remove(projectId, folder, name) {
        const bucket = await siteBucket(projectId);
        await orNull(call("DELETE", `${GCS}/b/${bucket}/o/${encodeURIComponent(inFolder(folder, name))}`));
      },
      // A published file's own labels (the catalogue file's `readTime`, setup/shopSite.js), read and written without
      // sending the file itself: { [key]: text }, or null when the file isn't there.
      async labels(projectId, folder, name) {
        const bucket = await siteBucket(projectId);
        const object = await orNull(call("GET", `${GCS}/b/${bucket}/o/${encodeURIComponent(inFolder(folder, name))}`, { query: { fields: "metadata" } }));
        return object ? (object.metadata ?? {}) : null;
      },
      async label(projectId, folder, name, labels) {
        const bucket = await siteBucket(projectId);
        await call("PATCH", `${GCS}/b/${bucket}/o/${encodeURIComponent(inFolder(folder, name))}`, { query: { fields: "metadata" }, body: { metadata: labels } });
      },
    },
    storageProbe: {
      async hasTestFile(projectId) {
        const bucket = await defaultBucket(projectId);
        return Boolean(bucket && (await orNull(call("GET", `${GCS}/b/${bucket}/o/${encodeURIComponent(PROBE_FILE)}`))));
      },
      async writeTestFile(projectId) {
        const bucket = await needBucket(projectId);
        await call("POST", `${GCS_UPLOAD}/b/${bucket}/o`, {
          query: { uploadType: "media", name: PROBE_FILE },
          raw: "This file proves the shop's stored files are private. Reading it without signing in must be refused.",
          contentType: "text/plain",
        });
      },
      // No token: this is what a stranger's browser gets.
      async readUnsigned(projectId) {
        const bucket = await needBucket(projectId);
        const response = await fetch(`${FILES}/b/${bucket}/o/${encodeURIComponent(PROBE_FILE)}?alt=media`, { method: "GET" });
        return { status: response.status };
      },
    },
  };
}
