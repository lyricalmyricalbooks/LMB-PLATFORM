import { describe, it, expect, vi } from "vitest";
const { requireMethod, sendJson, parseJsonBody, handleCorsPreflight } = require("./httpHelpers");

function makeRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    headers,
    setHeader: (k, v) => { headers[k] = v; },
    status: (c) => { res.statusCode = c; return res; },
    json: vi.fn(),
    end: vi.fn(),
  };
  return res;
}

describe("httpHelpers", () => {
  it("enforces HTTP methods and sends JSON cleanly", () => {
    const res = makeRes();
    expect(requireMethod({ method: "GET" }, res, ["POST"])).toBe(false);
    expect(res.statusCode).toBe(405);
    expect(res.headers.Allow).toBe("POST");

    const okRes = makeRes();
    sendJson(okRes, 200, { ok: true });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json).toHaveBeenCalledWith({ ok: true });
  });

  it("parses JSON bodies within byte limit and handles CORS preflight", async () => {
    await expect(parseJsonBody({ body: '{"a":1}' })).resolves.toEqual({ a: 1 });
    await expect(parseJsonBody({ body: "x".repeat(200) }, 100)).rejects.toThrow(/too large/);

    const res = makeRes();
    expect(handleCorsPreflight({ method: "OPTIONS", headers: { origin: "https://shop.example" } }, res, ["https://shop.example"])).toBe(true);
    expect(res.statusCode).toBe(204);
    expect(res.headers["Access-Control-Allow-Origin"]).toBe("https://shop.example");
  });
});
