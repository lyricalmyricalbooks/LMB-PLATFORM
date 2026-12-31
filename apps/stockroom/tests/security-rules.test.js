import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAN_WRITE_FUNCTIONS } from '../src/lib/plan-pause.js';
import { HELPER_METHODS, MAX_FAIR_NAME, MAX_MENU_BOOKS, MAX_SALE_LINES } from '../src/lib/fair-helper.js';

// The rules files can't be executed here (that needs the Firebase emulators),
// so this pins down the decisions they encode: which settings documents a
// non-publisher may read, that the Firestore and RTDB copies of that decision
// agree, and that every settings document the app touches has been
// deliberately classified — so a new one can't quietly go either way.
//
// The allowlist itself was checked against the real Firestore and Database
// emulators when it was introduced (publisher, author, unrelated Google account
// and an unverified account claiming the publisher's address).

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const firestoreRules = read('firestore.rules');
const storageRules = read('storage.rules');
const rtdbRules = JSON.parse(
  read('database.rules.json').split('\n').map(l => l.replace(/^\s*\/\/.*$/, '')).join('\n')
);

// The rules never name the owner: they read it from the shop's record, which only the platform writes (the shared
// system, LMB-PLATFORM docs/shared-system.md). Firestore and Storage: shops/<shopId>; the Realtime Database:
// shops/<shopId>/record.
const OWNER_FROM_RECORD = "shopRecord().get('ownerEmail', '-')";
const RTDB_RECORD = "root.child('shops').child($shopId).child('record')";
const RTDB_OWNER = `${RTDB_RECORD}.child('ownerEmail').val()`;
// The stockroom's data inside the shop's folder in the Realtime Database.
const RTDB = rtdbRules.rules.shops.$shopId.lyrical;
const RTDB_BOOK_OWNERS = "root.child('shops').child($shopId).child('lyrical/settings/bookOwners')";

// Loaded by an author session to render its own book (see firestore.rules).
const AUTHOR_READS = [
  'modeFlags', 'notifyEndpoint', 'analyticsConfig', 'catalog',
  'paymentLinks', 'productionCosts', 'websitePaymentMethods', 'sells',
];
// Read by the bookkeeper's screen (plan 7.17, "Accountant" on the Team page): which database, the Tax Centre's
// key-free copy, and the catalog the books are built from.
const BOOKKEEPER_READS = ['modeFlags', 'taxCentreForBookkeeper', 'catalog', 'reportsForBookkeeper'];
// Bookkeeping › Reports' copy (13 November 2026) is written by the shop admin, so no stockroom file names it.
// Secrets, business records and customer personal data.
const PUBLISHER_ONLY = [
  'taxCenter', 'bigCartelConfig', 'systemBackups', 'bookOwners',
  'mailingList', 'customerSuppress', 'campaigns', 'openCalls', 'sheetsConnection',
];

function firestoreAllowlist() {
  const m = firestoreRules.match(/function isAuthorReadableSetting\(name\)\s*\{\s*return name in \[([^\]]*)\]/);
  if (!m) throw new Error('isAuthorReadableSetting() not found in firestore.rules');
  return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]).sort();
}

function rtdbAllowlist() {
  const expr = RTDB.settings.$key['.read'];
  return [...expr.matchAll(/\$key === '([^']+)'/g)].map(x => x[1]).sort();
}

// Every settings document name the client reads or writes.
function settingsKeysUsedByApp() {
  const srcFiles = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = path.join(dir, e.name);
      if (e.isDirectory()) walk(rel);
      else if (e.name.endsWith('.js')) srcFiles.push(rel);
    }
  };
  walk('src');
  const keys = new Set();
  for (const f of srcFiles) {
    const text = read(f);
    for (const m of text.matchAll(/_fb(?:Save|Load)Settings\(\s*'([A-Za-z0-9_]+)'/g)) keys.add(m[1]);
    for (const m of text.matchAll(/doc\((?:fs|home),\s*'settings',\s*'([A-Za-z0-9_]+)'\)/g)) keys.add(m[1]);
    for (const m of text.matchAll(/(?:lyrical\/|DATA_ROOT\}\/)settings\/([A-Za-z0-9_]+)/g)) keys.add(m[1]);
  }
  // Written through a constant rather than a literal.
  if (/SYSTEM_BACKUP_KEY = 'systemBackups'/.test(read('src/main.js'))) keys.add('systemBackups');
  if (/BOOKKEEPER_COPY_KEY = 'taxCentreForBookkeeper'/.test(read('src/lib/bookkeeper-copy.js'))) keys.add('taxCentreForBookkeeper');
  return [...keys].sort();
}

describe('settings read access', () => {
  it('Firestore and the Realtime Database allow authors the same settings', () => {
    expect(rtdbAllowlist()).toEqual(firestoreAllowlist());
  });

  it('is exactly the settings an author session needs', () => {
    expect(firestoreAllowlist()).toEqual([...AUTHOR_READS].sort());
  });

  it('never exposes secrets or customer data to non-publishers', () => {
    const allowed = new Set(firestoreAllowlist());
    for (const key of PUBLISHER_ONLY) expect(allowed.has(key), key).toBe(false);
  });

  it('every settings document the app uses has been classified', () => {
    const classified = new Set([...AUTHOR_READS, ...BOOKKEEPER_READS, ...PUBLISHER_ONLY]);
    const unclassified = settingsKeysUsedByApp().filter(k => !classified.has(k));
    // A new settings doc is publisher-only by default under the allowlist. If an
    // author session needs to read it, add it to isAuthorReadableSetting() in
    // firestore.rules AND the $key rule in database.rules.json, then to
    // AUTHOR_READS here; otherwise add it to PUBLISHER_ONLY.
    expect(unclassified).toEqual([]);
  });

  it('is an allowlist, so an unknown settings document is publisher-only', () => {
    expect(firestoreRules).toMatch(/allow read: if isPublisher\(\)\s*\|\|\s*\(isAnyAuthor\(\) && isAuthorReadableSetting\(document\)\)/);
    expect(firestoreRules).not.toMatch(/!\s*isPublisherOnlySetting/);
  });
});

describe('bookkeeper settings reads (plan 7.17)', () => {
  it('Firestore and the Realtime Database open the same settings to the verified bookkeeper role, never a secret', () => {
    const m = firestoreRules.match(/function isBookkeeperReadableSetting\(name\)\s*\{\s*return name in \[([^\]]*)\]/);
    expect(m).not.toBeNull();
    expect([...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]).sort()).toEqual([...BOOKKEEPER_READS].sort());
    expect(firestoreRules).toMatch(/\|\|\s*\(isBookkeeper\(\) && isBookkeeperReadableSetting\(document\)\)/);
    const fn = firestoreRules.match(/function isBookkeeper\(\)\s*\{([\s\S]*?)\}/)[1];
    expect(fn).toContain('request.auth.token.email_verified == true');
    expect(fn).toContain("request.auth.token.get('role', '') == 'bookkeeper'");
    const expr = RTDB.settings.$key['.read'];
    expect(expr).toContain("auth.token.email_verified === true && auth.token.role === 'bookkeeper' && $key.matches(/^(modeFlags|taxCentreForBookkeeper|catalog|reportsForBookkeeper)$/)");
    for (const key of PUBLISHER_ONLY) expect(BOOKKEEPER_READS.includes(key), key).toBe(false);
  });
  it('starts before any publisher data loads, and the Tax Centre save keeps the copy up to date', () => {
    const main = read('src/main.js');
    const flags = main.indexOf('const flagsLoaded = window._fbLoadModeFlags();');
    // The fair helper's till (Fair helpers plan) branches off the same way, just before.
    for (const pass of ['isBookkeeperPass(user, passClaims)', 'isFairHelperPass(user, passClaims)']) {
      const at = main.indexOf(pass);
      expect(at).toBeGreaterThan(-1);
      expect(at).toBeLessThan(flags);
    }
    const firebase = read('src/firebase.js');
    // After each save that reached the cloud: straight away, once a change that waited for a connection is sent, and the old store's.
    expect(firebase.match(/if \(key === 'taxCenter'[^)]*(?:\([^)]*\))?[^)]*\) void saveBookkeeperCopy\(/g)).toHaveLength(3);
  });

  it('the bookkeeper reads every item\'s records in both stores, and writes none', () => {
    const books = firestoreRules.match(/match \/books\/\{bookId\} \{([\s\S]*?)\n    \}/)[1];
    expect(books.match(/allow read: if isPublisher\(\) \|\| isBookAuthor\(bookId\) \|\| isBookkeeper\(\);/g)).toHaveLength(2);
    expect(RTDB.books.$bookId['.read']).toContain("|| (auth.token.email_verified === true && auth.token.role === 'bookkeeper'))");
    expect(RTDB.books.$bookId['.write']).not.toContain('bookkeeper');
  });

  it('the bookkeeper writes nothing: no write rule names the role', () => {
    for (const line of firestoreRules.split('\n').filter(l => /allow [^:]*(write|create|update|delete)/.test(l))) {
      expect(line).not.toContain('isBookkeeper');
    }
    const writes = [];
    const collect = (node) => {
      for (const [k, v] of Object.entries(node)) {
        if (k === '.write' && typeof v === 'string') writes.push(v);
        else if (v && typeof v === 'object') collect(v);
      }
    };
    collect(rtdbRules.rules);
    for (const w of writes) expect(w).not.toContain('bookkeeper');
  });
});

describe('publisher identity', () => {
  it('Firestore and Storage: the owner address or the owner role, always with a verified email', () => {
    for (const rules of [firestoreRules, storageRules]) {
      const fn = rules.match(/function isPublisher\(\)\s*\{([\s\S]*?)\}/);
      expect(fn).not.toBeNull();
      const body = fn[1].replace(/\s+/g, ' ');
      expect(body).toContain('request.auth.token.email_verified == true');
      expect(body).toContain(`(request.auth.token.email == ${OWNER_FROM_RECORD} || request.auth.token.get('role', '') == 'owner')`);
      // Only a sign-in from this shop's own list counts.
      expect(body).toMatch(/^ return signedInHere\(\) && /);
      // Staff are not publishers in the stockroom.
      expect(body).not.toContain('staff');
    }
  });

  it('the Realtime Database uses the same check everywhere it names the publisher', () => {
    const exprs = [];
    const collect = (node) => {
      for (const [k, v] of Object.entries(node)) {
        if (typeof v === 'string' && k.startsWith('.')) exprs.push(v);
        else if (v && typeof v === 'object') collect(v);
      }
    };
    collect(rtdbRules.rules);
    const naming = exprs.filter(e => e.includes(RTDB_OWNER));
    expect(naming.length).toBe(8);
    const check = `(auth.token.email_verified === true && (auth.token.email === ${RTDB_OWNER} || auth.token.role === 'owner'))`;
    // A sign-in counts only in the shop whose list it came from, and only when the shop has a record.
    const here = `auth != null && (${RTDB_RECORD}.exists() && (${RTDB_RECORD}.child('tenant').val() === '' ? auth.token.firebase.tenant == null : auth.token.firebase.tenant === ${RTDB_RECORD}.child('tenant').val())) && `;
    for (const e of naming) {
      expect(e.split(`auth.token.email === ${RTDB_OWNER}`).length - 1, e).toBe(e.split(check).length - 1);
      expect(e.startsWith(here), e).toBe(true);
      expect(e, e).not.toContain('staff');
    }
    // Every grant in the Realtime Database starts with the same check.
    for (const e of exprs.filter(x => !x.startsWith('newData'))) expect(e.startsWith(here), e).toBe(true);
  });
});

describe('author-only settings reads', () => {
  it('Firestore requires an actual author, not just any signed-in account', () => {
    expect(firestoreRules).toMatch(/function isAnyAuthor\(\)/);
    expect(firestoreRules).toMatch(/allow read: if isPublisher\(\)\s*\|\|\s*\(isAnyAuthor\(\) && isAuthorReadableSetting\(document\)\)/);
    expect(firestoreRules).toContain("'authorEmails'");
  });
  it('the Realtime Database checks the same authorEmails map before the allowlist', () => {
    const expr = RTDB.settings.$key['.read'];
    expect(expr).toContain('lyrical/settings/bookOwners/authorEmails');
    expect(expr.slice(expr.indexOf('authorEmails'))).toContain("$key === 'catalog'");
    expect(expr.slice(0, expr.indexOf('authorEmails'))).not.toMatch(/\$key ===/);
  });
});

// The shop's Team list can give someone the "author" role (the shop's
// functions/roles.js copies it onto the sign-in pass). It counts as an author
// for the allowlisted settings reads only: a role can't say which book, so
// per-book access stays with the bookOwners map, and it is never a publisher.
describe('author role', () => {
  const fn = (rules, name) => {
    const m = rules.match(new RegExp(`function ${name}\\([^)]*\\)\\s*\\{([\\s\\S]*?)\\n\\s*\\}`));
    expect(m, name).not.toBeNull();
    return m[1].replace(/\s+/g, ' ');
  };

  it('Firestore: a verified author role counts as an author for settings reads', () => {
    expect(fn(firestoreRules, 'hasAuthorRole')).toContain("request.auth.token.email_verified == true && request.auth.token.get('role', '') == 'author'");
    expect(fn(firestoreRules, 'isAnyAuthor')).toMatch(/^ return hasAuthorRole\(\) \|\| \(/);
    expect(fn(firestoreRules, 'hasAuthorRole')).toMatch(/^ return signedInHere\(\) && /);
  });

  it('the Realtime Database accepts the same role, verified, before the allowlist only', () => {
    const expr = RTDB.settings.$key['.read'];
    const role = "(auth.token.email_verified === true && auth.token.role === 'author')";
    expect(expr.split(role).length - 1).toBe(1);
    const after = expr.slice(expr.indexOf(role));
    expect(after).toMatch(/^\(auth\.token\.email_verified === true && auth\.token\.role === 'author'\) \|\| \(auth\.token\.email_verified === true && root\.child\('shops'\)\.child\(\$shopId\)\.child\('lyrical\/settings\/bookOwners\/authorEmails'\)[^&]*\.exists\(\)\)\) && \(\$key === /);
  });

  // The shop's email-link sign-in keeps the Email/Password provider on in the shared project, so an unverified
  // password account can carry any author's address: every per-book and author-list check needs a verified one.
  it('counts an address as an author only when it is verified', () => {
    expect(fn(firestoreRules, 'isBookAuthor')).toContain('request.auth.token.email_verified == true');
    expect(fn(storageRules, 'isBookAuthor')).toContain('request.auth.token.email_verified == true');
    expect(fn(firestoreRules, 'isAnyAuthor')).toMatch(/\|\| \(signedInHere\(\) && request\.auth\.token\.email_verified == true && /);
    const { books, submissions } = RTDB;
    for (const e of [books.$bookId['.read'], books.$bookId['.write'], submissions.$bookId['.read'], submissions.$bookId['.write']]) {
      expect(e).toContain(`(auth.token.email_verified === true && ${RTDB_BOOK_OWNERS}.child($bookId).val() === auth.token.email.toLowerCase())`);
    }
  });

  it('never opens a book, a receipt or a publisher check', () => {
    // Per-book access: Firestore and Storage isBookAuthor(), RTDB books and submissions.
    expect(fn(firestoreRules, 'isBookAuthor')).not.toContain('role');
    expect(fn(storageRules, 'isBookAuthor')).not.toContain('role');
    const { books, submissions } = RTDB;
    for (const e of [books.$bookId['.read'], books.$bookId['.write'], submissions.$bookId['.read'], submissions.$bookId['.write']]) {
      expect(e).not.toContain("'author'");
    }
    for (const rules of [firestoreRules, storageRules]) expect(fn(rules, 'isPublisher')).not.toContain('author');
    // Settings writes and backups stay publisher-only.
    expect(RTDB.settings['.write']).not.toContain("'author'");
    expect(JSON.stringify(RTDB.backups)).not.toContain("'author'");
    expect(firestoreRules.match(/function hasAuthorRole/g)).toHaveLength(1);
    // Defined once and used once (inside isAnyAuthor).
    expect(firestoreRules.match(/hasAuthorRole\(\)/g)).toHaveLength(2);
  });
});

// The website link (docs/website-link.md). The website writes with the Admin
// SDK and bypasses rules; these pin what the publisher's browser may do, so a
// later edit can't quietly let the app rewrite the website's copy of an order.
describe('website link rules', () => {
  const block = (name) => {
    const at = firestoreRules.indexOf(`match /${name}/`);
    expect(at, name).toBeGreaterThan(-1);
    // The block's own brace, not the `{orderId}` wildcard in its path.
    const open = firestoreRules.indexOf('} {', at) + 2;
    let depth = 0;
    for (let i = open; i < firestoreRules.length; i++) {
      if (firestoreRules[i] === '{') depth++;
      else if (firestoreRules[i] === '}' && --depth === 0) return firestoreRules.slice(at, i + 1);
    }
    throw new Error(`unterminated block ${name}`);
  };

  it('websiteOrders: publisher reads, may change only imported/pending/app, never creates or deletes', () => {
    const rules = block('websiteOrders');
    expect(rules).toMatch(/allow read: if isPublisher\(\);/);
    expect(rules).toContain(".diff(resource.data).affectedKeys().hasOnly(['imported', 'pending', 'app'])");
    expect(rules).toMatch(/allow create, delete: if false;/);
    // The app only ever clears `pending`; setting it is the website's signal.
    expect(rules).toContain('request.resource.data.pending == false');
    expect(rules).not.toMatch(/allow (read, )?write/);
  });

  it('websiteStockFeed: publisher writes, shape-checked to the contract’s fields', () => {
    const rules = block('websiteStockFeed');
    expect(rules).toMatch(/allow read: if isPublisher\(\);/);
    expect(rules).toContain("keys().hasOnly(['bookId', 'title', 'onHand', 'webCopies', 'base', 'derived', 'at', 'build'])");
    expect(rules).toContain('request.resource.data.bookId == bookId');
    expect(rules).toContain('request.resource.data.onHand is int && request.resource.data.onHand >= 0');
    expect(rules).toContain('request.resource.data.base is int');
    expect(rules).toContain('request.resource.data.derived is bool');
  });

  it('websiteLink: publisher reads both, writes only its own app document', () => {
    const rules = block('websiteLink');
    expect(rules).toMatch(/allow read: if isPublisher\(\);/);
    expect(rules).toContain("isPublisher() && planOpen() && docId == 'app'");
    expect(rules).toContain("keys().hasOnly(['importConsentAt', 'lastImportAt', 'lastFeedAt', 'build', 'todo', 'linkRequests', 'dismissedShopBooks', 'wordsSells', 'wordsAt'])");
    expect(rules).toContain('appTodoOk(request.resource.data)');
    expect(rules).toContain("linkMapOk(request.resource.data, 'linkRequests')");
    expect(rules).toContain("linkMapOk(request.resource.data, 'dismissedShopBooks')");
    expect(rules).toMatch(/allow delete: if false;/);
  });

  it('websiteLink/app: the to-do list and the two maps are bounded as the contract says', () => {
    // ≤ 10 to-do items, `at` + `items` only; each map ≤ 300 website editions.
    expect(firestoreRules).toContain("data.todo.keys().hasOnly(['at', 'items'])");
    expect(firestoreRules).toContain('data.todo.items is list && data.todo.items.size() <= 10');
    expect(firestoreRules).toContain('data[field] is map && data[field].size() <= 300');
    // The pure side keeps within them (src/lib/website-todo.js).
    const lib = read('src/lib/website-todo.js');
    expect(lib).toContain('export const TODO_MAX_ITEMS = 10;');
    expect(lib).toContain('export const LINK_MAP_MAX = 300;');
  });

  it('the app writes exactly those fields (src/firebase.js and the pure planner agree with the rules)', () => {
    const fb = read('src/firebase.js');
    const lib = read('src/lib/website-link.js');
    // Orders: only imported, pending and dotted app.* paths.
    expect(lib).toMatch(/imported: \{/);
    expect(lib).toContain("'app.shipment': shipment, 'app.shipmentWaiting': true");
    expect(fb).toContain("tx.update(doc(home, 'websiteOrders', u.orderId), u.data)");
    // websiteLink/app is the only websiteLink doc the app writes.
    const linkDocs = [...fb.matchAll(/doc\(home, 'websiteLink', '([a-z]+)'\)/g)].map(m => m[1]);
    expect(linkDocs.length).toBeGreaterThanOrEqual(2);
    expect(linkDocs.every(d => d === 'app')).toBe(true);
    // The to-do list and the two maps go only into the fields the rule allows.
    expect(fb).toContain("{ todo }, { mergeFields: ['todo'] }");
    expect(fb).toContain('{ linkRequests }, { merge: true }');
    expect(fb).toContain('{ dismissedShopBooks }, { merge: true }');
    // The two writes stay inside the rule's field list.
    expect(fb).toContain("tx.set(r, { importConsentAt: String(at) }, { merge: true });");
    expect(fb).toContain("const app = { build: String(build || '') };");
    expect(fb).toContain('if (plan.feeds.length) app.lastFeedAt = now;');
    expect(fb).toContain('if (plan.accepted.length) app.lastImportAt = now;');
  });
});

// The shop's plan on the platform (platform plan 6.7, src/lib/plan-pause.js): paused or closed, the stockroom is
// read-only. The emulator run (scripts/rules-emulator.mjs) checks the rules' behaviour; these keep the lists in step.
const firebaseJs = read('src/firebase.js');
describe('every write in firebase.js is locked', () => {
  // Each `window._fbX = …` up to the next one. A body that writes (setDoc, deleteDoc, a batch, a transaction, a
  // Realtime Database set/remove/push or an upload) must be in PLAN_WRITE_FUNCTIONS.
  const blocks = [...firebaseJs.matchAll(/^window\.(_fb[A-Za-z0-9]+)\s*=/gm)].map((m, i, all) => ({
    name: m[1],
    body: firebaseJs.slice(m.index, all[i + 1]?.index ?? firebaseJs.length),
  }));
  const writes = /(?<![.\w])(setDoc|updateDoc|deleteDoc|addDoc|writeBatch|runTransaction|uploadBytes|uploadString|deleteObject|set|update|remove|push)\(/;
  // Writes that stay allowed on purpose: the first-ever copy of the mode switches (errors caught, the rules refuse it
  // while paused) and error reports, which keep reaching the owner while the stockroom is read-only.
  const notLocked = ['_fbLoadModeFlags', '_fbLogClientError'];

  it('finds the functions', () => {
    expect(blocks.length).toBeGreaterThan(30);
  });
  it('lists every function that writes', () => {
    const missing = blocks.filter(b => writes.test(b.body) && !PLAN_WRITE_FUNCTIONS.includes(b.name) && !notLocked.includes(b.name)).map(b => b.name);
    expect(missing).toEqual([]);
  });
  it('lists only functions that exist', () => {
    const names = new Set(blocks.map(b => b.name));
    expect(PLAN_WRITE_FUNCTIONS.filter(n => !names.has(n))).toEqual([]);
  });
  it('locks after the test profile swaps its functions in, so both are covered', () => {
    const sandbox = firebaseJs.indexOf('installSandboxBackend(window');
    const lock = firebaseJs.indexOf('lockWrites(window');
    const load = firebaseJs.indexOf('window._fbLoadPlan');
    expect(sandbox).toBeGreaterThan(0);
    expect(lock).toBeGreaterThan(sandbox);
    expect(load).toBeLessThan(sandbox);
  });
});

describe('the app and the rules agree', () => {
  it('reads the plan on start and stops saving while read-only', () => {
    expect(read('src/main.js')).toMatch(/_fbLoadPlan\(\)/);
    expect(read('src/main.js')).toMatch(/planReadOnly\(plan\)/);
    expect(read('src/main.js')).toMatch(/if \(window\.PLAN_READ_ONLY\) \{\s*showToast/);
  });
  it("lets the stockroom's own people read the plan, nobody write it, and every write needs an open plan", () => {
    expect(firestoreRules).toMatch(/match \/platform\/\{docId\} \{\s*allow get: if docId == 'plan' && \(isPublisher\(\) \|\| isAnyAuthor\(\) \|\| isFairHelper\(\) \|\| isBookkeeper\(\)\);\s*allow list, write: if false;/);
    // Error reports (clientErrors) stay open: they are how a problem reaches the owner, paused or not.
    const errorReports = firestoreRules.slice(firestoreRules.indexOf('match /clientErrors/'), firestoreRules.indexOf('\n    }', firestoreRules.indexOf('match /clientErrors/')));
    const writeLines = firestoreRules.replace(errorReports, '').split('\n')
      .filter(l => /allow [a-z, ]*(write|create|update|delete)[a-z, ]*:/.test(l) && !/if false/.test(l));
    const unguarded = writeLines.filter(l => !l.includes('planOpen()'));
    expect(unguarded).toEqual([]);
  });
});

describe('fair helpers (docs/combined-admin.md › Fair helpers plan)', () => {
  it('hold the same limits as src/lib/fair-helper.js', () => {
    const methods = /request\.resource\.data\.method in \[([^\]]+)\]/.exec(firestoreRules)[1].split(',').map((s) => s.trim().replace(/'/g, ''));
    expect(methods).toEqual([...HELPER_METHODS]);
    expect(firestoreRules).toContain(`request.resource.data.lines.size() <= ${MAX_SALE_LINES}`);
    expect(firestoreRules).toContain(`request.resource.data.fair.size() <= ${MAX_FAIR_NAME}`);
    expect(firestoreRules).toContain(`request.resource.data.books.size() <= ${MAX_MENU_BOOKS}`);
    expect(firestoreRules).toContain("saleId.matches('^[A-Za-z0-9_-]{8,64}$')");
  });
  it('never let a helper near a book or a setting', () => {
    const helperLines = firestoreRules.split('\n').filter((l) => l.includes('isFairHelper()') && !l.includes('function isFairHelper'));
    expect(helperLines.length).toBeGreaterThan(0);
    const books = firestoreRules.slice(firestoreRules.indexOf('match /books/{bookId}'), firestoreRules.indexOf('match /submissions/'));
    const settings = firestoreRules.slice(firestoreRules.indexOf('match /settings/{document}'), firestoreRules.indexOf('// Fair helpers (docs/combined-admin.md'));
    expect(books).not.toMatch(/isFairHelper/);
    expect(settings).not.toMatch(/isFairHelper/);
  });
});
