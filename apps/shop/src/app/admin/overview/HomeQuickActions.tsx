import { BadgePercent, CalendarPlus, HandCoins, Plus, Receipt, ShoppingBag } from "lucide-react";
import { ActionMenu } from "../riso/components";
import { NEW_DISCOUNT_KEY } from "../searchActions";
import { useShopWords } from "../shopWords";

/**
 * Home's one "+ New" button beside the greeting (calmer admin plan, choice G, 4 December 2026). It replaced a row of five
 * quick buttons that took three lines on a phone. Copy shop link moved into the Shop open menu in the top bar.
 */
export function HomeQuickActions({ services = false, combined = false, onOpen, onOpenSale }: {
  services?: boolean;
  combined?: boolean;
  onOpen: (tab: string) => void;
  onOpenSale?: () => void;
}) {
  const w = useShopWords();
  const openDiscount = () => {
    try { sessionStorage.setItem(NEW_DISCOUNT_KEY, "1"); } catch { /* opens the Discounts list instead */ }
    onOpen("discounts");
  };
  const discount = { label: "New discount", icon: <BadgePercent size={16} aria-hidden />, onSelect: openDiscount };
  const actions = services
    ? [
      { label: "New booking", icon: <CalendarPlus size={16} aria-hidden />, onSelect: () => onOpen("bookings") },
      { label: "Take a payment", icon: <HandCoins size={16} aria-hidden />, onSelect: () => onOpen("takePayment") },
      discount,
    ]
    : [
      { label: w("Add book"), icon: <Plus size={16} aria-hidden />, onSelect: () => onOpen("catalog") },
      { label: "Create order", icon: <ShoppingBag size={16} aria-hidden />, onSelect: () => onOpen("orders") },
      discount,
      ...(combined && onOpenSale ? [{ label: "Record a sale", icon: <Receipt size={16} aria-hidden />, onSelect: onOpenSale }] : []),
    ];
  return (
    <div data-home-quick-actions="">
      <ActionMenu label="Make something new" primary text={<><Plus size={16} aria-hidden /> New</>} actions={actions} />
    </div>
  );
}
