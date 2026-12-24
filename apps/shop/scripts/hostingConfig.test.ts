import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// firebase.json decides how Firebase Hosting answers every storefront URL. Its rules are anchored regular
// expressions (Firebase evaluates them with RE2) so this test can run them exactly as written. The Hosting emulator
// check (scripts/hosting-smoke.mjs, in CI and before each deploy) covers what the live server does with them.
const root = join(__dirname, '..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const hosting = JSON.parse(read('firebase.json')).hosting;
const rewrites: { regex?: string; source?: string; destination: string }[] = hosting.rewrites;
const headerRules: { regex?: string; source?: string; headers: { key: string; value: string }[] }[] = hosting.headers;
const rewriteFor = (path: string) => rewrites.find(rule => new RegExp(rule.regex!).test(path));
const headersFor = (path: string) => headerRules.filter(rule => new RegExp(rule.regex!).test(path)).flatMap(rule => rule.headers);

// Every <Route path> in App.tsx, made concrete (":slug" → a sample slug, "/*" → the bare path and a sub-page).
const appRoutes = [...read('src/app/App.tsx').matchAll(/<Route path="([^"]+)"/g)].map(match => match[1]);
const concrete = (route: string) => {
  const path = route.replace(/:[^/]+/g, 'sample-slug');
  return path.endsWith('/*') ? [path.slice(0, -2), path.slice(0, -2) + '/orders'] : [path];
};

describe('Firebase Hosting serves every storefront route (firebase.json)', () => {
  it('uses only anchored RE2-compatible regexes', () => {
    for (const rule of [...rewrites, ...headerRules]) {
      expect(rule.source, 'use "regex" so these tests can evaluate the rule').toBeUndefined();
      expect(rule.regex).toMatch(/^\^.*\$$/);
      expect(rule.regex, 'RE2 has no lookaround or backreferences').not.toMatch(/\(\?[=!<]|\\[1-9]/);
    }
  });

  it('sends every app route without its own file to the app shell', () => {
    expect(appRoutes.length).toBeGreaterThan(5);
    for (const route of appRoutes.filter(r => r !== '/' && r !== '*')) {
      for (const path of concrete(route)) expect(rewriteFor(path)?.destination, path).toBe('/spa.html');
    }
    // A book page published after the last build, with or without a trailing slash, still opens.
    expect(rewriteFor('/books/new-title/')?.destination).toBe('/spa.html');
  });

  it('has no catch-all: unknown URLs fall to 404.html (the app shell) with a real 404 status', () => {
    for (const path of ['/', '/no-such-page', '/studio-missing-page', '/assets/missing.js', '/seo-published-fingerprint.txt', '/books', '/books/a/b']) {
      expect(rewriteFor(path), path).toBeUndefined();
    }
  });

  it('redirects only the bare stockroom address to the app: a press adds its own old addresses, and none point at another shop', () => {
    // The stockroom names its files relative to itself (./assets/…), so /stockroom (which trailingSlash: false gives
    // instead of /stockroom/) would load them from /assets/ and show a blank page. Its real address is /stockroom/app.
    expect(hosting.redirects).toEqual([{ regex: '^/stockroom(?:/|/index\\.html)?$', destination: '/stockroom/app', type: 301 }]);
    const to = (path: string) => hosting.redirects.find((rule: { regex: string }) => new RegExp(rule.regex).test(path))?.destination;
    for (const path of ['/stockroom', '/stockroom/', '/stockroom/index.html']) expect(to(path), path).toBe('/stockroom/app');
    for (const path of ['/stockroom/app', '/stockroom/assets/index-Ab12.js', '/stockroomx', '/', '/admin']) expect(to(path), path).toBeUndefined();
  });

  it('serves /cart as the shop with the bag open, kept out of search results by header (not robots.txt)', () => {
    expect(hosting.redirects.some((rule: { source: string }) => rule.source === '/cart')).toBe(false);
    expect(rewriteFor('/cart')?.destination).toBe('/spa.html');
    expect(headersFor('/cart').find(h => h.key === 'X-Robots-Tag')?.value).toBe('noindex');
    expect(headersFor('/cart').find(h => h.key === 'Cache-Control')?.value).toBe('no-cache');
    expect(read('public/robots.txt')).not.toMatch(/Disallow: \/cart/);
  });

  it('serves prerendered books/<slug>.html at the slash-less address and keeps .well-known files', () => {
    expect(hosting.public).toBe('dist');
    expect(hosting.cleanUrls).toBe(true);
    expect(hosting.trailingSlash).toBe(false);
    expect(hosting.ignore ?? []).not.toContain('**/.*');
  });

  const samples = ['/', '/index.html', '/books/x', '/books/a.b', '/books/x.html', '/collections/x', '/page/about', '/account', '/account/orders',
    '/admin', '/checkout', '/track', '/wishlist', '/spa', '/404', '/assets/index-Ab12.js', '/assets/index-Ab12.css', '/sitemap.xml', '/robots.txt',
    '/google-merchant-feed.xml', '/google-local-inventory.xml', '/social-product-feed.csv', '/product-list.xml', '/seo-published-fingerprint.txt', '/asset-manifest.txt'];

  it('never gives one URL two different values for the same header', () => {
    for (const path of samples) {
      const seen = new Map<string, string>();
      for (const { key, value } of headersFor(path)) {
        const name = key.toLowerCase();
        if (seen.has(name)) expect(value, `${path}: ${key}`).toBe(seen.get(name));
        seen.set(name, value);
      }
    }
  });

  it('caches hashed assets for a year and revalidates everything else', () => {
    const cache = (path: string) => headersFor(path).find(h => h.key === 'Cache-Control')?.value;
    for (const path of samples) {
      if (path.startsWith('/assets/')) expect(cache(path), path).toContain('immutable');
      else expect(cache(path), path).toBe('no-cache');
    }
  });

  it('keeps the unhashed icon pictures for a week instead of re-checking them every hour', () => {
    const cache = (path: string) => headersFor(path).filter(h => h.key === 'Cache-Control').map(h => h.value);
    for (const path of ['/favicon.ico', '/favicon-32.png', '/apple-touch-icon.png', '/icon-192.png', '/admin-icon-512.png']) {
      expect(cache(path), path).toEqual(['public, max-age=604800']);
    }
    expect(cache('/site.webmanifest')).toEqual([]);
  });

  it('sends the security headers everywhere, allowing only same-origin framing (Studio previews the shop in a frame)', () => {
    for (const path of samples) {
      const headers = Object.fromEntries(headersFor(path).map(h => [h.key, h.value]));
      expect(headers['X-Content-Type-Options'], path).toBe('nosniff');
      expect(headers['Referrer-Policy'], path).toBe('strict-origin-when-cross-origin');
      expect(headers['X-Frame-Options'], path).toBe('SAMEORIGIN');
      expect(headers['Content-Security-Policy'], 'a strict CSP would break Studio, custom code and Stripe').toBeUndefined();
      expect(headers['Cross-Origin-Opener-Policy'], 'Google sign-in uses popups').toBeUndefined();
    }
  });

  // The Book button (public/book-button.js, Bookings plan 4, 2.6) opens the booking page in a frame on the owner's other
  // website. Only that page may be framed by another site; frame-ancestors wins over X-Frame-Options in every browser.
  it('lets any website frame the booking page, and only that page', () => {
    for (const path of ['/book', '/book.html']) {
      const headers = Object.fromEntries(headersFor(path).map(h => [h.key, h.value]));
      expect(headers['Content-Security-Policy'], path).toBe('frame-ancestors *');
    }
    for (const path of ['/books/x', '/booking', '/book/x', '/bookings', '/account']) {
      expect(headersFor(path).find(h => h.key === 'Content-Security-Policy'), path).toBeUndefined();
    }
  });

  // Private pages (bag, checkout, tracking, wishlist, account, admin) are served as the app shell, whose HTML says
  // "index, follow" until the app runs; the header keeps them out of search results without JavaScript (audit 2026-10-21).
  const privatePaths = ['/spa', '/404', '/cart', '/checkout', '/track', '/wishlist', '/account', '/account/orders', '/admin', '/admin/x'];
  it('keeps the bare app shell and private pages out of search results, and lets search engines list the shop', () => {
    for (const path of privatePaths) expect(headersFor(path).find(h => h.key === 'X-Robots-Tag')?.value, path).toBe('noindex');
    for (const path of [...samples, '/accounts', '/administrator', '/page/account', '/books/checkout', '/trackers'].filter(p => !privatePaths.includes(p))) {
      expect(headersFor(path).find(h => h.key === 'X-Robots-Tag'), path).toBeUndefined();
    }
  });
});

describe('deploy workflows agree', () => {
  it('waits for the backend deploy on exactly the paths deploy-firebase.yml watches', () => {
    const firebaseYml = read('.github/workflows/deploy-firebase.yml');
    const paths = firebaseYml.slice(firebaseYml.indexOf('paths:'), firebaseYml.indexOf('workflow_dispatch:'))
      .split('\n').map(line => line.match(/^\s+-\s+"?([^"]+?)"?\s*$/)?.[1]).filter(Boolean) as string[];
    const toRegex = (p: string) => p.replace(/\./g, '\\.').replace(/\/\*\*\/\*/, '/.*').replace(/\/\*\*$/, '/.*');
    const pagesYml = read('.github/workflows/deploy-pages.yml');
    const watched = pagesYml.match(/WATCHED='\^\(([^']+)\)\$'/)?.[1];
    expect(watched?.split('|').sort()).toEqual(paths.filter(p => !p.startsWith('!')).map(toRegex).sort());
    // Files deploy-firebase.yml leaves out with `!` must be skipped by the storefront's wait too.
    const ignored = pagesYml.match(/IGNORED='\^\(([^']+)\)\$'/)?.[1];
    expect(ignored?.split('|').sort()).toEqual(paths.filter(p => p.startsWith('!')).map(p => toRegex(p.slice(1))).sort());
  });

  it('pins one firebase-tools version in every workflow that runs it', () => {
    const versions = ['deploy-firebase.yml', 'deploy-pages.yml', 'ci.yml'].map(file => read(`.github/workflows/${file}`).match(/FIREBASE_TOOLS_VERSION: (\S+)/)?.[1]);
    expect(versions[0]).toMatch(/^\d+\.\d+\.\d+$/);
    expect(new Set(versions).size).toBe(1);
  });

  it('never publishes to GitHub Pages (the old-address forwarding was retired)', () => {
    const storefront = read('.github/workflows/deploy-pages.yml');
    expect(storefront).not.toMatch(/upload-pages-artifact|deploy-pages@|github-pages/);
  });

  it('never deploys Hosting from the backend workflow, nor the backend from the storefront one', () => {
    expect(read('.github/workflows/deploy-firebase.yml')).not.toMatch(/--only[^\n]*hosting/);
    for (const line of read('.github/workflows/deploy-pages.yml').split('\n').filter(l => l.includes('--only'))) {
      expect(line).toMatch(/--only hosting\b/);
    }
  });

  it('never cancels runs on main, and the storefront deploy skips superseded commits instead', () => {
    for (const file of ['ci.yml', 'deploy-pages.yml', 'deploy-firebase.yml']) {
      expect(read(`.github/workflows/${file}`)).not.toMatch(/cancel-in-progress: (true|\$\{\{ github\.event_name != )/);
    }
    const storefront = read('.github/workflows/deploy-pages.yml');
    expect(storefront).toMatch(/superseded: \$\{\{ steps\.newest\.outputs\.superseded \}\}/);
  });

  it('builds while the backend deploys, but publishes only after firebase-first succeeded', () => {
    const storefront = read('.github/workflows/deploy-pages.yml');
    const job = (name: string) => storefront.slice(storefront.indexOf(`  ${name}:`)).split(/\n  [a-z-]+:\n/)[0];
    expect(job('build-hosting')).toMatch(/needs: newest\n/);
    expect(job('deploy-hosting')).toMatch(/needs: \[build-hosting, firebase-first\]/);
    expect(job('deploy-hosting')).toMatch(/needs\.firebase-first\.result == 'success'/);
    expect(job('deploy-hosting')).not.toMatch(/actions\/cache/);
  });
});
