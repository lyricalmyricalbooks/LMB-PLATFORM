// @vitest-environment jsdom
import React, { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it, vi } from "vitest";
import { AlertsPill, useAlertDismissals, visibleAlerts } from "./AdminAlerts.tsx";
import { AlertsPage } from "./AlertsPage.tsx";
import type { AdminAlert } from "./adminAlerts";
import type { AlertHides } from "./alertHides";
import type { AlertWays } from "./alertWays";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
beforeEach(() => { container = document.createElement("div"); document.body.replaceChildren(container); try { localStorage.clear(); sessionStorage.clear(); } catch {} });

const a = (id: string, tone: AdminAlert["tone"], action: AdminAlert["action"] = "orders"): AdminAlert =>
  ({ id, tone, title: `Title ${id}`, detail: `Detail ${id}`, orderIds: ["o1"], action });

/** The shop's account, in memory; `fails` is a device that can't reach it. */
let account: AlertHides | null = null, fails = false;
const store = {
  load: async () => { if (fails) throw new Error("offline"); return account; },
  save: async (h: AlertHides) => { if (fails) throw new Error("offline"); account = h; },
};
beforeEach(() => { account = null; fails = false; });

/** The Dashboard's wiring: one hidden list feeding both the pill and the page. */
function Harness({ alerts, ...handlers }: { alerts: AdminAlert[] } & Partial<AlertWays>) {
  const hides = useAlertDismissals(store);
  const shown = visibleAlerts(alerts, hides.hides);
  const [opened, setOpened] = useState(0);
  return (
    <>
      <AlertsPill alerts={shown} onOpen={() => setOpened((n) => n + 1)} />
      <span data-opened={opened} />
      <AlertsPage alerts={shown} hidden={alerts.filter((a) => !shown.includes(a)).map((alert) => ({ alert, until: Date.now() + 864e5 }))} onDismiss={hides.dismiss} onShow={hides.show}
        ways={{ onOpenOrder: () => {}, onOpenOrders: () => {}, onOpenWebhook: () => {}, onOpenNotifications: () => {}, ...handlers }} />
    </>
  );
}

it("lists every alert as a card, urgent first, with the count in the top bar's pill", async () => {
  const onOpenWebhook = vi.fn();
  const root = createRoot(container);
  await act(async () => root.render(<Harness alerts={[a("w1", "warning"), a("i1", "info"), a("d1", "danger", "webhook")]} onOpenWebhook={onOpenWebhook} />));
  const titles = () => Array.from(container.querySelectorAll(".al-main h2")).map((n) => n.textContent);
  expect(titles()).toEqual(["Title d1", "Title w1", "Title i1"]);
  expect(container.querySelector(".rp-alerts-pill")?.textContent).toBe("3alerts");
  expect(container.querySelector(".rp-alerts-pill")?.hasAttribute("data-urgent")).toBe(true);
  const open = Array.from(container.querySelectorAll("button")).find((b) => b.textContent === "Open payment checks")!;
  await act(async () => open.click());
  expect(onOpenWebhook).toHaveBeenCalled();
  // Hiding one keeps it hidden and takes it off the pill too; it can be brought back.
  await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="More for Title d1"]')!.click());
  await act(async () => Array.from(container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).find((b) => b.textContent === "Hide until tomorrow")!.click());
  expect(titles()).not.toContain("Title d1");
  expect(container.querySelector(".rp-alerts-pill")?.textContent).toBe("2alerts");
  expect(container.querySelector(".rp-alerts-pill")?.hasAttribute("data-urgent")).toBe(false);
  expect(localStorage.getItem("admin-dismissed-alerts")).toContain("d1");
  const again = Array.from(container.querySelectorAll("button")).find((b) => b.textContent === "Show now")!;
  await act(async () => again.click());
  expect(titles()).toContain("Title d1");
  await act(async () => root.unmount());
});

it("shows All clear and no pill when nothing needs you", async () => {
  const root = createRoot(container);
  await act(async () => root.render(<Harness alerts={[]} />));
  expect(container.querySelector(".rp-alerts-pill")).toBeNull();
  expect(container.textContent).toContain("All clear");
  await act(async () => root.unmount());
});

it("opens the exact page and sub tab when the Dashboard passes onOpenRoute", async () => {
  const onOpenRoute = vi.fn(), onOpenOrders = vi.fn(), onOpenWebhook = vi.fn();
  const root = createRoot(container);
  await act(async () => root.render(<Harness alerts={[a("w1", "danger", "webhook"), a("o1", "warning", "orders")]}
    onOpenOrders={onOpenOrders} onOpenWebhook={onOpenWebhook} onOpenRoute={onOpenRoute} />));
  const button = (label: string) => Array.from(container.querySelectorAll("button")).find((b) => b.textContent === label)!;
  await act(async () => button("Open payment checks").click());
  expect(onOpenRoute).toHaveBeenCalledWith({ tab: "settings", settingsTab: "payments", subTab: "pay-methods" });
  expect(onOpenWebhook).not.toHaveBeenCalled();
  await act(async () => button("Review orders").click());
  expect(onOpenOrders).toHaveBeenCalled();
  await act(async () => root.unmount());
});

it("hides on every device, and on this one alone when the account can't be reached", async () => {
  const one = createRoot(container);
  const hide = async () => {
    await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="More for Title w1"]')!.click());
    await act(async () => Array.from(container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).find((b) => b.textContent === "Hide for a week")!.click());
  };
  account = { at: 1, until: { "other:": Date.now() + 5e7 } };
  await act(async () => one.render(<Harness alerts={[a("w1", "warning")]} />));
  await hide();
  expect(Object.keys(account!.until).sort()).toEqual(["other:", "w1:o1"]); // joins what another device hid
  await act(async () => one.unmount());
  localStorage.clear(); account = null; fails = true;
  const two = createRoot(container);
  await act(async () => two.render(<Harness alerts={[a("w1", "warning")]} />));
  await hide();
  expect(container.textContent).toContain("Back tomorrow");
  expect(account).toBeNull();
  await act(async () => two.unmount());
});
