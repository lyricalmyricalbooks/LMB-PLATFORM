// Zero-dependency Google Cloud Storage REST upload + IAM V4 signed URL generator for services/export/export.js.
import { createHash } from "node:crypto";

const STORAGE_UPLOAD = (bucket, objectPath) =>
  `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(bucket)}/o?uploadType=media&name=${encodeURIComponent(objectPath)}`;
const IAM_SIGN_BLOB = (account) =>
  `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(account)}:signBlob`;

const sha256Hex = (text) => createHash("sha256").update(text, "utf8").digest("hex");

function encodeRfc3986Path(path) {
  return path.split("/").map((seg) => encodeURIComponent(seg)).join("/");
}

/**
 * Returns a `{ write(path, content, { contentType }), signedUrl(path, { expiresAt }) }` storage client.
 */
export function createGcsExportStorage({ bucket, serviceAccount, fetch = globalThis.fetch, token, now = () => new Date() }) {
  if (!bucket || typeof fetch !== "function" || typeof token !== "function") {
    throw new Error("GCS export storage needs bucket, fetch, and token");
  }

  return {
    async write(objectPath, content, { contentType = "application/octet-stream" } = {}) {
      const body = typeof content === "string" ? Buffer.from(content, "utf8") : content;
      const res = await fetch(STORAGE_UPLOAD(bucket, objectPath), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${await token()}`,
          "Content-Type": contentType,
        },
        body,
      });
      if (!res.ok) throw new Error(`GCS upload answered ${res.status}`);
      return { path: objectPath };
    },

    async signedUrl(objectPath, { expiresAt } = {}) {
      if (!serviceAccount) throw new Error("GCS signedUrl needs serviceAccount");
      const nowDate = now();
      const expiryMs = expiresAt ? Date.parse(expiresAt) : nowDate.getTime() + 7 * 86_400_000;
      const ttlSeconds = Math.min(7 * 86_400, Math.max(60, Math.floor((expiryMs - nowDate.getTime()) / 1000)));
      const stamp = nowDate.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
      const datestamp = stamp.slice(0, 8);
      const scope = `${datestamp}/auto/storage/goog4_request`;
      const host = "storage.googleapis.com";
      const canonicalUri = `/${encodeURIComponent(bucket)}/${encodeRfc3986Path(objectPath)}`;
      const queryParams = new URLSearchParams([
        ["X-Goog-Algorithm", "GOOG4-RSA-SHA256"],
        ["X-Goog-Credential", `${serviceAccount}/${scope}`],
        ["X-Goog-Date", stamp],
        ["X-Goog-Expires", String(ttlSeconds)],
        ["X-Goog-SignedHeaders", "host"],
      ]);
      queryParams.sort();
      const canonicalQuery = queryParams.toString();
      const canonicalRequest = ["GET", canonicalUri, canonicalQuery, `host:${host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
      const stringToSign = ["GOOG4-RSA-SHA256", stamp, scope, sha256Hex(canonicalRequest)].join("\n");

      const signRes = await fetch(IAM_SIGN_BLOB(serviceAccount), {
        method: "POST",
        headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ payload: Buffer.from(stringToSign, "utf8").toString("base64") }),
      });
      if (!signRes.ok) throw new Error(`IAM signBlob answered ${signRes.status}`);
      const signJson = await signRes.json();
      const signatureHex = Buffer.from(String(signJson.signedBlob ?? ""), "base64").toString("hex");
      return `https://${host}${canonicalUri}?${canonicalQuery}&X-Goog-Signature=${signatureHex}`;
    },
  };
}
