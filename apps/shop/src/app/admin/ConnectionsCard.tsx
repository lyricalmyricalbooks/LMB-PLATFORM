import { ownDomain } from "./overview/publicAddress";
import { Blocks, Calculator, CreditCard, Globe, Mail, Search, Truck } from "lucide-react";
import { SecondaryButton, SectionCard, StatusBadge, type BadgeTone } from "./riso/components";
import { paymentHealth } from "./paymentHealth";
import { platformCardsProvider } from "../../lib/shopProfile";
import "./connections.css";

export type ConnectionId = "payments" | "domain" | "google" | "shipping" | "email" | "quickbooks";

export type ConnectionItem = {
  id: ConnectionId;
  label: string;
  detail: string;
  tone: BadgeTone;
  statusLabel: string;
  actionLabel: string;
  targetTab: string;
  targetAnchor?: string;
};

export type ConnectionFacts = {
  settings?: Record<string, any> | null;
  installedAppIds?: ReadonlySet<string>;
  quickBooks?: { enabled: boolean; connected?: boolean; companyName?: string | null } | null;
  servicesOnly?: boolean;
  platformCards?: "stripe" | "square" | null;
};

const ICON: Record<ConnectionId, typeof CreditCard> = {
  payments: CreditCard,
  domain: Globe,
  google: Search,
  shipping: Truck,
  email: Mail,
  quickbooks: Calculator,
};

/**
 * Pure summary of the shop's external connections in plain owner words.
 * Reads the same settings and app-install facts used by each dedicated page.
 */
export function buildConnectionItems({
  settings,
  installedAppIds = new Set<string>(),
  quickBooks = null,
  servicesOnly = false,
  platformCards = platformCardsProvider(),
}: ConnectionFacts): ConnectionItem[] {
  const s = settings || {};
  const payments = s.payments || {};
  const payIssues = paymentHealth(payments, Boolean(platformCards));
  const hasBlockingPay = payIssues.some((i) => i.severity === "blocking");
  const hasWarningPay = payIssues.some((i) => i.severity === "warning");
  const payConnected =
    Boolean(platformCards) ||
    Boolean(payments.stripe?.connected) ||
    Boolean(payments.paypal?.connected) ||
    (payments.manualMethods || []).some((m: any) => m.enabled);

  const paymentItem: ConnectionItem = {
    id: "payments",
    label: "Payments",
    detail: hasBlockingPay
      ? "Finish payment setup so shoppers can check out."
      : hasWarningPay
        ? "Connected with a note to review."
        : payConnected
          ? platformCards
            ? `Cards ready through ${platformCards === "square" ? "Square" : "Stripe"}.`
            : "Shoppers can pay at checkout."
          : "Connect cards or a manual payment method.",
    tone: hasBlockingPay || hasWarningPay ? "warning" : payConnected ? "success" : "neutral",
    statusLabel: hasBlockingPay ? "Needs attention" : hasWarningPay ? "Check" : payConnected ? "Connected" : "Not set up",
    actionLabel: payConnected ? "Manage" : "Set up",
    targetTab: "payments",
  };

  const domainHost = String(ownDomain(s) || s.domain?.host || s.customDomain || "").trim();
  const domainItem: ConnectionItem = {
    id: "domain",
    label: "Web address",
    detail: domainHost ? `Using ${domainHost}.` : "Add your own web address or use your free one.",
    tone: domainHost ? "success" : "neutral",
    statusLabel: domainHost ? "Connected" : "Free address",
    actionLabel: domainHost ? "Manage" : "Set up",
    targetTab: "general",
    targetAnchor: "custom-domain",
  };

  const googleConnected = Boolean(
    s.google?.connected || s.analytics?.measurementId || s.analytics?.ga4MeasurementId || s.google?.email,
  );
  const googleItem: ConnectionItem = {
    id: "google",
    label: "Google",
    detail: googleConnected
      ? "Analytics and search tools are linked."
      : "Link Analytics, Search Console and Shopping.",
    tone: googleConnected ? "success" : "neutral",
    statusLabel: googleConnected ? "Connected" : "Not set up",
    actionLabel: googleConnected ? "Manage" : "Connect",
    targetTab: "google",
  };

  const hasChitChats = installedAppIds.has("chitchats");
  const hasShippo = Boolean(s.shipping?.shippoConnected || s.shipping?.shippo?.connected || s.shippo?.connected);
  const shippingConnected = hasChitChats || hasShippo;
  const shippingItem: ConnectionItem = {
    id: "shipping",
    label: "Shipping & postage",
    detail: hasChitChats
      ? "Chit Chats is connected for postage labels."
      : hasShippo
        ? "Carrier labels are ready in Shipping."
        : "Connect a postage carrier or set flat rates.",
    tone: shippingConnected ? "success" : "neutral",
    statusLabel: shippingConnected ? "Connected" : "Manual rates",
    actionLabel: shippingConnected ? "Manage" : "Set up",
    targetTab: "shipping",
  };

  const hasMailchimp = installedAppIds.has("mailchimp");
  const sender = s.communications || {};
  const hasCustomSender = Boolean(String(sender.fromEmail || sender.replyTo || "").trim());
  const emailConnected = hasMailchimp || hasCustomSender;
  const emailItem: ConnectionItem = {
    id: "email",
    label: "Email & newsletter",
    detail: hasMailchimp
      ? "Mailchimp is syncing your newsletter readers."
      : hasCustomSender
        ? `Replies go to ${String(sender.replyTo || sender.fromEmail).trim()}.`
        : "Set your reply-to address or connect Mailchimp.",
    tone: emailConnected ? "success" : "neutral",
    statusLabel: emailConnected ? "Connected" : "Default",
    actionLabel: emailConnected ? "Manage" : "Set up",
    targetTab: "notifications",
  };

  const qbConnected = Boolean(quickBooks?.enabled && quickBooks.connected);
  const qbItem: ConnectionItem = {
    id: "quickbooks",
    label: "QuickBooks",
    detail: qbConnected
      ? `Sending sales to ${quickBooks?.companyName || "QuickBooks"} each night.`
      : quickBooks?.enabled
        ? "Send daily sales, refunds and fees automatically."
        : "Automatic bookkeeping sync opens soon.",
    tone: qbConnected ? "success" : "neutral",
    statusLabel: qbConnected ? "Connected" : quickBooks?.enabled ? "Not set up" : "Coming soon",
    actionLabel: qbConnected ? "Manage" : "Open",
    targetTab: "apps-quickbooks",
  };

  const items: ConnectionItem[] = [paymentItem, domainItem, googleItem];
  if (!servicesOnly) items.push(shippingItem);
  items.push(emailItem);
  if (quickBooks) items.push(qbItem);
  return items;
}

/**
 * Unified "Connections at a glance" bento card inside Settings › Apps.
 * Gives owners one calm place to check what is connected and jump straight to setup.
 */
export function ConnectionsCard({
  facts,
  onOpen,
  onOpenStore,
}: {
  facts: ConnectionFacts;
  onOpen: (item: ConnectionItem) => void;
  onOpenStore?: () => void;
}) {
  const items = buildConnectionItems(facts);
  return (
    <SectionCard
      title="Your connections"
      description="Payments, web address, shipping, email and apps in one place."
      actions={
        onOpenStore ? (
          <SecondaryButton size="sm" icon={<Blocks size={14} aria-hidden />} onClick={onOpenStore}>
            Browse app store
          </SecondaryButton>
        ) : undefined
      }
      collapsible={false}
    >
      <div className="rp-conn-grid" data-connections-hub="">
        {items.map((item) => {
          const Icon = ICON[item.id];
          return (
            <article key={item.id} className="rp-conn-tile" data-connection={item.id}>
              <div className="rp-conn-head">
                <span className="rp-conn-icon" aria-hidden="true">
                  <Icon size={17} />
                </span>
                <div className="rp-conn-titles">
                  <h3 className="rp-conn-name">{item.label}</h3>
                  <StatusBadge tone={item.tone} glyph={item.tone === "neutral" ? false : undefined}>
                    {item.statusLabel}
                  </StatusBadge>
                </div>
              </div>
              <p className="rp-conn-detail">{item.detail}</p>
              <div className="rp-conn-foot">
                <SecondaryButton size="sm" onClick={() => onOpen(item)}>
                  {item.actionLabel}
                </SecondaryButton>
              </div>
            </article>
          );
        })}
      </div>
    </SectionCard>
  );
}
