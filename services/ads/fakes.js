// In-memory stand-ins for the ads service's tests: a pretend place (a driver that remembers what it was asked) and a
// pretend Google Ads behind google/fakes.js. Nothing here reaches a company or spends money.
import { AdPlaceError } from "./ads.js";

/** A pretend place. `answer` changes what ready() says; `failOn` names calls that throw until cleared. */
export function fakePlace(place, { audiences = ["new", "back"], takesWords = true, maxProducts = 20 } = {}) {
  const world = { live: new Map(), calls: [], failOn: {}, answer: { state: "ready", currency: "CAD", timeZone: "America/Halifax", accountName: "Moth Press" }, days: {}, state: null };
  let made = 0;
  const run = (name, ...args) => {
    world.calls.push([name, ...args]);
    const failure = world.failOn[name];
    if (failure) throw failure instanceof Error ? failure : new AdPlaceError(place, failure.status ?? 503, "pretend refusal", failure);
  };
  return {
    world, place, audiences, takesWords, maxProducts, minDaily: () => 5,
    async ready() { run("ready"); return { ...world.answer }; },
    async start(row, ad, { have, keep }) {
      run("start", ad.adId, ad.total);
      if (have.campaign) return;
      made += 1;
      world.live.set(`c${made}`, { on: false, total: ad.total, end: ad.end });
      await keep({ campaign: `c${made}` });
      if (world.failOn.half) { const f = world.failOn.half; delete world.failOn.half; throw new AdPlaceError(place, 422, "half-made", f); }
    },
    async setRunning(row, ad, on) { run(on ? "on" : "off", ad.remote.campaign); world.live.get(ad.remote.campaign).on = on; },
    async change(row, ad, { end, total }) { run("change", ad.remote.campaign, end, total); Object.assign(world.live.get(ad.remote.campaign), { end, total }); },
    async figures(row, ad) { run("figures", ad.remote.campaign); return { days: structuredClone(world.days), state: world.state }; },
  };
}

/** Google Ads behind the pretend Google (google/fakes.js `world.ads`): keeps what a mutate made, all of it or none. */
export function fakeGoogleAds({ customer = {}, card = true } = {}) {
  const made = new Map(); // resource name -> { kind, ...fields }
  const world = { made, card, customer: { id: "1234567890", descriptiveName: "Moth Press", currencyCode: "CAD", timeZone: "America/Halifax", status: "ENABLED", manager: false, ...customer }, days: [], approval: "APPROVED", review: "REVIEWED", loseAnswer: false, requests: [] };
  let next = 100;
  const campaigns = () => [...made.entries()].filter(([, v]) => v.kind === "campaign");
  return Object.assign(world, {
    search(customerId, query) {
      if (/FROM customer /.test(query)) return [{ customer: { ...world.customer } }];
      if (/FROM billing_setup/.test(query)) return world.card ? [{ billingSetup: { status: "APPROVED" } }] : [];
      if (/LIKE/.test(query)) {
        const tail = /'%(.+?)'/.exec(query)[1];
        return campaigns().filter(([, c]) => c.name.endsWith(tail)).map(([resourceName, c]) => ({ campaign: { resourceName, campaignBudget: c.campaignBudget } }));
      }
      const id = /campaign\.id = (\d+)/.exec(query)[1];
      const [, found] = campaigns().find(([name]) => name.endsWith(`/${id}`)) ?? [];
      if (/FROM ad_group_ad/.test(query)) return [{ adGroupAd: { policySummary: { approvalStatus: world.approval, reviewStatus: world.review } } }];
      if (/segments\.date/.test(query)) return structuredClone(world.days);
      return found ? [{ campaign: { id, status: found.status } }] : [];
    },
    mutate(customerId, operations) {
      world.requests.push(structuredClone(operations));
      const real = new Map();
      const swap = (value) => (typeof value === "string" ? real.get(value) ?? value : value && typeof value === "object" ? (Array.isArray(value) ? value.map(swap) : Object.fromEntries(Object.entries(value).map(([k, v]) => [k, swap(v)]))) : value);
      const answers = operations.map((operation) => {
        const [key, { create, update }] = Object.entries(operation)[0];
        const kind = key.replace(/Operation$/, "");
        if (update) { Object.assign(made.get(update.resourceName), update); return { [`${kind}Result`]: { resourceName: update.resourceName } }; }
        next += 1;
        const resourceName = `customers/${customerId}/${kind}s/${next}`;
        if (create.resourceName) real.set(create.resourceName, resourceName);
        made.set(resourceName, { kind, ...swap(create), resourceName });
        return { [`${kind}Result`]: { resourceName } };
      });
      if (world.loseAnswer) { world.loseAnswer = false; throw Object.assign(new Error("the answer was lost"), { status: 503 }); }
      return answers.map((r) => Object.values(r)[0].resourceName);
    },
  });
}
