// Structured Cloud Logging JSON emitter + W3C/GCP trace context parser (zero dependencies).
import { randomUUID } from "node:crypto";

/**
 * Extracts `{ requestId, traceId, spanId, trace }` from incoming HTTP headers.
 * Supports `x-request-id`, W3C `traceparent`, and GCP `x-cloud-trace-context`.
 */
export function parseTraceContext(headers = {}, projectId = null) {
  const get = (name) => {
    const val = headers[name] ?? headers[name.toLowerCase()];
    return typeof val === "string" ? val.trim() : "";
  };

  let traceId = null;
  let spanId = null;

  const traceparent = get("traceparent");
  const tpMatch = /^[0-9a-f]{2}-([0-9a-f]{32})-([0-9a-f]{16})-[0-9a-f]{2}$/i.exec(traceparent);
  if (tpMatch && !/^0+$/.test(tpMatch[1])) {
    traceId = tpMatch[1].toLowerCase();
    spanId = tpMatch[2].toLowerCase();
  } else {
    const gcpTrace = get("x-cloud-trace-context");
    const gcpMatch = /^([0-9a-f]{32})(?:\/(\d+))?/i.exec(gcpTrace);
    if (gcpMatch && !/^0+$/.test(gcpMatch[1])) {
      traceId = gcpMatch[1].toLowerCase();
      spanId = gcpMatch[2] ?? null;
    }
  }

  const rawRequestId = get("x-request-id");
  const requestId = /^[A-Za-z0-9._-]{4,128}$/.test(rawRequestId) ? rawRequestId : randomUUID();
  const trace = traceId && projectId ? `projects/${projectId}/traces/${traceId}` : null;

  return { requestId, traceId, spanId, trace };
}

/**
 * Creates a Cloud Logging structured JSON logger.
 * Every entry includes `severity`, `message`, `timestamp`, and any provided correlation fields.
 */
export function createLogger({ write = (line) => console.log(line), projectId = null, now = () => new Date() } = {}) {
  function emit(severity, message, fields = {}) {
    const entry = {
      severity,
      message: String(message ?? ""),
      timestamp: now().toISOString(),
      ...fields,
    };
    if (fields.traceId && projectId && !entry["logging.googleapis.com/trace"]) {
      entry["logging.googleapis.com/trace"] = `projects/${projectId}/traces/${fields.traceId}`;
    }
    if (fields.spanId && !entry["logging.googleapis.com/spanId"]) {
      entry["logging.googleapis.com/spanId"] = fields.spanId;
    }
    try {
      write(JSON.stringify(entry));
    } catch {
      // Never let a broken log sink break request handling.
    }
    return entry;
  }

  return {
    info: (message, fields) => emit("INFO", message, fields),
    warn: (message, fields) => emit("WARNING", message, fields),
    error: (message, fields) => emit("ERROR", message, fields),
  };
}
