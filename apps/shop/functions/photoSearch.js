// Free photos in Studio › Media (plan "Studio to Shopify/Squarespace level", phase 6, 2 December 2026). Searches
// Openverse (a public, free catalogue of openly licensed pictures) for photographs in the public domain only (CC0 or
// public domain mark), so a shop may use one anywhere with no credit line. Adding one fetches the picture here and
// hands it back to Studio, which resizes and stores it through the library's normal upload (mediaUpload.ts).
// Admin only, rate-limited; nothing but the search words leaves the shop.
const API = "https://api.openverse.org/v1/images/";
// Openverse answers at most 20 a page to a caller without its own account.
const PAGE_SIZE = 20;
const MAX_BYTES = 12 * 1024 * 1024;
const FREE = new Set(["cc0", "pdm"]);
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PHOTO_SEARCH_LIMIT = { max: 60, windowMs: 10 * 60 * 1000 };
/** A picture in the shop's own Media library: `assets/media/<id>/<file>` (mediaUpload.ts), nothing else. */
const LIBRARY_PATH = /^assets\/media\/[A-Za-z0-9_-]{1,60}\/[A-Za-z0-9_-][A-Za-z0-9._-]{0,119}$/;

/** The search address: public-domain photographs only, safe search on, one page of results. Pure. */
function searchUrl(words, page = 1) {
  const u = new URL(API);
  u.searchParams.set("q", String(words || "").trim().slice(0, 100));
  u.searchParams.set("license", "cc0,pdm");
  u.searchParams.set("category", "photograph");
  u.searchParams.set("extension", "jpg,png,webp");
  u.searchParams.set("mature", "false");
  u.searchParams.set("page_size", String(PAGE_SIZE));
  u.searchParams.set("page", String(Math.max(1, Math.min(20, Math.floor(Number(page)) || 1))));
  return u.toString();
}

const https = (v) => { try { const u = new URL(String(v || "")); return u.protocol === "https:" ? u.toString() : ""; } catch { return ""; } };

/** One result as Studio shows it, or null when it isn't a free photo with a picture to show. Pure. */
function cleanResult(r) {
  if (!r || !ID.test(String(r.id)) || !FREE.has(String(r.license)) || !https(r.url)) return null;
  const thumb = https(r.thumbnail) || `${API}${r.id}/thumb/`;
  return {
    id: r.id,
    title: String(r.title || "").slice(0, 120),
    thumb,
    width: Number(r.width) || 0,
    height: Number(r.height) || 0,
    creator: String(r.creator || "").slice(0, 80),
    source: String(r.source || r.provider || "").slice(0, 40),
    page: https(r.foreign_landing_url),
  };
}

function photoSearchActions({ db, requireAdmin, hitLimit, bucket = null, fetchImpl = (...a) => fetch(...a) }) {
  const fail = (res, status, error) => res.status(status).json({ error });

  async function handle(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      if (!(await hitLimit(db, "photo-search", req, PHOTO_SEARCH_LIMIT))) return fail(res, 429, "That's a lot of searches in a short time. Wait a few minutes and try again.");
      const body = req.body || {};
      if (body.op === "fetch") return await fetchPhoto(String(body.id || ""), res);
      if (body.op === "library") return await libraryPhoto(String(body.path || ""), res);
      const words = String(body.q || "").trim();
      if (!words) return fail(res, 400, "Type what the photo should show.");
      const answer = await fetchImpl(searchUrl(words, body.page), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) });
      if (!answer.ok) return fail(res, 502, "The free photo search isn't answering just now. Try again in a minute.");
      const data = await answer.json();
      const photos = (Array.isArray(data?.results) ? data.results : []).map(cleanResult).filter(Boolean);
      return res.status(200).json({ photos, more: Number(data?.page_count) > (Number(body.page) || 1) });
    } catch (err) {
      console.error("photoSearch failed:", err?.message || err);
      return fail(res, 502, "The free photo search isn't answering just now. Try again in a minute.");
    }
  }

  /** The full picture for one result, checked again (free licence, https, a photo type, not too big). */
  async function fetchPhoto(id, res) {
    if (!ID.test(id)) return fail(res, 400, "That photo can't be found.");
    const info = await fetchImpl(`${API}${id}/`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) });
    const data = info.ok ? await info.json() : null;
    const r = cleanResult(data);
    if (!r) return fail(res, 404, "That photo can't be used. Try another one.");
    const picture = await fetchImpl(https(data.url), { signal: AbortSignal.timeout(20000) });
    const type = String(picture.headers?.get?.("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!picture.ok || !TYPES.has(type) || !https(picture.url || data.url)) return fail(res, 502, "That photo couldn't be fetched. Try another one.");
    if (Number(picture.headers.get("content-length")) > MAX_BYTES) return fail(res, 413, "That photo is too big to add. Try another one.");
    const bytes = Buffer.from(await picture.arrayBuffer());
    if (bytes.length > MAX_BYTES) return fail(res, 413, "That photo is too big to add. Try another one.");
    const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
    const name = `${(r.title || "photo").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "photo"}.${ext}`;
    return res.status(200).json({ name, type, data: bytes.toString("base64"), title: r.title, creator: r.creator, page: r.page });
  }

  /**
   * One of the shop's own library pictures, for the photo editor (phase 6.3): the browser may not be allowed to read a
   * stored picture's pixels directly, so the editor asks for it here. Only `assets/media/…` image files, size-capped.
   */
  async function libraryPhoto(path, res) {
    if (!bucket || !LIBRARY_PATH.test(path) || path.includes("..")) return fail(res, 404, "That picture can't be found.");
    const file = bucket().file(path);
    const [meta] = await file.getMetadata().catch(() => [null]);
    const type = String(meta?.contentType || "").toLowerCase();
    if (!meta || !TYPES.has(type)) return fail(res, 404, "That picture can't be found.");
    if (Number(meta.size) > MAX_BYTES) return fail(res, 413, "That picture is too big to edit here.");
    const [bytes] = await file.download();
    return res.status(200).json({ type, data: Buffer.from(bytes).toString("base64") });
  }

  return { photoSearch: handle };
}

module.exports = { photoSearchActions, searchUrl, cleanResult, PHOTO_SEARCH_LIMIT, MAX_BYTES, LIBRARY_PATH };
