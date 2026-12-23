// Drawing the pages whose words come from the shop's server: /book, /book/<service>, /events, /classes, /support, /membership, /rentals, /sets
// (src/shared/sectionPages.ts). The drawing browser opens the app on this computer, where the app asks a server on this
// computer, so those requests are passed on to the shop's real server as if asked from the shop's own address. Only the
// questions that read what is on are passed on; anything that would book, count or sell is refused.
import { createRequire } from 'node:module';
const { SECTION_PAGES } = createRequire(import.meta.url)('../functions/shared/sectionPages.js');

/** What each page asks the server when it opens (functions/index.js validateDiscountCode), and nothing else. */
export const SECTION_READS = Object.freeze({
  bookingInfo: true, eventsInfo: true, classTimetable: true, givingInfo: true, membershipInfo: true, rentalsInfo: true, automaticDiscounts: true,
  // A shop with one service opens on its times.
  bookingTimes: false, bookingNextAvailable: false, bookingNextAvailableBatch: false,
});
const LOCAL_SERVER = /^http:\/\/127\.0\.0\.1:5001\/[^/]+\/[^/]+\/([\w-]+)(\?.*)?$/;

/** A page with one address (/book, /events…) or a service's own (/book/<slug>): both ask the server what is on. */
export const isSectionRoute = route => Object.hasOwn(SECTION_PAGES, route.slice(1)) || /^\/book\/[^/]+$/.test(route);

/** The real address and question for one of the page's requests, or null when it must not be passed on. */
export function sectionRequest(url, body, profile) {
  const [, name, query = ''] = LOCAL_SERVER.exec(url) || [];
  if (name !== 'validateDiscountCode') return null;
  let action;
  try { action = JSON.parse(body || '')?.action; } catch { return null; }
  if (!Object.hasOwn(SECTION_READS, action)) return null;
  return { url: `https://${profile.functionsRegion}-${profile.firebase.projectId}.cloudfunctions.net/${name}${query}`, action, main: SECTION_READS[action] };
}

/** Passes the page's reads on to the shop's server. The answer says how it went: `{ filled, problem }`. */
export async function answerSection(context, { profile, siteUrl }) {
  const state = { filled: false, problem: '' };
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  await context.route(LOCAL_SERVER, async route => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const wanted = sectionRequest(request.url(), request.postData(), profile);
    if (!wanted) return route.abort();
    try {
      const response = await fetch(wanted.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: new URL(siteUrl).origin },
        body: request.postData(),
        signal: AbortSignal.timeout(20000),
      });
      const text = await response.text();
      if (wanted.main) {
        const answer = response.ok ? JSON.parse(text) : null;
        if (answer?.on === true || answer?.discounts?.some?.(offer => offer.type === 'set')) state.filled = true;
        else state.problem = answer ? "it isn't switched on" : `the shop's server answered ${response.status}`;
      }
      return await route.fulfill({ status: response.status, headers: { ...cors, 'content-type': 'application/json' }, body: text });
    } catch (error) {
      if (wanted.main) state.problem = `the shop's server couldn't be asked (${error?.message || error})`;
      return route.abort();
    }
  });
  return state;
}

/** True once the page shows what the server answered: no spinner and no "couldn't load" notice left. */
export async function sectionReady(page, state, timeout = 30000) {
  const until = Date.now() + timeout;
  while (!state.filled && !state.problem && Date.now() < until) await page.waitForTimeout(100);
  if (!state.filled) return false;
  return page.waitForFunction(() => {
    const main = document.querySelector('[data-fm-store] main');
    return !!main?.querySelector('h1') && !main.querySelector('.animate-spin, [data-tone="danger"], [data-service-gone]');
  }, undefined, { timeout }).then(() => true, () => false);
}
