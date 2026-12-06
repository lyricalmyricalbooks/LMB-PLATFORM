import { describe, it, expect } from "vitest";
import { shouldRegisterStoreSw } from "./pwaRegister";

describe("pwaRegister", () => {
  it("registers on live custom/hosted domains and skips localhost, iframes, and previews", () => {
    expect(shouldRegisterStoreSw({ hostname: "press.example", hasServiceWorker: true })).toBe(true);
    expect(shouldRegisterStoreSw({ hostname: "localhost", hasServiceWorker: true })).toBe(false);
    expect(shouldRegisterStoreSw({ hostname: "127.0.0.1", hasServiceWorker: true })).toBe(false);
    expect(shouldRegisterStoreSw({ hostname: "press.example", inIframe: true, hasServiceWorker: true })).toBe(false);
    expect(shouldRegisterStoreSw({ hostname: "press.example", search: "?preview=true", hasServiceWorker: true })).toBe(false);
    expect(shouldRegisterStoreSw({ hostname: "press.example", hasServiceWorker: false })).toBe(false);
  });
});
