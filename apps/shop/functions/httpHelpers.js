/** Enforces allowed HTTP methods; sends 405 and returns false otherwise. */
function requireMethod(req, res, allowed) {
  const methods = Array.isArray(allowed) ? allowed : [allowed];
  if (methods.includes(req.method)) return true;
  res.setHeader?.("Allow", methods.join(", "));
  sendJson(res, 405, { error: "Method not allowed" });
  return false;
}

/** Sends a JSON HTTP response with standard Content-Type header. */
function sendJson(res, status, payload) {
  res.status?.(status);
  res.setHeader?.("Content-Type", "application/json; charset=utf-8");
  res.json ? res.json(payload) : res.end?.(JSON.stringify(payload));
}

/** Safely parses a JSON request body bounded by `maxBytes` (default 64 KiB). */
async function parseJsonBody(req, maxBytes = 65536) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  const raw = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : typeof req.body === "string" ? req.body : "";
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    throw Object.assign(new Error("Request body too large."), { statusCode: 413 });
  }
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

/** Handles CORS preflight and sets Access-Control headers for allowlisted origins. */
function handleCorsPreflight(req, res, allowedOrigins = []) {
  const origin = String(req.headers?.origin || "");
  if (origin && (allowedOrigins.includes("*") || allowedOrigins.includes(origin))) {
    res.setHeader?.("Access-Control-Allow-Origin", origin);
    res.setHeader?.("Vary", "Origin");
  }
  if (req.method === "OPTIONS") {
    res.setHeader?.("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader?.("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Order-Key");
    res.status?.(204);
    res.end?.();
    return true;
  }
  return false;
}

module.exports = { requireMethod, sendJson, parseJsonBody, handleCorsPreflight };
