const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
const MAX_URLS_PER_SUBMIT = 10_000;

/**
 * Builds a validated IndexNow JSON submission payload.
 * Keeps only HTTPS URLs matching `host`, deduplicated and capped at 10,000 URLs.
 */
function buildIndexNowPayload({ host, key, keyLocation, urls = [] }) {
  const cleanHost = String(host || "").trim().toLowerCase().replace(/:\d+$/, "");
  const cleanKey = String(key || "").trim();
  if (!cleanHost || !cleanKey) return null;

  const urlList = [];
  const seen = new Set();
  for (const raw of Array.isArray(urls) ? urls : []) {
    try {
      const u = new URL(String(raw || "").trim());
      if (u.protocol !== "https:" || u.hostname.toLowerCase() !== cleanHost) continue;
      const href = u.href;
      if (!seen.has(href)) {
        seen.add(href);
        urlList.push(href);
      }
      if (urlList.length >= MAX_URLS_PER_SUBMIT) break;
    } catch {
      // Ignore malformed URLs
    }
  }

  if (!urlList.length) return null;
  const resolvedKeyLoc = keyLocation || `https://${cleanHost}/${cleanKey}.txt`;
  return {
    host: cleanHost,
    key: cleanKey,
    keyLocation: resolvedKeyLoc,
    urlList,
  };
}

/** Pushes updated URLs to IndexNow (Bing, ChatGPT Search, Perplexity, DuckDuckGo). Never throws. */
async function submitIndexNow({ host, key, keyLocation, urls, fetchImpl = fetch, timeoutMs = 5000 }) {
  const payload = buildIndexNowPayload({ host, key, keyLocation, urls });
  if (!payload) {
    return { ok: false, status: 0, submittedCount: 0, skippedReason: "invalid_or_empty" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return {
      ok: res.ok || res.status === 202,
      status: res.status,
      submittedCount: payload.urlList.length,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      submittedCount: 0,
      skippedReason: err?.message || "network_error",
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  INDEXNOW_ENDPOINT,
  MAX_URLS_PER_SUBMIT,
  buildIndexNowPayload,
  submitIndexNow,
};
