// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { resetOpenerFrench } from "./openerShop";
import { QuickFirstService } from "./QuickFirstService";
import type { BookingService } from "../../../shared/bookingTimes";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
it("recovers an interrupted service save without creating a duplicate", async () => {
  const services: BookingService[] = [];
  const save = vi.fn(async (_op: string, body: { service: BookingService }) => {
    services.push(body.service);
    throw new Error("response lost");
  });
  vi.doMock("../bookingsApi", () => ({ readBookingSetup: async () => ({ services }), bookingsAdmin: save }));
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const saved = vi.fn();
  const click = async (word: string) => act(async () => {
    [...host.querySelectorAll("button")].find(b => b.textContent?.trim() === word)!.click();
    await vi.dynamicImportSettled();
  });
  const fill = async (label: string, value: string) => act(async () => {
    const input = document.getElementById([...host.querySelectorAll("label")].find(l => l.textContent === label)!.htmlFor)!;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")!.set!.call(input, value);
    input.dispatchEvent(new Event(input.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
  try {
    act(() => root.render(<QuickFirstService onSaved={saved} onCalendar={vi.fn()} />));
    await click("Français");
    await fill("Nom", "Coupe");
    await click("Paiement à la réservation");
    await fill("Paiement", "deposit");
    await fill("Prix", "55,75");
    await fill("Acompte", "60");
    await click("Enregistrer et continuer");
    expect(save).not.toHaveBeenCalled();
    await fill("Acompte", "15,25");
    await click("Enregistrer et continuer");
    expect(host.textContent).toContain("non confirmé");
    await click("Enregistrer et continuer");
    expect(save).toHaveBeenCalledTimes(1);
    expect(saved).toHaveBeenCalledWith(expect.objectContaining({ name: "Coupe", payment: "deposit", priceMinor: 5575, depositMinor: 1525, active: true }));
  } finally {
    act(() => root.unmount());
    host.remove();
    resetOpenerFrench();
    vi.doUnmock("../bookingsApi");
  }
});
