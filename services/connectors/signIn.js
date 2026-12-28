// "Continue with Klaviyo", Mailchimp, Discord and Slack: the owner signs in at the company and says yes, with nothing to copy
// (docs/app-store.md 26.5). Each works once Colophon is registered with that company; until then its page asks for a paste.
//
//   createSignIns({ clients, platformUrl, states, fetch, now })
//     available(name)
//     start(row, name, returnUrl)        { url }  the company's own "allow Colophon" page
//     callback(name, query)              GET /api/connect/<name>/signed-in: back to the shop's admin, with a one-use ticket
//     claim(shopId, name, ticket)        what the connection keeps (connectors.js seals it)
//     access(name, refresh) · revoke(name, refresh)    Klaviyo's hour-long pass, kept in memory only
//
// The ticket only works through the asking shop's own server with its owner signed in, so someone who sends a press a link
// to allow can't catch the press's account in a shop of their own (as services/shippo/link.js does). Klaviyo
// and Discord also take PKCE, so what comes back is useless without the word kept here; Mailchimp and Slack need the secret.
//
// Clients passed in:
//   clients  { klaviyo: { id, secret }, mailchimp: { id, secret }, discord: { id }, slack: { id, secret } }   (signInClients(env))
//   states   put(id, record); take(id) -> record | null, once only     connectorSignIns/<id>
import { createHash, randomBytes } from "node:crypto";
import { SignupError } from "../../signup/signup.js";
import { shopHosts } from "../payments/service.js";
import { discordProblem, slackProblem } from "./addresses.js";
import { ConnectorError } from "./errors.js";
import { KLAVIYO_PERMISSIONS } from "./klaviyo.js";
import { MAILCHIMP_LOGIN, serverOf } from "./mailchimp.js";

const short = (value, max = 80) => (typeof value === "string" ? value.trim().slice(0, max) : "");
/** `plain`: no PKCE, and the secret goes in the form, as the company's docs say. `keep` answers what the connection keeps. */
const COMPANIES = Object.freeze({
  klaviyo: {
    title: "Klaviyo", scope: KLAVIYO_PERMISSIONS.join(" "), needsSecret: true,
    authorize: "https://www.klaviyo.com/oauth/authorize", token: "https://a.klaviyo.com/oauth/token", revoke: "https://a.klaviyo.com/oauth/revoke",
    // Klaviyo's refresh word stays the same until the app is removed there, so it's the one thing to keep.
    keep: (answer) => (typeof answer?.refresh_token === "string" && answer.refresh_token ? { refresh: answer.refresh_token } : null),
  },
  mailchimp: {
    title: "Mailchimp", scope: "", needsSecret: true, plain: true,
    authorize: `${MAILCHIMP_LOGIN}/oauth2/authorize`, token: `${MAILCHIMP_LOGIN}/oauth2/token`,
    async keep(answer, fetch) {
      const token = short(answer?.access_token, 500);
      const server = token ? await serverOf(token, fetch) : null;
      return server ? { token, server } : null;
    },
  },
  slack: {
    title: "Slack", scope: "incoming-webhook", needsSecret: true, plain: true,
    authorize: "https://slack.com/oauth/v2/authorize", token: "https://slack.com/api/oauth.v2.access", revoke: "https://slack.com/api/auth.revoke",
    // The owner picked a channel; Slack made an address for it.
    keep(answer) {
      const hook = answer?.incoming_webhook;
      if (answer?.ok !== true || typeof hook?.url !== "string" || slackProblem(hook.url)) return null;
      const place = [short(answer.team?.name), short(hook.channel)].filter(Boolean).join(", ");
      return { address: hook.url, ...(short(answer.access_token, 500) ? { token: short(answer.access_token, 500) } : {}), ...(place ? { place } : {}) };
    },
  },
  discord: {
    title: "Discord", scope: "webhook.incoming",
    authorize: "https://discord.com/oauth2/authorize", token: "https://discord.com/api/oauth2/token",
    // The owner picked a channel; Discord made an address for it. `made`: ours to take away again on Disconnect.
    keep: (answer) => (typeof answer?.webhook?.url === "string" && !discordProblem(answer.webhook.url) ? { address: answer.webhook.url, made: true } : null),
  },
});
const ONE_USE = /^[0-9a-f]{48}$/;
const STATE_MS = 30 * 60_000;
/** Klaviyo's answer is good for five minutes. */
const TICKET_MS = 5 * 60_000;
const oneUse = () => randomBytes(24).toString("hex");

export function createSignIns({ clients = {}, platformUrl = "", states, fetch = globalThis.fetch, now = () => new Date() }) {
  const ms = () => now().getTime();
  const base = String(platformUrl ?? "").replace(/\/+$/, "");
  const returnAddress = (name) => `${base}/api/connect/${name}/signed-in`;
  const available = (name) => Boolean(base && Object.hasOwn(COMPANIES, name) && clients[name]?.id && (clients[name].secret || !COMPANIES[name].needsSecret));
  const need = (name) => {
    if (!available(name)) throw new SignupError(409, "This app can't be connected that way yet.");
    return COMPANIES[name];
  };
  const passes = new Map();

  async function ask(name, address, fields) {
    const { id, secret } = clients[name];
    const inForm = COMPANIES[name].plain;
    const response = await fetch(address, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", ...(secret && !inForm ? { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` } : {}) },
      body: new URLSearchParams({ ...fields, ...(secret && !inForm ? {} : { client_id: id }), ...(inForm ? { client_secret: secret } : {}) }).toString(),
    });
    return { status: response.status, body: await response.json().catch(() => null) };
  }

  function back(returnUrl, outcome, ticket) {
    const url = new URL(returnUrl);
    url.searchParams.set("appSignIn", outcome);
    if (ticket) url.searchParams.set("appTicket", ticket);
    return { status: 302, headers: { Location: url.toString() }, body: { signIn: outcome } };
  }

  return {
    available,

    async start(row, name, returnUrl) {
      const company = need(name);
      let url = null;
      try { url = new URL(String(returnUrl ?? "")); } catch { /* answered below */ }
      if (url?.protocol !== "https:" || !shopHosts(row).has(url.hostname.toLowerCase())) throw new SignupError(400, "Open this from your shop's own admin and try again.");
      url.searchParams.delete("appSignIn");
      url.searchParams.delete("appTicket");
      const state = oneUse();
      const verifier = randomBytes(48).toString("base64url");
      await states.put(state, { kind: "state", app: name, shopId: row.shopId, returnUrl: url.toString(), verifier, expiresAt: ms() + STATE_MS });
      return {
        url: `${company.authorize}?${new URLSearchParams({
          response_type: "code", client_id: clients[name].id, redirect_uri: returnAddress(name), ...(company.scope ? { scope: company.scope } : {}), state,
          ...(company.plain ? {} : { code_challenge_method: "S256", code_challenge: createHash("sha256").update(verifier).digest("base64url") }),
        })}`,
      };
    },

    async callback(name, query = {}) {
      const saved = ONE_USE.test(String(query.state ?? "")) ? await states.take(query.state) : null;
      if (!saved || saved.kind !== "state" || saved.app !== name || saved.expiresAt < ms()) {
        return { status: 400, body: { ok: false, message: "This sign-in link has run out. Go back to your shop's admin and start again." } };
      }
      if (query.error || typeof query.code !== "string" || !query.code || query.code.length > 2000) return back(saved.returnUrl, query.error === "access_denied" ? "denied" : "failed");
      const ticket = oneUse();
      await states.put(ticket, { kind: "ticket", app: name, shopId: saved.shopId, code: query.code, verifier: saved.verifier, expiresAt: ms() + TICKET_MS });
      return back(saved.returnUrl, "ok", ticket);
    },

    async claim(shopId, name, ticket) {
      const company = need(name);
      const saved = ONE_USE.test(String(ticket ?? "")) ? await states.take(ticket) : null;
      // Spent, unknown, late or another shop's: one answer, so a ticket can't be probed.
      if (!saved || saved.kind !== "ticket" || saved.app !== name || saved.shopId !== shopId || saved.expiresAt < ms()) throw new SignupError(410, `That ${company.title} sign-in has run out. Start it again.`);
      let details = null;
      try {
        const answer = await ask(name, company.token, { grant_type: "authorization_code", code: saved.code, ...(company.plain ? {} : { code_verifier: saved.verifier }), redirect_uri: returnAddress(name) });
        details = answer.status === 200 ? await company.keep(answer.body, fetch) : null;
      } catch {
        throw new SignupError(503, `${company.title} didn't answer. Try again in a minute.`);
      }
      if (!details) throw new SignupError(400, `${company.title} didn't finish the sign-in. Start it again.`);
      return details;
    },

    /** The pass for calls, renewed a minute before it runs out. */
    async access(name, refresh) {
      const kept = passes.get(refresh);
      if (kept && kept.until > ms()) return kept.token;
      const { title, token } = COMPANIES[name];
      let answer = { status: 0, body: null };
      // Colophon's registration missing or an outage isn't the owner's to fix: it's tried again.
      if (available(name)) try { answer = await ask(name, token, { grant_type: "refresh_token", refresh_token: refresh }); } catch { /* no answer: tried again */ }
      if (answer.body?.error === "invalid_grant") { passes.delete(refresh); throw new ConnectorError("stop", `${title} stopped letting your shop in. Connect it again.`); }
      if (answer.status !== 200 || typeof answer.body?.access_token !== "string") throw new ConnectorError("later", `${title} isn't answering right now. We'll try again shortly.`);
      passes.set(refresh, { token: answer.body.access_token, until: ms() + Math.max((Number(answer.body.expires_in) || 3600) - 60, 0) * 1000 });
      return answer.body.access_token;
    },

    async revoke(name, refresh) {
      passes.delete(refresh);
      if (available(name)) await ask(name, COMPANIES[name].revoke, { token: refresh, token_type_hint: "refresh_token" });
    },
  };
}

/** The server's settings: a company's sign-in is on once Colophon's registration with it is in. */
export function signInClients(env = {}) {
  const word = (key) => String(env[key] ?? "").trim() || null;
  return {
    klaviyo: { id: word("KLAVIYO_CLIENT_ID"), secret: word("KLAVIYO_CLIENT_SECRET") },
    mailchimp: { id: word("MAILCHIMP_CLIENT_ID"), secret: word("MAILCHIMP_CLIENT_SECRET") },
    slack: { id: word("SLACK_CLIENT_ID"), secret: word("SLACK_CLIENT_SECRET") },
    // Discord needs no secret with PKCE; its id is public, in every "allow" link.
    discord: { id: word("DISCORD_CLIENT_ID"), secret: null },
  };
}

/** `connectorSignIns/<id>` in the platform's database: one-use, read and removed together. */
export function firestoreSignIns(platform) {
  return {
    put: (id, record) => platform.set(`connectorSignIns/${id}`, record),
    take: (id) => platform.transaction(async (tx) => {
      const found = await tx.get(`connectorSignIns/${id}`);
      if (found) tx.remove(`connectorSignIns/${id}`);
      return found ?? null;
    }),
  };
}
