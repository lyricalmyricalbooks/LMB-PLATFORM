// Search that does things (simpler admin, change 10): the admin search box understands a few jobs as well as names.
// "add product", "new discount", "refund 1042", "ship 1042", "turn on events" become a "Do" row at the top of the
// results. Pure: the shell passes what each job runs.

/** Set by the "make a discount" job; Discounts opens a new discount once and clears it. */
export const NEW_DISCOUNT_KEY = "lm:new-discount";

export type SearchJob =
  | { kind: "newProduct" }
  | { kind: "newDiscount" }
  | { kind: "newCollection" }
  | { kind: "newOrder" }
  | { kind: "newInvoice" }
  | { kind: "fairMode" }
  | { kind: "recordSale" }
  | { kind: "logExpense" }
  | { kind: "countStock" }
  | { kind: "openHelp"; query?: string }
  | { kind: "order"; verb: "refund" | "ship" | "open"; number: string }
  | { kind: "waysToSell"; way?: string };

const NEW = /^(add|new|create|make)\s+(an?\s+)?/;
const WAYS: Record<string, string> = {
  event: "Events", events: "Events", tickets: "Events", class: "Classes", classes: "Classes", course: "Classes",
  booking: "Bookings", bookings: "Bookings", appointments: "Bookings", donations: "Donations", donation: "Donations",
  tips: "Donations", giving: "Donations", memberships: "Members", membership: "Members", members: "Members",
  rentals: "Rentals", rental: "Rentals",
};

/** The jobs a typed phrase asks for, best first. Nothing for an ordinary name search. */
export function searchJobs(text: string, productWords: readonly string[] = ["product", "book"]): SearchJob[] {
  const t = text.trim().toLowerCase().replace(/\s+/g, " ");
  if (t.length < 3) return [];
  const jobs: SearchJob[] = [];
  const order = t.match(/^(refund|ship|order)\s+#?\s*([a-z]*-?\d[\w-]*)$/);
  if (order) jobs.push({ kind: "order", verb: order[1] === "order" ? "open" : (order[1] as "refund" | "ship"), number: order[2] });
  if (NEW.test(t)) {
    const what = t.replace(NEW, "");
    if (productWords.some((w) => what.startsWith(w) || w.startsWith(what))) jobs.push({ kind: "newProduct" });
    if ("discount".startsWith(what) || what.startsWith("discount") || what.startsWith("code") || what.startsWith("sale")) jobs.push({ kind: "newDiscount" });
    if ("collection".startsWith(what) || what.startsWith("collection")) jobs.push({ kind: "newCollection" });
    if (/^orders?$/.test(what)) jobs.push({ kind: "newOrder" });
    if (what.startsWith("invoice")) jobs.push({ kind: "newInvoice" });
    if (/^(expense|cost|receipt)/.test(what)) jobs.push({ kind: "logExpense" });
  }
  if (/^(fair mode|open till|till|sell in person|in-person sale)$/.test(t)) jobs.push({ kind: "fairMode" });
  if (/^(record|log)\s+(a\s+)?sale$/.test(t)) jobs.push({ kind: "recordSale" });
  if (/^(log|add|record)\s+(an?\s+)?(expense|cost|receipt)s?$/.test(t) && !jobs.some((j) => j.kind === "logExpense")) jobs.push({ kind: "logExpense" });
  if (/^(count stock|stock count|count inventory)$/.test(t)) jobs.push({ kind: "countStock" });
  if (/^(help|guide)$/.test(t) || t.startsWith("how do i ") || t.startsWith("how to ")) jobs.push({ kind: "openHelp", query: t });
  const turn = t.match(/^(turn on|switch on|start|sell|offer)\s+(.+)$/);
  if (turn) jobs.push({ kind: "waysToSell", way: WAYS[turn[2].trim()] });
  return jobs;
}

const STOCKROOM_JOBS: SearchJob["kind"][] = ["newInvoice", "fairMode", "recordSale", "logExpense"];
/** Whether this shop has what a job opens, so the search never offers one that does nothing. */
export const jobFits = (job: SearchJob, has: { stockroom: boolean; orderForm: boolean }): boolean =>
  STOCKROOM_JOBS.includes(job.kind) ? has.stockroom : job.kind === "newOrder" ? has.orderForm : true;

/** The words on a job's row. */
export function jobLabel(job: SearchJob, productWord = "product"): string {
  switch (job.kind) {
    case "newProduct": return `Add a ${productWord}`;
    case "newDiscount": return "Make a discount";
    case "newCollection": return "Make a collection";
    case "newOrder": return "Create an order";
    case "newInvoice": return "Make an invoice";
    case "fairMode": return "Open Fair mode (Till)";
    case "recordSale": return "Record an in-person sale";
    case "logExpense": return "Log a cost";
    case "countStock": return "Count your stock";
    case "openHelp": return "Open Help";
    case "order": return job.verb === "refund" ? `Open order #${job.number} to refund it` : job.verb === "ship" ? `Open order #${job.number} to ship it` : `Open order #${job.number}`;
    case "waysToSell": return job.way ? `Turn on ${job.way}` : "Choose your ways to sell";
  }
}

/** The order a typed number means: its own number with or without "#", case ignored. */
export function orderByNumber<T extends { id: string; orderId?: string }>(orders: readonly T[], number: string): T | undefined {
  const n = number.replace(/^#/, "").toLowerCase();
  return orders.find((o) => String(o.orderId || "").replace(/^#/, "").toLowerCase() === n)
    || orders.find((o) => o.id.toLowerCase() === n)
    || orders.find((o) => String(o.orderId || "").toLowerCase().endsWith(n));
}
