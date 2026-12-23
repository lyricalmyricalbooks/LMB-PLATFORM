// MailerLite, for a shop's own account (docs read 23 December 2026, https://developers.mailerlite.com/docs). Only these
// calls are used:
//
//   GET  /groups?limit, POST /groups                                 the groups; one is made when there is none
//   POST /subscribers { email, groups, status: "active" }            add someone (never `resubscribe`, so a person who
//                                                                    left MailerLite stays gone)
//   PUT  /subscribers/<id> { status: "unsubscribed" }                they left the shop's newsletter
//   GET  /subscribers?filter[status]=unsubscribed&sort=-unsubscribed_at    who left since we last looked
import { ConnectorError, callJson } from "./errors.js";

export const MAILERLITE = "https://connect.mailerlite.com/api";

const words = (status, body) => {
  if (status === 401 || status === 403) return "MailerLite didn't accept the token. Make a new token in MailerLite and connect again.";
  if (status === 429) return "MailerLite asked us to slow down. We'll try again shortly.";
  if (!status || status >= 500) return "MailerLite isn't answering right now. We'll try again shortly.";
  return typeof body?.message === "string" ? `MailerLite said: ${body.message.slice(0, 200)}` : "MailerLite couldn't take that.";
};
/** MailerLite writes times as "2026-12-23 01:45:00", in UTC. */
const timeOf = (value) => Date.parse(typeof value === "string" ? `${value.replace(" ", "T")}Z` : "");

export function createMailerLite({ details, fetch }) {
  const call = (method, path, body, empty) => callJson({
    fetch, url: `${MAILERLITE}${path}`, method, body, words, empty,
    headers: { Authorization: `Bearer ${details.key}`, ...(body ? { "Content-Type": "application/json" } : {}) },
  });
  return {
    // It takes 120 calls a minute.
    perRun: 200,
    pauseMs: 550,
    // MailerLite has no call that names the account.
    account: async () => "",
    async lists() {
      const answer = await call("GET", "/groups?limit=1000&sort=name");
      return (answer?.data ?? []).map((row) => ({ id: String(row.id), name: String(row.name ?? "").slice(0, 100) || "Untitled group" }));
    },
    async makeList(name) {
      const answer = await call("POST", "/groups", { name });
      return { id: String(answer?.data?.id ?? ""), name };
    },
    async add(groupId, { email }) {
      const answer = await call("POST", "/subscribers", { email, groups: [groupId], status: "active" });
      if (!answer?.data?.id) throw new ConnectorError("later", words(0));
      return { id: String(answer.data.id), left: ["unsubscribed", "junk", "bounced"].includes(answer.data.status) };
    },
    async leave(_groupId, id) {
      await call("PUT", `/subscribers/${encodeURIComponent(id)}`, { status: "unsubscribed" }, [404]);
    },
    async goneSince(_groupId, since) {
      const from = Date.parse(since);
      const out = [];
      for (let cursor = "", page = 0; page < 50; page += 1) {
        const answer = await call("GET", `/subscribers?${new URLSearchParams({ "filter[status]": "unsubscribed", sort: "-unsubscribed_at", limit: "100", ...(cursor ? { cursor } : {}) })}`);
        const rows = answer?.data ?? [];
        // Newest first: the first one from before we last looked ends it. One without a time is taken, never missed.
        const fresh = rows.filter((row) => !(timeOf(row.unsubscribed_at) < from));
        out.push(...fresh.map((row) => String(row.email ?? "").trim().toLowerCase()).filter(Boolean));
        cursor = answer?.meta?.next_cursor ?? "";
        if (!cursor || fresh.length < rows.length) break;
      }
      return out;
    },
  };
}

export const mailerLiteKey = (value) => (/^[A-Za-z0-9._-]{40,4000}$/.test(value) ? "" : "That isn't a MailerLite token. It's very long; copy all of it.");
