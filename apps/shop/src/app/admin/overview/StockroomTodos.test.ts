import { describe, expect, it, vi } from "vitest";
vi.mock("../stockroomBridge", () => ({ stockroomBridge: { openPage: vi.fn(), askUntil: vi.fn() } }));
import { groupTodos, onHomeOnce, stockroomJobs } from "./StockroomTodos";
import { stockroomBridge } from "../stockroomBridge";

const todo = (id: string, group: string, label = id) => ({ id, group, status: "warn", label, detail: "" });
const words = (t: string) => t.replace(/book/g, "product");

describe("stockroom to-dos on Home", () => {
  it("groups the to-dos in Home's order, with an extra line for kinds it doesn't know", () => {
    const groups = groupTodos([todo("s1", "stock"), todo("m1", "money"), todo("m2", "money"), todo("r1", "receipt")]);
    expect(groups.map((g) => [g.group, g.items.length])).toEqual([["orders", 0], ["money", 2], ["stock", 1], ["catalogue", 0], ["setup", 0], ["", 1]]);
  });

  it("is one job a kind, follows the shop's words and opens one item straight away", () => {
    const jobs = stockroomJobs({ items: [todo("c1", "catalogue", "Missing book cover"), todo("m1", "money"), todo("m2", "money")], loading: false, failed: false }, words);
    expect(jobs.map((j) => [j.key, j.title, j.detail, j.count])).toEqual([
      ["stockroom-money", "2 payments to chase or record", "m1 and 1 more", 2],
      ["stockroom-catalogue", "Missing product cover", "In your stockroom", 1],
    ]);
    jobs[1].onOpen();
    expect(stockroomBridge.openPage).toHaveBeenLastCalledWith("todo", { todo: "c1" });
    jobs[0].onOpen();
    expect(stockroomBridge.openPage).toHaveBeenLastCalledWith("todo");
  });

  it("never counts what another tile already names: invoices owed, and orders in To pack and send", () => {
    const items = [todo("money-invoice-overdue:7", "money"), todo("orders-unshipped", "orders")];
    const owed = [{ id: "7" }] as any;
    const keys = (state: any, parcels?: boolean) => stockroomJobs({ loading: false, failed: false, items, ...state }, words, parcels).map((j) => j.key);
    expect(keys({ owed })).toEqual(["stockroom-orders"]);
    expect(keys({ owed }, true)).toEqual([]);
    expect(keys({ owed: [] }, true)).toEqual(["stockroom-money"]);
  });

  it("leaves out low-stock alerts, which Home already lists as books to reprint or sold out", () => {
    expect([todo("stock-low:a", "stock"), todo("stock-getting-low:b", "stock"), todo("stock-drift:a", "stock")].filter(onHomeOnce).map((t) => t.id)).toEqual(["stock-drift:a"]);
  });

  it("lists nothing while the stockroom is asked or couldn't answer (HomePage says so)", () => {
    expect(stockroomJobs({ items: null, loading: true, failed: false }, words)).toEqual([]);
    expect(stockroomJobs({ items: null, loading: false, failed: true }, words)).toEqual([]);
  });
});
