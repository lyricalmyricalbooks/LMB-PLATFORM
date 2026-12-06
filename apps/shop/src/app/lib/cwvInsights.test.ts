import { describe, it, expect } from "vitest";
import { evaluateCwvSamples, buildResponsivePictureSources } from "./cwvInsights";

describe("cwvInsights (Pillar 4)", () => {
  it("computes p75 CWV metrics and flags plain-English diagnostics", () => {
    const res = evaluateCwvSamples([
      { lcpMs: 1800, inpMs: 90, cls: 0.02 },
      { lcpMs: 2100, inpMs: 120, cls: 0.04 },
      { lcpMs: 3200, inpMs: 260, cls: 0.05 },
      { lcpMs: 3500, inpMs: 300, cls: 0.08 },
    ]);
    expect(res.p75.lcpMs).toBe(3200);
    expect(res.p75.inpMs).toBe(260);
    expect(res.status.lcp).toBe("needs_improvement");
    expect(res.status.inp).toBe("needs_improvement");
    expect(res.status.cls).toBe("good");
    expect(res.diagnostics).toHaveLength(2);
  });

  it("builds AVIF and WebP responsive srcset descriptors", () => {
    const src = buildResponsivePictureSources("https://cdn.example.com/book.jpg?v=2", [400, 800]);
    expect(src.avifSrcSet).toBe("https://cdn.example.com/book_400w.avif?v=2 400w, https://cdn.example.com/book_800w.avif?v=2 800w");
    expect(src.webpSrcSet).toBe("https://cdn.example.com/book_400w.webp?v=2 400w, https://cdn.example.com/book_800w.webp?v=2 800w");
  });
});
