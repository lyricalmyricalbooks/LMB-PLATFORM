// The shop helper's settings (agentic layer, step 1, 22 December 2026). The AI runs in the PLATFORM's own Google
// project, asked for by the platform's server account, so its cost is never inside the shared shops project's bill
// (the one services/usage splits between all shops). A shop that never turns the helper on pays nothing for it.
//
//   HELPER                 "off" closes it everywhere (the control room's "Shop helper" switch pauses it too)
//   HELPER_MODEL           the model asked first, default DeepSeek V4.1 Flash in Google's Model Garden (Julian,
//                          22 December 2026: the one the inventory app uses). Google offers it as a preview.
//   HELPER_BACKUP_MODEL    asked when the first can't answer, and for PDFs (DeepSeek reads words and photos only),
//                          default gemini-3.1-flash-lite
//   HELPER_IN_MICROS_USD   / HELPER_OUT_MICROS_USD  the first model's price for one token in and out, in millionths of a
//                          US dollar, when it isn't one listed below
//   HELPER_USD_CAD         what a US dollar costs in Canadian dollars (default 1.44)
const text = (value) => (typeof value === "string" ? value.trim() : "");

/** US dollars a million tokens, in and out, checked 22 December 2026 (Google's model cards). */
export const PRICES = Object.freeze({
  "deepseek-ai/deepseek-v4.1-flash-maas": [0.3, 1.2],
  "gemini-3.1-flash-lite": [0.25, 1.5],
});

function number(env, name, fallback, max) {
  const raw = text(env[name]);
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || n > max) throw new Error(`${name} must be a number above 0, at most ${max}`);
  return n;
}

function modelName(env, name, fallback) {
  const model = text(env[name]) || fallback;
  if (!/^([a-z0-9][a-z0-9.-]{1,40}\/)?[a-z0-9][a-z0-9.-]{2,60}$/.test(model)) throw new Error(`${name} must be a Google model name`);
  return model;
}

export function readHelperConfig(env = {}) {
  const model = modelName(env, "HELPER_MODEL", "deepseek-ai/deepseek-v4.1-flash-maas");
  const backup = modelName(env, "HELPER_BACKUP_MODEL", "gemini-3.1-flash-lite");
  const [inPrice, outPrice] = PRICES[model] ?? PRICES["gemini-3.1-flash-lite"];
  const inMicros = number(env, "HELPER_IN_MICROS_USD", inPrice, 100);
  const outMicros = number(env, "HELPER_OUT_MICROS_USD", outPrice, 100);
  const [backupIn, backupOut] = PRICES[backup] ?? [inMicros, outMicros];
  return Object.freeze({
    on: text(env.HELPER).toLowerCase() !== "off",
    model,
    backup,
    inMicros,
    outMicros,
    prices: Object.freeze({ [backup]: { in: backupIn, out: backupOut }, [model]: { in: inMicros, out: outMicros } }),
    usdCad: number(env, "HELPER_USD_CAD", 1.44, 3),
  });
}
