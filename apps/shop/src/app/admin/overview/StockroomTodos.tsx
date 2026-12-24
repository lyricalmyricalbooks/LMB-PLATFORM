// Home's jobs from the stockroom, in the combined admin only (shop + stockroom plan; docs/combined-admin.md
// step 3): one line per kind of stockroom to-do, so a press with both apps sees one list of what needs them. The
// list is the To-do page's (stockroom/todo.ts, built on the stockroom's own `buildAttentionSignals` and `todoItems`), so
// Home and the page always agree; Home only counts them.
import { useEffect, useRef, useState } from "react";
import { todoItems } from "@stockroom/book-summary.js";
import type { HomeJob } from "./homeJobs";
import { sellsBooks } from "../sells";
import { useShopSells, useShopWords } from "../shopWords";
import { stockroomBridge, type StockroomTodo } from "../stockroomBridge";
import { isRefusal, stockroomApi, type StockroomRecords } from "../stockroom/stockroomData";
import { openInvoices, type MoneyDueRow } from "../stockroom/moneyDue";
import { buildTodo, readDismissed } from "../stockroom/todo";

/** How long Home waits before asking, so its own figures load first. */
const FIRST_ASK_MS = 400;
const REFRESH_MS = 5 * 60_000;

/** Kinds of stockroom to-do, in Home's order, with the words for many and for one. */
export const TODO_GROUPS: Array<{ group: string; label: string; one: string; kind: string }> = [
  { group: "orders", label: "sales to sort out", one: "sale to sort out", kind: "Sales" },
  { group: "money", label: "payments to chase or record", one: "payment to chase or record", kind: "Payments" },
  { group: "stock", label: "stock counts to check", one: "stock count to check", kind: "Stock" },
  { group: "catalogue", label: "book details to fill in", one: "book detail to fill in", kind: "Books" },
  { group: "setup", label: "things to set up", one: "thing to set up", kind: "Setup" },
];
const OTHER = { group: "", label: "other things to do", one: "other thing to do", kind: "To do" };

/**
 * Home already lists books to reprint and sold out from the website's own figures, so the stockroom's "running low" and
 * "getting low" alerts would count the same book twice there; its other stock to-dos (a count that doesn't match the
 * records) stay. The stockroom's To-do page still shows them all.
 */
export const onHomeOnce = (item: StockroomTodo) => !/^stock-(low|getting-low):/.test(item.id);

export type StockroomTodoState = { items: StockroomTodo[] | null; loading: boolean; failed: boolean;
  /** Invoices sent and not paid, the latest first: Home's Owed to you. */ owed?: MoneyDueRow[] };

/** Home's list from the stockroom's records: the same list the To-do page draws (todo.ts), minus what the owner dismissed there. */
export async function nativeTodoItems(words: (text: string) => string, booksShop: boolean, load: () => Promise<StockroomRecords> = stockroomApi.load): Promise<StockroomTodo[]> {
  return todosFrom(await load(), words, booksShop);
}
const todosFrom = (records: StockroomRecords, words: (text: string) => string, booksShop: boolean) =>
  todoItems(buildTodo(records, { words, booksShop, dismissed: readDismissed() })).filter(onHomeOnce);

/**
 * The stockroom's to-dos for Home, read from the records right after Home opens and again every five minutes it is on
 * screen.
 */
export function useStockroomTodos(enabled: boolean): StockroomTodoState {
  const [state, setState] = useState<StockroomTodoState>({ items: null, loading: enabled, failed: false });
  const w = useShopWords();
  const sells = useShopSells();
  // The timer below outlives a render, so it reads the latest words from here.
  const latest = useRef({ w, booksShop: sellsBooks(sells) });
  latest.current = { w, booksShop: sellsBooks(sells) };
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const ask = async () => {
      try {
        const records = await stockroomApi.load();
        const items = todosFrom(records, latest.current.w, latest.current.booksShop);
        // Late ones first, then the soonest due.
        const owed = openInvoices(records).sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
        if (alive) setState({ items, loading: false, failed: false, owed });
      } catch (error) {
        if (!alive) return;
        // A team member is refused (owner-only records): no lines, not an error. Anything else could be a dropped connection,
        // never an empty list, so Home says the stockroom's counts are missing.
        if (isRefusal(error)) setState({ items: [], loading: false, failed: false });
        else setState((s) => ({ ...s, loading: false, failed: !s.items }));
      }
    };
    const first = window.setTimeout(() => { void ask(); }, FIRST_ASK_MS);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void ask(); }, REFRESH_MS);
    return () => { alive = false; window.clearTimeout(first); window.clearInterval(timer); };
  }, [enabled]);
  return state;
}

/** The to-dos in groups, in Home's order; a kind with nothing to do is still listed, so Home can say it is clear. */
export function groupTodos(items: StockroomTodo[]): Array<{ group: string; label: string; one: string; kind: string; items: StockroomTodo[] }> {
  const known = new Set(TODO_GROUPS.map((g) => g.group));
  const groups = TODO_GROUPS.map((g) => ({ ...g, items: items.filter((i) => i.group === g.group) }));
  const other = items.filter((i) => !known.has(i.group));
  return other.length ? [...groups, { ...OTHER, items: other }] : groups;
}

/** An unpaid invoice is named in Owed to you, and unsent orders are the parcels, so neither is counted a second time. */
const OWED = /^money-invoice-(overdue|no-due-date):/;

/** Home's jobs from the stockroom's to-dos, one a kind. None while they load or when they couldn't be read (Home says so). */
export function stockroomJobs(state: StockroomTodoState, words: (text: string) => string, parcels = false): HomeJob[] {
  const items = (state.items || []).filter((i) => !(state.owed?.length && OWED.test(i.id)) && !(parcels && i.id === "orders-unshipped"));
  return groupTodos(items).filter((g) => g.items.length > 0).map((g) => {
    const first = g.items[0], count = g.items.length;
    return {
      key: `stockroom-${g.group || "other"}`, kind: g.kind, count, urgent: g.group === "orders" || g.group === "money",
      // One job names itself ("4 paid orders haven't been sent"); several are counted, with the first named under them.
      title: count === 1 ? words(first.label) : `${count} ${words(g.label)}`,
      detail: count === 1 ? "In your stockroom" : `${words(first.label)} and ${count - 1} more`,
      onOpen: () => (count === 1 ? stockroomBridge.openPage("todo", { todo: first.id }) : stockroomBridge.openPage("todo")),
      action: count === 1 ? "Show me" : "See them all",
    };
  });
}
