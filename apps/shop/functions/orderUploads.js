// Customer file uploads for custom/commission product add-ons (WordPress parity Phase 3).
// Validates magic bytes (JPEG, PNG, WebP, PDF only — never SVG/HTML/executables) and size limits,
// writing under `shops/<shopId>/order-uploads/pending/<token>/<safeName>`.
const crypto = require("crypto");

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const MAX_DEFAULT_BYTES = 10 * 1024 * 1024;

function cleanUploadFilename(name) {
  const base = String(name || "upload")
    .split(/[/\\]/)
    .pop()
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .slice(0, 80);
  return base || "upload";
}

function validateUploadMagicBytes(buffer, contentType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;
  const type = String(contentType || "").toLowerCase();
  if (!ALLOWED_TYPES.has(type)) return false;
  if (type === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (type === "image/png") {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (type === "image/webp") {
    return buffer.length >= 12
      && buffer.subarray(0, 4).toString("ascii") === "RIFF"
      && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  }
  if (type === "application/pdf") {
    return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  return false;
}

async function storePendingOrderUpload({ bucket, shopFilePath, filename, contentType, base64Data, maxBytes = MAX_DEFAULT_BYTES }) {
  const type = String(contentType || "").toLowerCase().trim();
  if (!ALLOWED_TYPES.has(type)) {
    return { ok: false, status: 400, error: "Only JPEG, PNG, WebP, or PDF files are accepted." };
  }
  const raw = String(base64Data || "").replace(/^data:[^;]+;base64,/, "");
  const buffer = Buffer.from(raw, "base64");
  if (!buffer.length || buffer.length > maxBytes) {
    return { ok: false, status: 400, error: `File must be under ${Math.round(maxBytes / (1024 * 1024))} MB.` };
  }
  if (!validateUploadMagicBytes(buffer, type)) {
    return { ok: false, status: 400, error: "The file contents don't match its file type." };
  }
  const safeName = cleanUploadFilename(filename);
  const token = crypto.randomBytes(12).toString("hex");
  const relPath = `order-uploads/pending/${token}/${safeName}`;
  const fullPath = typeof shopFilePath === "function" ? shopFilePath(relPath) : relPath;
  await bucket.file(fullPath).save(buffer, {
    contentType: type,
    metadata: { cacheControl: "private, max-age=0" },
  });
  return {
    ok: true,
    file: { path: relPath, name: safeName, contentType: type, size: buffer.length },
  };
}

module.exports = {
  ALLOWED_TYPES,
  cleanUploadFilename,
  validateUploadMagicBytes,
  storePendingOrderUpload,
};
