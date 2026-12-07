export type OnboardingTrackKind = "moving" | "services" | "fresh";

export interface GuidedStep {
  id: string;
  title: string;
  detail: string;
  tab: string;
  minutes: number;
  done: boolean;
}

export interface GuidedTrackSummary {
  track: OnboardingTrackKind;
  steps: GuidedStep[];
  completedCount: number;
  totalCount: number;
  percent: number;
  minutesLeft: number;
  nextStep: GuidedStep | null;
}

export interface SampleCatalogItem {
  id: string;
  title: string;
  price: number;
  stock: number;
  category: string;
  description: string;
  isSample: true;
}

/**
 * Chooses a tailored 5-step launch checklist matching how the owner signed up.
 */
export function buildGuidedTrack(input: {
  sellingToday?: string | null;
  sells?: string | null;
  hasProducts?: boolean;
  hasLook?: boolean;
  hasShipping?: boolean;
  hasPracticeOrder?: boolean;
  hasPayments?: boolean;
  hasDomain?: boolean;
  hasServices?: boolean;
  hasHours?: boolean;
}): GuidedTrackSummary {
  const isServices = input.sells === "services" || input.sells === "classes" || input.sells === "bookings";
  const isMoving = input.sellingToday === "moving" || input.sellingToday === "another-shop";

  const track: OnboardingTrackKind = isServices ? "services" : isMoving ? "moving" : "fresh";
  let raw: Array<Omit<GuidedStep, "done"> & { done: boolean }>;

  if (track === "moving") {
    raw = [
      { id: "import-items", title: "Bring over your items", detail: "Upload your product file or enter your old shop address.", tab: "books", minutes: 4, done: !!input.hasProducts },
      { id: "pick-look", title: "Preview your website", detail: "Check your layout and colours in Studio.", tab: "studio", minutes: 3, done: !!input.hasLook },
      { id: "review-shipping", title: "Check your shipping rates", detail: "Confirm delivery prices for your home country.", tab: "shipping", minutes: 3, done: !!input.hasShipping },
      { id: "practice-order", title: "Place a practice order", detail: "Walk through checkout once with a practice card.", tab: "orders", minutes: 2, done: !!input.hasPracticeOrder },
      { id: "connect-domain", title: "Connect your web address", detail: "Point your domain to your new shop when ready.", tab: "settings", minutes: 3, done: !!input.hasDomain },
    ];
  } else if (track === "services") {
    raw = [
      { id: "add-service", title: "Add your first service", detail: "Set a name, price, and duration clients can book.", tab: "bookings", minutes: 3, done: !!input.hasServices },
      { id: "set-hours", title: "Set your opening hours", detail: "Choose the days and times clients can pick.", tab: "bookings", minutes: 2, done: !!input.hasHours },
      { id: "pick-look", title: "Preview your booking page", detail: "Check how your page looks on phones and computers.", tab: "studio", minutes: 3, done: !!input.hasLook },
      { id: "connect-payments", title: "Connect your payments", detail: "Link Stripe or Square to accept bookings.", tab: "payments", minutes: 4, done: !!input.hasPayments },
      { id: "connect-domain", title: "Connect your web address", detail: "Optional: use your own domain for your booking link.", tab: "settings", minutes: 3, done: !!input.hasDomain },
    ];
  } else {
    raw = [
      { id: "pick-look", title: "Pick a look for your shop", detail: "Choose a starter style and adjust colours in Studio.", tab: "studio", minutes: 3, done: !!input.hasLook },
      { id: "add-item", title: "Add your first item", detail: "Give it a title, price, and photo.", tab: "books", minutes: 3, done: !!input.hasProducts },
      { id: "set-shipping", title: "Set your shipping price", detail: "Check the starter rate or add local pickup.", tab: "shipping", minutes: 2, done: !!input.hasShipping },
      { id: "practice-order", title: "Try a practice order", detail: "Test your checkout before taking real cards.", tab: "orders", minutes: 2, done: !!input.hasPracticeOrder },
      { id: "connect-payments", title: "Connect your payments", detail: "Link Stripe or Square when you are ready to sell.", tab: "payments", minutes: 4, done: !!input.hasPayments },
    ];
  }

  const completedCount = raw.filter((s) => s.done).length;
  const totalCount = raw.length;
  const minutesLeft = raw.filter((s) => !s.done).reduce((sum, s) => sum + s.minutes, 0);
  const nextStep = raw.find((s) => !s.done) ?? null;

  return {
    track,
    steps: raw,
    completedCount,
    totalCount,
    percent: Math.round((completedCount / totalCount) * 100),
    minutesLeft,
    nextStep,
  };
}

/**
 * Generates 3 realistic sample items so a new owner can preview their website immediately.
 */
export function buildSampleCatalogFor(sells?: string | null): SampleCatalogItem[] {
  if (sells === "clothing") {
    return [
      { id: "sample-1", title: "Heavyweight Studio Tote", price: 32, stock: 12, category: "Bags", description: "Sample item — replace or remove anytime.", isSample: true },
      { id: "sample-2", title: "Screenprinted Work Shirt", price: 54, stock: 8, category: "Tops", description: "Sample item — replace or remove anytime.", isSample: true },
      { id: "sample-3", title: "Woven Label Cap", price: 28, stock: 15, category: "Accessories", description: "Sample item — replace or remove anytime.", isSample: true },
    ];
  }
  return [
    { id: "sample-1", title: "Winter Field Notes", price: 24, stock: 15, category: "Books", description: "Sample item — replace or remove anytime.", isSample: true },
    { id: "sample-2", title: "Two-Colour Risograph Zine", price: 14, stock: 25, category: "Zines", description: "Sample item — replace or remove anytime.", isSample: true },
    { id: "sample-3", title: "Letterpress Bookmark Set", price: 10, stock: 40, category: "Paper", description: "Sample item — replace or remove anytime.", isSample: true },
  ];
}

/**
 * Removes all sample items in one click while keeping every real item the owner created.
 */
export function filterOutSampleItems<T extends { isSample?: boolean }>(items: T[]): T[] {
  return (items || []).filter((item) => item?.isSample !== true);
}

/**
 * Builds a zero-risk practice order payload so new owners can test checkout end-to-end.
 */
export function buildPracticeOrderDraft(opts: {
  book: { id: string; title: string; price: number };
  currency: string;
  buyerEmail: string;
}) {
  const unitPrice = Math.max(0, Number(opts.book?.price) || 0);
  return {
    practice: true as const,
    currency: String(opts.currency || "CAD").toUpperCase(),
    buyerEmail: String(opts.buyerEmail || "").trim().toLowerCase(),
    items: [{ id: opts.book.id, title: opts.book.title, quantity: 1, price: unitPrice }],
    total: unitPrice,
    status: "practice-paid" as const,
  };
}
