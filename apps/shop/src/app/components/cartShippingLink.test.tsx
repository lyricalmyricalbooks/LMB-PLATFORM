// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { CartShippingPreview } from "./CartShippingPreview";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
import { functionFetch } from "../lib/functionsBase";
import { readCartDestination, parcelSignature, saveCartDestination } from "../features/site/cartDestination";
vi.mock("../lib/functionsBase", () => ({ functionFetch: vi.fn() }));
const cart = [{ id: "a", quantity: 1 }];
const price = (n: number) => `$${n}`;
function draw(design: any) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<CartShippingPreview cart={cart} design={design} formatPrice={price} onEstimate={() => {}} />));
  return { host, root };
}

// Plan "Starters on par", step 5: a calmer bag shows the shipping estimate behind one link.
describe("shipping estimate behind a link", () => {
  beforeEach(() => { document.body.replaceChildren(); sessionStorage.clear(); });

  it("shows the form straight away by default", () => {
    const { host } = draw({});
    expect(host.querySelector("form")).not.toBeNull();
  });

  it("shows one link first, opens the form on a click and moves to the country box", () => {
    const { host } = draw({ cartDrawerShippingPreviewLayout: "link" });
    expect(host.querySelector("form")).toBeNull();
    const link = host.querySelector("button")!;
    expect(link.textContent).toBe("Estimate shipping");
    expect(link.getAttribute("aria-expanded")).toBe("false");
    act(() => link.click());
    expect(host.querySelector("form")).not.toBeNull();
    expect(document.activeElement?.tagName).toBe("SELECT");
  });

  it("follows Studio live: switching back to open shows the form without a reload", () => {
    const { host, root } = draw({ cartDrawerShippingPreviewLayout: "link" });
    act(() => root.render(<CartShippingPreview cart={cart} design={{}} formatPrice={price} onEstimate={() => {}} />));
    expect(host.querySelector("form")).not.toBeNull();
  });

  it("opens straight away for a shopper who already estimated", () => {
    sessionStorage.setItem("lm-cart-destination-v1", JSON.stringify({ country: "Canada", postalCode: "A1A 1A1" }));
    const { host } = draw({ cartDrawerShippingPreviewLayout: "link" });
    expect(host.querySelector("form")).not.toBeNull();
  });
});

it("retains a returned shopper's service on refresh and requests a new choice after repricing", async () => {
  const rate = { id: "rush", name: "Express", price: 15, deliveryDays: "2–3" };
  saveCartDestination({ country: "Canada", postalCode: "M6G 3H1", rate: { ...rate, signature: parcelSignature(cart) } });
  const { host, root } = draw({});
  const refresh = async (amount: number) => {
    vi.mocked(functionFetch).mockResolvedValueOnce(new Response(JSON.stringify({
      quotes: [{ id: "slow", name: "Standard", price: 5 }, { ...rate, price: amount }]
    })));
    await act(async () => { host.querySelector("form")!.requestSubmit(); });
  };
  await refresh(15);
  expect(host.querySelector("[data-delivery-estimate]")?.textContent).toContain("2–3 business days");
  expect(host.querySelectorAll("[data-delivery-estimate]")).toHaveLength(1);
  expect(host.querySelectorAll("input[type=radio]")[1]).toHaveProperty("checked", true);
  await refresh(20);
  expect(host.querySelector("input:checked")).toBeNull();
  expect(host.textContent).toContain("Your shipping estimate has changed");
  act(() => root.unmount());
  sessionStorage.clear();
});

it("clears the saved destination and ignores a late estimate response", async () => {
  saveCartDestination({ country: "Canada", postalCode: "M6G 3H1" });
  const { host, root } = draw({});
  let finish!: (response: Response) => void;
  vi.mocked(functionFetch).mockReturnValueOnce(new Promise<Response>(resolve => { finish = resolve; }));
  act(() => host.querySelector("form")!.requestSubmit());
  act(() => host.querySelector<HTMLButtonElement>('form button[type="button"]')!.click());
  await act(async () => { finish(new Response(JSON.stringify({ quotes: [{ id: "rush", name: "Express", price: 5 }] }))); });
  expect(readCartDestination()).toBeNull();
  expect(host.querySelector<HTMLInputElement>('input[autocomplete="postal-code"]')?.value).toBe("");
  expect(host.querySelector("fieldset")).toBeNull();
  expect(document.activeElement).toBe(host.querySelector("select"));
  act(() => root.unmount());
});
