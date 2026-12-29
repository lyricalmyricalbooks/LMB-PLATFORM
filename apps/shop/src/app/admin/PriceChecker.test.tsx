// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

vi.mock("./api", () => ({ adminApi: {
  getAllBooks: async () => [{ id: "a", title: "Spring print", price: 20, status: "draft" }, { id: "b", title: "Other draft", price: 5, status: "draft" }],
  getShippingProfiles: async () => [], getSettings: async () => ({}), getShippoConfig: async () => null,
} }));
import { PriceChecker } from "./PriceChecker";

const show = async (dest: string, look: () => void) => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(<PriceChecker start={{ id: "a", quantity: 2, dest }} onClose={() => {}} />)); await act(async () => {});
  look();
  await act(async () => root.unmount());
};

it("keeps the product being tried, even while it is a draft", () => show("CA", () => {
  expect(document.querySelector(".pc-things")!.textContent).toContain("Spring print");
  expect(document.body.textContent).not.toContain("Other draft");
}));

it("prices the state it shows when only a country was picked", () => show("US", () => {
  expect(document.body.textContent).toContain("2 items to Alabama, United States");
}));
