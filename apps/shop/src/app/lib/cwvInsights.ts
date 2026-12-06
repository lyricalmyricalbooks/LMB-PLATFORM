export type CwvSample = {
  lcpMs?: number;
  inpMs?: number;
  cls?: number;
  path?: string;
};

export type CwvStatus = "good" | "needs_improvement" | "poor";

export type CwvSummary = {
  sampleCount: number;
  p75: { lcpMs: number; inpMs: number; cls: number };
  status: { lcp: CwvStatus; inp: CwvStatus; cls: CwvStatus };
  diagnostics: string[];
};

function percentile75(values: number[]): number {
  const sorted = values.filter((n) => Number.isFinite(n) && n >= 0).sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.75) - 1);
  return sorted[idx];
}

function classify(val: number, goodMax: number, niMax: number): CwvStatus {
  if (val <= goodMax) return "good";
  if (val <= niMax) return "needs_improvement";
  return "poor";
}

/**
 * Evaluates Real-User Monitoring (RUM) Core Web Vitals using Google's 75th-percentile thresholds:
 * LCP <= 2500ms, INP <= 200ms, CLS <= 0.1. Returns plain-English diagnostics for shop owners.
 */
export function evaluateCwvSamples(samples: CwvSample[]): CwvSummary {
  const list = Array.isArray(samples) ? samples : [];
  const lcpMs = Math.round(percentile75(list.map((s) => Number(s.lcpMs))));
  const inpMs = Math.round(percentile75(list.map((s) => Number(s.inpMs))));
  const cls = Math.round(percentile75(list.map((s) => Number(s.cls))) * 1000) / 1000;

  const status = {
    lcp: classify(lcpMs, 2500, 4000),
    inp: classify(inpMs, 200, 500),
    cls: classify(cls, 0.1, 0.25),
  };

  const diagnostics: string[] = [];
  if (status.lcp !== "good") {
    diagnostics.push("Product hero photos are taking too long to appear on phones. Resize photos to WebP/AVIF and keep the top banner lightweight.");
  }
  if (status.inp !== "good") {
    diagnostics.push("Buttons and variant pickers feel sluggish on mobile. Defer optional third-party ad pixels or chat widgets.");
  }
  if (status.cls !== "good") {
    diagnostics.push("Page layout shifts while loading. Make sure every product photo and banner keeps a fixed aspect ratio.");
  }

  return { sampleCount: list.length, p75: { lcpMs, inpMs, cls }, status, diagnostics };
}

/** Builds AVIF + WebP `<source>` srcset descriptors and explicit dimensions to prevent layout shift (CLS = 0). */
export function buildResponsivePictureSources(baseUrl: string, widths: number[] = [400, 800, 1200]) {
  const clean = String(baseUrl || "").trim();
  const list = widths.filter((w) => Number.isFinite(w) && w > 0).sort((a, b) => a - b);
  const stripExt = clean.replace(/\.(jpe?g|png|webp|avif)(\?.*)?$/i, "");
  const query = (clean.match(/\?.*$/) || [""])[0];

  return {
    avifSrcSet: list.map((w) => `${stripExt}_${w}w.avif${query} ${w}w`).join(", "),
    webpSrcSet: list.map((w) => `${stripExt}_${w}w.webp${query} ${w}w`).join(", "),
    sizes: "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 800px",
  };
}
