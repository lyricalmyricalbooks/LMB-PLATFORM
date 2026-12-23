// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
const functionFetch = vi.hoisted(() => vi.fn(async () => new Response("{}")));
vi.mock("./functionsBase", () => ({ functionFetch }));
vi.mock("./trackingGuard", () => ({ inEditorPreview: () => false }));
vi.mock("./ownerDevice", () => ({ looksAutomated: () => false }));
import { noteNewsletterClick } from "./newsletterClick";

const code = `abc-1.${"a".repeat(32)}.p0`;
beforeEach(() => { functionFetch.mockClear(); window.history.replaceState({ idx: 1 }, "", "/"); });

it("tells the server once and takes the code out of the address", () => {
  window.history.replaceState({ idx: 1 }, "", `/books/salt?utm_source=newsletter&utm_campaign=n1&nl=${code}#x`);
  expect(noteNewsletterClick()).toBe(true);
  expect(JSON.parse((functionFetch.mock.calls[0] as any)[1].body)).toEqual({ action: "newsletterClick", issue: "n1", reader: code });
  expect(window.location.href).toMatch(/\/books\/salt\?utm_source=newsletter&utm_campaign=n1#x$/);
  expect(window.history.state).toEqual({ idx: 1 });
  expect(noteNewsletterClick()).toBe(false);
});
it("sends nothing for a broken code or an ordinary visit", () => {
  window.history.replaceState(null, "", "/?nl=junk&utm_campaign=n1");
  expect(noteNewsletterClick()).toBe(false);
  expect(noteNewsletterClick()).toBe(false);
  expect(functionFetch).not.toHaveBeenCalled();
});
