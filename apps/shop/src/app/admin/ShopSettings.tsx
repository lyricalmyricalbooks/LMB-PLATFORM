import { shopTimeZone } from "../../shared/shopTimeZone";
import { timeZoneWords } from "../features/site/shopTime";
import { paymentIcon } from "../features/site/paymentIcons";
import { lazy, Suspense, useState, useEffect, useMemo, useRef, type ReactNode } from "react";
import { SHIPPING_SECTIONS } from "./riso/nav";
import { adminApi } from "./api";
import { functionUrl } from "../lib/functionsBase";
import toast from "react-hot-toast";
import { Banknote, Landmark, ShieldCheck, Wallet } from "lucide-react";
import { POLICY_KEYS, POLICY_TITLES, policySlug } from "../features/site/policyPages";
import { STARTER_POLICY_NOTE, starterFacts, withStarter } from "./starterPolicies";
import { useShopSells, useShopWords } from "./shopWords";
import { sellsBooks } from "./sells";
import { AmountField } from "./AmountField";
import { Checkbox, ConfirmDialog, LoadingState, DestructiveButton, Dialog, EmptyState, ErrorState, PrimaryButton, SaveBar, SecondaryButton, SectionCard, StatusBadge, Tabs, TextArea, TextField, Toggle, useConfirm } from "./riso/components";
import { digitalCountries, EVERY_OTHER_COUNTRY } from "../../shared/digitalFiles";
// `m` + the app-wide LazyMotion (domAnimation): the full `motion` component would pull layout/drag code into the shop's first load.
import { m, AnimatePresence } from "motion/react";
import { NotificationEditor } from "./NotificationEditor";
import { COUNTRIES } from "../features/site/shippingZones";
import { ShippingOverview } from "./shipping/ShippingOverview";
import { CarrierSettings } from "./shipping/CarrierSettings";
import { summarizeShipping, carrierIssues, issuesForTab, shippingIssueTab, type ShippingIssue } from "./shippingHealth";
import { ReturnSettings } from "./ReturnSettings";
import { LocalFulfillmentSettings, useLocalFulfillmentDraft } from "./LocalFulfillmentSettings";
import { paymentHealth } from "./paymentHealth";
import { stripeSecretKeyProblem } from "./privateKeys";
import { StripeWebhookHealth } from "./StripeWebhookHealth";
import { PlatformPaymentsCard } from "./PlatformPaymentsCard";
import { CustomDomainCard } from "./CustomDomainCard";
import { FoldSection, FormField, FormPage, FormRow, FormSection, StatusBar, formStatus } from "./riso/FormKit";
import { paysOnSquare, platformCardsProvider, providerName, runsOnColophon, shopProfile, homeCountryName } from "../../lib/shopProfile";
import { PrivacyRequestsCard } from "./PrivacyRequestsCard";
import { AiWriterCard } from "./AiWriterCard";
import { OwnAccountOnly } from "./OwnAccountOnly";
import { GoogleAnalyticsCard } from "./GoogleAnalyticsCard";
import { useGoogleConnect } from "./googleConnect";
import { ClarityCard } from "./ClarityCard";
import { AdPixelsCard } from "./AdPixelsCard";
import { OwnVisitsCard } from "./OwnVisitsCard";
import { SearchConsoleCard } from "./SearchConsoleCard";
import { saveSectionsInOrder } from "./settingsSave";
import { SocialAccountsFields } from "./SocialAccountsFields";
import { ProfilesWorkspace } from "./shipping/ShippingProfilesWorkspace";
import { countryCode } from "./shippingCountries";
import { ShipDesk } from "./shipping/ShipDesk";
import { LocalDesk } from "./shipping/LocalDesk";
import { useNewShipping } from "./featuresApi";

import { TeamSettings } from "./TeamSettings";
import { OwnerOnlyNote } from "./OwnerOnlyNote";
import { SecuritySettings } from "./SecuritySettings";
import { GoogleSettings } from "./GoogleSettings";
import { BackupsTile, PaymentsBoard, PoliciesTile, PolicyCard, ShopWindow, StIcon, YourShopBoard } from "./settingsBoards";
import { NearbyShelf } from "./NearbyShelf";
import { AppsSettings } from "./AppsSettings";
import { BookkeepingSettings } from "./BookkeepingSettings";

/** QuickBooks lives in the app store (Settings › Apps); one function, so the page asks once. */
const quickBooksStatus = () => adminApi.bookkeeping("status");
import { CloseShopSettings, PlanSettings } from "./PlanParts";
import { CustomerAccountsSettings } from "./CustomerAccounts";
import { RulesSettings } from "./rules/RulesSettings";
import { CheckoutQuestionsSettings } from "./questions/CheckoutQuestionsSettings";
import { ReferShopSettings } from "./ReferShop";
import { TaxesSettings } from "./TaxesSettings";
import { BackupsExportCard } from "./BackupsExportCard";
import { combinedAdmin } from "./combined";
import { DownloadShopCard } from "./DownloadShopCard";
import { LocalBackupCard } from "./LocalBackupCard";
import { ShopErrorsCard } from "./ShopErrorsCard";
import { useSettingsDirty } from "./settingsDirty";
import { SettingsAnchor, SettingsGroup, SettingsTabs, friendlyError, jumpWhenShown, useSubTab, type SettingsTab } from "./settingsLayout";
import { testSaleSteps } from "./testSaleWalkthrough";
import { practiceCheckout, type PracticeState } from "../lib/practiceCheckout";
import { studioHash } from "../lib/studioLocation";
import { WhatYouSellCard } from "./WhatYouSellCard";
import { WaysToSellCard } from "./WaysToSellCard";
import { ExtraFeaturesCard } from "./ExtraFeaturesCard";
import { BANK_TRANSFER, BANK_TRANSFER_FULL, MONEY_SIGN, US_SHOP, POSTAL_LABEL, SHOP_CURRENCY, HOME_CARRIER } from "./moneySign";

// Reading an old shop brings a lot of code with it, so it loads only on its own page.
const MoveShopPage = lazy(() => import("./MoveShopPage").then((m) => ({ default: m.MoveShopPage })));

/**
 * "Your shop" in five tabs (admin critique, 22 December 2026), each with the settings it edits, for its unsaved dot. The
 * ids are the address bar's (`adminRoute.ts`); one save bar covers all five. A link to a card opens its tab first
 * (`jumpWhenShown`).
 */
const GENERAL_TABS = [
  { id: "gs-details", title: "Details", sections: ["info", "location", "social", "socialOrder"] },
  { id: "gs-address", title: "Web address", sections: ["domain"] },
  { id: "gs-offers", title: "What you offer", sections: [] },
  { id: "gs-rules", title: "Policies", sections: ["policies"] },
  { id: "gs-store", title: "Open or paused", sections: ["maintenance", "stockHolds", "digitalDownloads"] },
] as const;
type GeneralTab = (typeof GENERAL_TABS)[number]["id"];

export function ShopSettings({ 
  activeTab, 
  setActiveTab, 
  settings, 
  setSettings, 
  originalSettings, 
  setOriginalSettings,
  settingsLoading,
  onRetrySettings,
  saveSection,
  onUnderConstruction,
  onOpenOrders,
  monthlySearch,
  onOpenExtra,
  subTab,
  onSubTabChange,
}: any) {
  const [savingSection, setSavingSection] = useState<string | null>(null);
  const [shippingProfiles, setShippingProfiles] = useState<any[]>([]);
  // A failed read must not look like "No shipping profiles".
  const [profilesError, setProfilesError] = useState(false);
  // Payments › Shippo opens Shipping straight on Carrier & labels.
  const [shippingStart, setShippingStart] = useState<"overview" | "carrier">("overview");
  const shopSells = useShopSells();

  useEffect(() => {
    loadShippingProfiles();
  }, []);

  async function loadShippingProfiles() {
    try {
      const b = await adminApi.getShippingProfiles();
      setShippingProfiles(b);
      setProfilesError(false);
      return b;
    } catch (err) {
      console.error(err);
      setProfilesError(true);
      return null;
    }
  }

  const handleSaveSection = async (section: string, data: any, options: any = {}): Promise<boolean> => {
    setSavingSection(section);
    try {
      return (await saveSection(section, data, options)) !== false;
    } finally {
      setSavingSection(null);
    }
  };

  const hasChanges = (section: string) => {
    if (!settings || !originalSettings) return false;
    return JSON.stringify(settings[section]) !== JSON.stringify(originalSettings[section]);
  };

  if (settingsLoading) return <LoadingState label="Loading your shop settings…" />;

  // A designed "couldn't load · Try again" card on every settings page (calmer admin plan), not a dead end.
  if (!settings) return <ErrorState title="Your settings couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={onRetrySettings} />;

  // Designer tab — handled by Dashboard for full-screen takeover
  if (activeTab === "designer") {
    return null;
  }

  return (
    <div className="rp-settings pb-32" data-settings-page={activeTab}>
      <AnimatePresence mode="wait">
        <m.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="space-y-6"
        >
          {activeTab === "general" && <GeneralSettings onOpenExtra={onOpenExtra} settings={settings} setSettings={setSettings} originalSettings={originalSettings} hasChanges={hasChanges} saveSection={handleSaveSection} savingSection={savingSection} onUnderConstruction={onUnderConstruction} subTab={subTab} onSubTabChange={onSubTabChange} />}
          {activeTab === "shipping" && <ShippingSettings settings={settings} onAddress={() => { setActiveTab("general"); jumpWhenShown("gs-location"); }} profiles={shippingProfiles} profilesError={profilesError} refreshProfiles={loadShippingProfiles} initialView={shippingStart} subTab={subTab} onSubTabChange={onSubTabChange} />}
          {activeTab === "payments" && <OwnerOnlyNote what="how the shop takes card payments" />}
          {activeTab === "payments" && <PaymentsSettings settings={settings} setSettings={setSettings} originalSettings={originalSettings} setOriginalSettings={setOriginalSettings} hasChanges={hasChanges} saveSection={handleSaveSection} savingSection={savingSection}
            subTab={subTab} onSubTabChange={onSubTabChange}
            onOpenShipping={() => { setActiveTab("shipping"); if (onSubTabChange) onSubTabChange("carrier", "shipping"); else setShippingStart("carrier"); }} onOpenOrders={onOpenOrders} onOpenNotifications={() => setActiveTab("notifications")} />}
          {activeTab === "taxes" && <TaxesSettings settings={settings} setSettings={setSettings} originalSettings={originalSettings} hasChanges={hasChanges} saveSection={handleSaveSection} savingSection={savingSection} />}
          {activeTab === "team" && <TeamSettings />}
          {activeTab === "security" && <SecuritySettings />}
          {activeTab === "google" && <OwnerOnlyNote what="the Google connection" />}
          {activeTab === "google" && subTab === "google-near" && (
            <NearbyShelf settings={settings} onSaved={(shelf) => { for (const set of [setSettings, setOriginalSettings]) set((prev: any) => prev && ({ ...prev, shelf })); }} onBack={() => onSubTabChange?.("google")} />
          )}
          {activeTab === "google" && subTab !== "google-near" && <GoogleSettings />}
          {activeTab === "google" && subTab !== "google-near" && <VisitorsSettings />}
          {/* Every app has its own address: #settings/apps/<app> (QuickBooks's old #settings/bookkeeping opens it too). */}
          {activeTab === "apps" && <OwnerOnlyNote what="which apps are connected" />}
          {activeTab === "apps" && (
            <AppsSettings
              open={subTab}
              onOpen={(id) => onSubTabChange?.(id === "apps" ? undefined : id)}
              quickbooks={{ status: quickBooksStatus, panel: <BookkeepingSettings taxRates={settings.taxes?.rates || []} /> }}
              servicesOnly={shopSells === "services" && !settings.sellsProducts}
              onOpenSettingsTab={(tab, anchor) => {
                setActiveTab(tab);
                if (anchor) jumpWhenShown(anchor);
              }}
            />
          )}
          {activeTab === "apps" && !subTab && <OwnAccountOnly><SettingsAnchor id="gs-ai"><AiWriterCard /></SettingsAnchor></OwnAccountOnly>}
          {activeTab === "data" && <YourDataSettings />}
          {(activeTab === "plan" || activeTab === "billing") && <PlanSettings />}
          {activeTab === "accounts" && <CustomerAccountsSettings />}
          {activeTab === "questions" && <CheckoutQuestionsSettings />}
          {activeTab === "rules" && <RulesSettings />}
          {activeTab === "refer" && <ReferShopSettings />}
          {activeTab === "move" && <Suspense fallback={<LoadingState label="Opening your shop…" />}><MoveShopPage /></Suspense>}
          {activeTab === "close" && <CloseShopSettings />}
          {/* Communications was retired: its links open Notifications. */}
          {(activeTab === "notifications" || activeTab === "communications") && <NotificationEditor monthlySearch={monthlySearch} focus={activeTab === "communications" ? "sender" : undefined} subTab={subTab} onSubTabChange={onSubTabChange} />}
        </m.div>
      </AnimatePresence>
    </div>
  );
}

function GeneralSettings({ settings, setSettings, originalSettings, hasChanges, saveSection, savingSection, onUnderConstruction, onOpenExtra, subTab, onSubTabChange }: any) {
  const [tab, setTab] = useSubTab<GeneralTab>("gs-details", subTab, onSubTabChange);
  const SECTIONS = ["maintenance", "stockHolds", "digitalDownloads", "domain", "info", "location", "social", "socialOrder", "policies"] as const;
  const dirty = SECTIONS.filter((k) => hasChanges(k));
  useSettingsDirty("general", dirty.length > 0);
  const sellsAnswer = useShopSells();
  const [confirmMaintenance, setConfirmMaintenance] = useState(false);
  const [openPolicy, setOpenPolicy] = useState<string | null>(null);
  const w = useShopWords();
  // Functional update: a set after an await (e.g. the store-status confirm) must not restore stale values.
  const set = (section: string, patch: any) => setSettings((prev: any) => ({ ...prev, [section]: { ...prev?.[section], ...patch } }));

  const saveAll = async () => {
    // A failed section already shows its own error; only announce success when all saved.
    if (await saveSectionsInOrder(dirty, (k) => saveSection(k, { [k]: settings[k] }))) toast.success("Store settings saved");
  };
  const discard = () => {
    const next = { ...settings };
    dirty.forEach((k) => { next[k] = originalSettings?.[k] === undefined ? undefined : JSON.parse(JSON.stringify(originalSettings[k])); });
    setSettings(next);
  };

  const maintenanceOn = !!settings.maintenance?.enabled;
  const name = settings.info?.name || "";
  const desc = settings.info?.description || "";
  const email = settings.info?.email || "";
  const missing = (name.trim() ? 0 : 1) + (email.trim() ? 0 : 1);
  // Your press first, as in the redesign's General page (11 November 2026).
  // Visitors moved to Settings › Google, tools to Apps and Your data (simpler admin, change 7).
  const tabs: SettingsTab[] = GENERAL_TABS.map(({ id, title, sections }) => ({ id, title, unsaved: sections.some((s) => dirty.includes(s)) }));
  const showMissing = () => {
    toast.error("Fill in your shop name and contact email first.");
    jumpWhenShown("gs-identity");
  };

  return (
    <div className="rp-stack">
      <SettingsTabs label="Your shop" tabs={tabs} value={tab} onChange={(id) => setTab(id as GeneralTab)} />
      <SettingsGroup id="gs-details" active={tab === "gs-details"}>
        <YourShopBoard settings={settings} />
        {/* v4 form kit (mockup 1e): sections named on the left, their fields in one card on the right. */}
        <FormPage>
          <SettingsAnchor id="gs-identity">
            <FormSection title="Your shop" description="Shown on the site, emails, invoices and receipts.">
              <FormRow>
                <FormField label="Shop name" required empty={!name.trim()}>
                  {(a) => <input {...a} value={name} maxLength={100} onChange={(e) => set("info", { name: e.target.value })} />}
                </FormField>
                <FormField label="Contact email" required empty={!email.trim()}>
                  {(a) => <input {...a} type="email" value={email} placeholder="hello@example.com" onChange={(e) => set("info", { email: e.target.value })} />}
                </FormField>
              </FormRow>
              <FormField label="Legal business name" hint="Only if it differs from your shop name. Shoppers see it as the seller.">
                {(a) => <input {...a} value={settings.info?.legalName || ""} maxLength={120} placeholder={name.trim() || "Optional"} autoComplete="organization" onChange={(e) => set("info", { legalName: e.target.value })} />}
              </FormField>
              <FormField label="Phone" hint="On shipping labels, for the carrier.">
                {(a) => <input {...a} type="tel" value={settings.location?.phone || ""} placeholder="Optional" autoComplete="tel" onChange={(e) => set("location", { phone: e.target.value })} />}
              </FormField>
              <FormField label="About your shop" hint={`For search and social previews · ${desc.length} / 150`}>
                {(a) => <textarea {...a} rows={3} value={desc} maxLength={150} onChange={(e) => set("info", { description: e.target.value })} />}
              </FormField>
            </FormSection>
          </SettingsAnchor>
          <SettingsAnchor id="gs-social">
            <FormSection title="Social media" description="Shown as small icons on your website.">
              <SocialAccountsFields settings={settings} books={sellsBooks(sellsAnswer)} onChange={(social) => setSettings((prev: any) => ({ ...prev, social }))} onOrder={(socialOrder) => setSettings((prev: any) => ({ ...prev, socialOrder }))} />
            </FormSection>
          </SettingsAnchor>
          <SettingsAnchor id="gs-location">
            <FormSection title="Address" description="Where parcels ship from. Printed on invoices.">
              <FormField label="Street">
                {(a) => <input {...a} value={settings.location?.street || ""} placeholder="123 Example Street" autoComplete="street-address" onChange={(e) => set("location", { street: e.target.value })} />}
              </FormField>
              <FormRow>
                <FormField label="City">{(a) => <input {...a} value={settings.location?.city || ""} placeholder={US_SHOP ? "Portland" : "Vancouver"} onChange={(e) => set("location", { city: e.target.value })} />}</FormField>
                <FormField label={US_SHOP ? "State" : "Province or state"}>{(a) => <input {...a} value={settings.location?.state || ""} placeholder={US_SHOP ? "Oregon" : "British Columbia"} onChange={(e) => set("location", { state: e.target.value })} />}</FormField>
              </FormRow>
              <FormRow>
                <FormField label={POSTAL_LABEL}>{(a) => <input {...a} value={settings.location?.zip || ""} placeholder={US_SHOP ? "97205" : "V6B 1A1"} autoComplete="postal-code" onChange={(e) => set("location", { zip: e.target.value })} />}</FormField>
                <FormField label="Country">
                  {(a) => <select {...a} value={settings.location?.country || homeCountryName()} onChange={(e) => set("location", { country: e.target.value })}>
                    {COUNTRIES.map((c) => <option key={c.code} value={c.name}>{c.name}</option>)}
                  </select>}
                </FormField>
              </FormRow>
            </FormSection>
          </SettingsAnchor>
        </FormPage>
        <SectionCard title="Country & currency" description="Selling currency is fixed to protect past sales.">
          <dl className="st-facts">
            <div><dt>Currency</dt><dd>{SHOP_CURRENCY} ({MONEY_SIGN})<small>{US_SHOP ? "United States" : "Canada"}</small></dd></div>
            <div><dt>Clock</dt><dd>{timeZoneWords()}<small>{shopTimeZone().split("/").pop()!.replace(/_/g, " ")}</small></dd></div>
            <div><dt>Sizes and carrier</dt><dd>{US_SHOP ? "Ounces and inches" : "Grams and centimetres"}<small>{HOME_CARRIER}</small></dd></div>
          </dl>
        </SectionCard>
      </SettingsGroup>

      <SettingsGroup id="gs-address" active={tab === "gs-address"}>
        <FormPage>
          <SettingsAnchor id="gs-domain">
            <FormSection title="Web address" description="Where people find you.">
              <OwnerOnlyNote what="the web address" />
              <CustomDomainCard bare settings={settings} fallback={
                <FormField label="Custom domain" hint="For your records. It doesn't move the shop.">
                  {(a) => <input {...a} value={settings.domain?.custom || ""} placeholder="yourpress.example" onChange={(e) => set("domain", { custom: e.target.value })} />}
                </FormField>
              } />
            </FormSection>
          </SettingsAnchor>
        </FormPage>
      </SettingsGroup>

      <SettingsGroup id="gs-offers" active={tab === "gs-offers"}>
        <FormPage>
          <SettingsAnchor id="gs-offer">
            <FormSection title="What you offer" description="Your shop's type, and what fits it.">
              <WhatYouSellCard bare />
            </FormSection>
          </SettingsAnchor>
          <SettingsAnchor id="gs-ways"><WaysToSellCard /></SettingsAnchor>
          <SettingsAnchor id="gs-extras"><ExtraFeaturesCard onOpen={onOpenExtra} /></SettingsAnchor>
        </FormPage>
      </SettingsGroup>

      <SettingsGroup id="gs-rules" active={tab === "gs-rules"}>
        <FormPage>
          <SettingsAnchor id="gs-policies">
            <FormSection title="Store policies" description="Footer links. Blank ones hide.">
              <PoliciesTile live={POLICY_KEYS.filter((k) => String(settings.policies?.[k] || "").trim()).length} of={POLICY_KEYS.length} />
              <div className="st-policies">
              {POLICY_KEYS.map((k) => {
                const text: string = settings.policies?.[k] || "";
                return (
                  <PolicyCard key={k} id={k} title={POLICY_TITLES[k]} text={text} open={openPolicy === k} onToggle={() => setOpenPolicy(openPolicy === k ? null : k)}>
                    <FormField label={POLICY_TITLES[k]} hint={text.trim() ? `Live at /page/${policySlug(k)}` : k === "accessibility" ? "Optional. What shoppers who use screen readers or keyboards can expect. Hidden until it has text." : "Hidden until it has text."}>
                      {(a) => <textarea {...a} rows={4} maxLength={20000} value={text} onChange={(e) => set("policies", { [k]: e.target.value })} />}
                    </FormField>
                    {!text.trim() && (
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
                        {/* Reads the latest saved policy again so a click can never replace words typed meanwhile. */}
                        <SecondaryButton size="sm" onClick={() => setSettings((prev: any) => ({ ...prev, policies: { ...prev?.policies, [k]: withStarter(prev?.policies?.[k], k, starterFacts(prev, sellsAnswer, providerName())) } }))}>Start from our wording</SecondaryButton>
                        <span className="rp-fk-hint">Filled with your shop name, address and returns window.</span>
                      </div>
                    )}
                  </PolicyCard>
                );
              })}
              </div>
              <p className="rp-fk-hint" style={{ margin: 0 }}>Our wording is {STARTER_POLICY_NOTE.toLowerCase()} Read it through and change anything that isn't true for your shop before you save.</p>
            </FormSection>
          </SettingsAnchor>
        </FormPage>
      </SettingsGroup>

      <SettingsGroup id="gs-store" active={tab === "gs-store"}>
        <SettingsAnchor id="gs-status">
          <SectionCard title="Store status" description="What people see when they visit.">
            {(() => {
              const wall = !!settings.design?.showUnderConstruction;
              const status = wall ? "construction" : maintenanceOn ? "maintenance" : "open";
              const choose = async (next: string) => {
                if (next === status) return;
                // The wall is published straight away (same switch as the top bar); maintenance waits for Save.
                if (next === "construction") { await onUnderConstruction?.(true); return; }
                // `false` = the owner cancelled taking the wall down; stop without touching maintenance.
                if (wall && (await onUnderConstruction?.(false)) === false) return;
                if (next === "maintenance") setConfirmMaintenance(true);
                else set("maintenance", { enabled: false });
              };
              const options = [
                { id: "open", label: "Open", hint: "People can browse and buy." },
                { id: "maintenance", label: "Checkout paused", hint: "People can look, not buy. Your message shows. Applies on save." },
                { id: "construction", label: "Under construction", hint: "The shop hides behind a wall. Happens straight away." },
              ];
              return (
                <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend className="rp-sr-only">Store status</legend>
                  <div className="st-doors">
                    {options.map((o) => (
                      <label key={o.id} className="st-door" data-door={o.id}>
                        <ShopWindow state={o.id} name={name} />
                        <input type="radio" name="store-status" value={o.id} checked={status === o.id} onChange={() => void choose(o.id)} />
                        <span className="st-door-words"><strong>{o.label}</strong><small>{o.hint}</small></span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })()}
            {maintenanceOn && (
              <div style={{ marginTop: 16 }}>
                <TextField label="Maintenance message" value={settings.maintenance?.message || ""}
                  placeholder="We are updating our archive. Please check back soon." onChange={(e) => set("maintenance", { message: e.target.value })} />
              </div>
            )}
          </SectionCard>
        </SettingsAnchor>
        <SettingsAnchor id="gs-holds">
          <SectionCard title="Checkout stock holds" description="Held 30 minutes at checkout. Downloads never count.">
            <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
              {([
                { key: "perBook", label: w("Most copies of one book"), hint: "Per shopper. Default 10.", max: 99, placeholder: "10" },
                { key: "units", label: w("Most copies in total"), hint: "Default 50.", max: 2000, placeholder: "50" },
                { key: "orders", label: "Most open checkouts", hint: "Default 3.", max: 50, placeholder: "3" },
              ] as const).map((f) => (
                <TextField key={f.key} label={f.label} type="number" min={1} max={f.max} hint={f.hint} placeholder={`${f.placeholder} (default)`}
                  value={String(settings.stockHolds?.[f.key] ?? "")}
                  onChange={(e) => set("stockHolds", { [f.key]: e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value))) })} />
              ))}
            </div>
          </SectionCard>
        </SettingsAnchor>
        <SettingsAnchor id="gs-downloads">
          <SectionCard title="Digital downloads" description="How often a buyer can download each file they bought.">
            <TextField label="Downloads per file" type="number" min={1} max={100} hint="Per order. Default 10. You can reset an order's count from the order."
              placeholder="10 (default)" value={String(settings.digitalDownloads?.limit ?? "")}
              onChange={(e) => set("digitalDownloads", { limit: e.target.value === "" ? "" : Math.min(100, Math.max(1, Math.floor(Number(e.target.value)))) })} />
            {/* Digital D1: where buyers of downloads can be. Checkout refuses downloads to any other country. */}
            <fieldset style={{ border: 0, padding: 0, margin: "16px 0 0", display: "grid", gap: 8 }}>
              <legend className="rp-label">Where buyers can be (Beta)</legend>
              {([["CA", "Canada"], ["US", "United States"], [EVERY_OTHER_COUNTRY, "Every other country"]] as const).map(([code, name]) => {
                const chosen = digitalCountries(settings);
                return <Toggle key={code} label={name} checked={chosen.includes(code)}
                  onChange={(on) => set("digitalDownloads", { countries: on ? [...chosen, code] : chosen.filter((c) => c !== code) })} />;
              })}
              <p className="rp-hint">Sales tax on downloads follows where the buyer lives. Only open a country once you know what it asks of you.</p>
            </fieldset>
          </SectionCard>
        </SettingsAnchor>
      </SettingsGroup>

      {/* One status bar for the whole page (v4 form kit): what is left, Discard, Save. */}
      {(

        <StatusBar status={formStatus({ missing, dirty: dirty.length > 0 })} primaryLabel="Save" busy={!!savingSection} quiet={missing === 0 && dirty.length === 0 && !savingSection}
          blocked={missing > 0 || dirty.length === 0}
          onBlocked={() => { if (missing > 0) showMissing(); }}
          onPrimary={() => void saveAll()} cancelLabel="Discard" onCancel={dirty.length > 0 ? discard : undefined} />
      )}

      <ConfirmDialog open={confirmMaintenance} title="Turn on maintenance mode?" confirmLabel="Pause checkout"
        message={`Shoppers can still browse, but checkout is refused (card, PayPal, ${BANK_TRANSFER} and free orders) until you turn it off again. The change applies once you save.`}
        onConfirm={() => { setConfirmMaintenance(false); set("maintenance", { enabled: true }); }} onCancel={() => setConfirmMaintenance(false)} />
    </div>
  );
}

export function ShippingSettings({ settings, onAddress, profiles, profilesError = false, refreshProfiles, initialView = "overview", subTab, onSubTabChange }: any) {
  const localFulfillmentDraft = useLocalFulfillmentDraft();
  // A shop run by Colophon never meets a carrier account's key (code plan 6.16).
  const colophon = runsOnColophon();
  const [books, setBooks] = useState<any[]>([]);
  const [booksError, setBooksError] = useState(false);
  const [shippingView, setShippingView] = useSubTab<"overview" | "profiles" | "carrier" | "local" | "returns">(onSubTabChange ? "overview" : initialView, subTab, onSubTabChange);
  const [shippoConfig, setShippoConfig] = useState<any | null>(null);
  const [shippoLoading, setShippoLoading] = useState(true);
  // Every "open this profile" (Overview's Fix and profile cards) opens it in the Profiles workspace; New profile opens its wizard.
  const [focusProfileId, setFocusProfileId] = useState<string | null>(null);
  const [wizardAsk, setWizardAsk] = useState(0);
  // The redesigned Overview and Profiles, in shops the control room gave them to (shipping/ShipDesk.tsx).
  const redesigned = useNewShipping();
  const [ready, setReady] = useState(false);
  const [tabPressed, setTabPressed] = useState(0);
  const [nearby, setNearby] = useState<any>(null);
  const lastView = useRef(shippingView);
  useEffect(() => {
    // Overview says what Pickup and Returns are set to: read again after either was open.
    if (redesigned && shippingView === "overview" && (lastView.current === "local" || lastView.current === "returns")) void adminApi.getSettings().then(setNearby, () => {});
    lastView.current = shippingView;
  }, [shippingView]);

  useEffect(() => {
    const initialize = async () => {
      await adminApi.migrateShippingProfiles();
      loadShippoConfig();
      await Promise.all([refreshProfiles(), loadBooks()]);
      setReady(true);
    };
    initialize();
  }, []);

  const loadShippoConfig = async () => {
    setShippoLoading(true);
    try {
      setShippoConfig(await adminApi.getShippoConfig());
    } catch (err: any) {
      toast.error(friendlyError(err, "load the Shippo settings"));
    } finally {
      setShippoLoading(false);
    }
  };
  const loadBooks = async () => {
    try {
      setBooks(await adminApi.getAllBooks());
      setBooksError(false);
    } catch (err) {
      console.error(err);
      setBooksError(true);
    }
  };

  const openProfile = (profile: any) => { setFocusProfileId(profile.id); setShippingView("profiles"); };
  const shippoConnected = !!shippoConfig?.configured;
  const shippingSummary = useMemo(() => summarizeShipping(profiles, books), [profiles, books]);
  // Every open problem, each fixed on one sub tab (shippingIssueTab).
  const shippingProblems = useMemo(() => [...shippingSummary.issues, ...carrierIssues(shippoConfig)], [shippingSummary, shippoConfig]);
  const profileProblems = useMemo(() => issuesForTab(shippingProblems, "profiles"), [shippingProblems]);
  const carrierProblems = useMemo(() => issuesForTab(shippingProblems, "carrier"), [shippingProblems]);
  const fixIssue = (issue: ShippingIssue) => {
    const profile = issue.profileId && profiles.find((item: any) => item.id === issue.profileId);
    if (profile) openProfile(profile); else setShippingView(shippingIssueTab(issue));
  };

  return (
    <div className="rp-stack">
      {/* The shipping sections, one tab row on laptop and phone (Julian, 5 December 2026). */}
      <div className="rp-settings-own-tabs">
        <Tabs variant="page" label="Shipping settings" value={shippingView} onChange={(id) => { setTabPressed((n) => n + 1); setShippingView(id); }} tabs={SHIPPING_SECTIONS.map((t) => ({
          ...t,
          // Tab counts are open problems (none = no count); the profile count is on Overview.
          count: (t.id === "profiles" && !redesigned ? profileProblems.length : t.id === "carrier" ? carrierProblems.length : 0) || undefined,
        }))} />
      </div>
      {shippingView === "local" && (redesigned ? <LocalDesk draft={localFulfillmentDraft} /> : <LocalFulfillmentSettings draft={localFulfillmentDraft} />)}
      {shippingView === "returns" && <ReturnSettings />}
      {(shippingView === "overview" || shippingView === "profiles") && (profilesError || booksError) && (
        <ErrorState title="Couldn't load shipping details"
          description={profilesError ? "Your shipping profiles couldn't be read, so this page may look empty when it isn't. Check your connection and try again." : "Your catalog couldn't be read, so the counts and checks here may be wrong. Check your connection and try again."}
          onRetry={() => { if (profilesError) refreshProfiles(); if (booksError) loadBooks(); }} />
      )}
      {redesigned && (shippingView === "overview" || shippingView === "profiles") && !(profilesError && !profiles.length) && !(booksError && !books.length) && (ready ? (
        <ShipDesk view={shippingView} home={tabPressed} profiles={profiles} books={books} settings={nearby || settings} carrierNote={carrierProblems[0]}
          live={shippoConnected && shippoConfig?.dynamicRatesEnabled ? (shippoConfig.dynamicRateCountries || []).map(countryCode).filter(Boolean) : []}
          refreshProfiles={refreshProfiles} reloadBooks={loadBooks} onView={setShippingView} onAddress={onAddress} />
      ) : <LoadingState label="Reading your delivery prices…" />)}
      {!redesigned && shippingView === "overview" && (
        <ShippingOverview profiles={profiles} books={books} issues={shippingProblems} liveRates={shippoConnected && !!shippoConfig?.dynamicRatesEnabled}
          onFix={fixIssue} onOpenProfile={openProfile} onOpenProfiles={() => setShippingView("profiles")} onOpenCarrier={() => setShippingView("carrier")}
          onNewProfile={() => { setWizardAsk((n) => n + 1); setShippingView("profiles"); }} />
      )}
      {shippingView === "carrier" && (
        <CarrierSettings config={shippoConfig} setConfig={setShippoConfig} loading={shippoLoading} reload={loadShippoConfig} colophon={colophon}
          problems={carrierProblems.length > 0 && (
            <section className="shp-issues" data-tone="look" aria-label="Shipping configuration issues">
              <h2>{carrierProblems.length} thing{carrierProblems.length === 1 ? "" : "s"} worth a look</h2>
              <ul>{carrierProblems.map((issue) => <li key={issue.id}><span>{issue.label}. <small>{issue.detail}</small></span></li>)}</ul>
            </section>
          )} />
      )}
      {!redesigned && shippingView === "profiles" && !(profilesError && !profiles.length) && (
        <ProfilesWorkspace profiles={profiles} books={books} refreshProfiles={refreshProfiles} reloadBooks={loadBooks} focusProfileId={focusProfileId} wizardAsk={wizardAsk} />
      )}
    </div>
  );
}

function TestSaleWalkthrough({ payments, onOpenOrders, onOpenNotifications, onOpenMethods }: any) {
  const [data, setData] = useState<{ orders: any[]; webhook: any; emailLog: any[] } | null>(null);
  // Reads that failed: their steps are unknown, not "not done".
  const [failed, setFailed] = useState<string[]>([]);
  // A platform shop (plan 7.4) rehearses with a practice order (plan 7.6), which the server switches on for an hour.
  const platform = platformCardsProvider();
  const [practice, setPractice] = useState<PracticeState | null>(null);
  const [practiceBusy, setPracticeBusy] = useState(false);
  const [practiceError, setPracticeError] = useState("");
  const load = async () => {
    const missed: string[] = [];
    const soft = <T,>(p: Promise<T>, label: string, fallback: T) => p.catch(() => { missed.push(label); return fallback; });
    const [orders, webhook, emailLog, practiceNow] = await Promise.all([
      soft(adminApi.getOrders(50), "orders", [] as any[]), platform ? Promise.resolve(null) : soft(adminApi.getStripeWebhookStatus(), "Stripe webhook status" /* Stripe shops only */, null as any), soft(adminApi.getRecentEmailLog(100), "email log", [] as any[]),
      platform ? soft(practiceCheckout("status"), "practice order", null) : Promise.resolve(null),
    ]);
    setFailed(missed);
    setData({ orders, webhook, emailLog });
    setPractice(practiceNow);
  };
  useEffect(() => { load(); }, []);
  const switchPractice = async (step: "start" | "stop") => {
    setPracticeBusy(true);
    setPracticeError("");
    try { setPractice(await practiceCheckout(step)); } catch (err) { setPracticeError(friendlyError(err, step === "start" ? "start the practice order" : "stop the practice order")); }
    finally { setPracticeBusy(false); }
  };
  const steps = testSaleSteps({ payments, platform, practice, ...(data || { orders: [], webhook: null, emailLog: [] }) });
  const doneCount = steps.filter((st) => st.done).length;
  const go = (link: string, id: string) => {
    if (link === "orders") onOpenOrders?.();
    // The Stripe test key and webhook check sit on the Ways to pay sub tab; test mode is on this one.
    else if (link === "payments" && (id === "testKey" || id === "webhook")) onOpenMethods?.();
    else if (link === "notifications") onOpenNotifications?.();
    else if (link === "storefront") window.open(`${window.location.origin}${import.meta.env.BASE_URL || "/"}`, "_blank", "noopener");
    else document.getElementById("payments-top")?.scrollIntoView({ behavior: "smooth" });
  };
  return (
    <SectionCard title="Test sale walkthrough" description={`One full rehearsal before real money · ${data ? `${doneCount} of ${steps.length} done` : "checking…"}`}
      actions={<SecondaryButton size="sm" onClick={load}>Check again</SecondaryButton>}>
      {failed.length > 0 && <p role="alert" className="rp-hint" style={{ marginTop: 0, color: "var(--rp-danger)" }}>Couldn't read the {failed.join(", ")}. Check again.</p>}
      {platform && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 12px", alignItems: "center", marginBottom: 12 }} aria-live="polite">
          {practice?.active ? (
            <>
              <StatusBadge tone="info">Practice on until {new Date(practice.until).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</StatusBadge>
              <span className="rp-hint">Only you can use it. Your shop stays private to everyone else.</span>
              <SecondaryButton size="sm" disabled={practiceBusy} onClick={() => switchPractice("stop")}>Stop practice</SecondaryButton>
            </>
          ) : (
            <PrimaryButton size="sm" disabled={practiceBusy || practice?.refusal === "shop_open" || practice?.refusal === "owner_only"} onClick={() => switchPractice("start")}>
              {practiceBusy ? "Starting…" : "Try a practice order"}
            </PrimaryButton>
          )}
          {!practice?.active && practice?.refusal === "owner_only" && <span className="rp-hint">Only the shop's owner can try a practice order.</span>}
          {practiceError && <span role="alert" className="rp-hint" style={{ color: "var(--rp-danger)" }}>{practiceError}</span>}
        </div>
      )}
      <div className="st-steps" aria-hidden="true">{steps.map((st) => <i key={st.id} data-on={st.done || undefined} />)}</div>
      <ol style={{ margin: 0, paddingLeft: 0, listStyle: "none" }} aria-label="Test sale steps">
        {steps.map((st, i) => (
          <li key={st.id} style={{ display: "flex", flexWrap: "wrap", gap: "8px 12px", alignItems: "flex-start", padding: "10px 0", borderTop: i ? "1px solid var(--rp-divider)" : undefined }}>
            <span className="rp-todo-mark" data-done={st.done || undefined} aria-label={st.done ? "Done" : "To do"} role="img">{st.done ? "✓" : ""}</span>
            <span style={{ flex: "1 1 220px", minWidth: 0 }}><strong style={st.done ? { color: "var(--rp-text-muted)" } : undefined}>{st.label}</strong><span className="rp-hint" style={{ display: "block" }}>{st.howTo}</span></span>
            {/* The practice step's button sits above the list. */}
            {!st.done && st.link !== "practice" && <button type="button" className="rp-wb-a" onClick={() => go(st.link, st.id)}>{st.link === "orders" ? "Open Orders" : st.link === "notifications" ? "Open Emails" : st.link === "storefront" ? "Open shop ↗" : "Show me"}</button>}
          </li>
        ))}
      </ol>
    </SectionCard>
  );
}

function PaymentsSettings({ settings, setSettings, originalSettings, setOriginalSettings, hasChanges, saveSection, savingSection, onOpenShipping, onOpenOrders, onOpenNotifications, subTab, onSubTabChange }: any) {
  const [askConfirm, confirmNode] = useConfirm();
  const stripe = settings.payments?.stripe || {};
  const paypal = settings.payments?.paypal || {};
  const testMode = settings.payments?.testMode || false;
  const manualMethods = settings.payments?.manualMethods || [];
  const footerBadges = settings.payments?.footerBadges || [];

  // Manual payment modal state
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [editingMethod, setEditingMethod] = useState<any | null>(null);
  const [methodName, setMethodName] = useState("");
  const [methodInstructions, setMethodInstructions] = useState("");
  const [methodType, setMethodType] = useState<"bank" | "cod" | "custom">("bank");
  const [methodEnabled, setMethodEnabled] = useState(true);

  // Bumped on save/discard so the write-only key boxes clear with the state.
  const [secretFieldsKey, setSecretFieldsKey] = useState(0);
  const [removingKey, setRemovingKey] = useState<null | "live" | "test">(null);
  const [registeringDomain, setRegisteringDomain] = useState(false);
  const removeStoredKey = async (mode: "live" | "test") => {
    if (!(await askConfirm({ title: `Remove the saved ${mode} Secret key?`, message: mode === "live" ? "Live checkout will use the key set up on the server (if any) until you enter a new one." : "Test checkout won't work until you enter a new test key.", confirmLabel: "Remove key" }))) return; // Own-account shops only: Stripe keys are hidden on Colophon shops
    setRemovingKey(mode);
    try {
      await adminApi.removeStripeSecretKey(mode);
      const flag = mode === "live" ? "secretKeyStored" : "testSecretKeyStored";
      const field = mode === "live" ? "secretKey" : "testSecretKey";
      const patchOf = (prev: any) => ({ ...prev, payments: { ...prev?.payments, stripe: { ...prev?.payments?.stripe, [flag]: false, [field]: "" } } });
      setSettings(patchOf);
      setOriginalSettings?.(patchOf);
      setSecretFieldsKey((k) => k + 1);
      toast.success(`Saved ${mode} Secret key removed`); // Own-account shops only: Stripe keys are hidden on Colophon shops
    } catch (err: any) {
      toast.error(friendlyError(err, "remove the key")); // Own-account shops only: Stripe keys are hidden on Colophon shops
    } finally {
      setRemovingKey(null);
    }
  };

  const [removingPaypal, setRemovingPaypal] = useState<null | "live" | "test">(null);
  const removePaypalSecret = async (mode: "live" | "test") => {
    if (!(await askConfirm({ title: `Remove the stored ${mode} PayPal client secret?`, message: mode === "live" ? "Live PayPal will use the credentials set up on the server (if any) until you enter a new secret." : "Test PayPal won't work until you enter a new sandbox secret.", confirmLabel: "Remove secret" }))) return; // Own-account shops only: PayPal is hidden on Colophon shops
    setRemovingPaypal(mode);
    try {
      await adminApi.removePaypalSecret(mode);
      const flag = mode === "live" ? "clientSecretStored" : "testClientSecretStored";
      const field = mode === "live" ? "clientSecret" : "testClientSecret";
      const patchOf = (prev: any) => ({ ...prev, payments: { ...prev?.payments, paypal: { ...prev?.payments?.paypal, [flag]: false, [field]: "" } } });
      setSettings(patchOf);
      setOriginalSettings?.(patchOf);
      setSecretFieldsKey((k) => k + 1);
      toast.success(`Stored ${mode} PayPal secret removed`); // Own-account shops only: PayPal is hidden on Colophon shops
    } catch (err: any) {
      toast.error(friendlyError(err, "remove the secret")); // Own-account shops only: PayPal is hidden on Colophon shops
    } finally {
      setRemovingPaypal(null);
    }
  };

  const updateStripe = (patch: any) => {
    setSettings({
      ...settings,
      payments: { ...settings.payments, stripe: { ...stripe, ...patch } }
    });
  };

  const updatePaypal = (patch: any) => {
    setSettings({
      ...settings,
      payments: { ...settings.payments, paypal: { ...paypal, ...patch } }
    });
  };

  const updateTestMode = async (val: boolean) => {
    const ok = await askConfirm(val
      ? { title: "Switch on test mode?", message: `Once you save, checkout only accepts ${providerName()} and PayPal test payments${paysOnSquare() ? "" : " (card 4242 4242 4242 4242)"}. Real cards are refused and new orders are marked as tests that never touch stock or revenue. An alert shows on every admin page while it's on.`, confirmLabel: "Use test mode" }
      : { title: "Switch off test mode?", message: "Once you save, checkout takes real payments. Make sure your card payments are connected and working first.", confirmLabel: "Take real payments" });
    if (!ok) return;
    setSettings({
      ...settings,
      payments: { ...settings.payments, testMode: val }
    });
  };

  const openAddMethod = (type: "bank" | "cod" | "custom") => {
    let defaultName = "";
    let defaultInstructions = "";
    if (type === "bank") {
      defaultName = US_SHOP ? "Bank transfer" : "Bank Deposit / e-Transfer";
      defaultInstructions = `Please send your ${BANK_TRANSFER_FULL} to ${settings.info?.email || "owner@example.com"}. Use your order number as the transaction message.`;
    } else if (type === "cod") {
      defaultName = "Cash on Delivery (COD)";
      defaultInstructions = "Please prepare the exact amount of cash for your order. Our delivery agent will collect it upon delivery.";
    } else {
      defaultName = "Custom Payment Method";
      defaultInstructions = "Please follow these instructions to complete payment for your order.";
    }
    setEditingMethod(null);
    setMethodType(type);
    setMethodName(defaultName);
    setMethodInstructions(defaultInstructions);
    // Cash on delivery starts off: switch it on once you're ready to collect cash.
    setMethodEnabled(type !== "cod");
    setIsManualModalOpen(true);
  };

  const openEditMethod = (method: any) => {
    setEditingMethod(method);
    setMethodType(method.type);
    setMethodName(method.name);
    setMethodInstructions(method.instructions);
    setMethodEnabled(method.enabled);
    setIsManualModalOpen(true);
  };

  const handleSaveMethod = () => {
    if (!methodName.trim()) {
      toast.error("Please enter a payment method name.");
      return;
    }

    let updatedMethods = [];
    if (editingMethod) {
      updatedMethods = manualMethods.map((m: any) =>
        m.id === editingMethod.id
          ? { ...m, name: methodName, instructions: methodInstructions, enabled: methodEnabled }
          : m
      );
    } else {
      const newMethod = {
        id: `manual_${Date.now()}`,
        type: methodType,
        name: methodName,
        instructions: methodInstructions,
        enabled: methodEnabled
      };
      updatedMethods = [...manualMethods, newMethod];
    }

    setSettings({
      ...settings,
      payments: {
        ...settings.payments,
        manualMethods: updatedMethods
      }
    });
    setIsManualModalOpen(false);
  };

  const handleDeleteMethod = (id: string) => {
    const updatedMethods = manualMethods.filter((m: any) => m.id !== id);
    setSettings({
      ...settings,
      payments: {
        ...settings.payments,
        manualMethods: updatedMethods
      }
    });
  };

  const handleToggleMethodStatus = (id: string, enabled: boolean) => {
    const updatedMethods = manualMethods.map((m: any) =>
      m.id === id ? { ...m, enabled } : m
    );
    setSettings({
      ...settings,
      payments: {
        ...settings.payments,
        manualMethods: updatedMethods
      }
    });
  };

  const enabledManual = manualMethods.filter((m: any) => m.enabled);
  const dirty = hasChanges("payments");
  useSettingsDirty("payments", dirty);
  // Cards through Colophon (plan 2.2 / 2.2b): the press's own Square or Stripe account, connected here, with no keys.
  const platformCards = shopProfile.payments?.mode === "platform" ? shopProfile.payments.provider : null;
  const stripeLive = !!stripe.connected;
  const paypalLive = !!paypal.connected;
  const secretStored = !!(stripe.secretKey || stripe.testSecretKey || stripe.secretKeyStored || stripe.testSecretKeyStored);
  const paymentIssues = useMemo(() => paymentHealth(settings.payments), [settings.payments]);

  const blockingCount = paymentIssues.filter((i) => i.severity === "blocking").length;
  const [view, setView] = useSubTab<string>("pay-status", subTab, onSubTabChange);
  const tabs: SettingsTab[] = [
    { id: "pay-status", title: "Ready to take payments?", count: blockingCount },
    { id: "pay-methods", title: "Ways to pay" },
    { id: "pay-more", title: "More settings" },
  ];

  const removeMethod = async (m: any) => {
    if (!(await askConfirm({ title: "Delete this payment method?", message: `“${m.name}” will no longer be offered at checkout once you save.`, confirmLabel: "Delete method" }))) return;
    handleDeleteMethod(m.id);
  };

  return (
    <div className="rp-stack" id="payments-top">
      <SettingsTabs label="Payment settings" tabs={tabs} value={view} onChange={setView} />

      <SettingsGroup id="pay-status" active={view === "pay-status"}>
        <SettingsAnchor id="pay-overview">
          <PaymentsBoard issues={paymentIssues} testMode={!!testMode} platformCards={platformCards} stripeOn={stripeLive} paypalOn={paypalLive}
            manual={enabledManual} onTestMode={(on) => void updateTestMode(on)} onWays={() => setView("pay-methods")} />
        </SettingsAnchor>
        <SettingsAnchor id="pay-test">
          <TestSaleWalkthrough payments={originalSettings?.payments} onOpenOrders={onOpenOrders} onOpenNotifications={onOpenNotifications} onOpenMethods={() => setView("pay-methods")} />
        </SettingsAnchor>
      </SettingsGroup>

      <SettingsGroup id="pay-methods" active={view === "pay-methods"}>
        {platformCards ? (
        <SettingsAnchor id="pay-stripe">
          <PlatformPaymentsCard provider={platformCards} />
        </SettingsAnchor>
        ) : (
        <SettingsAnchor id="pay-stripe">
          <SectionCard title="Stripe" logo="stripe" description="Cards, Apple Pay, Google Pay." /* Stripe shops only (own keys) */
            actions={<SecondaryButton size="sm" onClick={() => window.open("https://dashboard.stripe.com", "_blank", "noopener")}>{/* Stripe shops only */}Stripe dashboard ↗</SecondaryButton>}>
            <div className="rp-stack" style={{ gap: 20 }}>
              <Toggle label="Stripe checkout" /* Stripe shops only */ checked={!!stripe.connected} onChange={(v) => updateStripe({ connected: v })} />
              {stripe.connected && (
                <>
                  {secretStored && (
                    <div className="st-kept"><StIcon tone="mint"><ShieldCheck size={18} /></StIcon><span>
                      <strong>Secret key stored privately.</strong>{" "}
                      Secret keys are kept in a private place your website cannot read.
                      {stripe.keysWerePublic && " A key was once saved where your website could read it and has since been moved — rotate it in the Stripe Dashboard to be safe." /* Stripe shops only */}
                    </span></div>
                  )}
                  <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
                    <div className="rp-card" style={{ padding: 16, boxShadow: "none", opacity: testMode ? 0.75 : 1 }}>
                      <div className="rp-sect">Live keys {!testMode && "· in use"}</div>
                      <div className="rp-stack" style={{ gap: 12 }}>
                        <TextField label="Publishable key" placeholder="pk_live_…" spellCheck={false} value={stripe.publicKey || ""} onChange={(e) => updateStripe({ publicKey: e.target.value })} />
                        <SecretField key={`live-${secretFieldsKey}`} label="Secret key" placeholder="sk_live_…" stored={!!stripe.secretKeyStored}
                          validate={(v) => stripeSecretKeyProblem(v, "live")} onCommit={(v) => updateStripe({ secretKey: v })}
                          onRemove={stripe.secretKeyStored ? () => removeStoredKey("live") : undefined} removing={removingKey === "live"} />
                      </div>
                    </div>
                    <div className="rp-card" style={{ padding: 16, boxShadow: "none", opacity: testMode ? 1 : 0.75 }}>
                      <div className="rp-sect">Test keys {testMode && "· in use"}</div>
                      <div className="rp-stack" style={{ gap: 12 }}>
                        <TextField label="Test publishable key" placeholder="pk_test_…" spellCheck={false} value={stripe.testPublicKey || ""} onChange={(e) => updateStripe({ testPublicKey: e.target.value })} />
                        <SecretField key={`test-${secretFieldsKey}`} label="Test secret key" placeholder="sk_test_…" stored={!!stripe.testSecretKeyStored}
                          validate={(v) => stripeSecretKeyProblem(v, "test")} onCommit={(v) => updateStripe({ testSecretKey: v })}
                          onRemove={stripe.testSecretKeyStored ? () => removeStoredKey("test") : undefined} removing={removingKey === "test"} />
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "grid", gap: 4 }}>
                    {/* Unset means on, as at checkout (walletChoice). */}
                    <Toggle label="Apple Pay" checked={stripe.applePay !== false} onChange={(v) => updateStripe({ applePay: v })} />
                    <Toggle label="Google Pay" checked={stripe.googlePay !== false} onChange={(v) => updateStripe({ googlePay: v })} />
                    <p className="rp-hint" style={{ margin: 0 }}>Shoppers who saved a card with Link are recognised by their email and pay in one tap.</p>
                  </div>
                  <div className="rp-card" style={{ padding: 16, boxShadow: "none", background: "var(--rp-surface-sunken)" }}>
                    <div className="rp-sect">Apple Pay &amp; Google Pay</div>
                    <p className="rp-hint" style={{ margin: "0 0 10px" }}>
                      {/* Stripe shops only */}Wallet buttons only show in the card form once this site's address is registered with Stripe. Save your Stripe keys first.
                    </p>
                    <SecondaryButton size="sm" disabled={registeringDomain} onClick={async () => {
                      if (registeringDomain) return;
                      setRegisteringDomain(true);
                      try {
                        const r = await adminApi.registerStripePaymentDomain(window.location.origin);
                        toast.success(`${r.domain}: Apple Pay ${r.applePay}, Google Pay ${r.googlePay}`);
                      } catch (err: any) {
                        toast.error(friendlyError(err, "register this site with Stripe")); // Stripe shops only
                      } finally {
                        setRegisteringDomain(false);
                      }
                    }}>{registeringDomain ? "Registering…" : "Register this site with Stripe" /* Stripe shops only */}</SecondaryButton>
                  </div>
                  <StripeWebhookHealth unsaved={dirty} />
                </>
              )}
            </div>
          </SectionCard>
        </SettingsAnchor>
        )}
        {/* PayPal needs the press's own PayPal credentials, so a shop run by Colophon doesn't offer it (code plan 6.16). */}
        {!platformCards && (
        <SettingsAnchor id="pay-paypal">
          <SectionCard title="PayPal" logo="paypal">
            <div className="rp-stack" style={{ gap: 20 }}>
              <Toggle label="PayPal checkout" checked={!!paypal.connected} onChange={(v) => updatePaypal({ connected: v })} />
              {paypal.connected && <p className="rp-hint" style={{ margin: 0 }}>In PayPal, add a webhook to <code>{functionUrl("paypalWebhook")}</code>, then paste its ID below.</p>}
              {paypal.connected && (
                <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
                  <div className="rp-card" style={{ padding: 16, boxShadow: "none", opacity: testMode ? 0.75 : 1 }}>
                    <div className="rp-sect">Live credentials {!testMode && "· in use"}</div>
                    <div className="rp-stack" style={{ gap: 12 }}>
                      <TextField label="Live client ID" placeholder="Client ID…" spellCheck={false} value={paypal.clientId || ""} onChange={(e) => updatePaypal({ clientId: e.target.value })} />
                      <SecretField key={`pp-live-${secretFieldsKey}`} label="Live client secret" placeholder="Client secret…" stored={!!paypal.clientSecretStored}
                        onCommit={(v) => updatePaypal({ clientSecret: v })}
                        onRemove={paypal.clientSecretStored ? () => removePaypalSecret("live") : undefined} removing={removingPaypal === "live"} />
                      <TextField label="Live webhook ID" placeholder="Webhook ID…" spellCheck={false} hint="PayPal › your app › Webhooks. Lets PayPal tell the shop about refunds." value={paypal.webhookId || ""} onChange={(e) => updatePaypal({ webhookId: e.target.value.trim() })} />
                      <p className="rp-hint" style={{ margin: 0 }}>Blank falls back to the server's credentials.</p>
                    </div>
                  </div>
                  <div className="rp-card" style={{ padding: 16, boxShadow: "none", opacity: testMode ? 1 : 0.75 }}>
                    <div className="rp-sect">Test (sandbox) credentials {testMode && "· in use"}</div>
                    <div className="rp-stack" style={{ gap: 12 }}>
                      <TextField label="Test client ID" placeholder="Sandbox client ID…" spellCheck={false} value={paypal.testClientId || ""} onChange={(e) => updatePaypal({ testClientId: e.target.value })} />
                      <SecretField key={`pp-test-${secretFieldsKey}`} label="Test client secret" placeholder="Sandbox client secret…" stored={!!paypal.testClientSecretStored}
                        onCommit={(v) => updatePaypal({ testClientSecret: v })}
                        onRemove={paypal.testClientSecretStored ? () => removePaypalSecret("test") : undefined} removing={removingPaypal === "test"} />
                      <TextField label="Test webhook ID" placeholder="Sandbox webhook ID…" spellCheck={false} value={paypal.testWebhookId || ""} onChange={(e) => updatePaypal({ testWebhookId: e.target.value.trim() })} />
                      <p className="rp-hint" style={{ margin: 0 }}>Needs both sandbox values, or PayPal stays off in test mode.</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </SectionCard>
        </SettingsAnchor>
        )}
        <SettingsAnchor id="pay-manual">
          <SectionCard title="Manual payment methods" description={US_SHOP ? "Bank transfer, cash, your own terms." : "e-Transfer, cash, your own terms."}
            actions={
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <SecondaryButton size="sm" onClick={() => openAddMethod("bank")}>+ {US_SHOP ? "Bank transfer" : "e-Transfer"}</SecondaryButton>
                <SecondaryButton size="sm" onClick={() => openAddMethod("cod")}>+ Cash on delivery</SecondaryButton>
                <SecondaryButton size="sm" onClick={() => openAddMethod("custom")}>+ Custom</SecondaryButton>
              </div>
            }>
            {manualMethods.length === 0 ? (
              <EmptyState icon="💳" title="No manual methods" description="For shoppers who skip the card." />
            ) : (
              <ul className="rp-list" style={{ margin: -20 }} aria-label="Manual payment methods">
                {manualMethods.map((method: any) => (
                  <li key={method.id} style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", justifyContent: "space-between" }}>
                    <StIcon tone={method.type === "cod" ? "apricot" : method.type === "custom" ? "lilac" : "mint"}>{method.type === "cod" ? <Banknote size={18} /> : method.type === "custom" ? <Wallet size={18} /> : <Landmark size={18} />}</StIcon>
                    <div style={{ minWidth: 0, flex: "1 1 260px" }}>
                      <strong>{method.name}</strong> <StatusBadge tone={method.enabled ? "success" : "neutral"}>{method.enabled ? "Enabled" : "Off"}</StatusBadge>
                      <p className="rp-hint" style={{ margin: "4px 0 0", overflowWrap: "anywhere" }}>{method.instructions}</p>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <Toggle label={`${method.name} enabled`} checked={!!method.enabled} onChange={(v) => handleToggleMethodStatus(method.id, v)} />
                      <SecondaryButton size="sm" onClick={() => openEditMethod(method)} aria-label={`Edit ${method.name}`}>Edit</SecondaryButton>
                      <DestructiveButton size="sm" onClick={() => removeMethod(method)} aria-label={`Delete ${method.name}`}>Delete</DestructiveButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </SettingsAnchor>
        <SettingsAnchor id="pay-review">
          <SectionCard title="Check big orders" description="Hold large card orders until you look at them.">
            <AmountField label={`Hold card orders of at least, ${MONEY_SIGN} (optional)`} placeholder="500"
              value={Number(settings.payments?.reviewAbove) || 0}
              onValue={(reviewAbove) => setSettings({ ...settings, payments: { ...settings.payments, reviewAbove } })}
              hint="An order this size or larger waits in Needs attention until you press It looks fine. Leave empty to turn it off." />
          </SectionCard>
        </SettingsAnchor>
      </SettingsGroup>

      <SettingsGroup id="pay-more" active={view === "pay-more"}>
        <SettingsAnchor id="pay-icons">
          <SectionCard title="Footer payment icons" description="Icons you choose in the designer come first."
            actions={<SecondaryButton size="sm" onClick={() => { window.location.hash = studioHash({ leftTab: "style" }); }}>Open designer</SecondaryButton>}>
            <div className="st-badges">
              {[
                { id: "visa", label: "Visa" }, { id: "mastercard", label: "Mastercard" }, { id: "amex", label: "American Express" },
                { id: "paypal", label: "PayPal" }, { id: "applepay", label: "Apple Pay" }, { id: "googlepay", label: "Google Pay" },
                // Afterpay / Klarna aren't offered at checkout; shown only if an older save picked them.
                ...[{ id: "afterpay", label: "Afterpay" }, { id: "klarna", label: "Klarna" }].filter((b) => footerBadges.includes(b.id)),
              ].map((badge) => (
                <Checkbox key={badge.id} label={<span className="st-badge"><i aria-hidden="true">{paymentIcon(badge.id, { paymentIconsFullColour: true })}</i>{badge.label}</span>} checked={footerBadges.includes(badge.id)}
                  onChange={() => {
                    const next = footerBadges.includes(badge.id) ? footerBadges.filter((b: string) => b !== badge.id) : [...footerBadges, badge.id];
                    setSettings({ ...settings, payments: { ...settings.payments, footerBadges: next } });
                  }} />
              ))}
            </div>
          </SectionCard>
        </SettingsAnchor>
        <SettingsAnchor id="pay-currency">
          <SectionCard title="Currency">
            <p className="rp-hint" style={{ margin: 0 }}>Prices are set in {SHOP_CURRENCY} ({MONEY_SIGN}). Checkout converts the total when the payment method supports the selected currency.</p>
          </SectionCard>
        </SettingsAnchor>
        {!platformCards && (
        <SettingsAnchor id="pay-shippo">
          <SectionCard title="Shippo" description="Lives with your shipping rules."
            actions={<SecondaryButton size="sm" onClick={() => onOpenShipping?.()}>Open Shipping › Carrier &amp; labels</SecondaryButton>}>
            <p className="rp-hint" style={{ margin: 0 }}>Key and live-rate countries, in one place.</p>
          </SectionCard>
        </SettingsAnchor>
        )}
      </SettingsGroup>

      <SaveBar dirty={dirty} saving={savingSection === "payments"} message="You have unsaved payment settings."
        onSave={async () => { if (await saveSection("payments", { payments: settings.payments })) { setSecretFieldsKey((k) => k + 1); toast.success("Payment settings saved"); } }}
        onDiscard={() => { setSettings({ ...settings, payments: JSON.parse(JSON.stringify(originalSettings?.payments ?? {})) }); setSecretFieldsKey((k) => k + 1); }} />

      <Dialog open={isManualModalOpen} onClose={() => setIsManualModalOpen(false)} title={editingMethod ? "Edit payment method" : "Add payment method"}
        footer={<>
          <SecondaryButton onClick={() => setIsManualModalOpen(false)}>Cancel</SecondaryButton>
          <PrimaryButton onClick={handleSaveMethod}>{editingMethod ? "Update method" : "Add method"}</PrimaryButton>
        </>}>
        <div className="rp-stack" style={{ gap: 16 }}>
          <TextField label="Payment method title" value={methodName} placeholder={US_SHOP ? "e.g. Bank transfer, Check" : "e.g. Bank deposit, Interac e-Transfer"} onChange={(e) => setMethodName(e.target.value)} data-autofocus />
          <TextArea label="Customer instructions" rows={5} value={methodInstructions} onChange={(e) => setMethodInstructions(e.target.value)}
            placeholder={`e.g. Send your ${BANK_TRANSFER} to payments@example.com and use your order number as the message.`} hint="Shown to the customer after they place the order." />
          <Toggle label="Offer this method at checkout" checked={methodEnabled} onChange={setMethodEnabled} />
        </div>
      </Dialog>
      {confirmNode}
    </div>
  );
}

/** Write-only field for secrets: never echoes the stored value back into the page. */
// Write-only key box. Every edit is passed up (clearing the box cancels the change),
// a key that fails `validate` is never passed up, and a stored key can be removed.
export function SecretField({ label, placeholder, stored, onCommit, validate, onRemove, removing }: {
  label: string; placeholder: string; stored: boolean; onCommit: (v: string) => void;
  validate?: (v: string) => string; onRemove?: () => void; removing?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const problem = validate ? validate(draft) : "";
  return (
    <div>
      <TextField label={label} type="password" autoComplete="new-password" spellCheck={false} value={draft} placeholder={stored ? "Stored — enter a new key to replace it" : placeholder} /* Own-account shops only: key boxes are hidden on Colophon shops */
        error={problem || undefined}
        hint={!problem && stored ? "✓ A key is stored. It is never shown here." : undefined} /* Own-account shops only: key boxes are hidden on Colophon shops */
        onChange={(e) => {
          const value = e.target.value;
          setDraft(value);
          const trimmed = value.trim();
          onCommit(validate && validate(trimmed) ? "" : trimmed);
        }} />
      {stored && onRemove && (
        <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" style={{ marginTop: 6 }} disabled={removing} onClick={onRemove}>
          {removing ? "Removing…" : "Remove stored key" /* Own-account shops only: key boxes are hidden on Colophon shops */}
        </button>
      )}
    </div>
  );
}

/** Shown only on a shop that isn't run by Colophon: a Colophon shop's Google parts are in Connect Google. */
function OwnKeysOnly({ children }: { children: ReactNode }) {
  return useGoogleConnect().mode === "own" ? <>{children}</> : null;
}

/** Settings › Google's lower half (simpler admin, change 7): your own visits and the visitor tools, once General's Visitors tab. */
function VisitorsSettings() {
  return (
    <div className="rp-stack">
        <SettingsAnchor id="gs-own-visits"><OwnVisitsCard /></SettingsAnchor>
        {/* Plan 6.17: a shop run by Colophon connects Google with one sign-in at the top of this page; other shops keep
            the older card. */}
        <OwnKeysOnly><SettingsAnchor id="gs-analytics"><OwnAccountOnly><GoogleAnalyticsCard /></OwnAccountOnly></SettingsAnchor></OwnKeysOnly>
        <SettingsAnchor id="gs-clarity">
          <FoldSection title="Heatmaps & recordings (Microsoft Clarity)" summary="Optional visitor recordings and click maps.">
            <ClarityCard />
          </FoldSection>
        </SettingsAnchor>
        <SettingsAnchor id="gs-ad-tracking">
          <FoldSection title="Ad tracking" summary="See which ads led to a sale.">
            <AdPixelsCard />
          </FoldSection>
        </SettingsAnchor>
        <SettingsAnchor id="gs-search-console"><OwnAccountOnly><OwnKeysOnly><SearchConsoleCard /></OwnKeysOnly></OwnAccountOnly></SettingsAnchor>
          </div>
  );
}

/** Settings › Your data (simpler admin, change 7): privacy requests, backups and downloads, and problems shoppers hit. */
function YourDataSettings() {
  return (
    <div className="rp-stack">
        <SettingsAnchor id="gs-privacy"><PrivacyRequestsCard beside={combinedAdmin() ? <div id="gs-backups" style={{ display: "contents" }}><BackupsTile onOpen={() => { window.location.hash = "#stockroom/backups"; }} /></div> : undefined} /></SettingsAnchor>
        {/* The combined admin keeps backups, downloads and exports in one place: Settings › Backups. */}
        {!combinedAdmin() && <>
          <SettingsAnchor id="gs-download-shop"><DownloadShopCard /></SettingsAnchor>
          <SettingsAnchor id="gs-local-backup">
            <FoldSection title="Save a copy to this computer" summary="Keep an automatic backup folder on your own device.">
              <LocalBackupCard />
            </FoldSection>
          </SettingsAnchor>
          <SettingsAnchor id="gs-backups"><BackupsExportCard /></SettingsAnchor>
        </>}
        <SettingsAnchor id="gs-shop-errors">
          <FoldSection title="Recent shopper errors" summary="Checkout or page issues shoppers ran into recently.">
            <ShopErrorsCard />
          </FoldSection>
        </SettingsAnchor>
          </div>
  );
}
