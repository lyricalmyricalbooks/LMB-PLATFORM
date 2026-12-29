import { BadgePercent, CalendarPlus, FileText, HandCoins, Plus, Receipt, ShoppingBag, Wallet } from "lucide-react";
import { ActionMenu } from "../riso/components";
import { useAdminFeatures } from "../featuresApi";
import { handOver } from "../helper/handOver";
import { NEW_DISCOUNT_KEY } from "../searchActions";
import { useShopWords } from "../shopWords";

/**
 * Home's one "+ New" button beside the greeting (calmer admin plan, choice G, 4 December 2026). It replaced a row of five
 * quick buttons that took three lines on a phone. Each choice opens the form itself, not the list it lives in. Copy shop link moved into the Shop open menu in the top bar.
 */
export function HomeQuickActions({ services = false, combined = false, onOpen, onOpenStockroom }: {
  services?: boolean;
  combined?: boolean;
  onOpen: (tab: string) => void;
  /** Opens one of the stockroom's own pages: "manual", "expenses", "invoices". */
  onOpenStockroom?: (page: string) => void;
}) {
  const w = useShopWords();
  const openDiscount = () => {
    try { sessionStorage.setItem(NEW_DISCOUNT_KEY, "1"); } catch { /* opens the Discounts list instead */ }
    onOpen("discounts");
  };
  const discount = { label: "New discount", icon: <BadgePercent size={16} aria-hidden />, onSelect: openDiscount };
  const ordersOff = useAdminFeatures().off.includes("paylinks");
  const books = combined && onOpenStockroom ? [
    { label: "New invoice", icon: <FileText size={16} aria-hidden />, onSelect: () => { handOver("invoice", true); onOpenStockroom("invoices"); } },
    { label: "Log a cost", icon: <Wallet size={16} aria-hidden />, onSelect: () => { handOver("expense", null); onOpenStockroom("expenses"); } },
  ] : [];
  const actions = services
    ? [
      { label: "New booking", icon: <CalendarPlus size={16} aria-hidden />, onSelect: () => { handOver("calendar", { create: true }); onOpen("bookings"); } },
      { label: "Take a payment", icon: <HandCoins size={16} aria-hidden />, onSelect: () => onOpen("takePayment") },
      discount, ...books,
    ]
    : [
      { label: w("Add book"), icon: <Plus size={16} aria-hidden />, onSelect: () => { handOver("newProduct", true); onOpen("catalog"); } },
      ...(ordersOff ? [] : [{ label: "Create order", icon: <ShoppingBag size={16} aria-hidden />, onSelect: () => { handOver("newOrder", true); onOpen("orders"); } }]),
      ...(combined && onOpenStockroom ? [{ label: "Record a sale", icon: <Receipt size={16} aria-hidden />, onSelect: () => onOpenStockroom("manual") }] : []),
      discount, ...books,
    ];
  return (
    <div data-home-quick-actions="">
      <ActionMenu label="Make something new" primary text={<><Plus size={16} aria-hidden /> New</>} actions={actions} />
    </div>
  );
}
