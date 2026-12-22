// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DONE_KEY, RunRow, TodoCap, TodoList, todoTone, useReportAlerts } from "./OverviewParts";

const row = (label: string, count: number | null, loading = false) =>
  <RunRow key={label} label={label} one={label.replace(/s /, " ")} count={count} loading={loading} detail="Waiting" onOpen={vi.fn()} openLabel="Open" />;

describe("Home's To do list", () => {
  it("shows only the lines with something to do, one line each", () => {
    const html = renderToStaticMarkup(<TodoList>{[row("orders to ship", 2), row("reviews to moderate", 0), row("messages unread", 1)]}</TodoList>);
    expect(html.match(/rp-home-job"/g)).toHaveLength(2);
    expect(html).toContain("orders to ship");
    expect(html).not.toContain("reviews to moderate");
  });

  it("says it is counting while nothing has arrived, and all clear after", () => {
    expect(renderToStaticMarkup(<TodoList>{[row("orders to ship", null, true)]}</TodoList>)).toContain("Checking what needs you…");
    expect(renderToStaticMarkup(<TodoList>{[row("orders to ship", 0)]}</TodoList>)).toContain("all caught up");
  });
});

describe("Mark done on a To do line", () => {
  it("never says all caught up beside an alert", async () => {
    const { createRoot } = await import("react-dom/client");
    const { act } = await import("react");
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const Alerts = ({ n }: { n: number }) => { useReportAlerts(n, n, n > 0); return null; };
    const host = document.createElement("div");
    const root = createRoot(host);
    const draw = (n: number) => act(async () => { root.render(<TodoCap><Alerts n={n} /><TodoList>{[row("orders to ship", 0)]}</TodoList></TodoCap>); });
    await draw(3);
    expect(host.textContent).not.toContain("You're all caught up");
    await draw(0);
    expect(host.textContent).toContain("You're all caught up");
    await act(async () => { root.unmount(); });
  });

  it("lays Home's row out with a class no other admin stylesheet uses (the stockroom's list once squashed it)", () => {
    const admin = join(__dirname, "..");
    const users = readdirSync(admin, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".css") && readFileSync(join(admin, f), "utf8").includes(".rp-home-jobs"));
    expect(users.map((f) => f.replaceAll("\\", "/"))).toEqual(["overview/home.css"]);
    expect(readFileSync(join(__dirname, "HomePage.tsx"), "utf8")).not.toContain('"rp-todo-row"');
  });

  it("hides the line until its count changes, and keeps the choice in this browser", async () => {
    const { createRoot } = await import("react-dom/client");
    const { act } = await import("react");
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const draw = (n: number) => act(async () => { root.render(<TodoList>{[row("orders to ship", n), row("messages unread", 1)]}</TodoList>); });
    await draw(2);
    const markDone = async (i: number) => {
      await act(async () => { host.querySelectorAll<HTMLButtonElement>("button[aria-label^='More for']")[i].click(); });
      await act(async () => { [...host.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((b) => b.textContent === "Mark done")!.click(); });
    };
    expect(host.querySelectorAll("button[aria-label^='More for']")).toHaveLength(2);
    await markDone(0);
    expect(host.textContent).not.toContain("orders to ship");
    expect(JSON.parse(localStorage.getItem(DONE_KEY)!)).toEqual({ "|orders to ship": 2 });
    await draw(2);
    expect(host.textContent).not.toContain("orders to ship");
    await draw(3);
    expect(host.textContent).toContain("3 orders to ship");
    await markDone(0);
    await markDone(0);
    expect(host.textContent).toContain("You're all caught up");
    await act(async () => { root.unmount(); });
  });

  it("colours by urgency only: needs you now is apricot, everything else white", () => {
    expect(todoTone("Orders")).toBe("apricot");
    expect(todoTone("Sales")).toBe("apricot");
    expect(todoTone("Payments")).toBe("apricot");
    expect(todoTone("Stock")).toBe("plain");
    expect(todoTone("Messages")).toBe("plain");
  });

  it("shows five lines and keeps the rest behind one link, with only the first urgent line orange", () => {
    const html = renderToStaticMarkup(<TodoList>{"abcdefg".split("").map((c) => row(`${c} to ship`, 1))}</TodoList>);
    expect(html.match(/rp-home-job"/g)).toHaveLength(5);
    expect(html).toContain("2 more to do");
    const urgent = renderToStaticMarkup(<TodoList>
      <RunRow kind="Stock" label="sold out" count={2} loading={false} detail="" onOpen={vi.fn()} openLabel="Restock" />
      <RunRow kind="Orders" label="orders to ship" count={2} loading={false} detail="" onOpen={vi.fn()} openLabel="Ship" />
      <RunRow kind="Payments" label="payments" count={1} loading={false} detail="" onOpen={vi.fn()} openLabel="See" />
    </TodoList>);
    expect(urgent.match(/rp-home-job" data-lead/g)).toHaveLength(1);
    expect(urgent.indexOf("orders to ship")).toBeLessThan(urgent.indexOf("sold out"));
  });

  it("reads lines grouped in a fragment too (a product shop's list once came out empty)", () => {
    localStorage.clear();
    const html = renderToStaticMarkup(<TodoList><>{row("orders to ship", 2)}<>{row("messages unread", 1)}</></></TodoList>);
    expect(html.match(/rp-home-job"/g)).toHaveLength(2);
  });
});
