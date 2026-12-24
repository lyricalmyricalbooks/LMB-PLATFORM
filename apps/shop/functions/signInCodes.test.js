// Sign in with a six-digit code: the code opens the account once, guessing runs out, and nobody learns whose address it is.
import { expect, test } from "vitest";
import { createRequire } from "node:module";
const { signInCodeActions, codeEmail, MAX_TRIES, CODE_MS } = createRequire(import.meta.url)("./signInCodes");

function desk(over = {}) {
  const docs = new Map(), mails = [], links = [];
  const ref = id => ({
    id, set: async v => { docs.set(id, { ...v }); },
    get: async () => ({ exists: docs.has(id), data: () => docs.get(id) }),
  });
  const db = {
    collection: name => { expect(name).toBe("sign-in-codes"); return { doc: ref }; },
    runTransaction: async fn => fn({ get: r => r.get(), update: (r, v) => docs.set(r.id, { ...docs.get(r.id), ...v }) }),
  };
  const clock = { at: 1_000_000 };
  const it = signInCodeActions({
    db, hitLimit: async () => true, sendEmail: async m => { mails.push(m); }, secret: () => "", brand: async () => ({ shopName: "Tilbrook & Co" }),
    auth: () => ({ generateSignInWithEmailLink: async (email, options) => { links.push({ email, options }); return `https://shop.example/__/auth/action?oobCode=${links.length}`; } }),
    siteLink: path => `https://shop.example${path}`, isTeamAddress: async e => e === "owner@example.com", accountsOn: async () => true,
    escapeHtml: s => String(s).replace(/&/g, "&amp;"), risoLayout: inner => inner, now: () => clock.at, makeCode: () => "042917", ...over,
  });
  const call = async body => {
    const res = { code: 0, body: null, set() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
    await it.handlePublic({ body, headers: {} }, res);
    return res;
  };
  return { call, docs, mails, links, clock };
}
const send = (d, email = "maya@example.com") => d.call({ action: "signInCodeSend", email });
const check = (d, id, code, email = "maya@example.com") => d.call({ action: "signInCodeCheck", id, email, code });

test("the right code opens the account once", async () => {
  const d = desk();
  const { body } = await send(d, " Maya@Example.com ");
  expect(d.mails[0].to).toBe("maya@example.com");
  expect(d.mails[0].html).toContain("042917");
  expect(d.mails[0].subject).toBe("Your code for Tilbrook & Co");
  expect(d.mails[0].subject + d.mails[0].kind).not.toContain("042917");
  expect(d.mails[0].queue).toBeUndefined();
  const ok = await check(d, body.id, "042 917");
  expect(ok.body).toEqual({ ok: true, link: "https://shop.example/__/auth/action?oobCode=1" });
  expect(d.links[0]).toEqual({ email: "maya@example.com", options: { url: "https://shop.example/account", handleCodeInApp: true } });
  expect((await check(d, body.id, "042917")).body.code).toBe("expired");
  expect(d.links).toHaveLength(1);
});

test("the code itself is never kept", async () => {
  const d = desk();
  await send(d);
  expect(JSON.stringify([...d.docs.values()])).not.toMatch(/042917|maya/);
});

test("five wrong tries end it, even for the right code after them", async () => {
  const d = desk();
  const { body } = await send(d);
  for (let i = 1; i < MAX_TRIES; i++) expect((await check(d, body.id, "111111")).body.code).toBe("wrong_code");
  expect((await check(d, body.id, "111111")).body.code).toBe("expired");
  expect((await check(d, body.id, "042917")).body.code).toBe("expired");
  expect(d.links).toHaveLength(0);
});

test("a code runs out after ten minutes, and only works for the address and the page that asked", async () => {
  const d = desk();
  const { body } = await send(d);
  expect((await check(d, body.id, "042917", "other@example.com")).body.code).toBe("wrong_code");
  expect((await check(d, "a".repeat(48), "042917")).body.code).toBe("expired");
  expect((await check(d, "../orders/1", "042917")).code).toBe(400);
  d.clock.at += CODE_MS;
  expect((await check(d, body.id, "042917")).body.code).toBe("expired");
  expect(d.links).toHaveLength(0);
});

test("the owner and the team get no code, and the page can't tell", async () => {
  const d = desk();
  const team = await send(d, "Owner@example.com");
  const other = await send(d);
  expect(Object.keys(team.body)).toEqual(Object.keys(other.body));
  expect(team.code).toBe(200);
  expect(d.mails[0].html).toContain("Continue with Google");
  expect(d.mails[0].html).not.toContain("042917");
  expect((await check(d, team.body.id, "042917", "owner@example.com")).body.code).toBe("wrong_code");
});

test("bad addresses, limits, accounts switched off and a failed send each say so", async () => {
  expect((await send(desk(), "maya")).body.code).toBe("bad_email");
  expect((await send(desk({ hitLimit: async () => false }))).body.code).toBe("too_many");
  expect((await send(desk({ hitLimit: async (_db, bucket) => bucket !== "signInCodeShop" }))).body.code).toBe("busy");
  expect((await send(desk({ accountsOn: async () => false }))).body.code).toBe("accounts_off");
  expect((await send(desk({ sendEmail: async () => { throw new Error("down"); } }))).body.code).toBe("not_sent");
});

test("the email is in French on a French page and never lets a shop name in as markup", () => {
  const parts = { look: { shopName: "A <b>" }, escapeHtml: s => s.replace(/</g, "&lt;"), risoLayout: x => x };
  const mail = codeEmail({ code: "123456", lang: "fr", ...parts });
  expect(mail.subject).toBe("Votre code pour A <b>");
  expect(mail.html).toContain("A &lt;b>");
  expect(mail.html).not.toContain("A <b>");
});
