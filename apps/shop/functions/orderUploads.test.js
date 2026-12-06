import { describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { cleanUploadFilename, storePendingOrderUpload, validateUploadMagicBytes } = require("./orderUploads");

describe("orderUploads", () => {
  it("validates magic bytes and rejects mismatched or SVG payloads", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const svg = Buffer.from("<svg><script>alert(1)</script></svg>");
    expect(validateUploadMagicBytes(png, "image/png")).toBe(true);
    expect(validateUploadMagicBytes(png, "image/jpeg")).toBe(false);
    expect(validateUploadMagicBytes(svg, "image/svg+xml")).toBe(false);
  });

  it("sanitizes filenames and stores validated pending upload", async () => {
    expect(cleanUploadFilename("../../evil name?.png")).toBe("evil_name_.png");
    const saved = [];
    const bucket = {
      file: (path) => ({
        save: vi.fn(async (buf, opts) => saved.push({ path, size: buf.length, opts })),
      }),
    };
    const pdf = Buffer.from("%PDF-1.7\n1 0 obj\n");
    const res = await storePendingOrderUpload({
      bucket,
      shopFilePath: (rel) => `shops/s1/${rel}`,
      filename: "artwork.pdf",
      contentType: "application/pdf",
      base64Data: pdf.toString("base64"),
    });
    expect(res.ok).toBe(true);
    expect(res.file.path).toMatch(/^order-uploads\/pending\/[0-9a-f]{24}\/artwork\.pdf$/);
    expect(saved[0].path).toMatch(/^shops\/s1\/order-uploads\/pending\//);
  });
});
