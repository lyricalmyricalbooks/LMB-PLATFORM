// Klaviyo API client (WordPress parity Phase 4): subscriber profile upsert, list membership, and Placed Order events.
// Gated behind KLAVIYO_CLIENT_ID / KLAVIYO_CLIENT_SECRET.

const API_BASE = "https://a.klaviyo.com/api";
const REVISION = "2024-10-15";

export function createKlaviyoClient({ fetch = globalThis.fetch } = {}) {
  async function request(token, path, { method = "GET", body } = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        revision: REVISION,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Klaviyo ${method} ${path} failed (${res.status}): ${text.slice(0, 160)}`);
    }
    if (res.status === 204) return null;
    return res.json().catch(() => null);
  }

  return {
    listLists: (token) => request(token, "/lists"),
    subscribeEmail: (token, listId, email) =>
      request(token, "/profile-subscription-bulk-create-jobs", {
        method: "POST",
        body: {
          data: {
            type: "profile-subscription-bulk-create-job",
            attributes: {
              profiles: {
                data: [{ type: "profile", attributes: { email, subscriptions: { email: { marketing: { consent: "SUBSCRIBED" } } } } }],
              },
            },
            relationships: { list: { data: { type: "list", id: listId } } },
          },
        },
      }),
    unsubscribeEmail: (token, listId, email) =>
      request(token, "/profile-subscription-bulk-delete-jobs", {
        method: "POST",
        body: {
          data: {
            type: "profile-subscription-bulk-delete-job",
            attributes: {
              profiles: { data: [{ type: "profile", attributes: { email } }] },
            },
            relationships: { list: { data: { type: "list", id: listId } } },
          },
        },
      }),
    trackOrderEvent: (token, { email, orderId, total, currency, items = [] }) =>
      request(token, "/events", {
        method: "POST",
        body: {
          data: {
            type: "event",
            attributes: {
              properties: { orderId, currency, items },
              value: Number(total) || 0,
              metric: { data: { type: "metric", attributes: { name: "Placed Order" } } },
              profile: { data: { type: "profile", attributes: { email } } },
            },
          },
        },
      }),
  };
}
