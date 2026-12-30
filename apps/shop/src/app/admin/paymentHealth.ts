export type PaymentIssue = { id: string; label: string; detail: string; severity: "blocking" | "warning" };
import { isStripePublishableKey } from "../features/site/stripeLifecycle";
import { platformTakesCards } from "../../lib/shopProfile";

/**
 * Admin readiness checks only. Payment authority remains with provider webhooks.
 * `platformCards`: the shop takes cards through Colophon (plan 2.2 / 2.2b), with no keys in its settings; that counts
 * as a way to pay, and Settings › Payments › Card payments shows whether the account is connected.
 */
export function paymentHealth(payments: any = {}, platformCards: boolean = platformTakesCards()): PaymentIssue[] {
  const issues: PaymentIssue[] = [];
  // The shop's own Stripe keys only matter when the platform doesn't take its cards (never on a Square shop).
  const stripe = platformCards ? {} : payments.stripe || {};
  const paypal = payments.paypal || {};
  const manual = (payments.manualMethods || []).filter((method: any) => method.enabled);
  if (!platformCards && !stripe.connected && !paypal.connected && manual.length === 0) issues.push({ id: "no-gateway", label: "No payment method is enabled", detail: "Customers cannot complete checkout until at least one method is enabled.", severity: "blocking" });
  if (payments.testMode) issues.push({ id: "test-mode", label: "Test mode is on", detail: "Test payments do not collect real money. Turn this off before launch.", severity: "warning" });
  if (stripe.connected && !(payments.testMode ? stripe.testPublicKey : stripe.publicKey)) issues.push({ id: "stripe-publishable", label: "Card payments aren't finished", detail: `Customers can't pay by card yet. In Payments, paste the ${payments.testMode ? "test" : "live"} code from Stripe that starts with pk_${payments.testMode ? "test" : "live"}_.`, severity: "blocking" }); // Stripe shops only (own keys)
  else if (stripe.connected && !isStripePublishableKey(payments.testMode ? stripe.testPublicKey : stripe.publicKey, Boolean(payments.testMode))) issues.push({ id: "stripe-invalid", label: "Card payments won't work", detail: `What's pasted from Stripe isn't the right one. The ${payments.testMode ? "test" : "live"} code you need starts with pk_${payments.testMode ? "test" : "live"}_.`, severity: "blocking" }); // Stripe shops only (own keys)
  // Only a key actually left in the public settings doc (a typed, unsaved key is fine —
  // saving moves it to the admin-only store).
  if (stripe.publicSecretLeak) issues.push({ id: "client-secret", label: "Shoppers could see a private Stripe code", detail: "Open Settings › Payments and save once to hide it, then make a new one in Stripe.", severity: "blocking" }); // Stripe shops only (own keys)
  // The server can only charge with a secret key for the active mode.
  const typedOrStored = (typed: any, stored: any) => !!(String(typed || "").trim() || stored);
  if (stripe.connected && payments.testMode && !typedOrStored(stripe.testSecretKey, stripe.testSecretKeyStored)) issues.push({ id: "stripe-test-secret", label: "Practice card payments won't work", detail: "In Payments, paste the private test code from Stripe (it starts with sk_test_).", severity: "blocking" }); // Stripe shops only (own keys)
  if (stripe.connected && !payments.testMode && !typedOrStored(stripe.secretKey, stripe.secretKeyStored)) issues.push({ id: "stripe-live-secret", label: "Card payments may not be finished", detail: "Press Test connection in Payments, or paste the private live code from Stripe (sk_live_…).", severity: "warning" }); // Stripe shops only (own keys)
  manual.forEach((method: any) => { if (!String(method.instructions || "").trim()) issues.push({ id: `manual:${method.id}`, label: `${method.name || "Manual payment"} has no instructions`, detail: "Add clear payment steps so the order does not remain pending indefinitely.", severity: "warning" }); });
  return issues;
}
