// The JPG twin of a product photo (productPhoto.js): only the shop's public product folder, nothing written.
import { describe, expect, it } from "vitest";
const sharp = require("sharp");
const { productPhoto } = require("./productPhoto");

async function door(files, more = {}) {
  const asked = [];
  const bucket = () => ({ file: (path) => { asked.push(path); return {
    getMetadata: async () => { if (!files[path]) throw Object.assign(new Error("No such object"), { code: 404 }); return [{ size: files[path].length }]; },
    download: async () => [files[path]],
  }; } });
  const answer = productPhoto({ bucket, sharp: () => sharp, log: { error() {} } });
  return { asked, ask: async (path, method = "GET") => {
    const out = { headers: {} };
    const res = { status: (s) => { out.status = s; return res; }, set: (k, v) => { out.headers[k] = v; return res; }, send: (b) => { out.body = b; return res; } };
    await answer({ method, path, ...more }, res);
    return out;
  } };
}

describe("productPhoto", () => {
  it("answers the shop's WebP photo as a JPG on white, no larger than needed, kept for a year", async () => {
    const webp = await sharp({ create: { width: 2400, height: 1200, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).webp().toBuffer();
    const { ask, asked } = await door({ "shops/press-a/products/17-Cover-2400w.webp": webp });
    const out = await ask("/product-photo/press-a/17-Cover-2400w.jpg");
    expect(out.status).toBe(200);
    expect(out.headers["Content-Type"]).toBe("image/jpeg");
    expect(out.headers["Cache-Control"]).toContain("immutable");
    const meta = await sharp(out.body).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["jpeg", 2000, 1000]);
    const { data } = await sharp(out.body).raw().toBuffer({ resolveWithObject: true });
    expect(data[0]).toBeGreaterThan(250);
    expect(asked).toEqual(["shops/press-a/products/17-Cover-2400w.webp"]);
  });

  it("opens nothing outside a shop's public product folder", async () => {
    const { ask, asked } = await door({});
    for (const path of ["/product-photo/press-a/../client-photos/x.jpg", "/product-photo/press-a/..%2Fclient-photos%2Fx.jpg", "/product-photo/press-a/a/b.jpg", "/product-photo/PRESS/x.jpg", "/product-photo/press-a/x.png", "/product-photo/press-a/a..b.jpg"]) {
      expect((await ask(path)).status, path).toBe(404);
    }
    expect(asked).toEqual([]);
    expect((await ask("/product-photo/press-a/x.jpg", "POST")).status).toBe(405);
  });

  it("says a missing photo is missing, and never keeps a failure for long", async () => {
    const { ask } = await door({ "shops/press-a/products/bad.webp": Buffer.from("not a picture") });
    expect((await ask("/product-photo/press-a/gone.jpg")).status).toBe(404);
    const bad = await ask("/product-photo/press-a/bad.jpg");
    expect(bad.status).toBe(500);
    expect(bad.headers["Cache-Control"]).not.toContain("immutable");
  });
});
