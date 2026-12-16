// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { OrderHistorySearch } from "./OrderHistorySearch";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

test("combines accented item titles, order numbers and status and clears both filters", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const orders = [
    { orderId: "001-A", items: [{ title: "Été à Québec" }], fulfillmentStatus: "shipped", paymentStatus: "paid" },
    { orderId: "002-B", fulfillmentStatus: "delivered", paymentStatus: "paid" },
  ];
  act(() => root.render(<OrderHistorySearch orders={orders} design={{}}>{rows => <output>{rows.map(o => o.orderId).join(",")}</output>}</OrderHistorySearch>));
  const input = host.querySelector("input")!;
  const select = host.querySelector("select")!;
  const output = host.querySelector("output")!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "#001 ete quebec");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(output.textContent).toBe("001-A");
  act(() => {
    select.value = "accountDelivered";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(output.textContent).toBe("");
  expect(host.textContent).toContain("No matching orders");
  act(() => host.querySelector("button")!.click());
  expect(output.textContent).toBe("001-A,002-B");
  act(() => root.unmount());
});
