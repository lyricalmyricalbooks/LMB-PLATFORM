import { test } from "node:test";
import assert from "node:assert/strict";
import { createLogger, parseTraceContext } from "./logger.js";

test("parseTraceContext reads W3C traceparent and x-request-id", () => {
  const ctx = parseTraceContext({
    traceparent: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
    "x-request-id": "req-abc-123",
  }, "demo-lmb-platform");
  assert.equal(ctx.requestId, "req-abc-123");
  assert.equal(ctx.traceId, "4bf92f3577b34da6a3ce929d0e0e4736");
  assert.equal(ctx.spanId, "00f067aa0ba902b7");
  assert.equal(ctx.trace, "projects/demo-lmb-platform/traces/4bf92f3577b34da6a3ce929d0e0e4736");
});

test("parseTraceContext falls back to x-cloud-trace-context and generates requestId", () => {
  const ctx = parseTraceContext({
    "x-cloud-trace-context": "105445aa7843bc8bf206b12000100000/12345;o=1",
  }, "demo-lmb-platform");
  assert.match(ctx.requestId, /^[0-9a-f-]{36}$/);
  assert.equal(ctx.traceId, "105445aa7843bc8bf206b12000100000");
  assert.equal(ctx.spanId, "12345");
});

test("createLogger emits single-line Cloud Logging JSON", () => {
  const lines = [];
  const logger = createLogger({
    write: (line) => lines.push(JSON.parse(line)),
    projectId: "demo-lmb-platform",
    now: () => new Date("2026-12-06T12:00:00.000Z"),
  });
  logger.error("boom", { requestId: "req-1", traceId: "4bf92f3577b34da6a3ce929d0e0e4736", status: 500, durationMs: 42 });
  assert.equal(lines.length, 1);
  assert.equal(lines[0].severity, "ERROR");
  assert.equal(lines[0].message, "boom");
  assert.equal(lines[0].requestId, "req-1");
  assert.equal(lines[0]["logging.googleapis.com/trace"], "projects/demo-lmb-platform/traces/4bf92f3577b34da6a3ce929d0e0e4736");
});
