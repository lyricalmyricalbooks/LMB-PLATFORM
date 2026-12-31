import { noteOwnLanguage } from "./orderLanguage";
import { otherLanguages, primaryLanguage } from "../../shared/shopLanguages";
import { noteOtherLanguages } from "../features/site/shopLanguage";
import { AdminShortcuts } from "./AdminShortcuts";
import { AdminBootScreen } from "./AdminBootScreen";
import { forgetLastDraft } from "./lastDraft";
import "../../styles/adminCompat.css";
import { jumpWhenShown } from "./settingsLayout";
import { NEW_DISCOUNT_KEY, type SearchJob } from "./searchActions";
import { outsideDesigner, searchPlaces } from "./searchEverywhere";
import { keptIn, pageInDesigner } from "./connections";
import { OnYourWebsite } from "./OnYourWebsite";
import { buildAdminTrail } from "./adminTrail";
import { useState, useEffect, useRef, useMemo, lazy, Suspense } from "react";
import { isShopOwner, markOwnerDeviceOnSignIn } from "../lib/ownerDevice";
// `m` + the app-wide LazyMotion (domAnimation): the full `motion` component would pull layout/drag code into the shop's first load.
import { m, AnimatePresence } from "motion/react";
import {
  LogOut, History, Globe, Menu, HelpCircle, Compass, Sun, Moon, ChevronDown, Store, Settings,
  ToggleLeft,
} from "lucide-react";

import { Login } from "./Login";
import { ordersNeedingWork, refreshOrdersCache } from "./ordersStore";
import { hiddenUntil } from "./alertHides";
import { AlertsPill, useAlertDismissals, visibleAlerts } from "./AdminAlerts.tsx";
import { AdminPageBoundary } from "./AdminPageBoundary";
import { shopErrorAlert, shopErrorRows } from "./shopErrors";
import { createAppTrouble, type AppInTrouble } from "./appTrouble";
import { APPS_CHANGED } from "./appActivity";
import { appAlert, backupAlert, billHeadsUpAlert, storageCostAlert, buildAdminAlerts, cardAccountAlert, checkFailedAlert, inventoryLinkAlerts, lowStockAlert, settingsAlerts, type AdminAlert, type AlertRoute } from "./adminAlerts";
import { lowStockThreshold, runningLow, type LowRow } from "./inventoryInsights";
import type { PlatformPaymentsAnswer } from "./platformPayments";
import { hasStockroom, platformCardsProvider, runsOnColophon } from "../../lib/shopProfile";
import { googleConnectApi } from "./googleConnect";
import { inventoryLinkApi } from "./inventoryLinkApi";
import { inventoryLinkView, setInventoryLink, type AppBookEntry } from "./appSwitch";
import { AppSwitcher, AppSwitchPill, useWebsiteTabName } from "./AppSwitcher";
import { getOrdersCached, peekOrders, setOrdersLoader } from "./ordersCache";
import { usePageCounts } from "./pageCounts";
import { anyDirty, COLLECTIONS_SAVED, SETTINGS_SAVED, useBeforeUnloadWhenDirty } from "./settingsDirty";
import { adminApi } from "./api";
import { scrubSavedSecrets } from "./privateKeys";
import toast from "react-hot-toast";
import {
  AppShell, Sidebar, Topbar, PageHeader, PageTabs, Tabs, Breadcrumbs, PrimaryButton, SecondaryButton,
  IconButton, Dialog, EmptyState, ToastProvider, SyncChip, useOnline, LoadingState, PageSkeleton, useConfirm, PageAlertsSlot, PageActionsSlot, PageHeadSlot, PageBadgeSlot, BackLink, type PageHeadOverride, type TitleBadge,
} from "./riso/components";
import { GlobalSearch, type BrowseGroup, ShopStatusMenu, DrawerAccount, StoreSwitcher } from "./riso/shellParts";
import { publicAddress } from "./overview/publicAddress";
import { blockedMessage, blockersBeforeOpening, openButtonLabel, openButtonShort, UNCHECKED_MESSAGE } from "./launchCheck";
import { TermsAgreeDialog } from "./TermsAgreeDialog";
import { AGREE_TERMS_TAB, TERMS_AGREED_EVENT } from "./termsAgreement";
import { WhatsNew } from "./WhatsNew";
import { applyAdminLook } from "./riso/adminLook";
import { SupportBanner } from "./SupportBanner";
import { PlanBannerBar } from "./PlanBanner";
// Home shows its own closing tile for a cancelled plan, so the banner stays off there (overview/ClosingTile.tsx).
import { closingDay } from "./overview/ClosingTile";
import { SETUP_LEAVE_EVENT } from "./overview/setupLeave";
import type { ReadinessItem } from "./launchReadiness";
import { LaunchChecklist } from "./LaunchChecklist";
import { addStorePage, askPersonPage, planLocked, storesPage, trialPill } from "./platformPlan";
import { usePlatformPlan } from "./platformPlanApi";
import { PlatformMessagesBar } from "./PlatformMessagesBar";
import type { PhotoReview } from "./helper/photos";
import { LocalBackupAuto } from "./LocalBackupCard";
import { resumeMoveIfAny } from "./move/resume";
// Automatic invoice reminders run in the owner's open combined admin (stockroom/autoRemind.ts); loaded only there.
import { useAiWriter, useHelperOffered } from "./shopHelper";
const AlertsPage = lazy(() => import("./AlertsPage").then(m => ({ default: m.AlertsPage })));
const HelpPage = lazy(() => import("./HelpPage").then(m => ({ default: m.HelpPage })));
const AutoReminders = lazy(() => import("./stockroom/AutoReminders").then((m) => ({ default: m.AutoReminders })));
import type { SupportVisit } from "./supportSession";
import { parseStudioLocation, type StudioLocation } from "../lib/studioLocation";
import type { StudioReturn } from "./studioBridge";
import { useAdminAppManifest } from "./adminApp";
import { shopNameFromSettings, wordmarkWords } from "../features/site/shopIdentity";
import { adminWordsFor, currentSells } from "./sells";
import { SELLS_CHANGED_EVENT, SELLS_MAKERS_CHANGED_EVENT, SELLS_PRODUCTS_CHANGED_EVENT, ShopSellsContext, ShopWordsContext } from "./shopWords";
import { hasPublisherTools } from "../../shared/shopSells";
import { LEAD_SIDE_CHANGED_EVENT, leadSideOf, shopKindOf, type LeadSide } from "./servicesSetup";
import { FAIR_MENU, NAV, PAGE_COPY, SETTINGS_ITEM_PREFIX, adminMenu, itemSections, rowGroups, menuItemFor, menuWithout, sideMenu, sideOf, sidebarItems, type MenuKind } from "./riso/nav";
import { pageLook, productsIcon } from "./riso/areas";
import { HelperMark } from "./helper/HelperLogo";
import { newMenusOn, NONE_RUNNING, RUNNING_ADS, useAdminFeatures } from "./featuresApi";
import { inNewOrder, MenuFace, MenuSheet, NewMenus, useNewPickers } from "./pickers/newMenus";
import { NotesLine } from "./riso/calm";
import { FairCard, SideSwitch, rememberFair, rememberSide, rememberedFair, rememberedSide } from "./SideSwitch";
import { PhoneNav } from "./PhoneNav";
import { useStockroomTodos } from "./overview/StockroomTodos";
import { COMBINED_PAGES, COMBINED_RENAMED, DEFAULT_STOCKROOM_PAGE, REORDER_TAB, SALES_TAB, isCombinedTab, STOCKROOM_ITEM_PREFIX, STOCKROOM_TAB, combinedAdmin, stockroomPage } from "./combined";
import { keepAdminOffline } from "./adminOffline";
import { articlesFor } from "@help/articles.js";
import { answersForPage } from "./helpAnswers";
import { GuideWelcome } from "./guides/GuideWelcome";
import { GuideRunner } from "./guides/GuideRunner";
import { handOver } from "./helper/handOver";
import { pagesIn, pointAt, SPOTS, SWITCHED_ON, WAYS } from "./helper/goTo";
import { asDrawn, firstGuides, GUIDES, guidesForPage, TOUR, type Guide } from "./guides/guides";
import { GUIDE_ASKED_EVENT } from "./guides/startGuides";
import { useWrittenHelp, withWritten } from "./writtenHelp";
import { PageHelpPanel } from "./pageHelp/PageHelpPanel";
import { pageHelpFor, pageHelpKey } from "./pageHelp/pageHelp";
import { announceShopOpened, askToOpen, HOME_ASKED_EVENT, isTourSuppressedForVisit, useRunLeft, useSetupBusy, useSetupShowing } from "./overview/firstStep";
import { guidesDone, markGuideDone, markTourSeen, markTourSeenOnAccount, tourSeen, tourSeenOnAccount } from "./guides/seen";
import { stockroomBridge } from "./stockroomBridge";
import { NATIVE_PAGES } from "./stockroom/nativePages";
import { OVERVIEW_HASH_EVENT, adminDocumentTitle, hashForRoute, keepsSubTab, routeFromHash, sameSection, searchFromHash, settingsPageOf, subTabPage } from "./adminRoute";
import { matchesSettingsQuery } from "./settingsSearch";
import { setProductSells } from "../lib/productHref";
import { useAdsOn, useAdsRunning } from "./ads/adsOn";
import { leaveSeed } from "./ads/adsView";
import { useBookingsOn } from "./bookingsApi";
import { useWaysAllowed, useWaysOn } from "./waysApi";
import { useExtrasShown } from "./extrasApi";
// Studio itself is large and only opened when asked for: its code comes by fetchDesigner.ts.
import { StudioWorkspace } from "./studio/StudioWorkspace";
import { useWebsiteLinksFollowWays } from "./waysWebsite";

// Heavy admin pages load in their own chunks when first opened.
const BookEditor = lazy(() => import("./BookEditor").then(m => ({ default: m.BookEditor })));
const ActivityLogDialog = lazy(() => import("./ActivityLogDialog").then(m => ({ default: m.ActivityLogDialog })));
const AddProductPicker = lazy(() => import("./TypePicker").then(m => ({ default: m.AddProductPicker })));
const FairHelperDesk = lazy(() => import("./FairHelperDesk").then(m => ({ default: m.FairHelperDesk })));
const FairHelperInbox = lazy(() => import("./stockroom/FairHelperInbox").then(m => ({ default: m.FairHelperInbox })));
const WebsiteOrdersAuto = lazy(() => import("./stockroom/WebsiteOrders").then(m => ({ default: m.WebsiteOrdersAuto })));
const StockroomCopyAuto = lazy(() => import("./stockroom/StockroomCopies.tsx").then(m => ({ default: m.StockroomCopyAuto })));
const Discounts = lazy(() => import("./Discounts").then(m => ({ default: m.Discounts })));
const GiftCards = lazy(() => import("./GiftCards").then(m => ({ default: m.GiftCards })));
const Bookings = lazy(() => import("./Bookings").then(m => ({ default: m.Bookings })));
const Events = lazy(() => import("./Events").then(m => ({ default: m.Events })));
const Classes = lazy(() => import("./Classes").then(m => ({ default: m.Classes })));
const Giving = lazy(() => import("./Giving").then(m => ({ default: m.Giving })));
const Members = lazy(() => import("./Members").then(m => ({ default: m.Members })));
const Rentals = lazy(() => import("./Rentals").then(m => ({ default: m.Rentals })));
const TakePayment = lazy(() => import("./TakePayment").then(m => ({ default: m.TakePayment })));
const Ads = lazy(() => import("./Ads").then(m => ({ default: m.Ads })));
const SalesChannels = lazy(() => import("./SalesChannels").then(m => ({ default: m.SalesChannels })));
const SocialPosts = lazy(() => import("./SocialPosts").then(m => ({ default: m.SocialPosts })));
const Newsletter = lazy(() => import("./Newsletter").then(m => ({ default: m.Newsletter })));
const LinkPageEditor = lazy(() => import("./LinkPageEditor").then(m => ({ default: m.LinkPageEditor })));
const CampaignLinks = lazy(() => import("./CampaignLinks").then(m => ({ default: m.CampaignLinks })));
const BringBack = lazy(() => import("./BringBack").then(m => ({ default: m.BringBack })));
const TellFriend = lazy(() => import("./TellFriend").then(m => ({ default: m.TellFriend })));
const SearchPage = lazy(() => import("./SearchPage").then(m => ({ default: m.SearchPage })));
const DesignHome = lazy(() => import("./DesignHome").then(m => ({ default: m.DesignHome })));
const Customers = lazy(() => import("./Customers").then(m => ({ default: m.Customers })));
const BookCatalog = lazy(() => import("./BookCatalog").then(m => ({ default: m.BookCatalog })));
const AllSales = lazy(() => import("./AllSales").then(m => ({ default: m.AllSales })));
const ReorderList = lazy(() => import("./ReorderPanel").then(m => ({ default: m.ReorderList })));
const BookkeeperDesk = lazy(() => import("./BookkeeperDesk").then(m => ({ default: m.BookkeeperDesk })));
const TeamDesk = lazy(() => import("./TeamDesk").then(m => ({ default: m.TeamDesk })));
const PlanDesk = lazy(() => import("./PlanParts").then(m => ({ default: m.PlanDesk })));
import { runAlert, type AlertWays } from "./alertWays";
import { TestShopBar } from "./TestShopBar";
import "./riso/frame.css";
const Inventory = lazy(() => import("./Inventory").then(m => ({ default: m.Inventory })));
const OrdersDesk = lazy(() => import("./OrdersDesk.tsx").then(m => ({ default: m.OrdersDesk })));
const LanguagesPage = lazy(() => import("./languages/LanguagesPage").then(m => ({ default: m.LanguagesPage })));
const CountriesPage = lazy(() => import("./countries/CountriesPage").then(m => ({ default: m.CountriesPage })));
const ShopCardPage = lazy(() => import("./shopcard/ShopCardPage").then(m => ({ default: m.ShopCardPage })));
const PointsPage = lazy(() => import("./points/PointsPage").then(m => ({ default: m.PointsPage })));
const TradeAccounts = lazy(() => import("./trade/TradeAccounts").then(m => ({ default: m.TradeAccounts })));
const RepeatDeliveries = lazy(() => import("./repeats/RepeatDeliveries").then(m => ({ default: m.RepeatDeliveries })));
const AnalyticsPage = lazy(() => import("./analytics/AnalyticsPage").then(m => ({ default: m.AnalyticsPage })));
const HomePage = lazy(() => import("./overview/HomePage").then(m => ({ default: m.HomePage })));
const ShopSettings = lazy(() => import("./ShopSettings").then(m => ({ default: m.ShopSettings })));
const ReviewsModeration = lazy(() => import("./ReviewsModeration"));
const Collections = lazy(() => import("./CollectionsPage"));
const Filters = lazy(() => import("./FiltersPage"));
const Launches = lazy(() => import("./launches/Launches").then((m) => ({ default: m.Launches })));
const Messages = lazy(() => import("./Messages"));
const HelperPage = lazy(() => import("./helper/HelperPage").then((m) => ({ default: m.HelperPage })));
const PageWorker = lazy(() => import("./helper/PageWorker").then((m) => ({ default: m.PageWorker })));
const HelperBubble = lazy(() => import("./helper/HelperBubble").then((m) => ({ default: m.HelperBubble })));

// Every shared orders load also refreshes the Orders list memory (its instant return and "Ship orders").
setOrdersLoader(() => refreshOrdersCache({ incremental: true }));
// Alerts and badges: checked every 5 minutes while the admin is on screen; an orders copy under 4.5 minutes old
// (the Orders desk refreshes it every minute) is reused, an older one is read again.
const ALERT_CHECK_MS = 5 * 60 * 1000;
const ALERT_ORDERS_MAX_AGE_MS = 4.5 * 60 * 1000;

const openSite = () => {
  const adminIdx = window.location.pathname.toLowerCase().indexOf("/admin");
  const basePath = adminIdx !== -1 ? window.location.pathname.substring(0, adminIdx) : "";
  window.open(window.location.origin + basePath + "/", "_blank", "noopener");
};

// The page in the address bar when the admin first opens (reload, Back, a copied or emailed link).
function readBootRoute() {
  const hash = window.location.hash;
  const studio = parseStudioLocation(hash);
  if (studio) return { tab: "settings", settingsTab: "designer", studio };
  const route = routeFromHash(hash);
  // `#stockroom/…` belongs to the combined admin only (shop + stockroom plan).
  const usable = route && ((route.tab !== STOCKROOM_TAB && !isCombinedTab(route.tab)) || COMBINED);
  return { ...(usable ? route : { tab: "overview" }), studio: null as StudioLocation | null };
}

// One admin for a press with both apps (combined.ts): one menu, the stockroom's pages inside, no app switcher.
const COMBINED = combinedAdmin();
// Whether the admin was opened with no page in its address (read once, before the admin writes one).
const OPENED_WITHOUT_PAGE = typeof window !== "undefined" && !window.location.hash.replace(/^#/, "");

export function Dashboard() {
  const online = useOnline();
  useAdminAppManifest();
  // The combined admin keeps an offline copy, so the fair till opens with no signal (adminOffline.ts); built sites only.
  useEffect(() => { if (import.meta.env.PROD) void keepAdminOffline(COMBINED); }, []);
  useWebsiteTabName();
  const [boot] = useState(readBootRoute);
  const [activeTab, setActiveTab] = useState(boot.tab);
  // A sub-page (v4 New discount, Add an expense) swaps in its own title and Back link while it is open (PageHead).
  const [headOverride, setHeadOverride] = useState<PageHeadOverride | null>(null);
  const pageCounts = usePageCounts();
  const [pageBadge, setPageBadge] = useState<TitleBadge | null>(null);
  // "Open in the stockroom" from another page shows that stockroom page (set below, after the page helpers).
  const openStockroomRef = useRef<(page: string, bookId?: string) => void>(() => {});
  useEffect(() => (COMBINED ? stockroomBridge.onOpen((page, extra) => openStockroomRef.current(page, extra?.book)) : undefined), []);
  const [user, setUser] = useState<any>(null);
  // Signed in with the Team's bookkeeper role: the Bookkeeping page instead of the admin.
  const [bookkeeper, setBookkeeper] = useState<{ email: string | null } | null>(null);
  // Signed in with the Team's fair helper role: the Fair till instead of the admin (FairHelperDesk.tsx).
  const [fairHelper, setFairHelper] = useState<{ email: string } | null>(null);
  // Signed in as the Team's front desk or a service provider: the team desk instead of the admin (TeamDesk.tsx, plan 4, 4.1).
  const [teamDesk, setTeamDesk] = useState<{ email: string; role: "frontDesk" | "provider" } | null>(null);
  // Platform support signed in from the platform's control room (supportSession.ts); null for everyone else.
  const [supportVisit, setSupportVisit] = useState<SupportVisit | null>(null);
  // The shop's plan on the platform (platform/plan, plan 6.6): banners, and a paused or closed plan opens on Plan &
  // billing only (PlanDesk). Followed live, so a card added on Plan & billing opens the admin again by itself.
  const { plan: platformPlan } = usePlatformPlan(!!user);
  const [loading, setLoading] = useState(true);
  const [editingBook, setEditingBook] = useState<any | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [studioLocation, setStudioLocation] = useState<(StudioLocation & { key: number }) | null>(boot.studio ? { ...boot.studio, key: 1 } : null);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(boot.orderId ? { id: boot.orderId } : null);
  const [openCustomer, setOpenCustomer] = useState<string | null>(boot.customerKey || null);
  const [openGiftCard, setOpenGiftCard] = useState<string | null>(boot.giftCardId || null);
  // A post started from a book (`#social-posts/book/<id>`): the composer opens with that product.
  const [postBook, setPostBook] = useState<string | null>(boot.tab === "socialPosts" ? boot.bookId || null : null);
  const [settingsTab, setSettingsTab] = useState(boot.settingsTab || "general");
  // Choice F (calmer admin plan): a setup step the guide sends to its own page shows "Back to setup" where the path line
  // goes, on that first page only (SETUP_LEAVE_EVENT from SetupStart). "pending" until the page has changed.
  const [fromSetup, setFromSetup] = useState<string | null>(null);
  const [fromDesigner, setFromDesigner] = useState<{ pageKey: string; location: StudioLocation; label: string; bookId?: string; collectionId?: string } | null>(null);
  const [openCollection, setOpenCollection] = useState<string | null>(null);
  const beforeDesigner = useRef<{ tab: string; settingsTab: string; subTab?: string; orderId?: string; bookId?: string; collectionId?: string | null } | null>(null);
  const pageKey = `${activeTab}|${settingsTab}`;
  useEffect(() => {
    const leave = () => { setFromSetup("pending"); setFromDesigner(null); };
    window.addEventListener(SETUP_LEAVE_EVENT, leave);
    return () => window.removeEventListener(SETUP_LEAVE_EVENT, leave);
  }, []);
  useEffect(() => {
    if (fromSetup === "pending") { if (activeTab !== "overview") setFromSetup(pageKey); }
    else if (fromSetup && fromSetup !== pageKey) setFromSetup(null);
  }, [pageKey, fromSetup]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!fromDesigner) return;
    if (fromDesigner.pageKey === "pending") {
      if (!(activeTab === "settings" && settingsTab === "designer")) setFromDesigner({ ...fromDesigner, pageKey });
    } else if (fromDesigner.pageKey !== pageKey) {
      setFromDesigner(null);
    }
  }, [pageKey, fromDesigner, activeTab, settingsTab]); // eslint-disable-line react-hooks/exhaustive-deps
  // The open sub tab of a page split into sub tabs (General, Payments, Email sender, Shipping, Inventory), with the
  // page it belongs to: any other page shows its first tab, so leaving a page and coming back starts on its first tab.
  const [subTabState, setSubTabState] = useState<{ page: string; id?: string }>({ page: subTabPage(boot), id: boot.subTab });
  const subPage = subTabPage({ tab: activeTab, settingsTab });
  const subTab = subTabState.page === subPage ? subTabState.id : undefined;
  /** Opens a sub tab (`undefined` = the first) on the page on screen, or on `page` when a link opens another page too. */
  const openSubTab = (id: string | undefined, page: string = subPage) => setSubTabState({ page, id });
  // The book a stockroom page was opened for (a to-do line's fix button): kept with the page it was meant for, so any
  // other way to a stockroom page (the menu, Back) opens it without one.
  const [stockroomFocus, setStockroomFocus] = useState<{ page: string; bookId: string } | null>(null);
  useEffect(() => {
    if (subTabState.page !== subPage) setSubTabState({ page: subPage });
  }, [subPage]);
  // The hash this page last read or wrote, so its own address changes are not applied twice.
  const lastHash = useRef(window.location.hash);
  // Links from the inventory app's search: `#search=<text>` opens the admin search, `#catalog/book/<id>` a book.
  const [searchRequest, setSearchRequest] = useState<{ q: string; n: number } | null>(null);
  const [appSearch, setAppSearch] = useState<{ books: AppBookEntry[] | null; connected: boolean }>({ books: null, connected: false });
  const openBookById = useRef<(id: string, at?: "seo") => void>(() => {});
  const [bookLinkProblem, setBookLinkProblem] = useState<string | null>(null);
  // Back/Forward must not close the book editor or Studio underneath unsaved work.
  const takeoverOpen = useRef(false);
  takeoverOpen.current = showEditor || (activeTab === "settings" && settingsTab === "designer");
  // The admin page lives in the address bar: /admin#orders/<id>, /admin#settings/payments, /admin#designer?….
  // Reload, Back/Forward and links from emails, What's new and the book editor all open the page they name.
  useEffect(() => {
    if (!user) return;
    const openFromHash = () => {
      const hash = window.location.hash;
      if (hash === lastHash.current) return;
      const studio = parseStudioLocation(hash);
      if (takeoverOpen.current && !studio) {
        // Put the address back rather than closing an editor that may hold unsaved changes.
        history.pushState(null, "", window.location.pathname + window.location.search + lastHash.current);
        return;
      }
      const search = searchFromHash(hash);
      if (search) {
        // Open the search over the page on screen, and put that page's address back.
        setSearchRequest({ q: search, n: Date.now() });
        history.replaceState(null, "", window.location.pathname + window.location.search + lastHash.current);
        return;
      }
      lastHash.current = hash;
      if (studio) {
        setShowEditor(false);
        setStudioLocation({ ...studio, key: Date.now() });
        setActiveTab("settings");
        setSettingsTab("designer");
        return;
      }
      const route = routeFromHash(hash);
      if (!route || ((route.tab === STOCKROOM_TAB || isCombinedTab(route.tab)) && !COMBINED)) return;
      setShowEditor(false);
      setActiveTab(route.tab);
      if (route.settingsTab) setSettingsTab(route.settingsTab);
      setSubTabState({ page: subTabPage(route), id: route.subTab });
      setSelectedOrder(route.orderId ? { id: route.orderId } : null);
      setOpenGiftCard(route.giftCardId || null);
      setOpenCustomer(route.customerKey || null);
      if (route.tab === "customers") {
        // Read here: the page loads after the address bar is tidied, so it can't read `?q=` or `?has=account` itself.
        const asked = new URLSearchParams(hash.split("?")[1] || "");
        if (asked.has("q")) setSearchCustomerQuery(asked.get("q") || "");
        setCustomersWithAccount(asked.get("has") === "account");
      }
      if (route.tab === "socialPosts") setPostBook(route.bookId || null);
      else if (route.bookId) openBookById.current(route.bookId);
    };
    // The Overview names its sub tab in the address itself; remember it as seen.
    const overviewWrote = () => { lastHash.current = window.location.hash; };
    // The admin opened from one of those links (the boot route already chose the page).
    const bootSearch = searchFromHash(window.location.hash);
    if (bootSearch) setSearchRequest({ q: bootSearch, n: Date.now() });
    if (boot.bookId && boot.tab !== "socialPosts") openBookById.current(boot.bookId);
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    window.addEventListener("popstate", openFromHash);
    window.addEventListener(OVERVIEW_HASH_EVENT, overviewWrote);
    return () => {
      window.removeEventListener("hashchange", openFromHash);
      window.removeEventListener("popstate", openFromHash);
      window.removeEventListener(OVERVIEW_HASH_EVENT, overviewWrote);
    };
  }, [user]);

  // Write the page on screen back to the address bar. A new page adds a Back step; switching
  // between orders or sub tabs, or tidying a link that already opened this page, replaces it.
  useEffect(() => {
    if (!user) return;
    const next = hashForRoute({ tab: activeTab, settingsTab, subTab, customerKey: openCustomer || undefined, orderId: activeTab === "orders" ? selectedOrder?.id : undefined });
    const current = window.location.hash;
    // The Overview keeps its own sub tab after the page name (#overview/visitors/move).
    if (current === next || keepsSubTab(current, next)) { lastHash.current = current; return; }
    const currentRoute = routeFromHash(current);
    const replace = !current || sameSection(current, next)
      || (currentRoute ? hashForRoute(currentRoute) === next : !parseStudioLocation(current) || next === "#designer");
    const url = window.location.pathname + window.location.search + next;
    if (replace) history.replaceState(null, "", url);
    else history.pushState(null, "", url);
    lastHash.current = next;
  }, [user, activeTab, settingsTab, subTab, selectedOrder?.id, openCustomer]);
  // The page the designer is opened from. One visited from inside the designer ("Back to designer") doesn't count.
  const editingId = showEditor ? editingBook?.id : undefined;
  useEffect(() => {
    if (fromDesigner || (activeTab === "settings" && settingsTab === "designer")) return;
    beforeDesigner.current = { tab: activeTab, settingsTab, subTab, orderId: selectedOrder?.id, bookId: editingId, collectionId: openCollection };
  }, [fromDesigner, activeTab, settingsTab, subTab, selectedOrder?.id, editingId, openCollection]);
  // Any other page closes the customer's, so the menu always opens the whole list.
  useEffect(() => { if (activeTab !== "customers") setOpenCustomer(null); }, [activeTab]);

  // Orders waiting on the publisher, shown as a badge on the Orders nav item.
  const [ordersBadge, setOrdersBadge] = useState(0);
  const bootOrdersRead = useRef(false);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);
  const refreshAlertsRef = useRef<() => void>(() => {});
  // Unpaid/mismatched/disputed orders etc., shown above every admin page.
  const [alerts, setAlerts] = useState<AdminAlert[]>([]);
  // The stockroom's automatic runs (reminders, repeating invoices, bills due) each hand an alert by its id; one never hides another.
  const [reminderAlerts, setReminderAlerts] = useState<Record<string, AdminAlert>>({});
  const addReminderAlert = (a: AdminAlert) => setReminderAlerts((m) => ({ ...m, [a.id]: a }));
  // The alerts hidden for now, on every device (AdminAlerts.tsx), shared by the bell, Home and the Alerts page.
  const alertHides = useAlertDismissals();
  // Pending reviews, unread messages and open privacy requests (cheap server counts).
  // QuickBooks lives in Settings › Apps (Julian, 12 November 2026), so its old page is on no menu. Settings › Google is
  // asked about once, the first time Settings opens (its pages are listed there only).
  const [googleOn, setGoogleOn] = useState(() => runsOnColophon());
  const googleAsked = useRef(false);
  useEffect(() => {
    if (activeTab !== "settings" || googleAsked.current) return;
    googleAsked.current = true;
    // Settings › Google lists only on a shop Colophon runs (or one with the platform's Google link); others keep the
    // older Analytics and Search Console cards in Visitors & Google.
    googleConnectApi.status().then((g) => setGoogleOn(g !== "not_available" || runsOnColophon())).catch(() => setGoogleOn(runsOnColophon()));
  }, [activeTab]);
  // The Stockroom side's count on the switch: the stockroom's to-dos, as Home counts them (overview/StockroomTodos.tsx).
  const stockroomTodos = useStockroomTodos(COMBINED);
  // The side you were last on (SideSwitch.tsx): kept on this device, and the admin reopens there when it is opened
  // with no page in its address (a press at a fair lands on the stockroom, not the website's Home).
  const sideNow = activeTab === STOCKROOM_TAB || activeTab === "inventory" ? "stockroom" : "website";
  useEffect(() => { if (COMBINED && user) rememberSide(sideNow); }, [sideNow, user]);
  // An old shop that was still coming over when the admin was closed carries on, whatever page opens.
  useEffect(() => { if (user) resumeMoveIfAny(); }, [user]);
  const reopenedSide = useRef(false);
  useEffect(() => {
    if (!COMBINED || !user || reopenedSide.current) return;
    reopenedSide.current = true;
    if (OPENED_WITHOUT_PAGE && rememberedSide() === "stockroom") window.location.hash = hashForRoute({ tab: STOCKROOM_TAB, subTab: DEFAULT_STOCKROOM_PAGE });
  }, [user]);
  // What the shop sells (plan 10.23): sign-up's answer in `firstWeek/start`. A shop that doesn't sell books reads
  // "Products" for "Books" across the admin (sells.ts `adminWordsFor`); with no answer every word stays as it is.
  const [sellsAnswer, setSellsAnswer] = useState<string | null>(null);
  useEffect(() => {
    if (!user) return;
    Promise.resolve().then(() => adminApi.getFirstWeek()).then((doc) => { setSellsAnswer(currentSells(doc)); setSellsProducts(doc?.sellsProducts === true); setSellsMakers(doc?.sellsMakers === true); setLeadSide(leadSideOf(doc)); }).catch(() => {});
  }, [user]);
  // A services shop that also sells a few products (Settings › What you sell) keeps the full menu.
  const [sellsProducts, setSellsProducts] = useState(false);
  // A shop selling other people's work for a share keeps the Shares tab, whatever it sells.
  const [sellsMakers, setSellsMakers] = useState(false);
  // A shop doing both leads its menu with what most customers come for (shop types plan, part 2).
  const [leadSide, setLeadSide] = useState<LeadSide>("services");
  useEffect(() => {
    const on = (e: Event) => setSellsAnswer(String((e as CustomEvent).detail || "") || null);
    const onProducts = (e: Event) => setSellsProducts((e as CustomEvent).detail === true);
    const onMakers = (e: Event) => setSellsMakers((e as CustomEvent).detail === true);
    const onLead = (e: Event) => setLeadSide((e as CustomEvent).detail === "products" ? "products" : "services");
    window.addEventListener(SELLS_CHANGED_EVENT, on);
    window.addEventListener(SELLS_PRODUCTS_CHANGED_EVENT, onProducts);
    window.addEventListener(SELLS_MAKERS_CHANGED_EVENT, onMakers);
    window.addEventListener(LEAD_SIDE_CHANGED_EVENT, onLead);
    return () => { window.removeEventListener(SELLS_CHANGED_EVENT, on); window.removeEventListener(SELLS_PRODUCTS_CHANGED_EVENT, onProducts); window.removeEventListener(SELLS_MAKERS_CHANGED_EVENT, onMakers); window.removeEventListener(LEAD_SIDE_CHANGED_EVENT, onLead); };
  }, []);
  // A services shop (a salon, a studio, a tutor) gets the calendar-and-clients menu (riso/nav.ts SERVICES_WEBSITE_SIDE);
  // one that sells products too gets both, led by what most customers come for.
  const shopType = shopKindOf({ sells: sellsAnswer, sellsProducts });
  const menuKind: MenuKind = shopType === "both" ? "both" : shopType === "services" ? "services" : "shop";
  const ADMIN_MENU = adminMenu(COMBINED, menuKind, leadSide);
  // Bookings (beta): shown only once the platform's control room turned it on for this shop (platform/features).
  const bookingsOn = useBookingsOn(!!user);
  const adsOn = useAdsOn(!!user);
  // Ways to sell (beta): a page shows once the platform turned its way on and the owner switched it on in Settings.
  const waysOn = useWaysOn(!!user);
  // The website's links follow the ways, whether the owner or the control room switched them (waysWebsite.ts).
  useWebsiteLinksFollowWays(!!user);
  // The search's "turn on events" job is offered only when some way to sell can be switched on here.
  const waysAllowed = useWaysAllowed();
  const waysOffered = waysAllowed.length > 0;
  const eventsOn = waysOn.includes("events");
  const classesOn = waysOn.includes("classes");
  const givingOn = waysOn.includes("giving");
  const membershipsOn = waysOn.includes("memberships");
  const rentalsOn = waysOn.includes("rentals");
  // Extra features: off until the owner switches one on in Settings, so its page isn't in the menu before then.
  const extrasShown = useExtrasShown(!!user);
  const repeatsOn = extrasShown.includes("repeats");
  const tradeOn = extrasShown.includes("trade");
  const pointsOn = extrasShown.includes("points");
  const countriesOn = extrasShown.includes("countries");
  const languagesOn = extrasShown.includes("languages");
  const adsRunning = useAdsRunning();
  const adsShown = extrasShown.includes("ads") || adsRunning;
  // A feature the platform's control room has off takes its pages out of the menu (featuresApi.ts). An ad still running
  // keeps its page, so it can always be paused or ended.
  const features = useAdminFeatures(!!user, adsRunning ? RUNNING_ADS : NONE_RUNNING);
  const newMenus = newMenusOn(features);
  const reportsOn = extrasShown.includes("reports") && !features.off.includes("reports");
  // The Helper tab and pop-up show only on a Colophon shop whose helper is switched on.
  const aiWriter = useAiWriter();
  const helperOn = runsOnColophon() && aiWriter;
  const helperOffered = useHelperOffered();
  const hiddenPages = new Set([
    ...(helperOffered ? [] : ["helper"]),
    ...(adsShown && (adsOn || activeTab === "ads") ? [] : ["ads"]),
    ...(bookingsOn ? [] : ["bookings", "takePayment"]),
    ...(eventsOn ? [] : ["events"]),
    ...(classesOn ? [] : ["classes"]),
    ...(givingOn ? [] : ["giving"]),
    ...(membershipsOn ? [] : ["memberships"]),
    ...(rentalsOn ? [] : ["rentals"]),
    ...(repeatsOn ? [] : ["repeats"]),
    ...(tradeOn ? [] : ["trade"]),
    ...(pointsOn ? [] : ["points"]),
    ...(features.on.includes("shopcard") ? [] : ["shopCard"]),
    ...(countriesOn ? [] : ["countries"]),
    ...(languagesOn ? [] : ["languages"]),
    ...(googleOn ? [] : [SETTINGS_ITEM_PREFIX + "google"]),
    ...(runsOnColophon() ? [] : [SETTINGS_ITEM_PREFIX + "apps", SETTINGS_ITEM_PREFIX + "refer"]),
    // Shares is for a shop with book tools, or one that says it sells other people's work; others never see the tab.
    ...(hasPublisherTools(sellsAnswer) || sellsMakers ? [] : [STOCKROOM_ITEM_PREFIX + "artists"]),
    // A services shop ships nothing, so Settings has no Shipping page until it sells products too.
    ...(menuKind === "services" ? [SETTINGS_ITEM_PREFIX + "shipping"] : []), ...features.hidden]);
  const bothLinks = !hiddenPages.has("linkPage") && !hiddenPages.has("campaignLinks") && menuKind !== "services";
  const tillOff = features.hidden.has(STOCKROOM_ITEM_PREFIX + "pos");
  // Product addresses follow the same answer: /products/<slug> in a shop that doesn't sell books (lib/productHref.ts).
  setProductSells(sellsAnswer);
  const w = adminWordsFor(sellsAnswer);
  const nav = useMemo(() => NAV.map((n) => ({ ...n, label: w(n.label) })), [w]);
  /** The menu as this shop has it, for the Helper's way around (helper/goTo.ts), and the ways to sell it could switch on. */
  const hiddenKey = [...hiddenPages].join();
  const helperPages = useMemo(() => ({
    pages: pagesIn(sidebarItems(nav, menuWithout(ADMIN_MENU, hiddenPages)), { combined: COMBINED, hidden: hiddenPages, w }),
    off: SWITCHED_ON.filter((id) => hiddenPages.has(id) && !features.hidden.has(id)),
  }), [nav, w, hiddenKey, menuKind, leadSide]); // eslint-disable-line react-hooks/exhaustive-deps -- the set is new each time; its words aren't
  // The page the owner was on before opening Help, so Help can show answers about it first.
  const helpFrom = useRef<{ page: string; label: string } | null>(null);
  useEffect(() => {
    if (activeTab === "help") return;
    if (activeTab === "settings") {
      const child = NAV.find((n) => n.id === "settings")?.children?.find((c) => c.id === settingsTab);
      helpFrom.current = { page: SETTINGS_ITEM_PREFIX + settingsTab, label: w(child?.label || "Settings") };
    } else if (activeTab === STOCKROOM_TAB) {
      const sp = stockroomPage(subTab);
      helpFrom.current = sp ? { page: STOCKROOM_ITEM_PREFIX + sp.id, label: w(sp.label) } : null;
    } else {
      const item = NAV.find((n) => n.id === activeTab);
      helpFrom.current = item ? { page: activeTab, label: w(item.label) } : null;
    }
  }, [activeTab, settingsTab, subTab]);
  const [otherBadges, setOtherBadges] = useState<{ pendingReviews: number | null; unreadMessages: number | null; openPrivacyRequests: number | null }>({ pendingReviews: null, unreadMessages: null, openPrivacyRequests: null });
  const [customersWithAccount, setCustomersWithAccount] = useState(false);
  useEffect(() => { if (activeTab !== "customers") setCustomersWithAccount(false); }, [activeTab]);
  const [searchCustomerQuery, setSearchCustomerQuery] = useState<string | undefined>(undefined);
  // What the last check read besides the orders (Stripe webhook, email log, backup, inventory link), so opening or
  // closing an order re-counts the badge and alerts from memory without reading any of it again.
  const alertInputs = useRef<{ webhook: any; emailLog: any[]; backup: any; linkState: any; shopErrors: any[]; cardAccount: PlatformPaymentsAnswer | null; failedParts: string[]; low: LowRow[]; apps: AppInTrouble[] } | null>(null);
  // Settings › Apps: an app that stopped is said here too, unless the control room has the page or its lists off.
  const appTrouble = useRef(createAppTrouble());
  const watchApps = useRef(false);
  watchApps.current = runsOnColophon() && !features.off.includes("apps") && !features.off.includes("applog");
  // Only an owner can fix an app or send again, so staff aren't told to.
  const readApps = async (again: boolean): Promise<AppInTrouble[]> => {
    if (!watchApps.current || (await adminApi.myRole().catch(() => null)) === "staff") return [];
    return appTrouble.current.read({ again });
  };
  // Fixed, sent again or disconnected on Settings › Apps: the alert follows at once instead of within the hour.
  useEffect(() => {
    const on = () => void readApps(true).then((apps) => {
      const data = peekOrders();
      if (alertInputs.current) { alertInputs.current.apps = apps; if (data) showAlerts(data); }
    });
    window.addEventListener(APPS_CHANGED, on);
    return () => window.removeEventListener(APPS_CHANGED, on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Running low, size by size (products round two, step 16): the products are read at most every 15 minutes for it.
  const lowRead = useRef<{ at: number; rows: LowRow[] } | null>(null);
  const readLow = async (): Promise<LowRow[]> => {
    if (lowRead.current && Date.now() - lowRead.current.at < 15 * 60_000) return lowRead.current.rows;
    const [books, site] = await Promise.all([adminApi.getAllBooks(), adminApi.getPublicSettings().catch(() => null)]);
    const rows = runningLow(books, lowStockThreshold(site));
    lowRead.current = { at: Date.now(), rows };
    return rows;
  };
  const showAlerts = (data: any[]) => {
    const inputs = alertInputs.current;
    if (!inputs) return;
    setOrdersBadge(ordersNeedingWork(data));
    const backupNote = backupAlert(inputs.backup);
    const note = checkFailedAlert(inputs.failedParts);
    const errorsNote = shopErrorAlert(shopErrorRows(inputs.shopErrors));
    const cardNote = cardAccountAlert(inputs.cardAccount);
    const lowNote = lowStockAlert(inputs.low);
    const appNote = watchApps.current ? appAlert(inputs.apps) : null;
    setAlerts([...(cardNote ? [cardNote] : []), ...buildAdminAlerts(data, inputs.webhook, Date.now(), inputs.emailLog), ...inventoryLinkAlerts(inputs.linkState), ...(appNote ? [appNote] : []), ...(lowNote ? [lowNote] : []), ...(backupNote ? [backupNote] : []), ...(errorsNote ? [errorsNote] : []), ...(note ? [note] : [])]);
  };
  useEffect(() => {
    if (!user) return;
    let alive = true;
    let lastCheck = 0;
    bootOrdersRead.current = true;
    // `maxAgeMs`: how old a shared orders copy may be and still count (0 = read again). The Orders desk keeps that
    // copy fresh while it is open, so the 5-minute check usually needs no order reads of its own.
    const refresh = (maxAgeMs?: number) => {
      lastCheck = Date.now();
      setChecking(true);
      alertHides.sync();
      adminApi.getAdminBadgeCounts().then((c) => { if (alive) setOtherBadges(c); }).catch(() => {});
      return getOrdersCached({ maxAgeMs })
        .then(async (data) => {
          const failedParts: string[] = [];
          const [webhook, emailLog, backup, linkState, shopErrors, cardAccount, low, apps] = await Promise.all([
            adminApi.getStripeWebhookStatus({ strict: true }).catch(() => { failedParts.push(`the payment status`); return null; }),
            adminApi.getRecentEmailLog(50).catch(() => { failedParts.push("the email log"); return []; }),
            adminApi.getBackupStatus().catch(() => { failedParts.push("the backup status"); return undefined; }),
            // A website-only press has no stockroom to link, so there is nothing to read (and nothing to fail).
            hasStockroom() ? inventoryLinkApi.state().catch(() => { failedParts.push("the stockroom link"); return null; }) : Promise.resolve(null),
            adminApi.getClientErrors(20).catch(() => { failedParts.push("the shop errors"); return []; }),
            // Cards through Colophon: is anything on the press's Stripe account past its deadline? (plan 7.9)
            platformCardsProvider() === "stripe" ? adminApi.platformPayments("status").catch((e) => { if (e?.code !== "no_account") failedParts.push("your card account"); return null; }) : Promise.resolve(null),
            readLow().catch(() => { failedParts.push("your stock"); return lowRead.current?.rows || []; }),
            readApps(maxAgeMs === 0),
          ]);
          if (!alive) return;
          alertInputs.current = { webhook, emailLog, backup, linkState, shopErrors, cardAccount, failedParts, low, apps };
          // The switcher's count; an unreadable link state keeps the last count rather than inventing one.
          if (linkState) {
            setInventoryLink(inventoryLinkView(linkState));
            setAppSearch({ books: Array.isArray(linkState.appBookIndex?.items) ? linkState.appBookIndex.items : null, connected: linkState.connection?.ok === true });
          }
          showAlerts(data);
          setCheckedAt(Date.now());
        })
        // The orders themselves could not be read: say so instead of leaving a stale or empty list.
        .catch(() => { if (alive) setAlerts((prev) => [...prev.filter((a) => a.id !== "alerts-check-failed"), checkFailedAlert(["your orders"])!]); })
        .finally(() => { if (alive) setChecking(false); });
    };
    refreshAlertsRef.current = () => { if (lowRead.current) lowRead.current.at = 0; void refresh(0); }; // asked for by hand: read the stock again too
    refresh();
    // Every 5 minutes while the admin is on screen. A hidden tab reads nothing and checks on return once 5 minutes
    // have passed (the Orders desk does the same), so a tab left open in the background costs no reads.
    const check = () => { if (!document.hidden && Date.now() - lastCheck >= ALERT_CHECK_MS) void refresh(ALERT_ORDERS_MAX_AGE_MS); };
    const timer = window.setInterval(check, 60 * 1000);
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [user]);
  // Returning from an order re-counts from the shared copy (the order page patches it), so finished work drops
  // off the badge without re-reading orders, the email log or the status documents.
  useEffect(() => {
    if (!user || selectedOrder !== null) return;
    const data = peekOrders();
    if (data) showAlerts(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, selectedOrder === null]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [newsOpen, setNewsOpen] = useState(false);
  // Fair mode (v3 mockups): the rail shows only the Till and its shortcuts. Kept on this device until ended.
  const [fairChosen, setFairMode] = useState(() => COMBINED && rememberedFair());
  const fairMode = fairChosen && !tillOff;
  const [settings, setSettings] = useState<any>(null);
  useNewPickers(newMenus, settings);
  const [originalSettings, setOriginalSettings] = useState<any>(null);
  // The rail's wordmark: the shop's own name (plan 1.16), first word then the rest in italics.
  const brandWords = wordmarkWords(shopNameFromSettings(settings));
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [catalogRefreshKey, setCatalogRefreshKey] = useState(0);
  // Round 3, Make a copy: the copy opens with its name selected, ready to type over.
  const [renameBookId, setRenameBookId] = useState<string | null>(null);
  const [openBookAt, setOpenBookAt] = useState<"seo" | undefined>();
  const [showLogs, setShowLogs] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const userMenuBtn = useRef<HTMLButtonElement>(null);
  // Opening the administrator menu moves focus to its first item (like riso ActionMenu).
  useEffect(() => {
    if (userMenuOpen) userMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [userMenuOpen]);
  // The spot in the page header where a page's main buttons go (PageActions in riso/components.tsx).
  const [pageActionsEl, setPageActionsEl] = useState<HTMLDivElement | null>(null);
  // The welcome (guides/GuideWelcome.tsx) opens by itself the first time an owner opens the admin (not seen on this device
  // or on the shop's account) with a short tour and guides; after that tour it comes back once with the guides alone.
  const [welcome, setWelcome] = useState<"first" | "after" | null>(null);
  const [doneGuides, setDoneGuides] = useState<string[]>(guidesDone);
  const startedFromWelcome = useRef(false);
  const [guide, setGuide] = useState<Guide | null>(null);
  // Home's tour strip and "Show me how" on a new shop's first pages (guides/startGuides.ts).
  useEffect(() => {
    const asked = (e: Event) => { setWelcome(null); setGuide((e as CustomEvent<Guide>).detail); };
    window.addEventListener(GUIDE_ASKED_EVENT, asked);
    return () => window.removeEventListener(GUIDE_ASKED_EVENT, asked);
  }, []);
  const [helpAnswer, setHelpAnswer] = useState("");
  // The "?" by the page title: its panel, or its tour of the page from one part (pageHelp/PageHelpPanel.tsx).
  const [pageHelp, setPageHelp] = useState<{ mode: "panel" } | { mode: "tour"; start: number } | null>(null);
  const writtenHelp = useWrittenHelp(pageHelp?.mode === "panel");
  useEffect(() => { setPageHelp(null); }, [activeTab, settingsTab, subTab]);
  const endTour = () => { markTourSeen(); void markTourSeenOnAccount(); };
  // On Home the welcome waits only while a setup page is open or still loading: a new owner is offered the tour and the
  // guides over the setup cards, the first time they are in (Julian, 24 December 2026).
  const setupShowing = useSetupShowing(), setupBusy = useSetupBusy();
  // Studio has its own short tour, so the welcome waits until the owner is out of it.
  const tourMayOffer = !(activeTab === "settings" && settingsTab === "designer") && (activeTab !== "overview" || (setupShowing !== null && !setupBusy));
  useEffect(() => {
    if (!user || tourSeen() || !tourMayOffer || isTourSuppressedForVisit()) return;
    let alive = true;
    void tourSeenOnAccount().then((seen) => {
      if (!alive) return;
      if (seen) markTourSeen();
      else setWelcome((was) => was ?? "first");
    });
    return () => { alive = false; };
  }, [user, tourMayOffer]);

  const [adminTheme, setAdminTheme] = useState(() => {
    // Reso is the admin's primary design, not an optional storefront skin.
    // A versioned preference moves existing installs off the legacy dark UI
    // once while still letting an administrator deliberately choose dark mode.
    return localStorage.getItem("adminThemeReso") || "light";
  });

  applyAdminLook();

  const toggleTheme = () => {
    const newTheme = adminTheme === "dark" ? "light" : "dark";
    setAdminTheme(newTheme);
    localStorage.setItem("adminThemeReso", newTheme);
  };

  useEffect(() => {
    // Local development only: ?debug=true shows the admin without signing in. Production builds drop it
    // (Firestore rules would refuse every read anyway, but the shell must never pretend to be signed in).
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).get("debug") === "true") {
      setUser({
        displayName: "Debug Admin",
        email: "owner@example.com",
        photoURL: null
      });
      setLoading(false);
      loadSettings();
      return;
    }

    // A #support= link from the platform's control room signs support in (supportSession.ts).
    void adminApi.startSupportVisit();
    const unsubscribe = adminApi.onAuthStateChange(async (u) => {
      setSupportVisit(null);
      // The Team's bookkeeper gets the read-only Bookkeeping page, never the admin (BookkeeperDesk.tsx, plan 7.17).
      const books = u ? await Promise.resolve(adminApi.bookkeeperSignIn?.()).catch(() => null) : null;
      if (books) {
        setBookkeeper(books);
        setUser(null);
        setLoading(false);
        return;
      }
      setBookkeeper(null);
      const helper = u ? await Promise.resolve(adminApi.fairHelperSignIn?.()).catch(() => null) : null;
      setFairHelper(helper ?? null);
      if (helper) {
        setUser(null);
        setLoading(false);
        return;
      }
      const desk = u ? await Promise.resolve(adminApi.teamDeskSignIn?.()).catch(() => null) : null;
      setTeamDesk(desk ?? null);
      if (desk) {
        setUser(null);
        setLoading(false);
        return;
      }
      setUser(u);
      if (!u) { setLoading(false); return; }
      void adminApi.supportVisit().then(setSupportVisit).catch(() => setSupportVisit(null));
      loadSettings();
      // The server tells the admin the owner's address (lib/ownerDevice.ts); wait for it, briefly, so the owner's own
      // orders stay out of the first figures. Offline, the admin opens anyway after a few seconds.
      const known = Promise.resolve(adminApi.learnShopOwner?.()).catch(() => null);
      void Promise.race([known, new Promise(resolve => setTimeout(resolve, 4000))]).finally(() => {
        // The owner's own browsers never count as shop traffic (Settings › General › Your own visits).
        if (isShopOwner(u.email)) markOwnerDeviceOnSignIn();
        setLoading(false);
      });
    });
    return () => unsubscribe();
  }, []);

  const [ucSaving, setUcSaving] = useState(false);
  // While the shop is private the top bar offers "Open to shoppers · N steps" (design handoff "Colophon platform").
  const wallUp = !!settings?.design?.showUnderConstruction;
  const [openBlockersList, setOpenBlockersList] = useState<ReadinessItem[] | null>(null);
  const openSteps = openBlockersList ? openBlockersList.length : null;
  // The one list on Home's count, when the shop is still on its first run (sign-up to open shop plan, move 4).
  const runLeft = useRunLeft();
  const [launchOpen, setLaunchOpen] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(0);
  useEffect(() => {
    if (!user || !wallUp) return;
    let live = true;
    void blockersBeforeOpening().then((b) => { if (live) setOpenBlockersList(b); });
    return () => { live = false; };
  }, [user, wallUp, activeTab, termsAgreed]);
  // Agreeing to Colophon's terms (legal protection plan part 3): Ready to sell's row opens the page id AGREE_TERMS_TAB
  // from wherever it shows; it opens the agreement over the page the owner was on instead of a page of its own.
  const [termsOpen, setTermsOpen] = useState(false);
  const pageBeforeTerms = useRef<string>("overview");
  useEffect(() => {
    if (activeTab !== AGREE_TERMS_TAB) { pageBeforeTerms.current = activeTab; return; }
    setActiveTab(pageBeforeTerms.current);
    setTermsOpen(true);
  }, [activeTab]);
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirm, confirmNode] = useConfirm();
  // Settings sections register their unsaved edits (settingsDirty.ts); the tab can't close on them silently.
  useBeforeUnloadWhenDirty();
  /** True when the owner confirmed and the change was saved; false when cancelled or the save failed. */
  async function toggleUnderConstruction(on: boolean, { checked = false, asked = false }: { checked?: boolean; asked?: boolean } = {}): Promise<boolean> {
    // Opening runs the same last check as the setup guide, unless the caller just ran it (the guide, the final check).
    if (!on && !checked) {
      setUcSaving(true);
      const blockers = await blockersBeforeOpening();
      setUcSaving(false);
      if (!blockers) { toast.error(UNCHECKED_MESSAGE); return false; }
      if (blockers.length) {
        const look = await confirm({ title: "Your shop isn't ready to sell yet", message: blockedMessage(blockers), confirmLabel: "Show me what's missing" });
        if (look) void goTo("overview");
        return false;
      }
    }
    // `asked`: Home's own "Open your shop?" window already asked.
    const ok = asked || await confirm(on
      ? { title: "Close the shop for now?", message: w("Shoppers will see the “under construction” wall instead of your books until you turn it off. You can keep working in the admin."), confirmLabel: "Show the wall" }
      : { title: "Open your shop to shoppers?", message: "The “under construction” page comes down, and anyone with your shop's address can browse and buy straight away. You can close it again any time from the Shop open menu at the top.", confirmLabel: "Open my shop" });
    if (!ok) return false;
    setUcSaving(true);
    try {
      await adminApi.setUnderConstruction(on);
      const patch = (d: any) => ({ ...(d || {}), showUnderConstruction: on });
      setSettings((p: any) => p && ({ ...p, design: patch(p.design), draftDesign: patch(p.draftDesign) }));
      setOriginalSettings((p: any) => p && ({ ...p, design: patch(p.design), draftDesign: patch(p.draftDesign) }));
      // One opening moment: whichever button opened the shop, Home celebrates it (one setup path plan).
      if (!on) { announceShopOpened(); if (activeTab !== "overview") void goTo("overview"); }
      return true;
    } catch (e) {
      console.error(e);
      toast.error("Couldn't change the under construction wall — nothing was changed. Please try again.");
      return false;
    } finally {
      setUcSaving(false);
    }
  }

  // The designer shows and hides the language choice by what the shop offers (features/site/shopLanguage.ts).
  noteOtherLanguages(otherLanguages(settings));
  noteOwnLanguage(primaryLanguage(settings?.design));

  async function loadSettings() {
    try {
      const data = await adminApi.getSettings();
      setSettings(JSON.parse(JSON.stringify(data)));
      setOriginalSettings(data);
    } catch (err) {
      console.error("Failed to load settings:", err);
    } finally {
      setSettingsLoading(false);
    }
  }

  // A card in the Helper saved a setting: read them again, unless a page here holds changes of its own.
  const reread = useRef(loadSettings);
  reread.current = loadSettings;
  useEffect(() => {
    const again = () => { if (!anyDirty()) void reread.current(); };
    window.addEventListener(SETTINGS_SAVED, again);
    return () => window.removeEventListener(SETTINGS_SAVED, again);
  }, []);
  // Only the collections change, so this is safe beside a page with changes of its own.
  useEffect(() => {
    const saved = (e: Event) => {
      const put = (s: any) => s && { ...s, collections: (e as CustomEvent).detail };
      setSettings(put); setOriginalSettings(put);
    };
    window.addEventListener(COLLECTIONS_SAVED, saved);
    return () => window.removeEventListener(COLLECTIONS_SAVED, saved);
  }, []);

  // Returns true only when the save reached Firestore, so callers never announce a
  // save that failed.
  const saveSection = async (section: string, data: any, options: any = {}): Promise<boolean> => {
    try {
      await adminApi.updateSettings(data, options);
      // Secret keys went to the admin-only store: drop them from what's on screen and
      // mark them stored, so readiness doesn't think they're sitting in public settings.
      data = scrubSavedSecrets(data);
      if (data.design) {
        if (options.publish) {
          setSettings((prev: any) => ({ ...prev, design: data.design, draftDesign: data.design }));
        } else {
          setSettings((prev: any) => ({ ...prev, draftDesign: data.design }));
        }
      } else {
        setSettings((prev: any) => ({ ...prev, ...data }));
        // Keep the "saved" baseline in step so unsaved-change state clears after a save.
        setOriginalSettings((prev: any) => ({ ...prev, ...JSON.parse(JSON.stringify(data)) }));
      }
      return true;
    } catch (err: any) {
      console.error("Saving settings failed:", err);
      toast.error(`Couldn't save — nothing was changed. ${err?.message || ""}`.trim());
      return false;
    }
  };

  // The old whole-collection stats read was never shown; kept as a no-op for the book editor's onSave.

  // Name the browser tab after the page, so several admin tabs (and Back's history list) are told apart.
  const isSettingsPage = activeTab === "settings" || activeTab === "shipping" || activeTab === "payments";
  const settingsChild = activeTab === "shipping" || activeTab === "payments" ? activeTab : settingsPageOf(settingsTab);
  const pageTitle = isSettingsPage
    ? NAV.find((n) => n.id === "settings")?.children?.find((c) => c.id === settingsChild)?.label || "Settings"
    : activeTab === STOCKROOM_TAB ? stockroomPage(subTab)?.label ?? "Stockroom"
    : activeTab === SALES_TAB ? "All sales"
    : activeTab === REORDER_TAB ? "Reorder"
    : COMBINED && activeTab === "inventory" ? "Count"
    : w((PAGE_COPY[activeTab] || PAGE_COPY.overview).title);
  useEffect(() => {
    const previous = document.title;
    document.title = adminDocumentTitle(pageTitle);
    return () => { document.title = previous; };
  }, [pageTitle]);

  // Declared before the loading/sign-in returns below: a hook after them crashes the admin on sign-in.
  // A new book's starting values and what to do once it's saved ("Add to the shop" from an inventory app book).
  // Each new product gets a fresh editor (its prefill is read once), so "Add another" starts clean (change 11).
  const [newBookRound, setNewBookRound] = useState(0);
  const [newBookStart, setNewBookStart] = useState<{ prefill: Record<string, any>; onCreated: (id: string) => void; review?: PhotoReview } | null>(null);
  const [pickingType, setPickingType] = useState(false);

  if (loading) {
    // The same Colophon loading screen the /admin route shows while this code downloads (AdminBootScreen.tsx).
    return <AdminBootScreen />;
  }

  if (bookkeeper) {
    return <Suspense fallback={<div className="rp" data-rp-appearance={adminTheme === "dark" ? "dark" : "light"}><PageSkeleton label="Opening your desk…" /></div>}><BookkeeperDesk email={bookkeeper.email} appearance={adminTheme === "dark" ? "dark" : "light"} /></Suspense>;
  }

  if (fairHelper) {
    return <Suspense fallback={null}><FairHelperDesk email={fairHelper.email} appearance={adminTheme === "dark" ? "dark" : "light"} /></Suspense>;
  }

  if (teamDesk) {
    return <Suspense fallback={<div className="rp" data-rp-appearance={adminTheme === "dark" ? "dark" : "light"}><PageSkeleton label="Opening your day…" /></div>}><TeamDesk email={teamDesk.email} role={teamDesk.role} appearance={adminTheme === "dark" ? "dark" : "light"} /></Suspense>;
  }

  // A paused or closed plan: Plan & billing and the downloads only, until the plan is open again (plan 6.7).
  if (user && planLocked(platformPlan ?? null)) {
    return <Suspense fallback={<div className="rp" data-rp-appearance={adminTheme === "dark" ? "dark" : "light"}><PageSkeleton label="Opening Plan & billing…" /></div>}><PlanDesk plan={platformPlan!} email={user.email ?? null} appearance={adminTheme === "dark" ? "dark" : "light"} /></Suspense>;
  }

  if (!user) {
    // A first sign-in learns its role only after the server updates the pass (adminApi.login), so look again then.
    return <Login onLogin={() => {
      void Promise.resolve(adminApi.bookkeeperSignIn?.()).catch(() => null).then((books) => {
        if (books) { setBookkeeper(books); setUser(null); }
      });
      void Promise.resolve(adminApi.fairHelperSignIn?.()).catch(() => null).then((helper) => {
        if (helper) { setFairHelper(helper); setUser(null); }
      });
    }} />;
  }

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await adminApi.logout();
    } catch (e) {
      console.error(e);
      toast.error("Couldn't log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  const handleEditBook = (book: any, opts?: { rename?: boolean; at?: "seo" }) => {
    setRenameBookId(opts?.rename ? book.id : null);
    setOpenBookAt(opts?.at);
    setEditingBook(book);
    setShowEditor(true);
  };
  const openCopy = (copy: any) => {
    setCatalogRefreshKey((prev) => prev + 1);
    handleEditBook(copy, { rename: true });
  };
  openBookById.current = (id: string, at?: "seo") => {
    adminApi.getBook(id)
      .then((book: any) => { if (book) handleEditBook(book, { at }); else setBookLinkProblem(w("That book isn't on the website any more. It may have been deleted.")); })
      .catch(() => setBookLinkProblem(w("That book couldn't be opened just now. Try the link again in a minute, or find it on this Books page.")));
  };

  // Add product asks "What is it?" first (product types plan, change 3); the picked type shapes the new product's page.
  const handleAddBook = () => setPickingType(true);
  const startProduct = (start: Record<string, any> | null, review?: PhotoReview) => {
    setPickingType(false);
    setNewBookStart(start ? { prefill: start, onCreated: () => {}, review } : null);
    setEditingBook(null);
    setNewBookRound((n) => n + 1);
    setShowEditor(true);
  };

  // Round 3, change 8: "Continue where you left off" opens the new product that saved itself as a draft.
  const continueDraft = (id: string) => {
    setPickingType(false);
    adminApi.getBook(id)
      .then((book: any) => {
        if (!book || book.status !== "draft") forgetLastDraft(id);
        if (book) handleEditBook(book); else setBookLinkProblem(w("That draft isn't in your shop any more. It may have been deleted."));
      })
      .catch(() => setBookLinkProblem(w("That draft couldn't be opened just now. Try again in a minute, or find it on this Books page.")));
  };

  const appearance = adminTheme === "dark" ? "dark" : "light";
  // The old utility remaps (adminCompat.css) reach Studio's takeover only: every admin page wears the shared look on its own.
  const legacyProps = {
    className: `${adminTheme === "light" ? "admin-light" : ""} admin-reso`,
    "data-admin-theme": adminTheme === "light" ? "reso" : "dark",
  } as const;

  // Leaving a Settings page with unsaved edits asks first; leaving drops those edits.
  const leaveSettings = async (): Promise<boolean> => {
    if (!isSettingsPage || !anyDirty()) return true;
    const ok = await confirm({ title: "Leave without saving?", message: "This settings page has changes that haven't been saved. Leaving discards them.", confirmLabel: "Leave without saving" });
    if (ok && originalSettings) setSettings(JSON.parse(JSON.stringify(originalSettings)));
    return ok;
  };
  /** Resolves true when the page changed, false when the owner chose to stay on unsaved settings. */
  // Every alert, and the ones not hidden for now: the top bar's pill counts these and #alerts lists them.
  const headsUp = billHeadsUpAlert(platformPlan);
  const filesCost = storageCostAlert(platformPlan);
  const allAlerts = [...settingsAlerts(originalSettings), ...alerts, ...(headsUp ? [headsUp] : []), ...(filesCost ? [filesCost] : []), ...Object.values(reminderAlerts)];
  const shownAlerts = visibleAlerts(allAlerts, alertHides.hides);
  const goTo = async (id: string, customer?: string): Promise<boolean> => {
    // Nothing unsaved: switch at once (callers such as What's new set a Settings tab right after).
    if (isSettingsPage && anyDirty() && !(await leaveSettings())) return false;
    if (id === "overview" && activeTab === "overview") window.dispatchEvent(new Event(HOME_ASKED_EVENT));
    setActiveTab(id);
    setShowEditor(false);
    setSelectedOrder(null);
    setOpenCustomer(id === "customers" && customer ? customer.trim().toLowerCase() : null);
    if (id === "settings") setSettingsTab("general");
    setSidebarOpen(false);
    return true;
  };
  /** One customer's page, from an order, a message, the search or a trade account. Words that aren't an address search the list. */
  const showCustomer = (who: string) => { if (who.includes("@")) void goTo("customers", who); else { setSearchCustomerQuery(who); void goTo("customers"); } };
  /** A page the helper names, one order (`orders/<id>`), a product's page (`products/<id>`), or a settings or stockroom page. */
  const openFromHelper = (place: string) => {
    const hashIdx = place.indexOf("#");
    const rawPlace = hashIdx >= 0 ? place.slice(0, hashIdx) : place;
    const anchor = hashIdx >= 0 ? place.slice(hashIdx + 1) : "";
    const jump = (went: boolean) => { if (went && anchor) jumpWhenShown(anchor); };
    // An exact part of a page, its button for a new one, or a guide (helper/goTo.ts).
    const guided = GUIDES.find((g) => `guide/${g.id}` === rawPlace);
    if (guided) { if (fairMode) { rememberFair(false); setFairMode(false); } setGuide(guided); return; }
    const spot = rawPlace.startsWith("spot/") ? SPOTS[rawPlace.slice(5)] : undefined;
    if (spot || rawPlace.startsWith("add/")) {
      const page = spot ? spot.page : rawPlace.slice(4), point = pointAt(rawPlace);
      setGuide(null);
      if (page.startsWith("studio/")) { openFromHelper(page); return; }
      void openMenuPage(page).then((went) => {
        if (!went) return;
        if (spot?.opens) handOver(spot.opens, true);
        if (spot?.sub) openSubTab(spot.sub, page.replace(SETTINGS_ITEM_PREFIX, ""));
        if (spot?.anchor || anchor) jumpWhenShown(spot?.anchor || anchor);
        if (point) setGuide(point);
      });
      return;
    }
    const customer = /^customers\/(.+)$/.exec(rawPlace)?.[1];
    if (customer) { void goTo("customers", customer).then(jump); return; }
    const day = /^bookings\/(\d{4}-\d\d-\d\d)$/.exec(rawPlace)?.[1];
    if (day) { handOver("calendar", { day }); void goTo("bookings").then(jump); return; }
    // `catalog/<id>` and `books` were handed over before 25 December 2026, and a kept chat may still hold them.
    const product = /^(?:products|catalog)\/(.+)$/.exec(rawPlace)?.[1];
    if (product) { void goTo("catalog").then((went) => { if (went) openBookById.current(product); }); return; }
    const collection = /^collections\/(.+)$/.exec(rawPlace)?.[1];
    if (collection) { void goTo("collections").then((went) => { if (went) handOver("collection", { id: collection }); }); return; }
    // Studio's own parts (`studio/pages`: the pages and blog posts).
    const part = /^studio\/(style|text|menus|pages)$/.exec(rawPlace)?.[1];
    if (part) {
      void goTo("settings").then((went) => { if (went) { setStudioLocation({ leftTab: part as StudioLocation["leftTab"], key: Date.now() }); setSettingsTab("designer"); } });
      return;
    }
    if (rawPlace === "searchCheck/searched") { void goTo("searchCheck").then((went) => { if (went) { openSubTab("search-words", "searchCheck"); if (anchor) jumpWhenShown(anchor); } }); return; }
    if (rawPlace === "studio/helper") {
      void import("./helper/chat").then((chat) => { chat.askInStudio(); return goTo("settings"); }).then((went) => { if (went) { setStudioLocation({ helper: true, key: Date.now() }); setSettingsTab("designer"); } });
      return;
    }
    if (rawPlace.startsWith(SETTINGS_ITEM_PREFIX) || rawPlace.startsWith(STOCKROOM_ITEM_PREFIX)) { void openMenuPage(rawPlace).then(jump); return; }
    const order = /^orders\/(.+)$/.exec(rawPlace)?.[1];
    void goTo(order ? "orders" : rawPlace === "books" ? "catalog" : rawPlace).then((went) => { if (!went) return; if (order) setSelectedOrder({ id: order }); if (anchor) jumpWhenShown(anchor); });
  };
  /** Jumping out of the Shop Designer keeps the exact page and section for a one-click return bar. */
  const openAdminFromDesigner = (place: string, ret?: StudioReturn) => {
    setFromSetup(null);
    if (ret) setFromDesigner({ pageKey: "pending", location: ret.location, label: ret.label, bookId: /^products\/(.+)$/.exec(place)?.[1], collectionId: /^collections\/(.+)$/.exec(place)?.[1] });
    openFromHelper(place);
  };
  /** From an admin page or the top search: one setting in the designer, or its Find with the words filled in. */
  const openDesignerAt = async (location: StudioLocation) => {
    if (isSettingsPage && anyDirty() && !(await leaveSettings())) return;
    setStudioLocation({ ...location, key: Date.now() });
    setActiveTab("settings");
    setSettingsTab("designer");
    setShowEditor(false);
    setSelectedOrder(null);
    setSidebarOpen(false);
  };
  /** Exit goes back to the page the designer was opened from, else to Online store. */
  const leaveDesigner = () => {
    const back = beforeDesigner.current;
    setFromDesigner(null);
    if (!back) { setActiveTab("design"); setSettingsTab("general"); return; }
    setActiveTab(back.tab);
    setSettingsTab(back.settingsTab);
    setSubTabState({ page: subTabPage({ tab: back.tab, settingsTab: back.settingsTab }), id: back.subTab });
    setSelectedOrder(back.orderId ? { id: back.orderId } : null);
    if (back.bookId) openBookById.current(back.bookId);
    if (back.tab === "collections" && back.collectionId) handOver("collection", { id: back.collectionId });
  };
  const returnToDesigner = async () => {
    const target = fromDesigner;
    if (!target) return;
    if (isSettingsPage && anyDirty() && !(await leaveSettings())) return;
    setFromDesigner(null);
    // A collection renamed since it was opened has a new page address.
    const moved = target.collectionId && settings?.collections?.find((c: any) => c.id === target.collectionId)?.slug;
    setStudioLocation({ ...target.location, ...(moved ? { collectionSlug: moved } : {}), key: Date.now() });
    setActiveTab("settings");
    setSettingsTab("designer");
    setShowEditor(false);
    setSelectedOrder(null);
    setSidebarOpen(false);
  };
  // A menu page: a module id, or `settings/<page>` (riso/nav.ts).
  /** What the chat needs to answer how-to questions from the help articles. */
  const helperHelp = { combined: COMBINED, sells: sellsAnswer, kind: shopType, askUrl: askPersonPage(platformPlan), onOpen: (page: string) => { void openMenuPage(page); }, onGuide: (g: Guide) => setGuide(g), ...helperPages };
  /** False when the owner chose to stay with something unsaved. */
  const openMenuPage = (id: string): Promise<boolean> => (id.startsWith(SETTINGS_ITEM_PREFIX) ? openSettingsPage(id.slice(SETTINGS_ITEM_PREFIX.length))
    : id.startsWith(STOCKROOM_ITEM_PREFIX) ? openStockroomPage(id.slice(STOCKROOM_ITEM_PREFIX.length)) : goTo(id));
  // A stockroom page in the combined admin: the stockroom tab with that page as its sub tab (`#stockroom/<page>`).
  // The tab and its page are set together, so the address gets one Back step and the frame opens on that page.
  const openStockroomPage = async (page: string, bookId?: string): Promise<boolean> => {
    if (isSettingsPage && anyDirty() && !(await leaveSettings())) return false;
    setStockroomFocus(bookId ? { page: stockroomPage(page)?.id ?? DEFAULT_STOCKROOM_PAGE, bookId } : null);
    setSubTabState({ page: STOCKROOM_TAB, id: stockroomPage(page)?.id ?? DEFAULT_STOCKROOM_PAGE });
    setActiveTab(STOCKROOM_TAB);
    setShowEditor(false);
    setSelectedOrder(null);
    setSidebarOpen(false);
    return true;
  };
  openStockroomRef.current = (page, bookId) => { void openStockroomPage(page, bookId); };
  // The tour's stops open menu pages; a stop in fair mode's absence: fair mode ends first, so the rail shows both sides.
  // The plan strip stays off the pages that already say it: Settings › Plan & billing, and Home on a closing shop.
  const stripHidden = (activeTab === "settings" && (settingsTab === "billing" || settingsTab === "plan")) || (activeTab === "overview" && !!closingDay(platformPlan));
  const startTour = () => {
    if (fairMode) { rememberFair(false); setFairMode(false); }
    setGuide(null); setPageHelp(null); // a guide still running would sit over the welcome
    setWelcome("first");
  };
  const onStockroomPage = activeTab === STOCKROOM_TAB;
  const stockroomPageId = stockroomPage(onStockroomPage ? subTab : undefined)?.id ?? DEFAULT_STOCKROOM_PAGE;
  const NativeStockroomPage = onStockroomPage ? NATIVE_PAGES[stockroomPageId] : undefined;


  // Shipping/Payments can also be entered as top-level tabs by ShopSettings.
  const navActive = activeTab === "shipping" || activeTab === "payments" ? "settings"
    : activeTab === STOCKROOM_TAB ? STOCKROOM_ITEM_PREFIX + stockroomPageId : activeTab;
  // An old page id (e.g. Email sender's "communications" from older What's new shortcuts) highlights the page it opens.
  const navChild = activeTab === "shipping" || activeTab === "payments" ? activeTab : settingsPageOf(settingsTab);
  // A Settings page picked straight from the sidebar: leaves the book editor / an open order too.
  const openSettingsPage = async (child: string): Promise<boolean> => {
    if (!(isSettingsPage && child === navChild) && !(await leaveSettings())) return false;
    setActiveTab("settings");
    setSettingsTab(child);
    setShowEditor(false);
    setSelectedOrder(null);
    setSidebarOpen(false);
    return true;
  };

  const stockroomCopy = onStockroomPage ? stockroomPage(stockroomPageId) : undefined;
  const ownCopy = stockroomCopy || (COMBINED ? [...COMBINED_PAGES, ...COMBINED_RENAMED].find((p) => p.id === activeTab) : undefined);
  const pageCopy = ownCopy ? { title: ownCopy.label, description: ownCopy.description } : PAGE_COPY[activeTab] || PAGE_COPY.overview;
  const copy = { ...pageCopy, title: w(pageCopy.title), description: w(pageCopy.description) };
  const helpPageKey = pageHelpKey({ activeTab, settingsPage: settingsPageOf(settingsTab), stockroomPage: stockroomPageId });
  const helpForPage = pageHelpFor(helpPageKey,
    { books: hasPublisherTools(sellsAnswer), w });
  const childLabel = NAV.find((n) => n.id === "settings")?.children?.find((c) => c.id === navChild)?.label;
  const helpTitle = isSettingsPage && childLabel ? w(childLabel) : copy.title;
  const stockroomGroup = onStockroomPage
    ? ADMIN_MENU.find((m) => m.pages.includes(STOCKROOM_ITEM_PREFIX + stockroomPageId))
    : undefined;
  const stockroomFirstPage = stockroomGroup?.pages[0]?.startsWith(STOCKROOM_ITEM_PREFIX)
    ? stockroomGroup.pages[0].slice(STOCKROOM_ITEM_PREFIX.length)
    : undefined;
  const websiteGroup = !isSettingsPage && !onStockroomPage
    ? ADMIN_MENU.find((m) => m.pages.includes(activeTab) && m.pages.length > 1)
    : undefined;
  const backToSetup = fromSetup && fromSetup !== "pending" ? <BackLink label="Back to setup" onClick={() => { setFromSetup(null); void goTo("overview"); }} /> : null;
  const backToDesigner = fromDesigner && fromDesigner.pageKey !== "pending"
    ? <BackLink label={`Back to designer · ${fromDesigner.label}`} onClick={() => { void returnToDesigner(); }} />
    : null;
  // A product opened from its page in the designer closes back to the designer, after asking about unsaved changes.
  const bookFromDesigner = !!backToDesigner && !!editingId && fromDesigner?.bookId === editingId;
  // The stockroom pages Settings holds (Backups, Sales spreadsheet) say so in their path.
  const inSettings = stockroomGroup?.pages[0] === SETTINGS_ITEM_PREFIX + "general";
  const trail = buildAdminTrail({
    activeTab,
    pageTitle: copy.title,
    selectedOrder: Boolean(selectedOrder),
    isSettingsPage: isSettingsPage || inSettings,
    settingsChildLabel: inSettings ? copy.title : childLabel ? w(childLabel) : undefined,
    onStockroomPage,
    stockroomGroupLabel: stockroomGroup ? w(stockroomGroup.label) : undefined,
    stockroomGroupFirstPage: stockroomFirstPage,
    websiteGroupLabel: websiteGroup ? w(websiteGroup.label) : undefined,
    websiteGroupFirstPage: websiteGroup?.pages[0],
    goToOverview: () => void goTo("overview"),
    clearSelectedOrder: () => setSelectedOrder(null),
    openSettingsHome: () => void openSettingsPage("general"),
    openStockroomHome: () => void openStockroomPage("dashboard"),
    openStockroomPage: (p) => void openStockroomPage(p),
    openWebsitePage: (p) => openMenuPage(p),
  });
  // General › Store status writes maintenance.enabled; maintenanceMode is an older key kept as a fallback.
  const maintenanceOn = !!(originalSettings?.maintenance?.enabled || settings?.maintenanceMode);
  const initial = (user.displayName?.[0] || user.email?.[0] || "A").toUpperCase();

  const avatar = (
    <span className="rp-avatar" aria-hidden="true">
      {user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : initial}
    </span>
  );

  // The administrator's own actions: the avatar menu in the top bar, and the account row at the foot of the phone drawer.
  const accountActions = [
    ...(storesPage(platformPlan) ? [{ key: "stores", label: "Switch store", icon: <Store size={16} aria-hidden />, run: () => { window.location.href = storesPage(platformPlan)!; } }] : []),
    { key: "logs", label: "Activity logs", icon: <History size={16} aria-hidden />, run: () => setShowLogs(true) },
    { key: "site", label: "View site", icon: <Globe size={16} aria-hidden />, run: openSite },
    { key: "tour", label: "Take the tour", icon: <Compass size={16} aria-hidden />, run: () => startTour() },
    { key: "help", label: "Help", icon: <HelpCircle size={16} aria-hidden />, run: () => { void goTo("help"); } },
    { key: "theme", label: adminTheme === "light" ? "Night look" : "Day look", icon: adminTheme === "light" ? <Moon size={16} aria-hidden /> : <Sun size={16} aria-hidden />, run: toggleTheme },
    { key: "logout", label: loggingOut ? "Logging out…" : "Log out", icon: <LogOut size={16} aria-hidden />, run: handleLogout, tone: "danger" as const, busy: loggingOut },
  ];
  const accountMenuItems = (close: () => void) => (newMenus ? inNewOrder(accountActions) : accountActions).map((a) => (
    <button key={a.key} role="menuitem" data-tone={a.tone} className="rp-menu-item" disabled={a.busy} aria-busy={a.busy || undefined} data-apart={newMenus && (a.key === "tour" || a.key === "logout") || undefined}
      onClick={() => { if (a.key !== "logout") close(); a.run(); }}>
      {a.icon} {a.label}
    </button>
  ));
  const userName = user.displayName || user.email;

  // Search that does things (simpler admin, change 10).
  // Each job goes through goTo or openStockroomPage, which ask about unsaved settings, and hands over only once it went.
  const runSearchJob = (job: SearchJob, order?: any) => {
    if (job.kind === "newProduct") handleAddBook();
    else if (job.kind === "newDiscount") { try { sessionStorage.setItem(NEW_DISCOUNT_KEY, "1"); } catch { /* opens the list instead */ } void goTo("discounts"); }
    else if (job.kind === "newCollection") { void goTo("collections").then((went) => { if (went) handOver("newCollection", true); }); }
    else if (job.kind === "newOrder") { void goTo("orders").then((went) => { if (went) handOver("newOrder", true); }); }
    else if (job.kind === "newInvoice" && COMBINED) { void openStockroomPage("invoices").then((went) => { if (went) handOver("invoice", true); }); }
    else if (job.kind === "fairMode" && COMBINED) { setFairMode(true); rememberFair(true); void openStockroomPage("pos"); }
    else if (job.kind === "recordSale" && COMBINED) { void openStockroomPage("manual"); }
    else if (job.kind === "logExpense" && COMBINED) { void openStockroomPage("expenses").then((went) => { if (went) handOver("expense", null); }); }
    else if (job.kind === "countStock") { void goTo("inventory"); }
    else if (job.kind === "openHelp") { void goTo("help"); }
    else if (job.kind === "order" && order) { void goTo("orders").then((went) => { if (went) setSelectedOrder({ id: order.id }); }); }
    else if (job.kind === "waysToSell") { void goTo("settings").then((went) => { if (went) jumpWhenShown("gs-ways"); }); }
  };

  const accountHref = storesPage(platformPlan);
  const places = searchPlaces(helperPages.pages, { combined: COMBINED, services: menuKind === "services", hidden: features.hidden, w,
    off: helperPages.off.filter((id) => (WAYS.includes(id) ? (waysAllowed as string[]).includes(id) : id !== "ads" || adsOn)) });
  const destinations = [
    ...places
      .map((p) => ({ id: `${p.place}-${p.label}`, label: p.label, where: p.where, keywords: p.keywords, run: () => openFromHelper(p.place) })),
    ...(accountHref ? [{ id: "account", label: "Switch shop or manage your account", where: "Account", keywords: ["account", "switch shop", "your shops", "stores", "profile"], run: () => { window.location.href = accountHref; } }] : []),
  ];

  // The same places by menu item, for the search box before anything is typed. Home shows only where it holds more (Analytics).
  const browse: BrowseGroup[] = [
    ...sidebarItems(nav, menuWithout(ADMIN_MENU, hiddenPages)).filter((n) => n.id !== "overview" || (n.children?.length ?? 0) > 1).map((n) => ({
      id: n.id, label: w(n.label), icon: productsIcon(n.icon, w(n.label)), tone: pageLook(n.id).tone,
      pages: (itemSections(ADMIN_MENU, n.id, n.children || [n])?.flatMap((g) => g.pages) ?? n.children ?? [n]).map((c) => ({ id: c.id, label: w(c.label), run: () => openFromHelper(c.id) })),
    })),
  ];
  const switchedOff = destinations.filter((d) => d.where === "Switched off");
  if (switchedOff.length) browse.push({ id: "off", label: "Switched off", icon: ToggleLeft, pages: switchedOff });

  // Pages fully built from Riso components render outside the legacy compatibility layer.
  // Alerts are among Home's jobs; #alerts still opens them on their own.
  const alertWays: AlertWays = {
    onOpenNotifications: () => { setActiveTab("settings"); setSettingsTab("notifications"); setShowEditor(false); setSelectedOrder(null); },
    onOpenOrder: (id) => { setActiveTab("orders"); setShowEditor(false); setSelectedOrder({ id }); },
    onOpenOrders: () => { setActiveTab("orders"); setShowEditor(false); setSelectedOrder(null); },
    onOpenWebhook: () => { setActiveTab("settings"); setSettingsTab("payments"); setShowEditor(false); setSelectedOrder(null); },
    onOpenGeneral: () => { setActiveTab("settings"); setSettingsTab("general"); setShowEditor(false); setSelectedOrder(null); },
    onOpenBackups: COMBINED ? () => void openStockroomPage("backups") : undefined,
    onOpenInvoices: () => void openStockroomPage("invoices"),
    onOpenBills: () => void openStockroomPage("bills"),
    onOpenRoute: (r: AlertRoute) => {
      setActiveTab(r.tab);
      if (r.settingsTab) setSettingsTab(r.settingsTab);
      openSubTab(r.subTab, subTabPage(r));
      setShowEditor(false);
      setSelectedOrder(null);
    },
    onRetry: () => refreshAlertsRef.current(),
  };
  const openPageId = navActive === "settings" ? SETTINGS_ITEM_PREFIX + navChild : navActive;
  const content = (() => {
    // A switched-off way to sell says where to switch it on and takes you there (calmer admin, every state designed).
    const waysButton = <PrimaryButton onClick={() => { setActiveTab("settings"); setSettingsTab("general"); setShowEditor(false); setSelectedOrder(null); jumpWhenShown("gs-ways"); }}>Open Ways to sell</PrimaryButton>;
    const extrasButton = <PrimaryButton onClick={() => { setActiveTab("settings"); setSettingsTab("general"); setShowEditor(false); setSelectedOrder(null); jumpWhenShown("gs-extras"); }}>Open Extra features</PrimaryButton>;
    // Opened from a link or a bookmark while the control room has it off.
    const awayPage = <EmptyState title="This page is away for now" description="Colophon has switched it off. Everything you made with it is safe, and comes back with it." action={<PrimaryButton onClick={() => { void goTo("overview"); }}>Back to Home</PrimaryButton>} />;
    if (features.hidden.has(openPageId)) return awayPage;
    // Starting an ad is asking for the feature: it switches Ads on, so the server takes the ad and the page stays in the menu.
    const wantAds = () => { if (!extrasShown.includes("ads")) adminApi.setExtraFeature("ads", true).catch(() => toast.error("Ads couldn't be switched on. Check your connection and try again.")); };
    const adsClosed = features.off.includes("ads");
    switch (activeTab) {
      case "overview":
        return <HomePage setActiveTab={(tab: string) => { if (tab === "general" || tab === "notifications" || tab === "taxes" || tab === "designer" || tab === "security" || tab === "data") { setSettingsTab(tab); setActiveTab("settings"); } else setActiveTab(tab); }} ownerName={user.displayName || ""} services={menuKind === "services"} bookingsFirst={menuKind === "services" || (menuKind === "both" && leadSide === "services")} tourWaiting={welcome !== null || !tourSeen()} alerts={alertInputs.current || alerts.length ? shownAlerts : null} alertWays={alertWays} onHideAlert={alertHides.dismiss} plan={supportVisit ? null : platformPlan} onSetWall={(on: boolean) => toggleUnderConstruction(on, { checked: true, asked: !on })} />;
      case "helper": return <HelperPage help={helperHelp} onOpenDraft={(card) => startProduct(card.prefill, card.review)} onOpenTab={openFromHelper} />;
      case "analytics":
        return <AnalyticsPage simple={features.off.includes("insights")} subTab={subTab} onSubTabChange={openSubTab} reportsOff={reportsOn ? undefined : features.off.includes("reports") ? awayPage : <EmptyState title="Reports and notes is switched off" description="Switch it on to build your own reports and note what happened on a day." action={extrasButton} />} setActiveTab={(tab: string) => { if (tab === "google" || tab === "general") { setSettingsTab(tab); setActiveTab("settings"); } else setActiveTab(tab); }} />;
      case "catalog": return <BookCatalog onEdit={handleEditBook} onAdd={handleAddBook} refreshTrigger={catalogRefreshKey} />;
      case "customers": return <Customers initialQuery={searchCustomerQuery} withAccount={customersWithAccount} openKey={openCustomer} onOpen={setOpenCustomer} shopName={shopNameFromSettings(settings)}
        onOpenOrder={(id) => { setActiveTab("orders"); setShowEditor(false); setSelectedOrder({ id }); }} />;
      case "inventory": return <Inventory onEditBook={handleEditBook} />;
      case "discounts": return <Discounts />;
      case "help": return <HelpPage combined={COMBINED} sells={sellsAnswer} kind={shopType} askUrl={askPersonPage(platformPlan)}
        fromPage={helpFrom.current?.page} fromLabel={helpFrom.current?.label}
        onGuide={setGuide} doneGuides={doneGuides} startAt={helpAnswer} onOpen={(page) => openMenuPage(page)}
        onAskHelper={helperOn ? (words) => { void import("./helper/chat").then((chat) => chat.askInChat(words)); } : undefined}
        onSetupGuide={() => { void adminApi.showSetupGuideAgain().then(() => goTo("overview"), () => toast.error("The setup guide couldn't be brought back. Check your connection and try again.")); }} />;
      case "alerts": return <AlertsPage alerts={shownAlerts} hidden={allAlerts.filter((a) => !shownAlerts.includes(a)).map((alert) => ({ alert, until: hiddenUntil(alertHides.hides, alert) }))} onDismiss={alertHides.dismiss} onShow={alertHides.show} ways={alertWays}
          facts={{ orders: peekOrders(), emails: alertInputs.current?.emailLog, low: alertInputs.current?.low, failed: alertInputs.current?.failedParts }} services={menuKind === "services"} checkedAt={checkedAt} checking={checking} onCheck={() => refreshAlertsRef.current()}
          onOpenProduct={(id) => openBookById.current(id)} onEmails={() => alertWays.onOpenRoute?.({ tab: "settings", settingsTab: "notifications" })} />;
      case "giftCards": return <GiftCards openId={openGiftCard} onOpened={() => setOpenGiftCard(null)} />;
      case "bookings": return bookingsOn ? <Bookings shopName={shopNameFromSettings(settings)} settings={settings} /> : <EmptyState title="Bookings aren't on for your shop" description="Still in beta. Ask us from Help if you'd like to try them." />;
      case "takePayment": return bookingsOn ? <TakePayment /> : <EmptyState title="Bookings aren't on for your shop" description="Still in beta. Ask us from Help if you'd like to try them." />;
      case "events": return eventsOn ? <Events settings={settings} /> : <EmptyState title="Events aren't on for your shop" description="Still in beta. Switch them on in Ways to sell, in your shop's settings." action={waysButton} />;
      case "giving": return givingOn ? <Giving settings={settings} /> : <EmptyState title="Donations & tips aren't on for your shop" description="Still in beta. Switch them on in Ways to sell, in your shop's settings." action={waysButton} />;
      case "memberships": return membershipsOn ? <Members settings={settings} /> : <EmptyState title="Memberships aren't on for your shop" description="Still in beta. Switch them on in Ways to sell, in your shop's settings." action={waysButton} />;
      case "rentals": return rentalsOn ? <Rentals settings={settings} /> : <EmptyState title="Rentals aren't on for your shop" description="Still in beta. Switch them on in Ways to sell, in your shop's settings." action={waysButton} />;
      case "classes": return classesOn ? <Classes settings={settings} /> : <EmptyState title="Classes aren't on for your shop" description="Still in beta. Switch them on in Ways to sell, in your shop's settings." action={waysButton} />;
      case "ads": return !adsShown && subTab !== "ads-new" ? <EmptyState title="Ads is switched off" description="Switch it on to advertise your products from here." action={extrasButton} /> : <Ads closed={adsClosed} making={subTab === "ads-new" && !adsClosed} onMaking={(on) => { if (on) wantAds(); openSubTab(on ? "ads-new" : "ads"); }} shopName={shopNameFromSettings(settings)} settings={settings} onChannels={(id) => { void goTo("channels"); openSubTab(id, "channels"); }} />;
      case "channels": return <SalesChannels place={subTab} onPlace={openSubTab} onMakeAd={adsClosed ? undefined : (id) => {
        wantAds();
        leaveSeed(id ? { place: id } : null); void goTo("ads"); openSubTab("ads-new", "ads"); }} settings={settings} onSettingsChange={(patch) => setSettings((prev: any) => prev && ({ ...prev, ...patch }))} onOpenBook={(id) => openBookById.current(id)} onOpen={(page) => { if (page === "socialPosts" || page === "channels") goTo(page); else { setActiveTab("settings"); setSettingsTab(page); } }} />;
      case "newsletter": return <Newsletter shopName={shopNameFromSettings(settings)} settings={settings} subTab={subTab} onSubTabChange={openSubTab}
        onOpenStudio={(at) => { setStudioLocation({ ...at, key: Date.now() }); setActiveTab("settings"); setSettingsTab("designer"); }} />;
      case "bringBack": return settings ? <BringBack settings={settings} /> : <LoadingState label="Loading…" />;
      case "trade": return !tradeOn ? <EmptyState title="Trade accounts is switched off" description="Switch it on to sell to other shops at trade prices." action={extrasButton} /> : <TradeAccounts onOpenCustomer={showCustomer} />;
      case "shopCard": return !features.on.includes("shopcard") ? <EmptyState title="The shop card isn't on for your shop" description="It is being tried in a few shops first." /> : settings ? <ShopCardPage settings={settings} has={{ points: pointsOn, visit: bookingsOn, plan: membershipsOn }} onSaved={(patch) => setSettings((prev: any) => prev && ({ ...prev, ...patch }))} /> : <LoadingState label="Loading…" />;
      case "points": return !pointsOn ? <EmptyState title="Points is switched off" description="Switch it on to give customers points when they buy." action={extrasButton} /> : <PointsPage settings={settings} bookings={bookingsOn} onOpenCustomer={showCustomer} />;
      case "languages": return !languagesOn ? <EmptyState title="More languages is switched off" description="Switch it on to let people read your shop in Spanish, French or German." action={extrasButton} /> : settings ? <LanguagesPage settings={settings} onSaved={(patch) => setSettings((prev: any) => prev && ({ ...prev, ...patch }))} /> : <LoadingState label="Loading…" />;
      case "countries": return !countriesOn ? <EmptyState title="Prices by country is switched off" description="Switch it on to set what people pay in US dollars, euros or pounds." action={extrasButton} /> : settings ? <CountriesPage settings={settings} onSaved={(patch) => setSettings((prev: any) => prev && ({ ...prev, ...patch }))} /> : <LoadingState label="Loading…" />;
      // One tab in the menu for both: which of the two is a row of its own under the title.
      case "linkPage": case "campaignLinks": return !settings ? <LoadingState label="Loading…" /> : <>
        {bothLinks && <div className="lp-tabs"><Tabs variant="page" label="Links" idPrefix="links-" tabs={[{ id: "linkPage", label: "Link page" }, { id: "campaignLinks", label: "Campaign links" }]} value={activeTab as "linkPage" | "campaignLinks"} onChange={(page) => { void goTo(page); }} /></div>}
        {activeTab === "linkPage" ? <LinkPageEditor settings={settings} onSaved={(linkPage) => setSettings((prev: any) => prev && ({ ...prev, linkPage }))} onOpen={(page) => { if (page === "social") { setActiveTab("settings"); setSettingsTab("general"); } else void goTo(page); }} /> : <CampaignLinks settings={settings} />}
      </>;
      case "tellFriend": return settings ? <TellFriend settings={settings} onSaved={(patch) => setSettings((prev: any) => prev && ({ ...prev, ...patch }))} /> : <LoadingState label="Loading…" />;
      case "searchCheck": return settings ? <SearchPage classic={features.off.includes("onesearch")} find={!features.off.includes("searchfind")} sales={!features.off.includes("searchsales")} table={!features.off.includes("searchtable")} settings={settings} subTab={subTab} onSubTabChange={openSubTab} onOpenBook={(id, at) => openBookById.current(id, at)}
        onConnectGoogle={() => { setActiveTab("settings"); setSettingsTab("google"); }} onOpenServices={() => goTo("bookings")} onOpenCollections={() => goTo("collections")} onOpenEvents={() => goTo("events")}
        onOpenStudio={(at) => { setStudioLocation(at ? { ...at, key: Date.now() } : null); setActiveTab("settings"); setSettingsTab("designer"); }}
        onOpenSettings={() => { setActiveTab("settings"); setSettingsTab("general"); }}
        onSettingsChange={(patch) => setSettings((prev: any) => prev && ({ ...prev, ...patch }))} /> : <LoadingState label="Loading…" />;
      case "socialPosts": return <SocialPosts onOpen={(page) => goTo(page)} startWithBook={postBook} onStarted={() => setPostBook(null)} />;
      case "design": return settings ? <DesignHome settings={settings} onViewSite={openSite} blogOff={features.off.includes("blog")}
        onOpenStudio={(at) => { setStudioLocation(at ? { ...at, key: Date.now() } : null); setActiveTab("settings"); setSettingsTab("designer"); }} /> : <LoadingState label="Loading…" />;
      case "reviews": return <ReviewsModeration onOpenPost={(p) => { void openDesignerAt(pageInDesigner(p)); }} />;
      case "collections": return <Collections onOpened={setOpenCollection}
        back={backToDesigner && fromDesigner?.collectionId ? { id: fromDesigner.collectionId, label: `Back to designer · ${fromDesigner.label}`, onClick: () => { void returnToDesigner(); } } : null} />;
      case "filters": return <Filters onOpenProducts={() => void goTo("catalog")} />;
      case "launches": return settings ? <Launches settings={settings} /> : <LoadingState label="Loading…" />;
      case "repeats": return !repeatsOn ? <EmptyState title="Repeat deliveries is switched off" description="Switch it on to let customers get the same thing again by itself." action={extrasButton} /> : <RepeatDeliveries onOpenOrder={(id) => { setActiveTab("orders"); setShowEditor(false); setSelectedOrder({ id }); }} onOpenOrders={() => goTo("orders")} onOpenProducts={() => goTo("catalog")} />;
      case "messages": return <Messages onOpenOrder={(id) => { setActiveTab("orders"); setShowEditor(false); setSelectedOrder({ id }); }} />;
      // Every stockroom page is drawn by the admin itself (stockroom/nativePages.ts).
      case STOCKROOM_TAB:
        return NativeStockroomPage ? (
          <NativeStockroomPage
            onOpen={(page, opts) => { setStockroomFocus(opts?.bookId ? { page, bookId: opts.bookId } : null); openSubTab(page, STOCKROOM_TAB); }}
            isPage={(id) => !!stockroomPage(id)}
            bookId={stockroomFocus?.page === stockroomPageId ? stockroomFocus.bookId : undefined} />
        ) : null;
      case REORDER_TAB: return COMBINED ? <ReorderList /> : null;
      case SALES_TAB: return COMBINED ? <AllSales onOpenOrder={(id) => { setActiveTab("orders"); setShowEditor(false); setSelectedOrder({ id }); }} /> : null;
      case "orders":
        // Inbox-style desk: list + the full order page (all Stripe sync/refund/label actions) side by side.
        return <OrdersDesk selectedId={selectedOrder?.id || null} onSelect={(id) => setSelectedOrder(id ? { id } : null)} />;
      default:
        return (
          <ShopSettings
            activeTab={activeTab === "settings" ? settingsTab : activeTab}
            setActiveTab={activeTab === "settings" ? setSettingsTab : (tab: string) => {
              if (tab === "shipping" || tab === "payments") {
                setActiveTab(tab);
              } else {
                setActiveTab("settings");
                setSettingsTab(tab);
              }
            }}
            subTab={subTab}
            onSubTabChange={openSubTab}
            settings={settings}
            setSettings={setSettings}
            originalSettings={originalSettings}
            setOriginalSettings={setOriginalSettings}
            settingsLoading={settingsLoading}
            onRetrySettings={() => { setSettingsLoading(true); void loadSettings(); }}
            saveSection={saveSection}
            onUnderConstruction={toggleUnderConstruction}
            monthlySearch={!["searchcheck", "onesearch", "searchtable"].some((id) => features.off.includes(id as never))}
            onOpenOrders={() => goTo("orders")}
            onOpenExtra={(page: string) => { void goTo(page === "reports" ? "analytics" : page).then((ok) => { if (ok && page === "reports") openSubTab("an-reports", "analytics"); }); }}
          />
        );
    }
  })();

  // The Overview draws its own masthead and shows the alerts under it (PageAlertsSlot); every other page gets them under its PageHeader.
  const ownMasthead = activeTab === "overview" && !selectedOrder;
  const pageAlerts = features.paused.has(openPageId) && !showEditor ? <div className="rp-paused-note"><NotesLine notes={[openPageId === "ads" ? "New ads are paused by Colophon. The ones you have keep going until you end them." : "New sales here are paused by Colophon. What you already sold carries on as before."]} /></div> : null;

  // Which side of the combined admin the page is on (Website or Stockroom, Julian 10 Nov 2026); Home is the website's.
  const currentSide = sideOf(navActive === "settings" ? SETTINGS_ITEM_PREFIX + navChild : navActive, menuKind, leadSide);
  // The rail's items (top level only) and the pills for the pages of the item you are on (redesign, 11 Nov 2026).
  const setFair = (on: boolean) => {
    rememberFair(on); setFairMode(on);
    void openMenuPage(on ? menuWithout(FAIR_MENU, hiddenPages)[0].pages[0] : sideMenu("stockroom", menuKind)[0].pages[0]);
  };
  const railMenu = menuWithout(COMBINED ? (fairMode ? FAIR_MENU : sideMenu(currentSide, menuKind, leadSide)) : ADMIN_MENU, hiddenPages);
  const railItems = sidebarItems(nav, railMenu).map((n) => {
    // Orders counts open cancel/return requests too (they sit in Needs attention).
    // Privacy requests are handled in Settings › General.
    const badgeFor = (id: string) => id === "orders" ? ordersBadge : id === "reviews" ? otherBadges.pendingReviews
      : id === "messages" ? otherBadges.unreadMessages : id === SETTINGS_ITEM_PREFIX + "general" ? otherBadges.openPrivacyRequests : undefined;
    // Five menu items (plan 1.27): an item shows the sum of its pages' counts, each page its own.
    const pages = n.children ? n.children.filter((c) => c.id !== "campaignLinks" || !bothLinks).map((c) => ({ ...c, badge: badgeFor(c.id) || 0 })) : undefined;
    const badge = pages ? pages.reduce((sum, c) => sum + c.badge, 0) : badgeFor(n.id);
    return { ...n, icon: productsIcon(n.icon, w(n.label)), tone: pageLook(n.id).tone, label: w(n.label), ...(pages ? { children: pages } : {}), ...(badge === undefined ? {} : { badge: badge || 0 }) };
  });
  // Campaign links shares the Links tab with the link page.
  const tabPageId = openPageId === "campaignLinks" && bothLinks ? "linkPage" : openPageId;
  const activePageId = openPageId;
  // A page hidden from this shop's menu that still opens from a link (Settings › Google or Apps on a shop not run by
  // Colophon) belongs to its item all the same, so the settings column stays beside it (calmer admin plan).
  const activeItemId = menuItemFor(activePageId, COMBINED && fairMode && FAIR_MENU.some((g) => g.pages.includes(activePageId)) ? FAIR_MENU
    : hiddenPages.has(activePageId) ? ADMIN_MENU : menuWithout(ADMIN_MENU, hiddenPages));
  const activeItem = railItems.find((n) => n.id === activeItemId);
  const sections = activeItem?.children ? itemSections(railMenu, activeItemId, activeItem.children) : null;
  // Shipping keeps the settings column beside it like every other settings page (30 December 2026), with its own tab row.
  // Narrow screens leave it out there (data-own-tabs): a second sliding row above Shipping's tabs broke the page budget.
  const settingsColumn = !showEditor && !selectedOrder && !!sections && (activeItem?.children?.length ?? 0) > 1;
  // A page's own counts (Bookkeeping's tabs: bank lines, costs to check, receipts missing), on its other tabs.
  const pageTabs = !showEditor && activeItem?.children && activeItem.children.length > 1 ? (
    <PageTabs label={`${activeItem.label} pages`} column={!!sections} current={tabPageId} onPick={(page) => { void openMenuPage(page); }}
      // The open page's own tab carries no count: the page's tiles show it (calmer admin, never the same number twice).
      groups={(sections ?? rowGroups(railMenu, activeItemId, activeItem.children) ?? [{ pages: activeItem.children }]).map((g) => ({ ...g, pages: g.pages.map((p) => (p.id !== activePageId ? { ...p, ...pageLook(p.id, p.label), badge: p.badge || pageCounts[p.id] || 0 } : {
        ...p, ...pageLook(p.id, p.label), badge: 0,
      })) }))}
      searchable={activeItemId === SETTINGS_ITEM_PREFIX + "general" ? { placeholder: "Find a setting…", match: matchesSettingsQuery } : undefined} />
  ) : null;
  return (
    <NewMenus.Provider value={newMenus}>
    <ShopWordsContext.Provider value={w}>
    <ShopSellsContext.Provider value={sellsAnswer}>
    <ToastProvider>
      {!showEditor && !(activeTab === "settings" && settingsTab === "designer") && (
        <AdminShortcuts pages={railMenu.flatMap(group => group.pages)} onNavigate={openMenuPage} appearance={appearance} />
      )}
      <Dialog open={!!bookLinkProblem} onClose={() => setBookLinkProblem(null)} title={w("Couldn't open that book")} appearance={appearance}
        footer={<SecondaryButton data-autofocus onClick={() => setBookLinkProblem(null)}>Close</SecondaryButton>}>
        <p style={{ margin: 0 }}>{bookLinkProblem}</p>
      </Dialog>
      {pickingType && <Suspense fallback={null}>
        <AddProductPicker sells={sellsAnswer} appearance={appearance} title={w("Add a book")}
          onClose={() => setPickingType(false)} onStart={startProduct} onContinue={continueDraft} />
      </Suspense>}
      <AppShell
        appearance={appearance}
        screen={{ page: activePageId, inner: showEditor ? `editor|${editingBook?.id || "new"}` : selectedOrder ? `order|${selectedOrder.id}` : headOverride?.back ? "sub" : undefined }}
        // A stockroom page (the Fair till above all) says it's offline in its own words and keeps selling; the admin's
        // card would cover the till's buttons on a phone and repeat it.
        overlay={<SyncChip state={online || onStockroomPage ? null : "offline"} />}
        sidebar={
          <Sidebar
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            items={railItems}
            flat
            activeId={showEditor ? null : activeItemId}
            activeChildId={tabPageId}
            onSelect={openMenuPage}
            onSelectChild={(_item, page) => openMenuPage(page)}
            top={COMBINED && fairMode ? <FairCard /> : COMBINED ? <SideSwitch side={currentSide} stockroomCount={stockroomTodos.items?.length || 0} stockroomLabel={menuKind === "services" ? "Money" : undefined} onPick={(side) => { setSidebarOpen(false); void openMenuPage(sideMenu(side, menuKind, leadSide)[0].pages[0]); }} />
              : hasStockroom() ? <AppSwitcher onSwitch={() => setSidebarOpen(false)} /> : undefined}
            brand={storesPage(platformPlan) ? (
              <StoreSwitcher name={shopNameFromSettings(settings)} tag={platformPlan?.state === "trial" ? "Free trial" : null}
                storesUrl={storesPage(platformPlan)!} addUrl={addStorePage(platformPlan)}
                onOverview={() => { setSidebarOpen(false); void goTo("overview"); }} />
            ) : (
              <a className="rp-brand-link" href="#overview" aria-label={COMBINED ? "Admin: go to Home" : "Website admin: go to Home"}
                onClick={(e) => { e.preventDefault(); setSidebarOpen(false); void goTo("overview"); }}>
                <span className="rp-brand-tile" aria-hidden="true">{(shopNameFromSettings(settings) || "S").trim().charAt(0).toUpperCase()}</span>
                <span className="rp-brand-text">
                  <span className="rp-wordmark">{brandWords.first}{brandWords.rest ? <em> {brandWords.rest}</em> : null}</span>
                  <span className="rp-wordmark-sub">{COMBINED ? "Colophon" : "Website admin"}</span>
                </span>
              </a>
            )}
            footer={
              <>
              <DrawerAccount avatar={avatar} name={userName} role={isShopOwner(user.email) ? "Owner" : "Team"} email={user.email} onViewSite={openSite}
                menuItems={(close) => accountMenuItems(() => { close(); setSidebarOpen(false); })} />
              </>
            }
          />
        }
        topbar={
          <Topbar>
            <IconButton label="Open navigation" className="rp-menu-only" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)}>
              <Menu size={20} aria-hidden />
            </IconButton>
            {/* Phones: the wordmark sits in the top bar (the rail is a drawer there). */}
            {COMBINED && fairMode && <span className="rp-fair-pill">Fair mode · offline-ready</span>}
            <a className="rp-topbar-wordmark" href="#overview" onClick={(e) => { e.preventDefault(); void goTo("overview"); }}>{shopNameFromSettings(settings)}</a>
            <GlobalSearch destinations={destinations} browse={browse} onOpenBook={handleEditBook} onJob={runSearchJob} jobsNeed={{ stockroom: COMBINED, orderForm: !features.off.includes("paylinks") }} onDesigner={(find) => { void openDesignerAt({ find }); }} waysOffered={waysOffered} shortcut={!showEditor && !(activeTab === "settings" && settingsTab === "designer")}
              appBooks={appSearch.books} appConnected={appSearch.connected} request={searchRequest}
              onOpenOrder={(id) => { setActiveTab("orders"); setShowEditor(false); setSelectedOrder({ id }); }}
              onOpenCustomer={showCustomer} collections={settings?.collections} blogOff={features.off.includes("blog")}
              onOpenPage={(p) => { void openDesignerAt(pageInDesigner(p)); }} onOpenCollection={(id) => openFromHelper(`collections/${id}`)} />
            <div className="rp-topbar-actions">
              {/* Sidebar redesign, option B (3 Dec 2026): fair mode, What's new and Help sit here; phones reach them from More. */}
              {COMBINED && menuKind !== "services" && !tillOff && (
                <button type="button" className="rp-topbar-fair" aria-pressed={fairMode} onClick={() => setFair(!fairMode)}>
                  {fairMode ? "End fair mode" : "Fair mode"}
                </button>
              )}
              <WhatsNew appearance={appearance} open={newsOpen} onOpenChange={setNewsOpen} onHistoryOpen={() => setSidebarOpen(false)}
                alerts={shownAlerts} onOpenAlerts={() => { void goTo("alerts"); }} onAlert={(a) => runAlert(a, alertWays)} onHide={alertHides.dismiss}
                hiddenCount={allAlerts.length - shownAlerts.length} onShowHidden={alertHides.showAll} checkedAt={checkedAt} checking={checking} onCheck={() => refreshAlertsRef.current()}
                onNavigate={async (link) => { if (link.studio) { window.location.hash = link.studio; return; } if (link.tab.startsWith(STOCKROOM_ITEM_PREFIX)) { openMenuPage(link.tab); return; } if (!(await goTo(link.tab))) return; if (link.settingsTab) setSettingsTab(link.settingsTab); }} />
              <button type="button" className="rp-topbar-tool rp-topbar-help" data-tour="help" aria-label="Help" title="Help with this page"
                aria-current={activeTab === "help" ? "page" : undefined} onClick={() => { if (helpForPage && activeTab !== "help" && !headOverride && !selectedOrder) setPageHelp({ mode: "panel" }); else void goTo("help"); }}>
                <HelpCircle size={18} aria-hidden />
              </button>
              {COMBINED && currentSide === "stockroom" && !fairMode && (
                <button type="button" className="rp-topbar-tool" aria-label="Settings" title="Settings"
                  aria-current={activeTab === "settings" ? "page" : undefined} onClick={() => { void openSettingsPage("general"); }}>
                  <Settings size={18} aria-hidden />
                </button>
              )}
              {hasStockroom() && !COMBINED && <AppSwitchPill />}
              {wallUp && (
                <span className="rp-open-shop">
                  <PrimaryButton size="sm" busy={ucSaving} onClick={() => { if (runLeft !== null) { askToOpen(); void goTo("overview"); } else if (openSteps) setLaunchOpen(true); else void toggleUnderConstruction(false); }}>
                    <span className="rp-open-shop-long">{openButtonLabel(openSteps, runLeft)}</span><span className="rp-open-shop-short" aria-hidden>{openButtonShort(openSteps, runLeft)}</span>
                  </PrimaryButton>
                </span>
              )}
              <TestShopBar plan={platformPlan} />
              {/* The strip under the bar says the same with its button; the pill stands in where that strip isn't shown. */}
              {stripHidden && trialPill(platformPlan ?? null) && <a className="rp-trial-pill" href="#settings/plan">{trialPill(platformPlan ?? null)}</a>}
              <AlertsPill alerts={shownAlerts} onOpen={() => setNewsOpen(true)} />
              <ShopStatusMenu
                wallOn={!!settings?.design?.showUnderConstruction}
                checkoutPaused={maintenanceOn}
                busy={ucSaving}
                disabled={!settings}
                onSetWall={(on) => { void toggleUnderConstruction(on); }}
                onOpenSettings={() => { void openSettingsPage("general").then(() => openSubTab("gs-store", "general")); }}
                onCopyLink={() => {
                  const address = publicAddress(settings);
                  void navigator.clipboard?.writeText(address).then(() => toast.success("Shop link copied"), () => toast.error("Could not copy the link"));
                }}
              />
              <div className="rp-menu-wrap rp-avatar-menu" ref={userMenuRef}
                onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setUserMenuOpen(false); }}
                onKeyDown={(e) => {
                  if (!userMenuOpen) return;
                  const items = Array.from(userMenuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || []);
                  const i = items.indexOf(document.activeElement as HTMLElement);
                  if (e.key === "Escape") { setUserMenuOpen(false); userMenuBtn.current?.focus(); }
                  else if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
                  else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
                }}>
                <button ref={userMenuBtn} type="button" className="rp-icon-btn rp-avatar-btn"
                  aria-label="Administrator menu" aria-haspopup="menu" aria-expanded={userMenuOpen}
                  onClick={() => setUserMenuOpen((v) => !v)}>
                  {avatar}<ChevronDown size={14} aria-hidden />
                </button>
                {userMenuOpen && (
                  <MenuSheet onClose={() => setUserMenuOpen(false)}>
                    <div className="rp-menu" role="menu">
                      {newMenus ? <MenuFace name={userName || ""} note={userName === user.email ? undefined : user.email} /> : <div className="rp-menu-label">{user.email}</div>}
                      {accountMenuItems(() => setUserMenuOpen(false))}
                    </div>
                  </MenuSheet>
                )}
              </div>
            </div>
          </Topbar>
        }
      >
        <SupportBanner visit={supportVisit} onSignOut={() => { void adminApi.logout(); }} />
        {!stripHidden && <PlanBannerBar plan={platformPlan} />}
        {/* The control room's messages to the press (platform/messages, code plan 19.14): admin only, never the storefront. */}
        <PlatformMessagesBar enabled={!!user} />
        {!!user && !supportVisit && <LocalBackupAuto />}
        {!!user && !supportVisit && COMBINED && <Suspense fallback={null}><AutoReminders onAlert={addReminderAlert} /></Suspense>}
        {/* The stockroom's daily online copy (Settings › Backups), made by the owner's admin. */}
        {!!user && !supportVisit && COMBINED && isShopOwner(user.email) && <Suspense fallback={null}><StockroomCopyAuto /><FairHelperInbox /><WebsiteOrdersAuto /></Suspense>}
        {/* The Overview board draws its own header (title, period, layout and Edit board). */}
        {!ownMasthead && <PageHeader
          {...(selectedOrder && activeTab !== "orders" ? {} : pageLook(activePageId, w("Books")))} {...(activePageId === "helper" ? { icon: HelperMark } : {})} logo={headOverride?.logo}
          breadcrumbs={headOverride ? (headOverride.back ? <BackLink label={headOverride.back.label} onClick={headOverride.back.onClick} /> : undefined) : backToDesigner ? backToDesigner : backToSetup ? backToSetup : trail.length >= 3 ? <Breadcrumbs trail={trail} /> : undefined}
          title={headOverride ? headOverride.title : selectedOrder && activeTab !== "orders" ? "Order detail" : navActive === "settings" && childLabel ? childLabel : copy.title}
          badge={headOverride ? headOverride.badge : pageBadge || undefined}
          description={headOverride ? headOverride.description : selectedOrder ? undefined : navActive === "settings" && childLabel ? (navChild && PAGE_COPY[navChild]?.description) || undefined : copy.description || undefined}
          actions={<div ref={setPageActionsEl} className="rp-page-actions-slot" />}
          onHelp={activeTab !== "help" && !headOverride && !selectedOrder ? () => { if (helpForPage) setPageHelp({ mode: "panel" }); else void goTo("help"); } : undefined}
        />}
        {/* Settings lists its pages in a column on the left, under headings (redesign); other items show pills above. */}
        <div className="rp-page-body" data-layout={settingsColumn ? "column" : undefined} data-sub={headOverride ? "" : undefined}
          data-own-tabs={activeTab === "settings" && settingsTab === "shipping" ? "" : undefined}>
          {!selectedOrder && pageTabs}
          <div className="rp-page-main">
          {!ownMasthead && pageAlerts}
          <div style={{ background: "transparent", minHeight: 480 }}>
            <AnimatePresence mode="wait">
              <m.div
                key={activeTab + (selectedOrder ? "-detail" : "") + settingsTab + (showEditor ? "-editor" : "")}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                <PageAlertsSlot.Provider value={ownMasthead ? pageAlerts : null}><PageActionsSlot.Provider value={ownMasthead ? null : pageActionsEl}><PageHeadSlot.Provider value={ownMasthead ? null : setHeadOverride}><PageBadgeSlot.Provider value={ownMasthead ? null : setPageBadge}><AdminPageBoundary resetKey={activeTab + "|" + settingsTab + "|" + (subTab || "") + "|" + (selectedOrder?.id || "") + (showEditor ? "|editor|" + String(editingBook?.id || "new") : "")}><Suspense fallback={<PageSkeleton label="Opening page…" />}>{showEditor ? (
              <BookEditor
                key={editingBook ? `book-${editingBook.id}` : `new-${newBookRound}`}
                book={editingBook}
                onAddAnother={editingBook ? undefined : (start) => { startProduct(start); window.scrollTo({ top: 0 }); }}
                onOpenCopy={openCopy}
                openAt={editingBook ? openBookAt : undefined}
                renameOnOpen={!!editingBook && renameBookId === editingBook.id}
                prefill={editingBook ? null : newBookStart?.prefill}
                photoReview={editingBook ? null : newBookStart?.review}
                onCreated={editingBook ? undefined : newBookStart?.onCreated}
                backLabel={bookFromDesigner ? `Back to designer · ${fromDesigner?.label}` : undefined}
                onClose={() => { if (bookFromDesigner) void returnToDesigner(); else setShowEditor(false); }}
                onSave={(opts) => {
                  if (!opts?.stayOpen) setShowEditor(false);
                  if (activeTab === "catalog") {
                    setCatalogRefreshKey(prev => prev + 1);
                  }
                }}
              />
              ) : <>{content}{!selectedOrder && !headOverride && !(openPageId === "newsletter" && subTab === "nl-welcome") && helperPages.pages.some((p) => p.id === openPageId)
                && <OnYourWebsite page={openPageId} onOpen={(to) => { void openDesignerAt(to); }} />}</>}</Suspense></AdminPageBoundary></PageBadgeSlot.Provider></PageHeadSlot.Provider></PageActionsSlot.Provider></PageAlertsSlot.Provider>
              </m.div>
            </AnimatePresence>
          </div>
          </div>
        </div>
        {!showEditor && <PhoneNav items={railItems} activeId={activeItemId} onPick={(id) => { const it = railItems.find((n) => n.id === id); void openMenuPage(it?.children?.[0]?.id ?? id); }}
          fairMode={fairMode} onFair={COMBINED && !tillOff ? () => setFair(!fairMode) : undefined} onHelp={() => { void goTo("help"); }}
          night={adminTheme === "dark"} onNight={toggleTheme} onNews={() => setNewsOpen(true)} />}
        {helperOn && activeTab !== "helper" && !(activeTab === "settings" && settingsTab === "designer") && !onStockroomPage && <Suspense fallback={null}><HelperBubble launcher={!showEditor} help={helperHelp} onFull={() => { void goTo("helper"); }} onOpenDraft={(card) => startProduct(card.prefill, card.review)} onOpenTab={openFromHelper} /></Suspense>}
      </AppShell>

      {welcome && <GuideWelcome shopName={shopNameFromSettings(settings)} tour={welcome === "first" ? TOUR : undefined} guides={firstGuides(shopType)}
        appearance={appearance} onGuide={(g) => { startedFromWelcome.current = welcome === "first" && g === TOUR; setWelcome(null); endTour(); setGuide(g); }} onClose={() => { setWelcome(null); endTour(); }} />}

      {helperOn && <Suspense fallback={null}><PageWorker appearance={appearance} tab={activeTab === "settings" ? `settings/${settingsTab}` : onStockroomPage ? `stockroom/${stockroomPageId}` : activeTab} /></Suspense>}

      {guide && <GuideRunner key={guide.id} guide={asDrawn(guide, features.on)} appearance={appearance} onGo={(page) => openMenuPage(page)} onClose={() => setGuide(null)}
        onDone={() => {
          if (GUIDES.includes(guide)) setDoneGuides(markGuideDone(guide.id));
          if (guide === TOUR && startedFromWelcome.current) setWelcome("after");
          setGuide(null);
        }} />}

      {helpForPage && <PageHelpPanel open={pageHelp?.mode === "panel"} onClose={() => setPageHelp(null)} title={helpTitle} help={helpForPage} appearance={appearance}
        guides={guidesForPage(helpPageKey)} answers={answersForPage(withWritten(articlesFor(COMBINED ? "both" : "shop", sellsAnswer, shopType), writtenHelp.pages), helpPageKey, { combined: COMBINED })}
        onGuide={(g) => { setPageHelp(null); setGuide(g); }} onAnswer={(id) => { setHelpAnswer(id); setPageHelp(null); void goTo("help"); }}
        onMoreHelp={() => { setPageHelp(null); void goTo("help"); }} />}

      {confirmNode}
      <LaunchChecklist appearance={appearance} open={launchOpen} blockers={openBlockersList || []} busy={ucSaving} onClose={() => setLaunchOpen(false)}
        onGo={(tab) => { setLaunchOpen(false); void goTo(tab); }}
        onOpenShop={() => { void toggleUnderConstruction(false).then((ok) => { if (ok) setLaunchOpen(false); }); }} />
      <TermsAgreeDialog open={termsOpen} plan={platformPlan} appearance={appearance} onClose={() => setTermsOpen(false)}
        onAgreed={() => { setTermsAgreed((n) => n + 1); window.dispatchEvent(new Event(TERMS_AGREED_EVENT)); toast.success("You've agreed to Colophon's terms."); }} />
      {showLogs && <Suspense fallback={null}><ActivityLogDialog open onClose={() => setShowLogs(false)} appearance={appearance} /></Suspense>}

      {/* Theme Editor Takeover */}
      <AnimatePresence>
        {activeTab === "settings" && settingsTab === "designer" && settings && (
          <div {...legacyProps} style={{ background: "transparent" }}>
            <m.div
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.4, ease: "circOut" }}
              className="fixed inset-0 z-[200] bg-black"
            >
              <AdminPageBoundary resetKey={String(studioLocation?.key || "")}><Suspense fallback={<div className="rp" data-rp-appearance={appearance} style={{ height: "100%", display: "grid", placeItems: "center" }}><LoadingState label="Opening Design studio…" /></div>}>
              <StudioWorkspace
                key={studioLocation?.key}
                initialLocation={studioLocation || undefined}
                appearance={appearance}
                settings={settings}
                helper={helperOn ? { help: helperHelp, onOpenDraft: (card) => startProduct(card.prefill, card.review), onOpenTab: openFromHelper } : undefined}
                onOpenAdmin={openAdminFromDesigner}
                findElsewhere={(typed) => outsideDesigner(places, typed)}
                keptIn={(topics) => keptIn(topics, (page) => helperPages.pages.some((p) => p.id === page))}
                onExit={leaveDesigner}
                onPersisted={(design: any, published: boolean) =>
                  setSettings((prev: any) => ({ ...prev, draftDesign: design, ...(published ? { design } : {}) }))
                }
              />
              </Suspense></AdminPageBoundary>
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </ToastProvider>
    </ShopSellsContext.Provider>
    </ShopWordsContext.Provider>
    </NewMenus.Provider>
  );
}
