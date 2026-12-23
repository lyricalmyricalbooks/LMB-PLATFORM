// What a company answered when it said no, in words the shop's owner can act on (services/connectors).
//
//   stop    the owner has to do something (new details, another list): trying again won't help
//   later   try again by itself (busy, down, no answer)
//   refused this one thing was refused; everything else goes on
export class ConnectorError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

/** The kind of a company's HTTP answer. */
export const kindOf = (status) => (status === 401 || status === 403 ? "stop" : !status || status === 408 || status === 429 || status >= 500 ? "later" : "refused");

/**
 * One JSON call to a company. Answers the body; throws a ConnectorError with `words(status, body)` otherwise.
 * `empty` lists the statuses (404...) the caller wants back as null.
 */
export async function callJson({ fetch, url, method = "GET", headers = {}, body, words, empty = [], timeoutMs = 15000 }) {
  let response = null;
  try {
    response = await fetch(url, { method, redirect: "manual", headers: { Accept: "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    throw new ConnectorError("later", words(0, null));
  }
  const text = await response.text().catch(() => "");
  let answer = null;
  try { answer = text ? JSON.parse(text) : null; } catch { answer = null; }
  if (response.status >= 200 && response.status < 300) return answer;
  if (empty.includes(response.status)) return null;
  throw new ConnectorError(kindOf(response.status), words(response.status, answer));
}

/** How Klaviyo names a private code in a request; never shown to anyone. */
export const KLAVIYO_SCHEME = "Klaviyo-API-Key";
