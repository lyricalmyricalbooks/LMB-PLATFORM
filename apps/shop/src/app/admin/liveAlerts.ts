export type OperationalAlert = {
  id: string;
  severity: "urgent" | "warn" | "info";
  title: string;
  detail: string;
  href: string;
};

const SEVERITY_RANK: Record<OperationalAlert["severity"], number> = {
  urgent: 0,
  warn: 1,
  info: 2,
};

const DAY_MS = 86_400_000;

/**
 * Builds prioritized operational alerts for the merchant admin header/dashboard
 * (overdue unshipped orders, low/out-of-stock items, pending reviews & Q&As, unread messages).
 */
export function buildLiveOperationalAlerts(input: {
  orders?: any[];
  lowStockBooks?: any[];
  pendingReviews?: any[];
  pendingQuestions?: any[];
  unreadMessages?: any[];
  nowMs?: number;
}): OperationalAlert[] {
  const now = input.nowMs ?? Date.now();
  const alerts: OperationalAlert[] = [];

  const overdueOrders = (input.orders || []).filter((o) => {
    if (!o || o.practice === true || o.paymentStatus !== "paid") return false;
    if (o.status === "shipped" || o.status === "delivered" || o.status === "cancelled" || o.status === "refunded") return false;
    const ms = Date.parse(String(o.createdAt || ""));
    return Number.isFinite(ms) && now - ms >= 3 * DAY_MS;
  });

  if (overdueOrders.length > 0) {
    alerts.push({
      id: "overdue-orders",
      severity: "urgent",
      title: `${overdueOrders.length} paid order${overdueOrders.length === 1 ? "" : "s"} waiting to ship`,
      detail: "Paid 3+ days ago and still unfulfilled.",
      href: "#orders",
    });
  }

  const outOfStock = (input.lowStockBooks || []).filter((b) => Number(b?.stock) <= 0).length;
  const lowStock = (input.lowStockBooks || []).filter((b) => Number(b?.stock) > 0).length;
  if (outOfStock > 0 || lowStock > 0) {
    alerts.push({
      id: "inventory-low",
      severity: outOfStock > 0 ? "urgent" : "warn",
      title: outOfStock > 0 ? `${outOfStock} sold out · ${lowStock} running low` : `${lowStock} item${lowStock === 1 ? "" : "s"} running low`,
      detail: "Restock or update inventory counts.",
      href: "#inventory",
    });
  }

  const revCount = (input.pendingReviews || []).length;
  if (revCount > 0) {
    alerts.push({
      id: "pending-reviews",
      severity: "info",
      title: `${revCount} review${revCount === 1 ? "" : "s"} awaiting approval`,
      detail: "Publish verified buyer feedback to your storefront.",
      href: "#reviews",
    });
  }

  const qaCount = (input.pendingQuestions || []).length;
  if (qaCount > 0) {
    alerts.push({
      id: "pending-qa",
      severity: "info",
      title: `${qaCount} product question${qaCount === 1 ? "" : "s"} to answer`,
      detail: "Shopper questions waiting for a reply.",
      href: "#reviews",
    });
  }

  const msgCount = (input.unreadMessages || []).length;
  if (msgCount > 0) {
    alerts.push({
      id: "unread-messages",
      severity: "warn",
      title: `${msgCount} unread customer message${msgCount === 1 ? "" : "s"}`,
      detail: "Reply from your inbox.",
      href: "#messages",
    });
  }

  return alerts.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}
