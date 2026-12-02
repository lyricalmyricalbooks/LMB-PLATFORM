// Free photos in Studio › Media (plan phase 6): public-domain photographs only, admin only, checked again on fetch.
import { createRequire } from "module";
import { describe, expect, it, vi } from "vitest";

const { photoSearchActions, searchUrl, cleanResult } = createRequire(import.meta.url)("./photoSearch");

const ID = "c41cc88a-a48e-487e-b781-14c691477573";
const free = { id: ID, title: "Bread on a board", url: "https://live.staticflickr.com/1/bread.jpg", thumbnail: `https://api.openverse.org/v1/images/${ID}/thumb/`, license: "cc0", creator: "A. Baker", source: "flickr", foreign_landing_url: "https://flickr.com/p/1", width: 2000, height: 1500 };
const json = (data, ok = true) => ({ ok, json: async () => data });
const reply = () => { const r = { code: 0, body: null, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; } }; return r; };
const desk = (fetchImpl, { admin = true, allow = true } = {}) => photoSearchActions({ db: {}, requireAdmin: async (_q, res) => (admin ? { email: "owner@example.com" } : (res.status(403).json({ error: "no" }), null)), hitLimit: async () => allow, fetchImpl }).photoSearch;

describe("free photo search", () => {
  it("asks only for public-domain photographs, safe search on", () => {
    const u = new URL(searchUrl("  sourdough bread ", 3));
    expect(u.searchParams.get("q")).toBe("sourdough bread");
    expect(u.searchParams.get("license")).toBe("cc0,pdm");
    expect(u.searchParams.get("category")).toBe("photograph");
    expect(u.searchParams.get("mature")).toBe("false");
    expect(u.searchParams.get("page")).toBe("3");
  });
  it("keeps only free photos with a secure address", () => {
    expect(cleanResult(free)).toMatchObject({ id: ID, title: "Bread on a board", creator: "A. Baker", page: "https://flickr.com/p/1" });
    expect(cleanResult({ ...free, license: "by" })).toBeNull();
    expect(cleanResult({ ...free, url: "http://example.com/a.jpg" })).toBeNull();
    expect(cleanResult({ ...free, id: "../x" })).toBeNull();
  });
  it("searches for the owner and refuses anyone else", async () => {
    const fetchImpl = vi.fn(async () => json({ results: [free, { ...free, license: "by-sa" }], page_count: 4 }));
    const res = reply();
    await desk(fetchImpl)({ body: { q: "bread" } }, res);
    expect(res.code).toBe(200);
    expect(res.body.photos).toHaveLength(1);
    expect(res.body.more).toBe(true);
    const shopper = reply();
    await desk(fetchImpl, { admin: false })({ body: { q: "bread" } }, shopper);
    expect(shopper.code).toBe(403);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it("slows down a flood of searches", async () => {
    const res = reply();
    await desk(vi.fn(), { allow: false })({ body: { q: "bread" } }, res);
    expect(res.code).toBe(429);
  });
  it("fetches a free photo's picture, and refuses one whose licence changed or isn't a photo file", async () => {
    const bytes = new Uint8Array([255, 216, 255, 0]);
    const picture = (type = "image/jpeg") => ({ ok: true, url: free.url, headers: new Map([["content-type", type]]), arrayBuffer: async () => bytes.buffer });
    let res = reply();
    await desk(vi.fn(async (u) => (String(u).includes("openverse") ? json(free) : picture())))({ body: { op: "fetch", id: ID } }, res);
    expect(res.code).toBe(200);
    expect(res.body).toMatchObject({ name: "bread-on-a-board.jpg", type: "image/jpeg", creator: "A. Baker" });
    expect(Buffer.from(res.body.data, "base64")).toEqual(Buffer.from(bytes));
    res = reply();
    await desk(vi.fn(async () => json({ ...free, license: "by" })))({ body: { op: "fetch", id: ID } }, res);
    expect(res.code).toBe(404);
    res = reply();
    await desk(vi.fn(async (u) => (String(u).includes("openverse") ? json(free) : picture("text/html"))))({ body: { op: "fetch", id: ID } }, res);
    expect(res.code).toBe(502);
    res = reply();
    await desk(vi.fn())({ body: { op: "fetch", id: "nope" } }, res);
    expect(res.code).toBe(400);
  });
  it("hands the photo editor the shop's own library pictures, and nothing outside the library", async () => {
    const asked = [];
    const files = { "assets/media/m1abc/1700-1600w.webp": { meta: { contentType: "image/webp", size: 4 }, bytes: Buffer.from([1, 2, 3, 4]) } };
    const bucket = () => ({ file: (p) => { asked.push(p); const f = files[p]; return { getMetadata: async () => { if (!f) throw new Error("missing"); return [f.meta]; }, download: async () => [f.bytes] }; } });
    const lib = photoSearchActions({ db: {}, requireAdmin: async () => ({ email: "owner@example.com" }), hitLimit: async () => true, bucket, fetchImpl: vi.fn() }).photoSearch;
    let res = reply();
    await lib({ body: { op: "library", path: "assets/media/m1abc/1700-1600w.webp" } }, res);
    expect(res.code).toBe(200);
    expect(res.body).toEqual({ type: "image/webp", data: Buffer.from([1, 2, 3, 4]).toString("base64") });
    for (const path of ["orders/x", "assets/media/../orders/x", "assets/studio/2026/a.webp", "assets/media/m1/../../x", ""]) {
      res = reply();
      await lib({ body: { op: "library", path } }, res);
      expect(res.code).toBe(404);
    }
    expect(asked).toEqual(["assets/media/m1abc/1700-1600w.webp"]);
    res = reply();
    await lib({ body: { op: "library", path: "assets/media/m1abc/gone.webp" } }, res);
    expect(res.code).toBe(404);
  });
});
