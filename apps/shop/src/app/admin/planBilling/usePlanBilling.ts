// Everything the Plan and billing page reads, each part on its own so one that fails says so and the rest still show.
import { useCallback, useEffect, useRef, useState } from "react";
import { useBillingStatus, useChange } from "../BillingHub";
import { getOrdersCached } from "../ordersCache";
import { billingCall, type Bill, type BillingDetails, type CostTracker, type PaymentWayView, type SavedCard, type UpcomingBill } from "../platformBilling";
import type { PlatformPlan } from "../platformPlan";
import { noteShopHelper, shopHelperApi, type ShopHelperStatus } from "../shopHelper";

export type HubPlan = PlatformPlan & { hub: string; shopId: string };
export type Part = "cards" | "bill" | "bills" | "details";
type Page = { invoices: Bill[]; more?: boolean; after?: string | null };

const reasonOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again in a minute.");

export function usePlanBilling(plan: HubPlan) {
  const { answer, error, load } = useBillingStatus(plan);
  const [cards, setCards] = useState<SavedCard[] | null>(null);
  const [bill, setBill] = useState<UpcomingBill | null | undefined>(undefined);
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [olderFrom, setOlderFrom] = useState<string | null>(null);
  const [older, setOlder] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const [details, setDetails] = useState<BillingDetails | null>(null);
  const [failed, setFailed] = useState<Partial<Record<Part, string>>>({});
  const [costs, setCosts] = useState<CostTracker | null | undefined>(undefined);
  const [way, setWay] = useState<PaymentWayView | null>(null);
  const [helper, setHelperState] = useState<ShopHelperStatus | null>(null);
  const [orders, setOrders] = useState<any[] | null>(null);

  const setHelper = useCallback((next: ShopHelperStatus) => {
    noteShopHelper(next);
    // A save answers without the earlier months on an older platform, so the ones already read stay.
    setHelperState((had) => ({ ...next, history: next.history ?? had?.history }));
  }, []);

  const loadParts = useCallback(async () => {
    const [c, u, b, d] = await Promise.allSettled([
      billingCall<{ cards: SavedCard[] }>(plan, "payment-methods"),
      billingCall<{ bill: UpcomingBill | null }>(plan, "upcoming"),
      billingCall<Page>(plan, "invoices"),
      billingCall<{ details: BillingDetails }>(plan, "details"),
    ]);
    const why = (r: PromiseSettledResult<unknown>) => (r.status === "rejected" ? reasonOf(r.reason) : undefined);
    setFailed({ cards: why(c), bill: why(u), bills: why(b), details: why(d) });
    if (c.status === "fulfilled") setCards(c.value.cards);
    if (u.status === "fulfilled") setBill(u.value.bill);
    if (b.status === "fulfilled") { setBills(b.value.invoices); setOlderFrom(b.value.more && b.value.after ? b.value.after : null); }
    if (d.status === "fulfilled") setDetails(d.value.details);
  }, [plan.hub, plan.shopId]);
  const loadCosts = useCallback(async () => {
    try { setCosts((await billingCall<{ costs: CostTracker }>(plan, "costs")).costs ?? null); } catch { setCosts(null); }
  }, [plan.hub, plan.shopId]);
  // How the shop pays: only told apart when the control room lets shops choose (null otherwise).
  const loadWay = useCallback(async () => {
    try { setWay((await billingCall<{ view: PaymentWayView | null }>(plan, "payment-way")).view); } catch { setWay(null); }
  }, [plan.hub, plan.shopId]);

  const reload = useCallback(async () => { await Promise.all([load(), loadParts()]); }, [load, loadParts]);
  const change = useChange(reload);

  const billing = answer?.billing ?? null;
  const usage = !!billing?.usage;
  useEffect(() => { void loadParts(); }, [loadParts, plan.hasCard, plan.state]);
  useEffect(() => { void loadWay(); }, [loadWay, billing?.paymentWay]);
  useEffect(() => { if (usage) void loadCosts(); }, [usage, loadCosts]);
  useEffect(() => {
    let live = true;
    // Nothing shows until the shop's server says the helper is offered here, so a failed read shows nothing either.
    shopHelperApi.call().then((next) => { if (live) setHelper(next); }, () => {});
    Promise.resolve().then(() => getOrdersCached()).then((list) => { if (live) setOrders(list); }, () => {});
    return () => { live = false; };
  }, [setHelper]);

  const page = (after: string) => billingCall<Page>(plan, "invoices", { after });
  const loadOlder = async () => {
    if (!olderFrom) return;
    setOlder({ busy: true, error: null });
    try {
      const next = await page(olderFrom);
      setBills((now) => [...(now ?? []), ...next.invoices.filter((b) => !(now ?? []).some((had) => had.id === b.id))]);
      setOlderFrom(next.more && next.after ? next.after : null);
      setOlder({ busy: false, error: null });
    } catch (e) { setOlder({ busy: false, error: reasonOf(e) }); }
  };
  /** Every bill of one year: the ones shown, and any older pages it takes (the page's own list stays as it is). */
  const seen = useRef({ bills, olderFrom });
  seen.current = { bills, olderFrom };
  const yearOf = async (year: string): Promise<Bill[]> => {
    const all = [...(seen.current.bills ?? [])];
    let from = seen.current.olderFrom;
    for (let i = 0; from && i < 10 && (all[all.length - 1]?.date ?? "") >= year; i += 1) {
      const next = await page(from);
      all.push(...next.invoices.filter((b) => !all.some((had) => had.id === b.id)));
      from = next.more && next.after ? next.after : null;
    }
    return all.filter((b) => b.date?.startsWith(year));
  };

  return { plan, answer, error, billing, reload, loadParts, change, cards, bill, bills, details, failed, costs, loadCosts, way, loadWay, helper, setHelper, orders, older: { ...older, more: !!olderFrom, load: loadOlder }, yearOf };
}
export type PlanBilling = ReturnType<typeof usePlanBilling>;
