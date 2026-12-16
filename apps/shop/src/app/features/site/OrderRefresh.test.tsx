// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { publicApi } from "../../lib/publicApi";
import { OrderRefresh } from "./OrderRefresh";

vi.mock("../../lib/publicApi", () => ({ publicApi: { getPublicOrder: vi.fn() } }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

function draw() {
  const host = document.createElement("div");
  const root = createRoot(host);
  const onFresh = vi.fn();
  act(() => root.render(<OrderRefresh orderKey="a" access={{ key: "proof" }} design={{}} onFresh={onFresh} />));
  return { host, onFresh, button: host.querySelector("button")!, close: () => act(() => root.unmount()) };
}

test("refresh reuses access and retries without replacing a displayed order on failure", async () => {
  const { host, button, onFresh, close } = draw();
  const load = vi.mocked(publicApi.getPublicOrder);
  load.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ id: "b" }).mockResolvedValueOnce({ id: "a", status: "shipped" });
  for (let i = 0; i < 2; i++) {
    await act(async () => button.click());
    expect(onFresh).not.toHaveBeenCalled();
    expect(host.textContent).toContain("out of date");
  }
  await act(async () => button.click());
  expect(load).toHaveBeenCalledWith("a", { key: "proof" });
  expect(onFresh).toHaveBeenCalledWith({ id: "a", status: "shipped" });
  expect(host.textContent).toContain("Order refreshed");
  close();
});

test("leaving the order invalidates an in-flight refresh", async () => {
  let finish!: (value: any) => void;
  vi.mocked(publicApi.getPublicOrder).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const { button, onFresh, close } = draw();
  act(() => button.click());
  expect(button.disabled).toBe(true);
  close();
  await act(async () => finish({ id: "a" }));
  expect(onFresh).not.toHaveBeenCalled();
});
