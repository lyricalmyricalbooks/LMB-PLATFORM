// How the helper's models are asked (22 December 2026). A shop's request is always in Google's Gemini shape
// (request.js); DeepSeek in Google's Model Garden speaks the OpenAI chat shape, so it is turned into that and the answer
// turned back. Both run inside the platform's own Google project, signed in as the platform's server account.

const HOST = "https://aiplatform.googleapis.com/v1";
const TYPES = { OBJECT: "object", STRING: "string", NUMBER: "number", INTEGER: "integer", BOOLEAN: "boolean", ARRAY: "array" };

export const isOpenModel = (model) => String(model).includes("/");

/** Google's schema (upper-case types) as ordinary JSON schema. */
export function toJsonSchema(node) {
  if (!node || typeof node !== "object") return node;
  if (Array.isArray(node)) return node.map(toJsonSchema);
  return Object.fromEntries(Object.entries(node).map(([key, value]) => {
    if (key === "type" && typeof value === "string") return [key, TYPES[value] ?? value.toLowerCase()];
    if (key === "properties") return [key, Object.fromEntries(Object.entries(value ?? {}).map(([name, spec]) => [name, toJsonSchema(spec)]))];
    return [key, key === "items" ? toJsonSchema(value) : value];
  }));
}

/**
 * The request as an open model takes it. The shape wanted is written out in words, not enforced: with the schema
 * enforced, DeepSeek on Google left numbers out and answered thinly (the real-model test, 22 December 2026).
 */
export function toChat(body, model) {
  const config = body.generationConfig ?? {};
  const words = (parts) => parts.map((part) => part.text ?? "").join("\n");
  const messages = [];
  if (body.systemInstruction) messages.push({ role: "system", content: words(body.systemInstruction.parts) });
  for (const turn of body.contents) {
    if (turn.role === "model") messages.push({ role: "assistant", content: words(turn.parts) });
    else messages.push({
      role: "user",
      content: turn.parts.map((part) => (part.text !== undefined
        ? { type: "text", text: part.text }
        : { type: "image_url", image_url: { url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}` } })),
    });
  }
  const schema = config.responseSchema ? toJsonSchema(config.responseSchema) : null;
  if (schema) messages.push({ role: "system", content: `Answer with one JSON object that fits this schema and nothing else:\n${JSON.stringify(schema)}` });
  return {
    model,
    messages,
    max_tokens: config.maxOutputTokens,
    ...(config.temperature === undefined ? {} : { temperature: config.temperature }),
    ...(config.responseMimeType === "application/json"
      ? { response_format: { type: "json_object" } }
      : {}),
  };
}

/** An open model's answer in Google's shape, so nothing that reads it has to know which model wrote it. */
export function fromChat(data) {
  const choice = data?.choices?.[0];
  const text = String(choice?.message?.content ?? "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const usage = data?.usage ?? {};
  const input = Number(usage.prompt_tokens) || 0;
  // Thinking is charged as output, and only the total is sure to include it.
  const output = Math.max(Number(usage.completion_tokens) || 0, (Number(usage.total_tokens) || 0) - input);
  return {
    candidates: text ? [{ content: { role: "model", parts: [{ text }] }, finishReason: choice?.finish_reason === "length" ? "MAX_TOKENS" : "STOP" }] : [],
    // Google charges a tenth for the part of the request it already had at hand (config.js PRICES).
    usageMetadata: { promptTokenCount: input, candidatesTokenCount: output, cachedContentTokenCount: Number(usage.prompt_tokens_details?.cached_tokens) || 0 },
  };
}

async function post(fetch, url, token, body, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` }, body: JSON.stringify(body), signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = (Array.isArray(data) ? data[0] : data)?.error;
      throw Object.assign(new Error(error?.message || `Google answered ${res.status}`), { status: res.status });
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/** A model on Google, asked as the platform's own server account. Answers in Google's shape either way. */
export function googleModel({ fetch, token, projectId }) {
  const base = `${HOST}/projects/${projectId}/locations/global`;
  return async (model, body, { timeoutMs = 25_000 } = {}) => {
    if (!isOpenModel(model)) return post(fetch, `${base}/publishers/google/models/${encodeURIComponent(model)}:generateContent`, token, body, timeoutMs);
    return fromChat(await post(fetch, `${base}/endpoints/openapi/chat/completions`, token, toChat(body, model), timeoutMs));
  };
}
