import { describe, expect, it, vi } from "vitest";
vi.mock("../clarityAdmin", async () => ({ cleanClarityId: (await import("../../lib/clarity")).cleanClarityId }));
const { findPasted } = await import("./pasted");

const PK = `pk_${"a1".repeat(17)}`;
const HOOK = "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_ABC-123456";
const TOKEN = `eyJ${"a".repeat(40)}.${"b".repeat(60)}.${"c".repeat(60)}`;

describe("what an owner pastes", () => {
  it.each([
    ["klaviyo", `My key: ${PK}\n`, PK],
    ["mailerlite", `Token\n${TOKEN}`, TOKEN],
    ["discord", ` ${HOOK}?wait=true`, HOOK],
    ["make", "Your address is https://hook.eu2.make.com/abcdefgh12345.", "https://hook.eu2.make.com/abcdefgh12345"],
    ["stallion", "Bearer 12|abcdefghijklmnopqrstuvwxyz", "12|abcdefghijklmnopqrstuvwxyz"],
    ["anyapp", "Send to https://app.example/in/1?x=2", "https://app.example/in/1?x=2"],
    ["tawk", "s1.src='https://embed.tawk.to/5f1a2b3c4d5e6f7a8b9c0d1e/1hq2abcde';", "https://tawk.to/chat/5f1a2b3c4d5e6f7a8b9c0d1e/1hq2abcde"],
    ["clarity", '(window, document, "clarity", "script", "abc12def34");', "abc12def34"],
    ["clarity", "abc12def34", "abc12def34"],
    ["facebook", "<script>fbq('init', '1234567890123456');</script>", "1234567890123456"],
    ["pinterest", "pintrk('load', '2612345678901', {})", "2612345678901"],
    ["tiktok", "ttq.load('C4ABCD1234EFGH5678IJ');", "C4ABCD1234EFGH5678IJ"],
  ] as const)("finds what %s needs in %j", (app, text, value) => {
    expect(findPasted(app, text)).toEqual({ value });
  });

  it.each([
    ["klaviyo", "Ab12Cd", /short public code/],
    ["klaviyo", "pk_12", /Part of the code is missing/],
    ["mailerlite", "eyJhbGci", /Part of the token/],
    ["discord", "https://discord.gg/abc", /invite/],
    ["discord", "https://discord.com/channels/1/2", /link to the channel/],
    ["make", "https://eu2.make.com/123/scenarios", /page in Make/],
    ["anyapp", "http://app.example/in", /safe/],
    ["facebook", "hello", /long number/],
    ["klaviyo", "  ", /Nothing is copied/],
  ] as const)("says what's wrong when %s gets %j", (app, text, words) => {
    const found = findPasted(app, text);
    expect("wrong" in found && found.wrong).toMatch(words);
  });
});
