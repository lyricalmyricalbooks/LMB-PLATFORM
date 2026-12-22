// The shop helper (LMB-PLATFORM services/helper): a Colophon shop's one way to an AI. The shop holds no AI key; it asks
// the platform's helper door (PLATFORM_HELPER_URL), proving who it is with its service key, like email and texts. The
// platform checks the owner's switch and monthly limit, makes the call, and bills what it cost. Nothing else in the
// shop's server may ask Google's AI on the platform's behalf.
//
//   status()                         -> { available, on, limitCents, usedCents, currency, trial, stopped }
//   set({ on?, limitCents? })        -> the same, or { error }
//   ask(request, { second? })        -> { ok: true, data, model, proven } | { ok: false, code, message }
//   miss({ asked, said, want })      -> { ok: true } | { failed: true, message }   (already cleaned: shopMisses.js)
//   links(), unlink(id, by)          -> { address, links } | { error }    (the owner's own AI, services/helper/ownAi.js)
//
// None of these throws: a helper that can't be reached is a plain answer, never a broken page.
const CLOSED = Object.freeze({ available: false, on: false, limitCents: 0, usedCents: 0, currency: "CAD", trial: false, stopped: "" });
const UNREACHED = "The shop helper couldn't be reached. Try again in a minute.";

function createShopHelper({ url, shopId, serviceKey, fetch = globalThis.fetch, timeoutMs = 30000 }) {
  const open = /^https:\/\/[^\s]+$/.test(String(url || ""));
  async function call(op, args = {}) {
    const key = String((typeof serviceKey === "function" ? serviceKey() : serviceKey) || "").trim();
    if (!open || !key) return { failed: true, message: UNREACHED };
    try {
      const response = await fetch(`${url}/shop`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Shop-Id": String(typeof shopId === "function" ? shopId() : shopId), Authorization: `Bearer ${key}` },
        body: JSON.stringify({ op: `helper.${op}`, args }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const body = await response.json().catch(() => null);
      if (response.ok && body) return body;
      return { failed: true, status: response.status, message: response.status < 500 ? String(body?.message || body?.error?.message || UNREACHED).slice(0, 300) : UNREACHED };
    } catch {
      return { failed: true, message: UNREACHED };
    }
  }
  return {
    async status() {
      const answer = await call("status");
      return answer.failed ? { ...CLOSED, error: answer.message } : answer;
    },
    async set({ on, limitCents } = {}) {
      const answer = await call("set", { ...(on === undefined ? {} : { on }), ...(limitCents === undefined ? {} : { limitCents }) });
      return answer.failed ? { error: answer.message } : answer;
    },
    miss: (words) => call("miss", words),
    /** The owner's own Claude or ChatGPT: { address, links }, or { error }. */
    async links() { const answer = await call("links"); return answer.failed ? { error: answer.message } : answer; },
    async unlink(id, by) { const answer = await call("unlink", { id, by }); return answer.failed ? { error: answer.message } : answer; },
    async ask(request, { second = false } = {}) {
      const answer = await call("ask", { request, ...(second ? { second } : {}) });
      return answer.failed ? { ok: false, code: "unreached", message: answer.message } : answer;
    },
  };
}

module.exports = { createShopHelper };
