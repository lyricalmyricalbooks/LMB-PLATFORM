// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DONE_KEY, RunRow, RunTiles, TodoCap, todoTone, useReportTodoTiles } from "./OverviewParts";

const row = (label: string, count: number | null, loading = false) =>
  <RunRow key={label} label={label} one={label.replace(/s /, " ")} count={count} loading={loading} detail="Waiting" onOpen={vi.fn()} openLabel="Open" />;

describe("Home's To do tiles", () => {
  it("shows only the lines with something to do, one tile each", () => {
    const html = renderToStaticMarkup(<RunTiles>{[row("orders to ship", 2), row("reviews to moderate", 0), row("messages unread", 1)]}</RunTiles>);
    expect(html.match(/rp-todo-tile"/g)).toHaveLength(2);
    expect(html).toContain("orders to ship");
    expect(html).not.toContain("reviews to moderate");
  });

  it("says it is counting while nothing has arrived, and all clear after", () => {
    expect(renderToStaticMarkup(<RunTiles>{[row("orders to ship", null, true)]}</RunTiles>)).toContain("Counting…");
    expect(renderToStaticMarkup(<RunTiles>{[row("orders to ship", 0)]}</RunTiles>)).toContain("Nothing needs you right now.");
  });
});

describe("Mark done on a To do tile", () => {
  it("never says All clear beside an alert", async () => {
    const { createRoot } = await import("react-dom/client");
    const { act } = await import("react");
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const Alerts = ({ n }: { n: number }) => { useReportTodoTiles(n); return null; };
    const host = document.createElement("div");
    const root = createRoot(host);
    const draw = (n: number) => act(async () => { root.render(<TodoCap><Alerts n={n} /><RunTiles>{[row("orders to ship", 0)]}</RunTiles></TodoCap>); });
    await draw(3);
    expect(host.textContent).not.toContain("All clear");
    await draw(0);
    expect(host.textContent).toContain("All clear");
    await act(async () => { root.unmount(); });
  });

  it("lays Home's row out with a class no other admin stylesheet uses (the stockroom's list once squashed it)", () => {
    const admin = join(__dirname, "..");
    const users = readdirSync(admin, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".css") && readFileSync(join(admin, f), "utf8").includes(".rp-home-todo"));
    expect(users.map((f) => f.replaceAll("\\", "/"))).toEqual(["overview/overviewViz.css"]);
    expect(readFileSync(join(__dirname, "HomePage.tsx"), "utf8")).not.toContain('"rp-todo-row"');
  });

  it("hides the tile until its count changes, and keeps the choice in this browser", async () => {
    const { createRoot } = await import("react-dom/client");
    const { act } = await import("react");
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const draw = (n: number) => act(async () => { root.render(<RunTiles>{[row("orders to ship", n), row("messages unread", 1)]}</RunTiles>); });
    await draw(2);
    const markDone = async (i: number) => {
      await act(async () => { host.querySelectorAll<HTMLButtonElement>(".rp-todo-more button")[i].click(); });
      await act(async () => { [...host.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((b) => b.textContent === "Mark done")!.click(); });
    };
    expect(host.querySelectorAll(".rp-todo-more")).toHaveLength(2);
    await markDone(0);
    expect(host.textContent).not.toContain("orders to ship");
    expect(JSON.parse(localStorage.getItem(DONE_KEY)!)).toEqual({ "|orders to ship": 2 });
    await draw(2);
    expect(host.textContent).not.toContain("orders to ship");
    await draw(3);
    expect(host.textContent).toContain("3 orders to ship");
    await markDone(0);
    await markDone(0);
    expect(host.textContent).toContain("All clear");
    await act(async () => { root.unmount(); });
  });

  it("colours by urgency only: needs you now is apricot, everything else white", () => {
    expect(todoTone("Orders")).toBe("apricot");
    expect(todoTone("Sales")).toBe("apricot");
    expect(todoTone("Payments")).toBe("apricot");
    expect(todoTone("Stock")).toBe("plain");
    expect(todoTone("Messages")).toBe("plain");
  });

  it("shows three tiles and folds the rest into one list", () => {
    const html = renderToStaticMarkup(<RunTiles>{[row("a to ship", 1), row("b to ship", 1), row("c to ship", 1), row("d to ship", 1), row("e to ship", 1)]}</RunTiles>);
    expect(html.match(/rp-todo-tile"/g)).toHaveLength(3);
    expect(html).toContain("2 more to do");
  });
});
