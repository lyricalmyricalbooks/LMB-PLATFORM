import test from "node:test";
import assert from "node:assert/strict";
import { accountNumber, checkSending, domainLines, mailboxAnswer } from "./setupCheck.js";
import { GMAIL_SEND_URL } from "./gmail.js";

const answer = (status, body) => ({ ok: status < 300, status, json: async () => body });
const jwt = (claims) => `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;
const mayNot = answer(403, { error: { status: "PERMISSION_DENIED", errors: [{ reason: "insufficientPermissions" }] } });
function google({ profile = mayNot, swap = answer(200, { access_token: "t", expires_in: 3600 }), id = answer(200, { token: jwt({ sub: "104815162342108151623" }) }), sign = answer(200, { signedJwt: "s" }) } = {}) {
  const urls = [];
  return { urls, fetch: async (url) => { urls.push(url); return url.endsWith(":generateIdToken") ? id : url.endsWith(":signJwt") ? sign : url.endsWith("/profile") ? profile : swap; } };
}
const none = Object.assign(new Error("none"), { code: "ENODATA" });
const zone = (records) => ({
  resolveMx: async (name) => { if (!records[`MX ${name}`]) throw none; return records[`MX ${name}`]; },
  resolveTxt: async (name) => { if (records[`TXT ${name}`] === "down") throw Object.assign(new Error("x"), { code: "ESERVFAIL" }); if (!records[`TXT ${name}`]) throw none; return records[`TXT ${name}`]; },
});
const about = { token: async () => "server", account: "platform-mail@p.iam.gserviceaccount.com", mailbox: "notifications@shop.example", reports: "support@shop.example", audience: "https://shop.example" };

test("the domain's four lines: what is there, what is missing and what to add", async () => {
  const lines = await domainLines({ domain: "shop.example", reports: "support@shop.example", resolver: zone({
    "MX shop.example": [{ exchange: "smtp.google.com", priority: 1 }], "TXT shop.example": [["site-check=1"], ["v=spf1 include:other.example ~all"]],
    "TXT google._domainkey.shop.example": [["v=DKIM1; k=rsa; p=", "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A"]] }) });
  assert.deepEqual(lines.map((l) => [l.id, l.state]), [["mail", "good"], ["spf", "missing"], ["dkim", "good"], ["dmarc", "missing"]]);
  // A domain may only have one: Google joins the line that is there.
  assert.equal(lines[1].value, "v=spf1 include:other.example include:_spf.google.com ~all");
  assert.equal(lines[3].value, "v=DMARC1; p=none; rua=mailto:support@shop.example");
  const empty = await domainLines({ domain: "shop.example", reports: "s@shop.example", resolver: zone({ "TXT _dmarc.shop.example": "down" }) });
  assert.deepEqual(empty.map((l) => l.state), ["missing", "missing", "missing", "unread"]);
  assert.equal(empty[1].value, "v=spf1 include:_spf.google.com ~all");
});

test("Google's answers about the mailbox, told apart", async () => {
  const said = async (more) => (await mailboxAnswer({ ...about, fetch: google(more).fetch })).state;
  assert.equal(await said({}), "good");
  assert.equal(await said({ swap: answer(401, { error: "unauthorized_client" }) }), "not-allowed");
  assert.equal(await said({ swap: answer(400, { error: "invalid_grant", error_description: "Invalid email or User ID" }) }), "no-mailbox");
  assert.equal(await said({ sign: answer(403, { error: { status: "PERMISSION_DENIED" } }) }), "account");
  assert.equal(await said({ swap: answer(503, {}) }), "unread");
  // The permission is there, and the email would still be refused: Gmail off in the project, or a user with no Gmail.
  assert.equal(await said({ profile: answer(403, { error: { status: "PERMISSION_DENIED", errors: [{ reason: "accessNotConfigured" }], details: [{ reason: "SERVICE_DISABLED" }] } }) }), "gmail-off");
  assert.equal(await said({ profile: answer(400, { error: { status: "FAILED_PRECONDITION", errors: [{ reason: "failedPrecondition" }] } }) }), "no-mailbox");
  assert.equal(await said({ profile: answer(500, {}) }), "unread");
  assert.equal((await mailboxAnswer({ ...about, fetch: async () => { throw new Error("offline"); } })).state, "unread");
});

test("the number for Google Admin comes from Google's own token, and looking never sends", async () => {
  const g = google();
  const seen = await checkSending({ ...about, fetch: g.fetch, resolver: zone({}) });
  assert.equal(seen.number, "104815162342108151623");
  assert.equal(seen.scope, "https://www.googleapis.com/auth/gmail.send");
  assert.ok(!g.urls.includes(GMAIL_SEND_URL));
  assert.equal(await accountNumber({ ...about, fetch: google({ id: answer(403, {}) }).fetch }), null);
  assert.equal(await accountNumber({ ...about, fetch: google({ id: answer(200, { token: "nonsense" }) }).fetch }), null);
});
