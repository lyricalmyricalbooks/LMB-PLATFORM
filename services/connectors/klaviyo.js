// Klaviyo, for a shop's own account (docs read 23 December 2026, https://developers.klaviyo.com/en/reference, revision
// 2026-10-15). Only these calls are used:
//
//   GET  /accounts                                   the account's name, and whether the details work
//   GET  /lists, POST /lists                         the lists, ten a page; one is made when there is none
//   POST /profile-import                             add or update a person, and read what they said to Klaviyo before
//   POST /profile-subscription-bulk-create-jobs      join the list
//   GET  /profiles/<id>, POST /profile-subscription-bulk-delete-jobs    unsubscribe
//   GET  /profiles?filter=...suppression.timestamp   who left since we last looked
//   POST /events                                     "Placed Order"
//
// Joining a list lifts an earlier unsubscribe, so someone who left in Klaviyo is read first and never joined again.
import { KLAVIYO_SCHEME, ConnectorError, callJson } from "./errors.js";

export const KLAVIYO = "https://a.klaviyo.com/api";
export const KLAVIYO_REVISION = "2026-10-15";
/** All Klaviyo is asked to allow; the shop's page opens Klaviyo's form with these already ticked (apps/catalog.ts). */
export const KLAVIYO_PERMISSIONS = Object.freeze(["accounts:read", "lists:read", "lists:write", "profiles:read", "profiles:write", "subscriptions:write", "events:write"]);
const JSON_API = "application/vnd.api+json";
/** Left by choice. A bounced address isn't a "please stop", so it doesn't unsubscribe anyone in the shop. */
const LEFT = new Set(["UNSUBSCRIBE", "SPAM_COMPLAINT", "USER_SUPPRESSED"]);

const words = (status, body) => {
  if (status === 401 || status === 403) return "Klaviyo didn't accept the code. Make a new one in Klaviyo and connect again.";
  if (status === 429) return "Klaviyo asked us to slow down. We'll try again shortly.";
  if (!status || status >= 500) return "Klaviyo isn't answering right now. We'll try again shortly.";
  const said = body?.errors?.[0]?.detail;
  return typeof said === "string" ? `Klaviyo said: ${said.slice(0, 200)}` : "Klaviyo couldn't take that.";
};
const marketing = (profile) => profile?.attributes?.subscriptions?.email?.marketing ?? {};
const leftBefore = (profile) => marketing(profile).consent === "UNSUBSCRIBED" || (marketing(profile).suppression ?? []).length > 0;

const signedOut = (status, body) => (status === 401 || status === 403 ? "Klaviyo stopped letting your shop in. Connect it again." : words(status, body));

/** `details` holds the pasted `key`, or the sign-in's `refresh` word, which `signIns` turns into a pass. */
export function createKlaviyo({ details, fetch, signIns }) {
  const call = async (method, path, body, empty) => callJson({
    fetch, url: path.startsWith("https://") ? path : `${KLAVIYO}${path}`, method, body, words: details.refresh ? signedOut : words, empty,
    headers: { Authorization: details.refresh ? `Bearer ${await signIns.access("klaviyo", details.refresh)}` : `${KLAVIYO_SCHEME} ${details.key}`, Accept: JSON_API, revision: KLAVIYO_REVISION, ...(body ? { "Content-Type": JSON_API } : {}) },
  });

  /** Every row of a paged answer; a next page is only followed on Klaviyo's own address. */
  async function all(path, max = 50) {
    const rows = [];
    for (let next = path, page = 0; next && page < max; page += 1) {
      const answer = await call("GET", next);
      rows.push(...(answer?.data ?? []));
      const link = answer?.links?.next;
      next = typeof link === "string" && link.startsWith(`${KLAVIYO}/`) ? link : null;
    }
    return rows;
  }

  return {
    goodbye: async () => { if (details.refresh) await signIns.revoke("klaviyo", details.refresh); },
    perRun: 300,
    async account() {
      const answer = await call("GET", "/accounts");
      const name = answer?.data?.[0]?.attributes?.contact_information?.organization_name;
      return typeof name === "string" ? name.slice(0, 100) : "";
    },
    async lists() {
      return (await all("/lists")).map((row) => ({ id: String(row.id), name: String(row.attributes?.name ?? "").slice(0, 100) || "Untitled list" }));
    },
    async makeList(name) {
      const answer = await call("POST", "/lists", { data: { type: "list", attributes: { name } } });
      return { id: String(answer?.data?.id ?? ""), name };
    },

    /**
     * One reader joins the list. `past` marks someone who said yes before Klaviyo was connected: they join quietly, with
     * no welcome email. Answers { id, left } where left means they had unsubscribed in Klaviyo, so they were not joined.
     */
    async add(listId, { email, subscribedAt }, { past = false } = {}) {
      const answer = await call("POST", "/profile-import?additional-fields[profile]=subscriptions", { data: { type: "profile", attributes: { email } } });
      const profile = answer?.data;
      if (!profile?.id) throw new ConnectorError("later", words(0));
      if (leftBefore(profile)) return { id: profile.id, left: true };
      const consentedAt = past && Number.isFinite(Date.parse(subscribedAt ?? "")) ? new Date(subscribedAt).toISOString() : null;
      await call("POST", "/profile-subscription-bulk-create-jobs", {
        data: {
          type: "profile-subscription-bulk-create-job",
          attributes: {
            custom_source: "Shop newsletter", ...(consentedAt ? { historical_import: true } : {}),
            profiles: { data: [{ type: "profile", id: profile.id, attributes: { email, subscriptions: { email: { marketing: { consent: "SUBSCRIBED", ...(consentedAt ? { consented_at: consentedAt } : {}) } } } } }] },
          },
          relationships: { list: { data: { type: "list", id: listId } } },
        },
      });
      return { id: profile.id, left: false };
    },

    /** No list is named, so Klaviyo stops every marketing email to this person. */
    async leave(_listId, id) {
      const answer = await call("GET", `/profiles/${encodeURIComponent(id)}?fields[profile]=email`, undefined, [404]);
      const email = answer?.data?.attributes?.email;
      if (!email) return;
      await call("POST", "/profile-subscription-bulk-delete-jobs", {
        data: { type: "profile-subscription-bulk-delete-job", attributes: { profiles: { data: [{ type: "profile", id, attributes: { email, subscriptions: { email: { marketing: { consent: "UNSUBSCRIBED" } } } } }] } } },
      });
    },

    /** Addresses that left in Klaviyo since then: everywhere, or this one list. */
    async goneSince(listId, since) {
      const read = async (filter) => (await all(`/profiles?${new URLSearchParams({ filter, "additional-fields[profile]": "subscriptions", "page[size]": "100" })}`));
      const everywhere = (await read(`greater-or-equal(subscriptions.email.marketing.suppression.timestamp,${since})`))
        .filter((p) => (marketing(p).suppression ?? []).some((s) => LEFT.has(s.reason)));
      const here = (await read(`greater-or-equal(subscriptions.email.marketing.list_suppressions.timestamp,${since})`))
        .filter((p) => (marketing(p).list_suppressions ?? []).some((s) => s.list_id === listId && LEFT.has(s.reason)));
      return [...new Set([...everywhere, ...here].map((p) => String(p.attributes?.email ?? "").trim().toLowerCase()).filter(Boolean))];
    },

    /** The order's own number keeps Klaviyo from counting it twice. */
    async bought(profileId, order) {
      const items = (order.items ?? []).slice(0, 50).map((i) => ({ ProductID: i.productId, ProductName: i.title, SKU: i.sku, Quantity: i.quantity, ItemPrice: i.price }));
      await call("POST", "/events", {
        data: {
          type: "event",
          attributes: {
            unique_id: order.id, ...(order.createdAt ? { time: order.createdAt } : {}), value: Number(order.totals?.total) || 0, ...(order.currency ? { value_currency: order.currency.toUpperCase() } : {}),
            properties: { OrderId: order.orderNumber, ItemNames: items.map((i) => i.ProductName), Items: items },
            metric: { data: { type: "metric", attributes: { name: "Placed Order" } } },
            profile: { data: { type: "profile", id: profileId, attributes: {} } },
          },
        },
      });
    },
  };
}

export const klaviyoKey = (value) => (/^pk_[A-Za-z0-9_]{20,200}$/.test(value) ? "" : "That isn't a Klaviyo private code. It starts with pk_ and is long.");
