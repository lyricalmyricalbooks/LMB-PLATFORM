import { afterEach, expect, test, vi } from "vitest";

const functionFetch = vi.fn();
vi.mock("../../../lib/functionsBase", () => ({ functionFetch }));
const { checkSignInCode, codeDigits, sendSignInCode } = await import("./signInCode");
const reply = (status: number, body: unknown) => functionFetch.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
afterEach(() => functionFetch.mockReset());

test("a pasted code keeps only its six digits", () => {
  expect(codeDigits("042 917")).toBe("042917");
  expect(codeDigits("Your code is 042917.")).toBe("042917");
  expect(codeDigits("0429171234")).toBe("042917");
});

test("the code is asked for and handed back with the page's own id", async () => {
  reply(200, { ok: true, id: "abc" });
  expect(await sendSignInCode("maya@example.com", "fr")).toBe("abc");
  expect(JSON.parse(functionFetch.mock.calls[0][1].body)).toEqual({ action: "signInCodeSend", email: "maya@example.com", lang: "fr" });
  reply(200, { ok: true, link: "https://shop.example/go" });
  expect(await checkSignInCode("abc", "maya@example.com", "042917")).toBe("https://shop.example/go");
});

test("every refusal becomes plain words, never the server's own", async () => {
  reply(400, { code: "wrong_code" });
  await expect(checkSignInCode("a", "m", "1")).rejects.toMatchObject({ copyKey: "accountCodeWrongError" });
  reply(410, { code: "expired" });
  await expect(checkSignInCode("a", "m", "1")).rejects.toMatchObject({ copyKey: "accountCodeExpiredError" });
  reply(429, { code: "too_many" });
  await expect(sendSignInCode("m", "en")).rejects.toMatchObject({ copyKey: "accountCodeTooManyError" });
  reply(502, { error: "Email provider said no" });
  await expect(sendSignInCode("m", "en")).rejects.toMatchObject({ copyKey: "accountCodeSendError" });
  functionFetch.mockRejectedValueOnce(new Error("offline"));
  await expect(checkSignInCode("a", "m", "1")).rejects.toMatchObject({ copyKey: "accountCodeCheckError" });
});
