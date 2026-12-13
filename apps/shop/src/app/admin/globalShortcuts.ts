export type AdminShortcutAction =
  | "open_search"
  | "go_orders"
  | "go_products"
  | "go_customers"
  | "go_analytics"
  | "go_studio"
  | "go_bookings"
  | "open_help";

export const ADMIN_SHORTCUTS: ReadonlyArray<{ keys: string; label: string; action: AdminShortcutAction }> = [
  { keys: "Cmd/Ctrl+K", label: "Quick search", action: "open_search" },
  { keys: "g o", label: "Go to Orders", action: "go_orders" },
  { keys: "g p", label: "Go to Products", action: "go_products" },
  { keys: "g c", label: "Go to Customers", action: "go_customers" },
  { keys: "g a", label: "Go to Analytics", action: "go_analytics" },
  { keys: "g s", label: "Go to Design", action: "go_studio" },
  { keys: "g b", label: "Go to Bookings", action: "go_bookings" },
  { keys: "?", label: "Keyboard shortcuts help", action: "open_help" },
];

export const SHORTCUT_TABS: Record<AdminShortcutAction, string | null> = {
  open_search: null, open_help: null, go_orders: "orders", go_products: "catalog", go_customers: "customers",
  go_analytics: "analytics", go_studio: "design", go_bookings: "bookings",
};

const CHORD_MAP: Record<string, AdminShortcutAction> = {
  o: "go_orders",
  p: "go_products",
  c: "go_customers",
  a: "go_analytics",
  s: "go_studio",
  b: "go_bookings",
};

export function isEditableTarget(target: { tagName?: string; isContentEditable?: boolean } | null | undefined): boolean {
  if (!target) return false;
  if (target.isContentEditable) return true;
  const tag = String(target.tagName || "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/** Matches global admin keyboard shortcuts and two-key navigation chords (`g` + destination). */
export function matchShortcut(input: {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  pendingChord?: string | null;
  target?: { tagName?: string; isContentEditable?: boolean } | null;
}): { action: AdminShortcutAction | null; nextChord: string | null } {
  const key = String(input.key || "");
  const lower = key.toLowerCase();

  if ((input.metaKey || input.ctrlKey) && lower === "k") {
    return { action: "open_search", nextChord: null };
  }

  if (input.metaKey || input.ctrlKey || input.altKey || isEditableTarget(input.target)) {
    return { action: null, nextChord: null };
  }

  if (key === "?" || (input.shiftKey && key === "/")) {
    return { action: "open_help", nextChord: null };
  }

  if (input.pendingChord === "g") {
    return { action: CHORD_MAP[lower] || null, nextChord: null };
  }

  if (lower === "g" && !input.metaKey && !input.ctrlKey) {
    return { action: null, nextChord: "g" };
  }

  return { action: null, nextChord: null };
}
