// Photos in reviews (improvements plan, item 42). A shopper may add up to three photos to a product review once the owner
// has switched it on (settings/website.reviewPhotos, Customers › Reviews).
//
//   sendPhotoReview     shopper: the review and its photos together. It lands "pending", like every review.
//   reviewPhotoDecision admin: show it with its photos, words only, don't show, back to waiting, or delete.
//
// Every photo is drawn again here, which drops the place it was taken and everything else hidden in the file. It is
// kept in review-photos/<review id>/ (storage.rules: the team only). Only "show" gives its files a public address, and any
// later choice takes that address away again. The review lists its files in `heldPhotos` and, while shown, `photos`.
const { featureOn } = require("./shared/featureSwitches");
const crypto = require("crypto");
const { validateUploadMagicBytes } = require("./orderUploads");

const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 6 * 1024 * 1024;
const MAX_PIXELS = 50_000_000;
const EDGE = 1600;
const SMALL_EDGE = 640;
const TYPES = ["image/jpeg", "image/png", "image/webp"];
const HELD = /^review-photos\/[A-Za-z0-9]{10,40}\/[1-3]$/;
const ID = /^[A-Za-z0-9]{10,40}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DECISIONS = { show: "approved", words: "approved", hide: "rejected", wait: "pending" };

const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** The review as it is saved, or the reason it can't be. The same limits as firestore.rules `reviews` create. */
function cleanReview(body) {
  const rating = Number(body?.rating);
  const review = {
    bookId: text(body?.bookId, 200), authorName: text(body?.authorName, 80), rating,
    title: text(body?.title, 200), body: text(body?.body, 4000),
  };
  if (!review.bookId || review.bookId.includes("/")) return { problem: "Which product is this review for?" };
  if (!review.authorName || !review.body) return { problem: "Add your name and a few words." };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { problem: "Pick from one to five stars." };
  return { review };
}

/** The uploaded pictures as bytes, or the reason they can't be used. */
function cleanPhotos(list) {
  if (!Array.isArray(list) || !list.length || list.length > MAX_PHOTOS) return { problem: `Add up to ${MAX_PHOTOS} photos.` };
  const photos = [];
  for (const p of list) {
    const type = String(p?.type || "").toLowerCase();
    const data = typeof p?.data === "string" ? p.data : "";
    if (!TYPES.includes(type) || !data) return { problem: "One of the photos can't be used. Try a JPEG or PNG." };
    if (data.length > MAX_PHOTO_BYTES * 1.4) return { problem: "One of the photos is too big." };
    const bytes = Buffer.from(data, "base64");
    if (bytes.length > MAX_PHOTO_BYTES || !validateUploadMagicBytes(bytes, type)) return { problem: "One of the photos can't be used. Try a JPEG or PNG." };
    photos.push(bytes);
  }
  return { photos };
}

/** Our own copy of a photo, turned upright and with nothing hidden in it. Throws when the picture can't be read. */
async function drawAgain(sharp, bytes) {
  const at = (edge) => sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: "error" })
    .rotate().resize({ width: edge, height: edge, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });
  const big = await at(EDGE);
  const small = await at(SMALL_EDGE);
  return { big: big.data, small: small.data, w: big.info.width, h: big.info.height };
}

const heldOf = (review) => (Array.isArray(review?.heldPhotos) ? review.heldPhotos : []).filter((p) => HELD.test(p?.path || "")).slice(0, MAX_PHOTOS);
const filesOf = (review) => heldOf(review).flatMap((p) => [`${p.path}.webp`, `${p.path}-small.webp`]);

/** Deletes a review's photo files. One already gone counts as deleted; returns the paths that wouldn't go. */
async function deleteReviewPhotos(bucket, review) {
  const left = [];
  for (const path of filesOf(review)) {
    try { await bucket.file(path).delete({ ignoreNotFound: true }); } catch { left.push(path); }
  }
  return left;
}

function reviewPhotoActions({ db, requireAdmin, hitLimit, LIMITS, bucket, remove, sharp = () => require("sharp"), now = () => new Date(), newToken = () => crypto.randomUUID() }) {
  async function sendPhotoReview(req, res) {
    if (!(await hitLimit(db, "reviewPhotos", req, LIMITS.reviewPhotos))) return res.status(429).json({ error: "Too many reviews from here. Please try again later.", code: "busy" });
    try {
      const settings = (await db.collection("settings").doc("website").get()).data() || {};
      if (settings.reviewPhotos !== true || !featureOn(settings, "reviews")) return res.status(403).json({ error: "This shop isn't taking photos.", code: "off" });
      const { review, problem } = cleanReview(req.body);
      if (problem) return res.status(400).json({ error: problem, code: "bad_review" });
      const uploads = cleanPhotos(req.body?.photos);
      if (uploads.problem) return res.status(400).json({ error: uploads.problem, code: "bad_photo" });
      if (!(await db.collection("books").doc(review.bookId).get()).exists) return res.status(404).json({ error: "This product isn't in the shop.", code: "no_product" });

      let drawn;
      try {
        drawn = [];
        for (const bytes of uploads.photos) drawn.push(await drawAgain(sharp(), bytes));
      } catch { return res.status(400).json({ error: "One of the photos can't be used. Try a JPEG or PNG.", code: "bad_photo" }); }

      const ref = db.collection("reviews").doc();
      const heldPhotos = drawn.map((p, i) => ({ path: `review-photos/${ref.id}/${i + 1}`, w: p.w, h: p.h }));
      const store = bucket();
      try {
        for (const [i, p] of drawn.entries()) {
          const options = { contentType: "image/webp", resumable: false, metadata: { cacheControl: "private, max-age=0" } };
          await store.file(`${heldPhotos[i].path}.webp`).save(p.big, options);
          await store.file(`${heldPhotos[i].path}-small.webp`).save(p.small, options);
        }
        const createdAt = now().toISOString();
        const batch = db.batch();
        batch.set(ref, { ...review, status: "pending", createdAt, heldPhotos });
        const email = text(req.body?.email, 254).toLowerCase();
        if (email) batch.set(db.collection("reviewContacts").doc(ref.id), { email, createdAt });
        await batch.commit();
      } catch (err) {
        // Never leave a stranger's photos behind with no review to find them by.
        await deleteReviewPhotos(store, { heldPhotos });
        throw err;
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error("sendPhotoReview failed:", err?.message || err);
      return res.status(502).json({ error: "Your review didn't send. Please try again.", code: "failed" });
    }
  }

  async function reviewPhotoDecision(req, res) {
    if (!(await requireAdmin(req, res))) return;
    const id = String(req.body?.id || "");
    const decision = String(req.body?.decision || "");
    if (!ID.test(id) || (!DECISIONS[decision] && decision !== "delete")) return res.status(400).json({ error: "Unknown choice." });
    try {
      const ref = db.collection("reviews").doc(id);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ error: "This review is gone." });
      const review = snap.data();
      const store = bucket();
      if (decision === "delete") {
        const left = await deleteReviewPhotos(store, review);
        // The review stays while a file does, so Delete can be pressed again.
        if (left.length) return res.status(502).json({ error: "The photos didn't delete. Please try again." });
        const batch = db.batch();
        batch.delete(ref);
        batch.delete(db.collection("reviewContacts").doc(id));
        await batch.commit();
        return res.status(200).json({ ok: true });
      }
      const patch = { status: DECISIONS[decision], photos: remove() };
      if (typeof req.body?.verified === "boolean") patch.verified = req.body.verified;
      if (MONTH.test(req.body?.boughtMonth || "")) patch.boughtMonth = req.body.boughtMonth;
      if (decision === "show") {
        patch.photos = [];
        for (const p of heldOf(review)) {
          const open = async (path) => {
            const token = newToken();
            const file = store.file(path);
            await file.setMetadata({ cacheControl: "public, max-age=3600", metadata: { firebaseStorageDownloadTokens: token } });
            return `https://firebasestorage.googleapis.com/v0/b/${store.name}/o/${encodeURIComponent(file.name)}?alt=media&token=${token}`;
          };
          patch.photos.push({ src: await open(`${p.path}.webp`), small: await open(`${p.path}-small.webp`), w: p.w, h: p.h });
        }
        await ref.update(patch);
      } else {
        // Off the website first, then the address is taken away from the files.
        await ref.update(patch);
        for (const path of filesOf(review)) await store.file(path).setMetadata({ cacheControl: "private, max-age=0", metadata: { firebaseStorageDownloadTokens: null } });
      }
      return res.status(200).json({ ok: true, photos: decision === "show" ? patch.photos : [] });
    } catch (err) {
      console.error("reviewPhotoDecision failed:", err?.message || err);
      return res.status(502).json({ error: "That didn't save. Please try again." });
    }
  }

  return { sendPhotoReview, reviewPhotoDecision };
}

module.exports = { reviewPhotoActions, cleanReview, cleanPhotos, drawAgain, deleteReviewPhotos, heldOf, MAX_PHOTOS };
