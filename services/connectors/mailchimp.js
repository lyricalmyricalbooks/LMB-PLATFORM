// Mailchimp, for a shop's own account (Marketing API, docs read 28 December 2026, https://mailchimp.com/developer/marketing/).
// Only these calls are used, on the account's own server (https://<server>.api.mailchimp.com/3.0):
//
//   GET   /?fields=account_name                        the account's name, and whether the details work
//   GET   /lists?count&fields                          the audiences (Mailchimp needs a postal address to make one, so
//                                                      an account with none is asked to make it there)
//   PUT   /lists/<list>/members/<hash>                 add someone: `status_if_new`, so a person who left stays gone; tags
//   PATCH /lists/<list>/members/<hash>                 { status: "unsubscribed" }
//   GET   /lists/<list>/members?status=unsubscribed&since_last_changed    who left since we last looked
//   POST  /lists/<list>/members/<hash>/tags            what a reader bought
//
// A pasted code ends in its server ("…-us21"). The sign-in's lasting pass doesn't, so the server is asked once
// (serverOf) and kept with it. Mailchimp's passes don't run out. An account takes 10 calls at once; ours go one by one.
import { createHash } from "node:crypto";
import { ConnectorError, callJson } from "./errors.js";

export const MAILCHIMP_LOGIN = "https://login.mailchimp.com";
const HOST = "api.mailchimp.com";
const SERVER = /^[a-z]{2,4}[0-9]{1,3}$/;
export const NEWSLETTER_TAG = "Shop newsletter";
const PAGE = 1000;

/** Mailchimp's own id for a person: the MD5 of their lower-case address. */
export const memberHash = (email) => createHash("md5").update(String(email ?? "").trim().toLowerCase()).digest("hex");

const words = (status, body) => {
  if (status === 401) return "Mailchimp stopped letting your shop in. Connect it again.";
  if (status === 403) return "Your Mailchimp sign-in isn't allowed to change this audience. Connect again as the account's owner or an admin.";
  if (status === 404) return "Mailchimp couldn't find that audience. Pick it again.";
  if (status === 429) return "Mailchimp asked us to slow down. We'll try again shortly.";
  if (!status || status >= 500) return "Mailchimp isn't answering right now. We'll try again shortly.";
  const said = typeof body?.detail === "string" ? body.detail : typeof body?.title === "string" ? body.title : "";
  return said ? `Mailchimp said: ${said.slice(0, 200)}` : "Mailchimp couldn't take that.";
};

/** Which server a signed-in account lives on, or null. */
export async function serverOf(token, fetch) {
  const answer = await callJson({ fetch, url: `${MAILCHIMP_LOGIN}/oauth2/metadata`, headers: { Authorization: `OAuth ${token}` }, words });
  return SERVER.test(String(answer?.dc ?? "")) ? answer.dc : null;
}

/** `details` holds the pasted `key`, or the sign-in's `token` and its `server`. */
export function createMailchimp({ details, fetch }) {
  const pass = details.token ?? details.key;
  const server = details.server ?? String(details.key ?? "").split("-").at(-1);
  if (!SERVER.test(server)) throw new ConnectorError("stop", words(401));
  const call = (method, path, body, empty) => callJson({
    fetch, url: `https://${server}.${HOST}/3.0${path}`, method, body, words, empty,
    headers: { Authorization: `Bearer ${pass}`, ...(body ? { "Content-Type": "application/json" } : {}) },
  });
  const person = (listId, hash) => `/lists/${encodeURIComponent(listId)}/members/${hash}`;

  return {
    perRun: 300,
    async account() {
      const answer = await call("GET", "/?fields=account_name");
      return typeof answer?.account_name === "string" ? answer.account_name.slice(0, 100) : "";
    },
    async lists() {
      const answer = await call("GET", "/lists?count=500&fields=lists.id,lists.name");
      return (answer?.lists ?? []).map((row) => ({ id: String(row.id), name: String(row.name ?? "").slice(0, 100) || "Untitled audience" }));
    },
    async makeList() {
      throw new ConnectorError("refused", "Your Mailchimp account has no audience yet. Make one in Mailchimp, then connect again.");
    },
    async add(listId, { email }) {
      const hash = memberHash(email);
      const answer = await call("PUT", person(listId, hash), { email_address: email, status_if_new: "subscribed", tags: [NEWSLETTER_TAG] });
      return { id: hash, left: ["unsubscribed", "cleaned", "archived"].includes(answer?.status) };
    },
    async leave(listId, hash) {
      await call("PATCH", person(listId, hash), { status: "unsubscribed" }, [404]);
    },
    async goneSince(listId, since) {
      const out = [];
      for (let offset = 0; offset < 50 * PAGE;) {
        const answer = await call("GET", `/lists/${encodeURIComponent(listId)}/members?${new URLSearchParams({ status: "unsubscribed", since_last_changed: since, count: String(PAGE), offset: String(offset), fields: "members.email_address,total_items" })}`);
        const rows = answer?.members ?? [];
        out.push(...rows.map((row) => String(row.email_address ?? "").trim().toLowerCase()).filter(Boolean));
        offset += rows.length;
        if (!rows.length || offset >= Number(answer?.total_items ?? 0)) break;
      }
      return out;
    },
    /** Tags to send to: every buyer, and the buyers of one thing. Adding a tag twice is fine. */
    async bought(hash, order, listId) {
      const titles = [...new Set((order.items ?? []).map((i) => String(i.title ?? "").trim().slice(0, 90)).filter(Boolean))].slice(0, 10);
      await call("POST", `${person(listId, hash)}/tags`, { tags: ["Customer", ...titles.map((title) => `Bought: ${title}`)].map((name) => ({ name, status: "active" })) });
    },
  };
}

export const mailchimpKey = (value) => (/^[0-9a-f]{32}-[a-z]{2,4}[0-9]{1,3}$/.test(value) ? "" : "That isn't a Mailchimp code. It's long and ends in something like -us21.");
