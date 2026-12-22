// The shop helper's settings (agentic layer, step 1, 22 December 2026). The AI runs in the PLATFORM's own Google
// project, asked for by the platform's server account, so its cost is never inside the shared shops project's bill
// (the one services/usage splits between all shops). A shop that never turns the helper on pays nothing for it.
//
//   HELPER                 "off" closes it everywhere (the control room's "Shop helper" switch pauses it too)
//   HELPER_MODEL           the Google model asked, default gemini-3.1-flash-lite
//   HELPER_IN_MICROS_USD   / HELPER_OUT_MICROS_USD  Google's price for one token in and out, in millionths of a US
//                          dollar (default 0.25 and 1.5: US$0.25 and US$1.50 a million, checked 22 December 2026)
//   HELPER_USD_CAD         what a US dollar costs in Canadian dollars (default 1.44)
const text = (value) => (typeof value === "string" ? value.trim() : "");

function number(env, name, fallback, max) {
  const raw = text(env[name]);
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || n > max) throw new Error(`${name} must be a number above 0, at most ${max}`);
  return n;
}

export function readHelperConfig(env = {}) {
  const model = text(env.HELPER_MODEL) || "gemini-3.1-flash-lite";
  if (!/^[a-z0-9][a-z0-9.-]{2,60}$/.test(model)) throw new Error("HELPER_MODEL must be a Google model name");
  return Object.freeze({
    on: text(env.HELPER).toLowerCase() !== "off",
    model,
    inMicros: number(env, "HELPER_IN_MICROS_USD", 0.25, 100),
    outMicros: number(env, "HELPER_OUT_MICROS_USD", 1.5, 100),
    usdCad: number(env, "HELPER_USD_CAD", 1.44, 3),
  });
}
