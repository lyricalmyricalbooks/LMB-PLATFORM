// Is the platform's mailbox ready to send? Asked of the internet's address book and of Google, and nothing is sent:
//
//   1. The domain's lines: its mail goes to Google (MX), Google may send for it (SPF), Google signs it (DKIM), and what
//      others should do with a fake (DMARC). Read from public DNS.
//   2. The mail account's number, for Google Admin: Google makes an identity token for the account, and the number is in
//      it (`sub`). POST iamcredentials …:generateIdToken { audience, includeEmail }. "Service Account Token Creator",
//      which server/deploy.js already gives, covers it.
//   3. The permission: the same token swap every send begins with (gmail.js delegatedMailToken). Google says
//      unauthorized_client while the account isn't allowed in Google Admin, and invalid_grant when there is no such mailbox.
//   4. Whether Gmail itself is on for Colophon's Google Cloud project, which Google says only when Gmail is asked something.
//      It is asked for the mailbox's profile, which the send-only permission can't read: "you may not" means Gmail is on.
import { GMAIL_SEND_SCOPE, delegatedMailToken, jsonOf } from "./gmail.js";

const PROFILE_URL = "https://gmail.googleapis.com/gmail/v1/users/me/profile";

const ID_TOKEN_URL = (account) => `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(account)}:generateIdToken`;
const NONE = new Set(["ENOTFOUND", "ENODATA", "NXDOMAIN"]);
export const SPF_LINE = "v=spf1 include:_spf.google.com ~all";
export const DMARC_LINE = (address) => `v=DMARC1; p=none; rua=mailto:${address}`;

/** One lookup: { found: [...] } or { unread: true } when the address book itself didn't answer. */
async function look(ask) {
  try { return { found: await ask() }; } catch (error) { return NONE.has(error?.code) ? { found: [] } : { unread: true }; }
}

/** The domain's four lines: { id, state: "good" | "missing" | "unread", type, name, value? }. `value` is what to add. */
export async function domainLines({ domain, resolver, reports }) {
  const txt = (name) => look(async () => (await resolver.resolveTxt(name)).map((parts) => parts.join("")));
  const [mx, root, dkim, dmarc] = await Promise.all([look(() => resolver.resolveMx(domain)), txt(domain), txt(`google._domainkey.${domain}`), txt(`_dmarc.${domain}`)]);
  const state = (answer, ok) => (answer.unread ? "unread" : ok(answer.found) ? "good" : "missing");
  const spf = root.unread ? null : root.found.find((line) => /^v=spf1\b/i.test(line)) ?? null;
  return [
    { id: "mail", type: "MX", name: domain, state: state(mx, (found) => found.some((one) => /(^|\.)(google|googlemail)\.com\.?$/i.test(one.exchange ?? ""))) },
    // A domain may have one SPF line only, so one that is there already gets Google added to it.
    { id: "spf", type: "TXT", name: domain, state: state(root, () => /\binclude:_spf\.google\.com\b/i.test(spf ?? "")), value: spf ? withGoogle(spf) : SPF_LINE, ...(spf ? { now: spf } : {}) },
    { id: "dkim", type: "TXT", name: `google._domainkey.${domain}`, state: state(dkim, (found) => found.some((line) => /\bp=[A-Za-z0-9+/]{20,}/.test(line.replace(/\s+/g, "")))) },
    { id: "dmarc", type: "TXT", name: `_dmarc.${domain}`, state: state(dmarc, (found) => found.some((line) => /^v=DMARC1\b/i.test(line))), value: DMARC_LINE(reports) },
  ];
}

const withGoogle = (spf) => (/\s[~?+-]?all\s*$/i.test(spf) ? spf.replace(/\s([~?+-]?all)\s*$/i, " include:_spf.google.com $1") : `${spf} include:_spf.google.com ~all`);

/** The mail account's number for Google Admin, or null when Google won't say. */
export async function accountNumber({ fetch, token, account, audience }) {
  const response = await fetch(ID_TOKEN_URL(account), {
    method: "POST", headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ audience, includeEmail: true }),
  });
  const answer = await jsonOf(response);
  if (!response.ok || typeof answer.token !== "string") return null;
  try {
    const sub = JSON.parse(Buffer.from(answer.token.split(".")[1], "base64url").toString("utf8")).sub;
    return /^\d{10,30}$/.test(String(sub)) ? String(sub) : null;
  } catch { return null; }
}

/** What Google says about using the mailbox: "good", "not-allowed", "no-mailbox", "gmail-off", "account" (Colophon's own side) or "unread". */
export async function mailboxAnswer({ fetch, token, account, mailbox }) {
  try {
    const access = await delegatedMailToken({ fetch, token, account, mailbox })();
    const response = await fetch(PROFILE_URL, { headers: { Authorization: `Bearer ${access}` } });
    const { error } = await jsonOf(response);
    const why = `${error?.errors?.[0]?.reason ?? ""} ${(error?.details ?? []).map((one) => one?.reason ?? "").join(" ")} ${error?.status ?? ""}`;
    const said = String(error?.message ?? `Google answered ${response.status}`).slice(0, 300);
    if (/accessNotConfigured|SERVICE_DISABLED/.test(why)) return { state: "gmail-off", said };
    if (/failed_?precondition/i.test(why)) return { state: "no-mailbox", said };
    if (response.status === 401 || response.status === 429 || response.status >= 500) return { state: "unread", said };
    return { state: "good" };
  } catch (error) {
    const said = String(error?.message ?? error).slice(0, 300);
    if (error?.code === "unauthorized_client" || error?.code === "access_denied") return { state: "not-allowed", said };
    if (error?.code === "invalid_grant") return { state: "no-mailbox", said };
    if (error?.setup) return { state: error.retryable ? "unread" : "account", said };
    return { state: "unread", said };
  }
}

/** Everything at once: { mailbox, account, number, scope, permission: { state, said? }, lines }. */
export async function checkSending({ fetch, token, account, mailbox, resolver, reports, audience }) {
  const domain = String(mailbox).split("@")[1] ?? "";
  const [number, permission, lines] = await Promise.all([
    accountNumber({ fetch, token, account, audience }).catch(() => null),
    mailboxAnswer({ fetch, token, account, mailbox }),
    domainLines({ domain, resolver, reports }),
  ]);
  const project = /@([a-z0-9-]+)\.iam\.gserviceaccount\.com$/.exec(String(account))?.[1] ?? null;
  return { mailbox, domain, account, project, number, scope: GMAIL_SEND_SCOPE, permission, lines };
}
