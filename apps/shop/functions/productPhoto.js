// A shop's product photo as a JPG, for places that don't take WebP (ads and channels plan, 24 December 2026).
//
//   /product-photo/<shop>/<file>.jpg   made from shops/<shop>/products/<file>.webp when a place asks, never stored
//
// The product list files name these (merchantFeed.mjs listPhoto). It opens only that one public folder, so nothing private
// can be asked for, and writes nothing. File names are never reused, so an answer is kept by the CDN for a year.
"use strict";

const { isShopId } = require("./shopScope");

const PATH = /^\/product-photo\/([a-z0-9-]+)\/([A-Za-z0-9._-]{1,200})\.jpg$/;
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
/** Google recommends 1500 or more; larger only makes the file heavier. */
const MAX_SIDE = 2000;
const KEEP = "public, max-age=31536000, s-maxage=31536000, immutable";

function productPhoto({ bucket, sharp, log = console }) {
  return async function answer(req, res) {
    const no = (status, words) => res.status(status).set("Content-Type", "text/plain; charset=utf-8").set("Cache-Control", "public, max-age=60, s-maxage=300").send(words);
    if (req.method !== "GET" && req.method !== "HEAD") return no(405, "Only reading is possible here.");
    const m = PATH.exec(String(req.path || ""));
    if (!m || !isShopId(m[1]) || m[2].includes("..")) return no(404, "There is no photo here.");
    const file = bucket().file(`shops/${m[1]}/products/${m[2]}.webp`);
    try {
      const [meta] = await file.getMetadata();
      if (Number(meta.size) > MAX_BYTES) return no(404, "There is no photo here.");
      const [photo] = await file.download();
      const lib = sharp();
      lib.cache?.(false);
      const jpg = await lib(photo, { limitInputPixels: MAX_PIXELS }).rotate()
        .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer();
      return res.status(200).set("Content-Type", "image/jpeg").set("Cache-Control", KEEP).send(jpg);
    } catch (err) {
      if (err?.code === 404 || /No such object/i.test(String(err?.message))) return no(404, "There is no photo here.");
      log.error?.("productPhoto couldn't make a photo", { shop: m[1], message: String(err?.message || err).slice(0, 200) });
      return no(500, "This photo couldn't be made just now.");
    }
  };
}

module.exports = { productPhoto, PATH };
