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

const reply = (status, body) => ({ status, ok: status < 300, json: async () => structuredClone(body) });

/**
 * Meta's ads calls behind one `fetch`, for the real client (services/social/networks.js). `made` keeps everything by id;
 * `loseAnswer` names an edge whose next answer is lost after the thing was made; `refuse` an edge that answers no.
 */
export function fakeMetaAds() {
  const world = {
    made: new Map(), requests: [], loseAnswer: null, refuse: null, products: ["Mug", "Mug_big"], review: "ACTIVE", days: [],
    accounts: [{ id: "act_1", name: "Old", account_status: 2, currency: "CAD", timezone_name: "America/Halifax" }, { id: "act_7", name: "Moth Press", account_status: 1, currency: "CAD", timezone_name: "America/Halifax", funding_source: "55" }],
  };
  let next = 500;
  const list = (rows) => reply(200, { data: rows });
  world.of = (kind) => [...world.made.values()].filter((m) => m.kind === kind);
  world.fetch = async (address, { method = "GET", body = "" } = {}) => {
    const url = new URL(address);
    const path = url.pathname.replace(/^\/v\d+\.\d+/, "");
    const given = Object.fromEntries(method === "GET" ? url.searchParams : new URLSearchParams(body));
    const values = Object.fromEntries(Object.entries(given).filter(([k]) => k !== "access_token").map(([k, v]) => { try { return [k, /^[[{]/.test(v) ? JSON.parse(v) : v]; } catch { return [k, v]; } }));
    const edge = path.split("/").pop();
    world.requests.push({ method, path, values });
    if (world.refuse?.edge === edge) return reply(400, { error: { code: world.refuse.code, message: "pretend refusal" } });
    if (method === "GET") {
      if (path === "/me/adaccounts") return list(world.accounts);
      if (edge === "products") return list(world.products.filter((id) => !values.filter || values.filter.retailer_id.is_any.includes(id)).slice(0, 1).map((id) => ({ id: `p-${id}` })));
      if (edge === "insights") return list(world.days);
      if (edge === "campaigns") return list(world.of("campaigns").filter((c) => c.name.includes(values.filtering[0].value)));
      if (edge === "ads" && values.fields === "effective_status") return list(world.of("ads").map(() => ({ effective_status: world.review })));
      if (["product_sets", "adsets", "ads"].includes(edge)) return list(world.of(edge));
      return reply(200, world.made.get(edge) ?? {});
    }
    if (edge === "external_event_sources") return reply(200, { success: true });
    if (world.made.has(edge)) { Object.assign(world.made.get(edge), values); return reply(200, { success: true }); }
    const id = String(next += 1);
    world.made.set(id, { kind: edge, ...values, id });
    if (world.loseAnswer === edge) { world.loseAnswer = null; throw new Error("the answer was lost"); }
    return reply(200, { id });
  };
  return world;
}

/** Pinterest's ads calls behind one `fetch`. As the real one, a refused write answers 200 with the reason beside it. */
export function fakePinterestAds() {
  const world = {
    made: new Map(), requests: [], loseAnswer: null, refuse: null, counted: 1, review: "APPROVED", days: [], cards: [{ status: "VALID" }],
    accounts: [{ id: "700", name: "Moth Press", currency: "CAD", time_zone: "America/Halifax", permissions: ["OWNER"] }],
  };
  let next = 900;
  world.of = (kind) => [...world.made.values()].filter((m) => m.kind === kind);
  world.fetch = async (address, { method = "GET", body } = {}) => {
    const url = new URL(address);
    const path = url.pathname.replace(/^\/v5/, "");
    const edge = path.split("/").pop();
    const json = body ? JSON.parse(body) : null;
    world.requests.push({ method, path, query: Object.fromEntries(url.searchParams), json });
    if (world.refuse?.edge === edge && world.refuse.status) return reply(world.refuse.status, { code: 29, message: "pretend refusal" });
    if (method === "GET") {
      if (path === "/ad_accounts") return reply(200, { items: world.accounts });
      if (edge === "billing_profiles") return reply(200, { items: world.cards });
      if (edge === "product_counts") return reply(200, { catalog_type: "RETAIL", total: world.counted });
      if (edge === "analytics") return reply(200, world.days);
      if (edge === "ads") return reply(200, { items: [{ id: "1", review_status: world.review }] });
      if (world.made.has(edge)) return reply(200, world.made.get(edge));
      return reply(200, { items: world.of(edge) });
    }
    const make = (kind, values) => { const id = String(next += 1); world.made.set(id, { kind, ...values, id }); return world.made.get(id); };
    if (world.refuse?.edge === edge) return reply(200, { items: [{ exceptions: [{ code: 1, message: "pretend refusal" }] }] });
    let answer;
    if (method === "PATCH") answer = { items: json.map((j) => ({ data: Object.assign(world.made.get(j.id), j) })) };
    else if (edge === "product_groups") answer = make(edge, json);
    else if (edge === "product_group_promotions") answer = { items: json.product_group_promotion.map((p) => ({ data: make(edge, { ad_group_id: json.ad_group_id, ...p }) })) };
    else answer = { items: json.map((j) => ({ data: make(edge, j) })) };
    if (world.loseAnswer === edge) { world.loseAnswer = null; throw new Error("the answer was lost"); }
    return reply(200, answer);
  };
  return world;
}
/** What the three below share: what was made, what was asked, one lost answer and one refusal by the end of its path. */
function pretend(more) {
  const world = { made: new Map(), requests: [], loseAnswer: null, refuse: null, ...more };
  let next = 100;
  world.of = (kind) => [...world.made.values()].filter((m) => m.kind === kind);
  world.make = (kind, values) => { const id = `${kind}-${next += 1}`; world.made.set(id, { ...values, kind, id }); return world.made.get(id); };
  /** Reads a request, answers a refusal, and loses an answer after the work is done. */
  world.serve = (base, answer, no) => {
    world.fetch = async (address, { method = "GET", body } = {}) => {
      const url = new URL(address);
      const path = url.pathname.replace(base, "").replace(/\/$/, "");
      const edge = path.split("/").filter((p) => !["create", "get"].includes(p)).pop();
      const asked = { method, path, edge, query: Object.fromEntries(url.searchParams), json: body ? JSON.parse(body) : null };
      world.requests.push(asked);
      if (world.refuse?.edge === edge && (!world.refuse.method || world.refuse.method === method)) return no(world.refuse);
      const said = answer(asked);
      if (world.loseAnswer === edge && method !== "GET") { world.loseAnswer = null; throw new Error("the answer was lost"); }
      return reply(200, said);
    };
    return world;
  };
  return world;
}

export function fakeRedditAds() {
  const world = pretend({
    accounts: [{ id: "a2_moth", name: "Moth Press", currency: "CAD", time_zone_id: "America/Halifax", admin_approval: "APPROVED" }],
    profiles: [{ id: "t2_moth", name: "mothpress" }], pixels: [{ id: "a2_moth", name: "Moth Press" }], cards: [{ id: "f1", is_servable: true }], products: [{ id: "p1" }], review: "ACTIVE", days: [],
  });
  const kinds = ["product_sets", "campaigns", "ad_groups", "ads"];
  return world.serve("/api/v3", ({ method, path, edge, json }) => {
    const data = json?.data;
    if (path.startsWith("/businesses/")) return { data: world.accounts };
    if (edge === "profiles") return { data: world.profiles };
    if (edge === "pixels") return { data: world.pixels };
    if (edge === "funding_instruments") return { data: world.cards };
    if (edge === "products") return { data: world.products };
    if (edge === "reports") return { data: { metrics: world.days } };
    if (path.startsWith("/product_catalogs/") && method === "PATCH") { world.linked = data.event_sources; return { data: {} }; }
    if (method === "PATCH") return { data: Object.assign(world.made.get(edge), data) };
    if (method === "POST" && kinds.includes(edge)) return { data: world.make(edge, data) };
    if (world.made.has(edge)) return { data: world.made.get(edge) };
    return { data: world.of(edge).map((x) => (edge === "ads" ? { ...x, effective_status: world.review } : x)) };
  }, ({ status = 400 }) => reply(status, { error: { code: status, message: "pretend refusal" } }));
}

export function fakeSnapchatAds() {
  const world = pretend({
    accounts: [{ id: "acc", name: "Moth Press", status: "ACTIVE", currency: "CAD", timezone: "America/Halifax", funding_source_ids: ["card"] }],
    cards: [{ id: "card", status: "ACTIVE" }], pixels: [{ id: "pixel-1", status: "ACTIVE" }], shared: [{ source: { resource_type: "public_profiles", resource_id: "profile" } }], sharing: 200,
    products: [{ id: "p1" }], review: "APPROVED", days: [], catalog: { id: "cat", organization_id: "org", name: "Moth Press", vertical: "COMMERCE", event_sources: [{ id: "old", type: "PIXEL" }] },
  });
  /** Its lists: { campaigns: [{ sub_request_status, campaign: {…} }] }. */
  const listed = (list, items) => ({ request_status: "SUCCESS", [list]: items.map((x) => ({ sub_request_status: "SUCCESS", [list.replace(/s$/, "")]: x })) });
  return world.serve("/v1", ({ method, path, edge, json }) => {
    if (edge === "sharing_policies") return { request_status: world.sharing === 200 ? "SUCCESS" : "ERROR", sharing_policies: world.shared };
    if (edge === "adaccounts") return listed(edge, world.accounts);
    if (edge === "fundingsources") return listed(edge, world.cards);
    if (edge === "pixels") return listed(edge, world.pixels);
    if (edge === "products") return listed(edge, world.products);
    if (edge === "stats") return { request_status: "SUCCESS", timeseries_stats: [{ sub_request_status: "SUCCESS", timeseries_stat: { id: "x", timeseries: world.days } }] };
    if (path === "/catalogs/cat") return listed("catalogs", [world.catalog]);
    if (edge === "catalogs") { Object.assign(world.catalog, json.catalogs[0]); return listed(edge, [world.catalog]); }
    if (method === "POST") return listed(edge, json[edge].map((v) => world.make(edge, { created_at: "x", delivery_status: ["VALID"], ...v })));
    if (method === "PUT") return listed(edge, json[edge].map((v) => { const was = world.made.get(v.id); world.made.set(v.id, { ...v, kind: was.kind }); return v; }));
    if (world.made.has(edge)) { const { kind, ...one } = world.made.get(edge); return listed(kind, [one]); }
    return listed(edge, world.of(edge).map((x) => (edge === "ads" ? { ...x, review_status: world.review } : x)));
  }, ({ status = 400 }) => reply(status, { request_status: "ERROR", debug_message: "pretend refusal" }));
}

export function fakeTikTokAds() {
  const world = pretend({
    accounts: [{ advertiser_id: "9", name: "Someone else", currency: "USD", status: "STATUS_ENABLE", owner_bc_id: "2" }, { advertiser_id: "7", name: "Moth Press", currency: "CAD", display_timezone: "America/Halifax", status: "STATUS_ENABLE", owner_bc_id: "1" }],
    posters: { BC_AUTH_TT: [{ identity_id: "mothpress", available_status: "AVAILABLE" }], TT_USER: [] }, pixels: [{ pixel_code: "CODE123" }], linked: [], songs: [{ music_id: "song" }], regions: ["CA", "US"],
    products: ["mug", "shirt_s", "shirt_m"].map((sku_id) => ({ sku_id, product_id: `tt-${sku_id}`, ad_creation_eligible: "AVAILABLE" })), review: "AD_STATUS_DELIVERY_OK", days: [],
  });
  const idOf = { campaign: "campaign_id", adgroup: "adgroup_id", ad: "smart_plus_ad_id" };
  const yes = (data = {}) => ({ code: 0, message: "OK", data });
  return world.serve("/open_api/v1.3", ({ method, path, edge, query, json }) => {
    if (path === "/oauth2/advertiser/get") return yes({ list: world.accounts.map(({ advertiser_id }) => ({ advertiser_id })) });
    if (path === "/advertiser/info") return yes({ list: world.accounts });
    if (edge === "identity") return yes({ identity_list: world.posters[query.identity_type] });
    if (edge === "overview") return yes({ approved: world.products.length });
    if (edge === "product") { const skus = JSON.parse(query.sku_ids); return yes({ list: world.products.filter((p) => skus.includes(p.sku_id)) }); }
    if (path === "/pixel/list") return yes({ pixels: world.pixels.filter((p) => p.pixel_code === query.code) });
    if (edge === "eventsource_bind") return yes({ event_sources: world.linked });
    if (edge === "bind") { world.linked.push({ pixel_code: json.pixel_code }); return yes(); }
    if (edge === "region") return yes({ region_info: world.regions.map((c) => ({ level: "COUNTRY", region_code: c, location_id: `loc-${c}` })) });
    if (edge === "music") return yes({ musics: world.songs });
    if (edge === "recommend") return yes({ recommend_assets: [{ asset_ids: ["1"], asset_content: "Learn more" }, { asset_ids: ["2"], asset_content: "Shop now" }] });
    if (edge === "portfolio") return yes({ creative_portfolio_id: world.make("portfolio", json).id });
    if (edge === "integrated") return yes({ list: world.days.filter((d) => d.dimensions.stat_time_day.slice(0, 10) >= query.start_date && d.dimensions.stat_time_day.slice(0, 10) <= query.end_date) });
    if (path.endsWith("/status/update")) { for (const id of json.campaign_ids) world.made.get(id).operation_status = json.operation_status; return yes(); }
    if (path.endsWith("/update")) return yes(Object.assign(world.made.get(json.adgroup_id), json));
    if (method === "POST") return yes({ [idOf[edge]]: world.make(edge, json).id });
    return yes({ list: world.of(edge).map((x) => ({ ...x, [idOf[edge]]: x.id, ...(edge === "ad" ? { secondary_status: world.review } : {}) })) });
  }, ({ status, code = 40002 }) => reply(status ?? 200, { code, message: "pretend refusal" }));
}

/** The social service as a driver sees it: a connected shop, the real client, a pretend company. */
export const fakeSocialFor = (client, conn, { error = null } = {}) => ({
  offered: () => true,
  withTokens: async (row, network, job) => { if (error) throw error; return job({ accessToken: "tok" }, client, conn); },
});
