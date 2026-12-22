export type AiEngine = "ChatGPT" | "Perplexity" | "Claude" | "Gemini" | "Copilot";

// The shop's counter keeps a visit's source as a short key, with dots and spaces varying by how it arrived
// ("chatgpt.com", "chatgpt com", "perplexity"), so keys are compared by their letters.
const AI_KEYS: Array<[AiEngine, RegExp]> = [
  ["ChatGPT", /^(chatgpt(com)?|chatopenaicom|openai)$/],
  ["Perplexity", /^perplexity(ai)?$/],
  ["Claude", /^claude(ai)?$/],
  ["Gemini", /^gemini(googlecom)?$/],
  ["Copilot", /^copilot(microsoftcom)?$/],
];

export function aiEngineOfSourceKey(key: string): AiEngine | null {
  const letters = String(key || "").toLowerCase().replace(/[^a-z]/g, "");
  return AI_KEYS.find(([, pattern]) => pattern.test(letters))?.[0] ?? null;
}

/** Visits and orders that came from AI tools, or null when none did (nothing is shown then). */
export function aiVisitsLine(rows: Array<{ source: string; visits: number; orders: number }>): { visits: number; orders: number } | null {
  const ai = rows.filter((row) => aiEngineOfSourceKey(row.source));
  const visits = ai.reduce((sum, row) => sum + row.visits, 0);
  return visits > 0 ? { visits, orders: ai.reduce((sum, row) => sum + row.orders, 0) } : null;
}
