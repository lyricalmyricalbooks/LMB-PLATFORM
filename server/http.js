// Between Node's web server and the platform's doors. Every door in the repository (signup/api.js createApi, billing's
// events, the payment and email services' doors, the tips' "turn off" page) takes a plain request and returns a plain
// answer, so this file is the only one that knows about sockets:
//
//   request  { method, path, query, headers, body, rawBody, ip }
//            path     the address without its query ("/api/plans")
//            query    the query as an object ({ shopId: "…" })
//            headers  Node's, names in lower case
//            body     the parsed JSON when the request says it is JSON, else null
//            rawBody  the exact text that came in, for signature checks (Stripe's, Square's)
//            ip       the address the connection came from (fair-use limits read x-forwarded-for first)
//   answer   { status, body?, html?, xml?, image?, headers? }: `body` is sent as JSON, `html` as a page, `image` ({ type, base64 }) as a picture, `xml` as XML (the
//            empty answer Twilio's text webhook expects); `headers` adds headers
//            (a redirect's Location)
//
// Every answer carries the platform's safety headers (security/headers.js) and is never cached. A body over `maxBytes`
// (or a LARGE_BODY_DOORS ceiling) is refused with 413 before it is read in full; a door that throws answers 500 in plain words.
import { createServer } from "node:http";
import { safetyHeaders } from "../security/headers.js";
import { createLogger, parseTraceContext } from "./logger.js";
import { errorRef } from "../signup/api.js";
import { shopOfRequest } from "../services/errors/errorBook.js";

export const MAX_BODY_BYTES = 1024 * 1024;
/**
 * Doors that take a whole file in their JSON, with their own ceiling. The shop helper reads an emailed receipt of up
 * to 5 MB (services/receipts/mailbox.js), which arrives a third larger as text. Payments take one file of proof for a
 * customer's bank, up to 4.5 MB (services/payments/service.js PROOF_MAX_BYTES).
 */
export const LARGE_BODY_DOORS = Object.freeze({ "/api/helper/shop": 11 * 1024 * 1024, "/api/payments/shop": 7 * 1024 * 1024 });

export class TooLarge extends Error {
  constructor() {
    super("That's more than this address accepts.");
    this.status = 413;
  }
}

/** Reads a Node request into the doors' request shape. Rejects with TooLarge past `maxBytes`. */
export function readRequest(req, { maxBytes = MAX_BODY_BYTES } = {}) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers["content-length"]);
    if (Number.isFinite(declared) && declared > maxBytes) {
      req.resume();
      reject(new TooLarge());
      return;
    }
    const chunks = [];
    let size = 0;
    let refused = false;
    req.on("data", (chunk) => {
      if (refused) return;
      size += chunk.length;
      if (size > maxBytes) {
        refused = true;
        reject(new TooLarge());
        return;
      }
      chunks.push(chunk);
    });
    req.on("error", reject);
    req.on("end", () => {
      if (refused) return;
      const rawBody = Buffer.concat(chunks).toString("utf8");
      let url;
      // An address no browser would send ("//") is one nothing is at. It must never take the server down with it.
      try { url = new URL(req.url ?? "/", "http://platform.invalid"); } catch { url = new URL("http://platform.invalid/not-an-address"); }
      let body = null;
      if (rawBody && /json/i.test(String(req.headers["content-type"] ?? ""))) {
        try {
          body = JSON.parse(rawBody);
        } catch {
          body = null;
        }
      }
      resolve({
        method: req.method ?? "GET",
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        headers: { ...req.headers },
        body,
        rawBody,
        ip: req.socket?.remoteAddress ?? "",
      });
    });
  });
}

const SAFETY = Object.fromEntries(safetyHeaders({ framing: "DENY" }).map(({ key, value }) => [key, value]));

/** Writes a door's answer: JSON, or a page, with the safety headers. */
export function writeAnswer(res, answer) {
  const status = Number.isInteger(answer?.status) && answer.status >= 100 && answer.status < 600 ? answer.status : 500;
  const page = typeof answer?.html === "string";
  const xml = !page && typeof answer?.xml === "string";
  const image = !page && !xml && typeof answer?.image?.base64 === "string" && /^image\/(jpeg|png|webp)$/.test(answer.image.type) ? Buffer.from(answer.image.base64, "base64") : null;
  const text = image ?? (page ? answer.html : xml ? answer.xml : JSON.stringify(answer?.body ?? {}));
  res.writeHead(status, {
    ...SAFETY,
    // A page here is plain words with inline style and nothing else; JSON loads nothing at all.
    "Content-Security-Policy": page ? "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'" : "default-src 'none'; frame-ancestors 'none'",
    "Cache-Control": image ? "public, max-age=86400" : "no-store",
    ...(image ? { "Cross-Origin-Resource-Policy": "cross-origin" } : {}),
    ...(answer?.headers ?? {}),
    "Content-Type": image ? answer.image.type : page ? "text/html; charset=utf-8" : xml ? "text/xml; charset=utf-8" : "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(text),
  });
  res.end(text);
}

/**
 * A Node web server around one `handle(request) -> answer`. It never shows an error's own words: a door that throws
 * is logged and answers 500 with a code. `onError` keeps it for the control room (services/errors/errorBook.js; it never throws).
 */
export function createHttpServer(handle, { maxBytes = MAX_BODY_BYTES, log = console.error, metrics = null, projectId = null, logger = null, onError = null } = {}) {
  const emitLog = logger ?? createLogger({ write: (line) => log(line), projectId });
  const server = createServer(async (req, res) => {
    const startedAt = Date.now();
    const traceCtx = parseTraceContext(req.headers, projectId);
    let requestPath = "/";
    let asked = null;
    let answer;
    try {
      const door = String(req.url ?? "").split("?")[0];
      const request = await readRequest(req, { maxBytes: Object.hasOwn(LARGE_BODY_DOORS, door) ? Math.max(maxBytes, LARGE_BODY_DOORS[door]) : maxBytes });
      requestPath = request.path;
      request.requestId = traceCtx.requestId;
      request.trace = traceCtx;
      asked = request;
      answer = await handle(request);
    } catch (error) {
      if (error instanceof TooLarge) answer = { status: 413, body: { ok: false, message: error.message }, headers: { Connection: "close" } };
      else {
        const ref = errorRef();
        try {
          emitLog.error(`${req.method} ${req.url} failed [${ref}]`, {
            requestId: traceCtx.requestId,
            traceId: traceCtx.traceId,
            spanId: traceCtx.spanId,
            method: req.method,
            route: requestPath,
            status: 500,
            error: String(error?.stack ?? error),
          });
        } catch {
          // A broken log never stops the answer.
        }
        await onError?.({ source: "server", method: req.method, path: requestPath, error, code: ref, shopId: shopOfRequest(asked) });
        answer = { status: 500, body: { ok: false, ref, message: `Something went wrong on our side. Try again in a minute. If it keeps happening, tell us this code: ${ref}.` } };
      }
    }
    const status = Number.isInteger(answer?.status) && answer.status >= 100 && answer.status < 600 ? answer.status : 500;
    const durationMs = Math.max(0, Date.now() - startedAt);
    if (metrics) metrics.record({ route: requestPath, status, durationMs });
    if (requestPath !== "/healthz" && requestPath !== "/readyz") {
      emitLog.info(`${req.method ?? "GET"} ${requestPath}`, {
        requestId: traceCtx.requestId,
        traceId: traceCtx.traceId,
        spanId: traceCtx.spanId,
        method: req.method ?? "GET",
        route: requestPath,
        status,
        durationMs,
      });
    }
    writeAnswer(res, {
      ...answer,
      status,
      headers: {
        "X-Request-Id": traceCtx.requestId,
        ...(answer?.headers ?? {}),
      },
    });
  });
  // A slow sender can't hold a connection open for long.
  server.headersTimeout = 20_000;
  server.requestTimeout = 60_000;
  return server;
}
