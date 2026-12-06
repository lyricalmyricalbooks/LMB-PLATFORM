export type AiEngine = "ChatGPT" | "Perplexity" | "Claude" | "Gemini" | "Copilot";

const AI_HOSTS: Array<{ engine: AiEngine; pattern: RegExp }> = [
  { engine: "ChatGPT", pattern: /(^|\.)(chatgpt\.com|chat\.openai\.com)$/i },
  { engine: "Perplexity", pattern: /(^|\.)perplexity\.ai$/i },
  { engine: "Claude", pattern: /(^|\.)claude\.ai$/i },
  { engine: "Gemini", pattern: /(^|\.)gemini\.google\.com$/i },
  { engine: "Copilot", pattern: /(^|\.)copilot\.microsoft\.com$/i },
];

/** Classifies whether a visit referrer or `utm_source` originated from an AI answer engine. */
export function classifyAiReferrer(referrerUrl: string, utmSource = ""): { isAi: boolean; engine: AiEngine | null } {
  const src = String(utmSource || "").trim().toLowerCase();
  if (src === "chatgpt" || src === "openai") return { isAi: true, engine: "ChatGPT" };
  if (src === "perplexity") return { isAi: true, engine: "Perplexity" };
  if (src === "claude") return { isAi: true, engine: "Claude" };
  if (src === "gemini") return { isAi: true, engine: "Gemini" };
  if (src === "copilot") return { isAi: true, engine: "Copilot" };

  try {
    const host = new URL(String(referrerUrl || "")).hostname.toLowerCase();
    for (const entry of AI_HOSTS) {
      if (entry.pattern.test(host)) return { isAi: true, engine: entry.engine };
    }
  } catch {
    // Not a URL
  }
  return { isAi: false, engine: null };
}

/** Aggregates AI referral sessions, conversions, and revenue by AI engine. */
export function summarizeAiTraffic(
  visits: Array<{ referrer?: string; utmSource?: string }>,
  orders: Array<{ referrer?: string; utmSource?: string; total?: number; practice?: boolean; paymentStatus?: string }>,
): {
  totalAiSessions: number;
  totalAiOrders: number;
  totalAiRevenue: number;
  conversionRatePct: number;
  byEngine: Array<{ engine: AiEngine; sessions: number; orders: number; revenue: number }>;
} {
  const map = new Map<AiEngine, { engine: AiEngine; sessions: number; orders: number; revenue: number }>();
  const ensure = (engine: AiEngine) => {
    if (!map.has(engine)) map.set(engine, { engine, sessions: 0, orders: 0, revenue: 0 });
    return map.get(engine)!;
  };

  let totalAiSessions = 0;
  for (const v of visits || []) {
    const cls = classifyAiReferrer(v?.referrer || "", v?.utmSource || "");
    if (cls.isAi && cls.engine) {
      totalAiSessions += 1;
      ensure(cls.engine).sessions += 1;
    }
  }

  let totalAiOrders = 0;
  let totalAiRevenue = 0;
  for (const o of orders || []) {
    if (!o || o.practice === true || (o.paymentStatus && o.paymentStatus !== "paid")) continue;
    const cls = classifyAiReferrer(o.referrer || "", o.utmSource || "");
    if (cls.isAi && cls.engine) {
      const rev = Math.max(0, Number(o.total) || 0);
      totalAiOrders += 1;
      totalAiRevenue = Math.round((totalAiRevenue + rev) * 100) / 100;
      const row = ensure(cls.engine);
      row.orders += 1;
      row.revenue = Math.round((row.revenue + rev) * 100) / 100;
    }
  }

  return {
    totalAiSessions,
    totalAiOrders,
    totalAiRevenue,
    conversionRatePct: totalAiSessions > 0 ? Math.round((totalAiOrders / totalAiSessions) * 1000) / 10 : 0,
    byEngine: [...map.values()].sort((a, b) => b.revenue - a.revenue || b.sessions - a.sessions),
  };
}
