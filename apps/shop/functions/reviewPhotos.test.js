import { beforeEach, describe, expect, it } from "vitest";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const sharp = require("sharp");
const { reviewPhotoActions, deleteReviewPhotos } = require("./reviewPhotos");
const { reviewErasure } = require("./privacyData");

const GONE = Symbol("gone");
let docs, files, res, actions, allowed, admin, failSaves;

const snapOf = (path) => ({ exists: docs.has(path), data: () => docs.get(path) });
const docRef = (path) => ({
  id: path.split("/").pop(), path,
  get: async () => snapOf(path),
  update: async (patch) => {
    const next = { ...docs.get(path), ...patch };
    for (const [k, v] of Object.entries(next)) if (v === GONE) delete next[k];
    docs.set(path, next);
  },
});
const db = {
  collection: (name) => ({ doc: (id = "Review1234567890abcd") => docRef(`${name}/${id}`) }),
  batch: () => {
    const ops = [];
    return { set: (r, d) => ops.push(() => docs.set(r.path, d)), delete: (r) => ops.push(() => docs.delete(r.path)), commit: async () => ops.forEach((f) => f()) };
  },
};
const bucket = {
  name: "test-bucket",
  file: (path) => ({
    name: `shops/s1/${path}`,
    save: async (data, options) => { if (failSaves && path.includes("/2")) throw new Error("full"); files.set(path, { data, cacheControl: options.metadata.cacheControl, token: null }); },
    setMetadata: async (m) => Object.assign(files.get(path), { cacheControl: m.cacheControl, token: m.metadata.firebaseStorageDownloadTokens }),
    delete: async () => { files.delete(path); },
  }),
};
const call = async (handler, body) => {
  res = { code: 0, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ body, headers: {} }, res);
  return res;
};
// A sideways phone photo that says where it was taken.
const phonePhoto = async (width = 2000, height = 1200) => ({
  type: "image/jpeg",
  data: (await sharp({ create: { width, height, channels: 3, background: "#884422" } }).jpeg()
    .withExif({ IFD0: { Make: "SecretCam" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "43/1 39/1 0/1" } }).withMetadata({ orientation: 6 }).toBuffer()).toString("base64"),
});
const review = { bookId: "b1", authorName: " Priya ", rating: 5, body: "It lives by my kettle now.", email: "Priya@Example.com", status: "approved", photos: [] };

beforeEach(() => {
  docs = new Map([["settings/website", { reviewPhotos: true }], ["books/b1", { title: "Low Tide" }]]);
  files = new Map(); allowed = true; admin = true; failSaves = false;
  let n = 0;
  actions = reviewPhotoActions({
    db, bucket: () => bucket, remove: () => GONE, LIMITS: { reviewPhotos: {} }, hitLimit: async () => allowed,
    requireAdmin: async (_req, r) => { if (!admin) { r.status(403).json({}); return null; } return { email: "owner@example.com" }; },
    newToken: () => `token-${++n}`, now: () => new Date("2026-12-23T10:00:00Z"),
  });
});

const send = async (extra = {}) => call(actions.sendPhotoReview, { ...review, photos: [await phonePhoto()], ...extra });

describe("a review with photos", () => {
  it("lands waiting, with private files that no longer say where they were taken", async () => {
    expect((await send()).code).toBe(200);
    const [path, saved] = [...docs].find(([k]) => k.startsWith("reviews/"));
    expect(saved).toEqual({
      bookId: "b1", authorName: "Priya", rating: 5, title: "", body: "It lives by my kettle now.", status: "pending", createdAt: "2026-12-23T10:00:00.000Z",
      heldPhotos: [{ path: `review-photos/${path.slice(8)}/1`, w: 960, h: 1600 }],
    });
    expect(docs.get(path.replace("reviews", "reviewContacts")).email).toBe("priya@example.com");
    expect(files.size).toBe(2);
    for (const f of files.values()) {
      const meta = await sharp(f.data).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.exif).toBeUndefined();
      expect(f.token).toBeNull();
      expect(f.cacheControl).toContain("private");
    }
  });

  it("is refused while the shop hasn't switched photos on, for an unknown product, too many photos, or a busy sender", async () => {
    docs.set("settings/website", {});
    expect((await send()).body.code).toBe("off");
    docs.set("settings/website", { reviewPhotos: true });
    expect((await send({ bookId: "nope" })).code).toBe(404);
    const one = await phonePhoto(50, 50);
    expect((await send({ photos: [one, one, one, one] })).code).toBe(400);
    expect((await send({ photos: [] })).code).toBe(400);
    expect((await send({ rating: 9 })).code).toBe(400);
    allowed = false;
    expect((await send()).code).toBe(429);
    expect(files.size).toBe(0);
  });

  it("is refused when a file only pretends to be a photo", async () => {
    const fake = (bytes, type = "image/jpeg") => ({ type, data: Buffer.from(bytes).toString("base64") });
    expect((await send({ photos: [fake("<svg onload=x>", "image/svg+xml")] })).code).toBe(400);
    expect((await send({ photos: [fake("<html>")] })).code).toBe(400);
    expect((await send({ photos: [fake([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])] })).body.code).toBe("bad_photo");
    expect([...docs.keys()].some((k) => k.startsWith("reviews/"))).toBe(false);
  });

  it("leaves no photo behind when saving fails half way", async () => {
    failSaves = true;
    const p = await phonePhoto(50, 50);
    expect((await send({ photos: [p, p] })).code).toBe(502);
    expect(files.size).toBe(0);
  });
});

describe("what the owner decides", () => {
  const id = "Review1234567890abcd";
  const decide = (decision, extra = {}) => call(actions.reviewPhotoDecision, { id, decision, ...extra });
  const saved = () => docs.get(`reviews/${id}`);

  it("Show gives the photos an address; every other choice takes it away again", async () => {
    await send();
    await decide("show", { verified: true, boughtMonth: "2026-03" });
    expect(saved()).toMatchObject({ status: "approved", verified: true, boughtMonth: "2026-03" });
    expect(saved().photos[0].src).toBe(`https://firebasestorage.googleapis.com/v0/b/test-bucket/o/${encodeURIComponent(`shops/s1/review-photos/${id}/1.webp`)}?alt=media&token=token-1`);
    for (const [choice, status] of [["words", "approved"], ["hide", "rejected"], ["wait", "pending"]]) {
      await decide("show");
      expect([...files.values()].every((f) => f.token)).toBe(true);
      await decide(choice);
      expect(saved().status).toBe(status);
      expect(saved().photos).toBeUndefined();
      expect([...files.values()].every((f) => f.token === null)).toBe(true);
    }
  });

  it("Delete takes the files, the review and the email together", async () => {
    await send();
    await decide("delete");
    expect(files.size).toBe(0);
    expect(saved()).toBeUndefined();
    expect(docs.has(`reviewContacts/${id}`)).toBe(false);
  });

  it("is for the team only", async () => {
    await send(); admin = false;
    expect((await decide("show")).code).toBe(403);
    expect(saved().status).toBe("pending");
  });
});

describe("a privacy erase", () => {
  it("takes the photos off in every mode, and only ever deletes review photo files", async () => {
    for (const mode of ["anonymize", "unpublish", "remove-text"]) expect(reviewErasure(mode)).toMatchObject({ photos: [], heldPhotos: [] });
    files.set("review-photos/Review1234567890abcd/1.webp", {}); files.set("assets/logo.png.webp", {});
    await deleteReviewPhotos(bucket, { heldPhotos: [{ path: "review-photos/Review1234567890abcd/1" }, { path: "assets/logo.png" }] });
    expect([...files.keys()]).toEqual(["assets/logo.png.webp"]);
  });
});
