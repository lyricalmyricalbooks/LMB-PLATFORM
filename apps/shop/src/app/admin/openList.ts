// The one list on Home (sign-up to open shop plan, move 4): what a new shop has done and what is left before it opens,
// in one card. It replaces Get started's step strip and is read from the same run (startRun.ts decides the order; this
// file only names the rows). The first two rows are always done: the account and the name were made at sign-up.
// The contact step and shipping read as one row, "Delivery and policies" (the policies come filled in at the contact step, pressDetailsPatch).

import { RUN_LABELS, type RunDoc, type RunStep } from "./startRun";

export type OpenRowId = "account" | "name" | "offer" | "look" | "bring" | "services" | "payments" | "details" | "shipping";
export type OpenRowState = "done" | "now" | "next";
export type WizardStepState = "done" | "skipped" | "todo";

export interface WizardStepItem {
  id: RunStep;
  label: string;
  state: WizardStepState;
}

export interface OpenRow {
  id: OpenRowId;
  state: OpenRowState;
  title: string;
  detail: string;
}

export interface OpenFacts {
  email?: string | null;
  name?: string | null;
  country?: string | null;
  /** The theme id the look step saved (welcome.theme), and its style when sign-up chose one. */
  look?: string | null;
  lookStyle?: string | null;
  provider?: "stripe" | "square" | null;
  /** What you offer, once answered: "A product shop.", "Hair and beauty, with products too." (offerStage.ts offerSummary). */
  offer?: string | null;
}

/** "press-marquee" → "Marquee", "aurel" → "Aurel": a look's id read as its name. */
export function lookName(id?: string | null): string {
  const last = String(id ?? "").trim().split(/[-_]/).filter(Boolean).pop() ?? "";
  return last ? last[0].toUpperCase() + last.slice(1) : "";
}

const rowOf = (step: RunStep): OpenRowId | null => (step === "final" ? null : step);

/** The rows in order, each done, the one to do now, or still to come. `step` null means the run is over. */
export function openRows(steps: RunStep[], step: RunStep | null, facts: OpenFacts = {}): OpenRow[] {
  const at = step ? steps.indexOf(step) : steps.length;
  const ids: OpenRowId[] = [];
  for (const s of steps) { const id = rowOf(s); if (id && !ids.includes(id)) ids.push(id); }
  const stateOf = (id: OpenRowId): OpenRowState => {
    const members = steps.map((s, i) => ({ s, i })).filter(({ s }) => rowOf(s) === id);
    if (members.some(({ i }) => i === at)) return "now";
    return members.every(({ i }) => i < at) ? "done" : "next";
  };
  const look = lookName(facts.look);
  const style = lookName(facts.lookStyle);
  const words: Record<OpenRowId, (state: OpenRowState) => [string, string]> = {
    account: () => ["Made your account", facts.email ? `Signed in as ${facts.email}` : "You're signed in."],
    name: () => ["Named your shop", [facts.name, facts.country].filter(Boolean).join(" · ") || "Change it anytime in Settings."],
    offer: (s) => s === "done"
      ? ["Told us what you offer", facts.offer || "Change it anytime in Settings."]
      : ["Tell us what you offer", "What you sell or the services you offer, so your menu and website fit."],
    look: (s) => s === "done"
      ? ["Chose your website", `${look || "Your website"}${style ? `, in ${style}` : ""}. Change it anytime on Online store.`]
      : ["Choose your website", "Pick one of the websites made for your shop, in the colours you like. You can change it anytime."],
    bring: (s) => s === "done"
      ? ["Added your books", "Add more anytime from Books."]
      : ["Add your books", "Add your first book, bring them from a file, or start fresh."],
    services: (s) => s === "done"
      ? ["Added your services", "Add more anytime from Bookings."]
      : ["Add your services", "What clients can book, how long it takes and the price."],
    payments: (s) => s === "done"
      ? ["Set up getting paid", "Card payments go to your bank."]
      : ["Get paid", `Connect ${facts.provider === "square" ? "Square" : "Stripe"} so card payments reach your bank. About 5 minutes.`],
    details: (s) => s === "done"
      ? ["Contact and policies", "Customers know how to reach you and what to expect."]
      : ["Contact and policies", "Where customers reach you. Your privacy and terms pages come filled in for you to check."],
    shipping: (s) => s === "done"
      ? ["Shipping", "Rates and delivery areas are set."]
      : ["Shipping", "How orders get to customers. Rates come filled in: check them and carry on."],
  };
  const all: OpenRowId[] = ["account", "name", ...ids];
  return all.map((id) => {
    const state: OpenRowState = id === "account" || id === "name" ? "done" : stateOf(id);
    const [title, detail] = words[id](state);
    return { id, state, title, detail };
  });
}

/** Independent status for each step in the onboarding wizard rail (including "final"). */
export function wizardStepStates(
  steps: RunStep[],
  doc: RunDoc,
  settings: any,
): WizardStepItem[] {
  const stepState = (id: RunStep): WizardStepState => {
    if (!doc) return "todo";
    if (id === "offer") return doc.offer ? "done" : "todo";
    if (id === "look") return doc.welcome ? ((doc.welcome as { skipped?: boolean }).skipped ? "skipped" : "done") : "todo";
    if (id === "bring" || id === "services") return doc.bring ? ((doc.bring as { skipped?: boolean }).skipped ? "skipped" : "done") : "todo";
    if (id === "payments") return doc.payments ? ((doc.payments as { skipped?: boolean }).skipped ? "skipped" : "done") : "todo";
    if (id === "details") return doc.details ? "done" : "todo";
    if (id === "shipping") return doc.shipping ? ((doc.shipping as { skipped?: boolean }).skipped ? "skipped" : "done") : "todo";
    if (id === "final") return (doc.finalCheck || settings?.design?.showUnderConstruction === false) ? "done" : "todo";
    return "todo";
  };
  const labels: Partial<Record<RunStep, string>> = {
    details: "Contact & policies",
    bring: "Your books",
  };
  return steps.map((id) => ({
    id,
    label: labels[id] ?? RUN_LABELS[id],
    state: stepState(id),
  }));
}

/** How many rows are left, the one being done now included: the header's "N steps to open" and the top bar's count. */
export function rowsLeft(rows: OpenRow[]): number {
  return rows.filter((r) => r.state !== "done").length;
}
