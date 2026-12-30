import { PageBeside } from "./PagePhoto";
import { historyPage, PAGE_SIZE } from "./orderHistoryPage";
import { OrderHistorySearch } from "./OrderHistorySearch";
import { accountChoices } from "../../../shared/orderChanges";
import { reviewedHere } from "../../lib/reviewed";
import { forgetSaved, syncSaved } from "../../lib/savedSync";
import { finishEmailLinkSignIn } from "./emailLinkSignIn";
import { digitalEntries, downloadBookIds, UNREADABLE_BOOK, type DigitalEntry } from "./digitalLine";
import { publicApi } from "../../lib/publicApi";
import { regionProps, regionVisible } from "./storefrontRegions";
import { accountsEnabled } from "./customerAccounts";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import {
  signOut,
  onAuthStateChanged,
  isSignInWithEmailLink,
  signInWithEmailLink,
  type User,
} from "firebase/auth";
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  setDoc,
  doc,
  getDoc,
  limit,
  startAfter,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { auth, db } from "../../../lib/firebase";
import { Loader2, Package } from "lucide-react";
import { useSEO } from "../../lib/seo";
import { useWishlist } from "../../lib/wishlist";
import { isLiveBook } from "./liveBook";
import { useSiteData } from "./useSiteData";
import { StoreChrome, useInStoreChrome } from "./StoreChrome";
import { getCopy } from "./storeCopy";
import { YourDataCard } from "./YourDataCard";
import { AccountMembership } from "./AccountMembership";
import { AccountBookings } from "./AccountBookings";
import { FriendShare } from "./FriendShare";
import { TRACKING_CSS } from "./trackingStyle";
import { AccountLibrary } from "./AccountLibrary";
import type { PlayTarget } from "./MediaPlayer";

// Digital D3: the player loads only when a shopper presses Listen or Watch.
const MediaPlayer = lazy(() => import("./MediaPlayer").then((m) => ({ default: m.MediaPlayer })));
import { useCurrency } from "../../CurrencyContext";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { GlobalSections, TemplateSections } from "../../components/sectionRender";
import { functionUrl } from "../../lib/functionsBase";
import toast from "react-hot-toast";
import { useCart } from "../../CartContext";
import { reorderPlan } from "./reorder";
import { inEditorPreview } from "../../lib/trackingGuard";
import { contentMaxWidth } from "./headerNav";
import { aspectRatioValue } from "./imageAspect";
import { useBookingsLive } from "./bookingsLive";
import { ACCOUNT_CSS } from "./account/accountStyle";
import { ACCOUNT_PATHS, accountView, firstName, orderTitle, type Copy } from "./account/accountRules";
import { AccountMenu } from "./account/AccountMenu";
import { AddressBook, NameForm } from "./account/AddressBook";
import { BirthdayForm } from "./account/BirthdayForm";
import { AccountRepeats } from "./account/AccountRepeats";
import { accountSuggestions, loadAccountHome, reviewAsk, type AccountHome } from "./account/accountHome";
import { WaitingForYou } from "./account/WaitingForYou";
import { GiftCards } from "./account/GiftCards";
import { TradeOrder } from "./account/TradeOrder.tsx";
import { LatestOrder, OrderCards, OrderView } from "./account/AccountOrders";
import { SavedItems, Suggestions } from "./account/SavedItems";
import { SignInBox } from "./account/SignInBox";
import { SIGN_IN_CSS } from "./account/signInStyle";
import { CardBand, CardPage } from "./account/ShopCard";
import { inAccountPreview, SAMPLE_PROFILE, SAMPLE_USER, sampleHome, sampleOrders, wantsSampleAccount } from "./account/accountPreview";

type CustomerProfile = {
  uid: string;
  email: string;
  name: string;
  phone?: string;
  defaultAddress?: Record<string, string>;
};

// Card/PayPal checkouts that were never paid are abandoned attempts, not orders.
const isAbandonedCheckout = (o: any) => o.paymentStatus === "unpaid" && o.status === "pending_payment" && ["Stripe", "PayPal"].includes(o.paymentMethod);

const EMPTY_NAME = { name: "", phone: "" };

/** The customer account, inside the one shop header and footer (Studio 2.0 · 2.1). */
export default function AccountPage() {
  return <StoreChrome surface="accountPage"><AccountContent /></StoreChrome>;
}

function AccountContent() {
  const inChrome = useInStoreChrome();
  const bookingsLive = useBookingsLive();
  const { view, orderId } = accountView(useLocation().pathname);
  // Studio's preview shows a made-up customer, never the owner's own orders and address (account/accountPreview.ts).
  const [sampling] = useState(inAccountPreview);
  // An order opened by its address that isn't among the loaded ones (an old one): read by itself.
  const [oneOrder, setOneOrder] = useState<{ id: string; order: any } | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const shownPath = useRef<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [remaining, setRemaining] = useState<any[]>([]);
  const [moreState, setMoreState] = useState<"idle" | "loading" | "error">("idle");
  const historyVersion = useRef(0);
  const [orders, setOrders] = useState<any[]>([]);
  const [playing, setPlaying] = useState<PlayTarget | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  // The order list couldn't be read: say so with Try again instead of looking like "no orders".
  const [ordersError, setOrdersError] = useState(false);
  const [savingName, setSavingName] = useState(false);
  // Saved items, addresses, gift cards, points and trade (accountHome.ts): undefined while it loads, null when it couldn't be read.
  const [home, setHome] = useState<AccountHome | null | undefined>(undefined);
  const buyAgainBusy = useRef(false);
  const [digitalItems, setDigitalItems] = useState<Record<string, DigitalEntry[]>>({});
  
  // Auth states
  const [emailLinkInput, setEmailLinkInput] = useState(() => new URLSearchParams(window.location.search).get("email") || "");
  const [sendingLink, setSendingLink] = useState(false);
  // Sign-in link opened on a device that didn't request it: ask for the email on the card.
  const [confirmingLink, setConfirmingLink] = useState(false);
  
  const [nameForm, setNameForm] = useState(EMPTY_NAME);
  // The account whose data is on screen; a slow load for a previous account is dropped.
  const activeUid = useRef<string | null>(null);

  const { ids: wishedIds } = useWishlist();
  const { settings, books } = useSiteData();
  const { addToCart } = useCart();
  const { formatPrice } = useCurrency();
  // Sign-in toasts run after awaits (and from mount effects): read the latest Text & labels, not the first render's.
  const designRef = useRef<any>(settings?.design);
  designRef.current = settings?.design;

  useSEO({ title: getCopy(settings?.design, "seoAccountTitle"), description: getCopy(settings?.design, "seoAccountDescription") });

  async function completeEmailLinkSignIn(email: string) {
    const result = await finishEmailLinkSignIn(email, {
      signIn: address => signInWithEmailLink(auth, address, window.location.href),
      forgetSavedEmail: () => { try { window.localStorage.removeItem("emailForSignIn"); } catch { /* storage blocked */ } },
    });
    if (result.ok) {
      setConfirmingLink(false);
      // Drop the one-time sign-in code from the address bar.
      window.history.replaceState(null, "", window.location.pathname);
      toast.success(getCopy(designRef.current, "accountSignedInLink"));
    } else {
      console.error("Email link sign in error:", result.error);
      // Keep the confirm-your-email card (and the link's code in the address) so the address can be retyped.
      setConfirmingLink(true);
      toast.error(getCopy(designRef.current, "accountSignInError"));
    }
  }

  // Handle incoming email sign-in links on mount
  useEffect(() => {
    const handleEmailAuthRedirect = async () => {
      if (isSignInWithEmailLink(auth, window.location.href)) {
        setAuthLoading(true);
        // In-app mail browsers often block storage: ask for the email instead of failing.
        let email: string | null = null;
        try { email = window.localStorage.getItem("emailForSignIn"); } catch { email = null; }
        if (email) await completeEmailLinkSignIn(email);
        else setConfirmingLink(true);
        setAuthLoading(false);
      }
    };
    handleEmailAuthRedirect();
  }, []);

  // Standard preview handler
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("preview=true")) {
      window.parent.postMessage({ type: "PREVIEW_READY" }, "*");
    }
  }, []);

  // Auth state listener
  useEffect(() => {
    if (wantsSampleAccount()) { showSample(); return; }
    const unsub = onAuthStateChanged(auth, async u => {
      if (u && sampling) { showSample(); return; }
      // Signing out, or another customer signing in on a shared device, must never show the
      // previous customer's orders, downloads or address (or save that address to the new account).
      if (activeUid.current !== (u?.uid || null)) {
        activeUid.current = u?.uid || null;
        historyVersion.current++;
        setCursor(null);
        setRemaining([]);
        setMoreState("idle");
        setOrders([]);
        setProfile(null);
        setDigitalItems({});
        setOneOrder(null);
        setNameForm(EMPTY_NAME);
        setHome(undefined);
      }
      setUser(u);
      setAuthLoading(false);
      if (u) {
        loadCustomerData(u);
        void loadHome(u);
        void syncSaved();
      }
    });
    return () => unsub();
  }, []);

  function showSample() {
    activeUid.current = SAMPLE_USER.uid;
    setUser(SAMPLE_USER);
    setProfile(SAMPLE_PROFILE);
    setNameForm({ name: SAMPLE_PROFILE.name, phone: SAMPLE_PROFILE.phone });
    setHome(sampleHome());
    setAuthLoading(false);
  }
  // The sample's orders follow the shop's own products, so they appear with the catalog.
  useEffect(() => {
    if (user === SAMPLE_USER) setOrders(sampleOrders(books));
  }, [user, books]);

  // Signing out of the sample only shows the sign-in page; the owner stays signed in to their admin.
  const leave = () => { if (sampling) { activeUid.current = null; setOrders([]); setUser(null); } else { forgetSaved(); void signOut(auth); } };

  // Moving between the account's pages puts a screen reader on the new page's heading.
  useEffect(() => {
    const path = `${view}/${orderId || ""}`;
    if (shownPath.current !== null && shownPath.current !== path) headingRef.current?.focus({ preventScroll: true });
    shownPath.current = path;
  }, [view, orderId]);

  useEffect(() => {
    if (!user || view !== "order" || !orderId || loadingData || oneOrder?.id === orderId) return;
    if (sampling || orders.some(o => o.id === orderId || o.orderId === orderId)) { setOneOrder({ id: orderId, order: null }); return; }
    const uid = user.uid;
    // The rules let a customer read only orders placed with their own, verified email.
    getDoc(doc(db, "orders", orderId)).then(snap => {
      const order: any = snap.exists() ? { id: snap.id, ...snap.data() } : null;
      if (activeUid.current !== uid) return;
      setOneOrder({ id: orderId, order: order && order.isTest !== true ? order : null });
      if (order) void checkDigitalAssets([order], uid, historyVersion.current);
    }).catch(() => { if (activeUid.current === uid) setOneOrder({ id: orderId, order: null }); });
  }, [user, view, orderId, loadingData, orders, oneOrder]);

  async function loadHome(u: User) {
    setHome(undefined);
    const next = await loadAccountHome();
    if (activeUid.current === u.uid) setHome(next);
  }

  async function loadCustomerData(u: User) {
    setLoadingData(true);
    setOrdersError(false);
    setMoreState("idle");
    const version = ++historyVersion.current;
    const stale = () => activeUid.current !== u.uid || version !== historyVersion.current;
    try {
      const profRef = doc(db, "customers", u.uid);
      const profSnap = await getDoc(profRef);
      if (stale()) return;
      if (profSnap.exists()) {
        const data = profSnap.data() as CustomerProfile;
        setProfile(data);
        setNameForm({ name: data.name || u.displayName || "", phone: data.phone || "" });
      } else {
        const fresh: CustomerProfile = {
          uid: u.uid,
          email: u.email || "",
          name: u.displayName || "",
        };
        // The Studio preview (and its Check every page) shows the account as it would look but never creates a
        // customer record for the signed-in owner (that would also send them a welcome email).
        if (!inEditorPreview()) await setDoc(profRef, fresh);
        if (stale()) return;
        setProfile(fresh);
        setNameForm({ ...EMPTY_NAME, name: fresh.name });
      }
      
      try {
        const q = query(
          collection(db, "orders"),
          where("customer.email", "==", u.email),
          orderBy("createdAt", "desc"),
          limit(PAGE_SIZE + 1),
        );
        const snap = await getDocs(q);
        const page = historyPage(snap.docs, []);
        const loadedOrders = page.rows
          .map(d => ({ id: d.id, ...d.data() }))
          .filter((order: any) => order.isTest !== true && !isAbandonedCheckout(order));
        if (stale()) return;
        setCursor(page.next);
        setRemaining([]);
        setOrders(loadedOrders);
        checkDigitalAssets(loadedOrders, u.uid, version);
      } catch {
        const fallbackQuery = query(
          collection(db, "orders"),
          where("customer.email", "==", u.email)
        );
        const snap = await getDocs(fallbackQuery);
        const loadedOrders = snap.docs
          .map(d => ({ id: d.id, ...(d.data() as any) }))
          .filter((order: any) => order.isTest !== true && !isAbandonedCheckout(order))
          .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
        if (stale()) return;
        setCursor(null);
        setRemaining(loadedOrders.slice(PAGE_SIZE));
        setOrders(loadedOrders.slice(0, PAGE_SIZE));
        checkDigitalAssets(loadedOrders.slice(0, PAGE_SIZE), u.uid, version);
      }
    } catch (err) {
      console.error("Failed to load account data", err);
      if (!stale()) setOrdersError(true);
    } finally {
      if (!stale()) setLoadingData(false);
    }
  }

  // Scan order items for secure digital eBook versions
  // ⚡ Bolt: Eliminate N+1 queries by gathering unique book IDs and fetching them concurrently.
  async function loadOlderOrders() {
    if (!user || moreState === "loading" || (!cursor && !remaining.length)) return;
    const version = historyVersion.current;
    setMoreState("loading");
    try {
      let batch = remaining.slice(0, PAGE_SIZE);
      if (cursor) {
        const snap = await getDocs(query(collection(db, "orders"),
          where("customer.email", "==", user.email), orderBy("createdAt", "desc"),
          startAfter(cursor), limit(PAGE_SIZE + 1)));
        if (version !== historyVersion.current || user.uid !== activeUid.current) return;
        const page = historyPage(snap.docs, orders);
        batch = page.rows.map(d => ({ id: d.id, ...d.data() }))
          .filter((order: any) => order.isTest !== true && !isAbandonedCheckout(order));
        setCursor(page.next);
      } else {
        setRemaining(remaining.slice(PAGE_SIZE));
      }
      setOrders(current => [...current, ...batch]);
      void checkDigitalAssets(batch, user.uid, version);
      setMoreState("idle");
    } catch {
      if (version === historyVersion.current) setMoreState("error");
    }
  }

  async function checkDigitalAssets(loadedOrders: any[], uid: string, version: number) {
    const assetMap: Record<string, DigitalEntry[]> = {};

    // 1. Gather unique item IDs
    const uniqueItemIds = new Set<string>();
    for (const order of loadedOrders) {
      if (order.paymentStatus === "paid") {
        for (const id of downloadBookIds(order)) uniqueItemIds.add(id);
      }
    }

    // 2. Fetch all unique items concurrently
    const booksById: Record<string, any> = {};
    await Promise.all(
      Array.from(uniqueItemIds).map(async (id) => {
        try {
          const book: any = await publicApi.getBook(id).catch(() => null);
          booksById[id] = book || UNREADABLE_BOOK;
        } catch (err) {
          console.warn("E-Book metadata scan error:", err);
        }
      })
    );

    // 3. Map back to orders
    for (const order of loadedOrders) {
      if (order.paymentStatus !== "paid") continue;
      const entries = digitalEntries(order, booksById);
      if (entries.length > 0) assetMap[order.id] = entries;
    }
    if (activeUid.current === uid && version === historyVersion.current) setDigitalItems(current => ({ ...current, ...assetMap }));
  }

  function buyAgain(o: any) {
    // A double click must not put every line in the bag twice.
    if (buyAgainBusy.current) return;
    buyAgainBusy.current = true;
    window.setTimeout(() => { buyAgainBusy.current = false; }, 800);
    const plan = reorderPlan(o, books);
    let added = 0;
    let skipped = plan.skipped;
    for (const l of plan.lines) {
      if (addToCart(l.book, l.variant, l.quantity)) added += l.quantity; else skipped++;
    }
    if (!added) toast.error(getCopy(settings?.design, "accountBuyAgainNone"));
    else toast.success(getCopy(settings?.design, skipped ? "accountBuyAgainSome" : "accountBuyAgainDone", { count: added, skipped }));
  }

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!user || savingName || sampling) return;
    setSavingName(true);
    try {
      const updatedProfile: CustomerProfile = {
        uid: user.uid,
        email: user.email || "",
        name: nameForm.name.trim(),
        phone: nameForm.phone.trim(),
      };
      // Merged: the addresses beside it are the server's to write (functions/customerAccount.js).
      await setDoc(doc(db, "customers", user.uid), updatedProfile, { merge: true });
      setProfile(updatedProfile);
      toast.success(getCopy(settings?.design, "accountNameSaved"));
    } catch (err: any) {
      toast.error(getCopy(settings?.design, "accountNameError"));
    } finally {
      setSavingName(false);
    }
  }

  const handleDownloadDigitalAsset = (order: any, itemId: string, variantId = "", file = 0) => {
    if (!order.downloadToken) {
      toast.error(getCopy(settings?.design, "accountDownloadError"));
      return;
    }
    window.open(
      functionUrl("downloadDigitalAsset", { orderId: order.id || order.orderId, itemId, variantId: variantId || undefined, file: file ? String(file) : undefined, token: order.downloadToken }),
      "_blank"
    );
  };

  if (settings && !accountsEnabled(settings.design)) {
    return (
      <div data-fm-store data-studio-target="copy:Customer account|style:accounts" data-studio-label="Account page" className="min-h-screen fm-page text-white flex flex-col items-center justify-center px-6">
        <StorefrontThemeStyle design={settings?.design} />
        <div className="glass-card max-w-md w-full border border-white/10 p-8 sm:p-10 text-center space-y-5">
          <Package size={28} className="mx-auto" style={{ color: "var(--accent)" }} strokeWidth={1.5} />
          <h1 className="text-2xl font-black tracking-tight uppercase">{getCopy(settings?.design, "accountOffTitle")}</h1>
          <p className="text-sm fm-muted leading-relaxed">{getCopy(settings?.design, "accountOffText")}</p>
          <Link to="/track" className="block w-full fm-active py-4 text-[11px] font-black tracking-[0.2em] uppercase hover:bg-white/90 transition-all">
            {getCopy(settings?.design, "accountOffButton")}
          </Link>
          <Link to="/" className="block text-[11px] tracking-[0.2em] text-white/40 hover:text-white uppercase transition-colors">
            {getCopy(settings?.design, "accountBackToStore")}
          </Link>
        </div>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div data-fm-store data-studio-target="copy:Customer account|style:colors|style:accounts" data-studio-label="Account page" className="min-h-screen fm-page text-white flex items-center justify-center">
        <StorefrontThemeStyle design={settings?.design} />
        <Loader2 size={24} className="animate-spin" style={{ color: "var(--accent)" }} />
      </div>
    );
  }

  if (!user) {
    const say: Copy = (key, vars) => getCopy(settings?.design, key, vars);
    return (
      <div data-fm-store data-studio-target="copy:Customer account|style:colors|style:accounts" data-studio-label="Account page" className="fm-acct fm-track min-h-screen fm-page flex flex-col">
        <StorefrontThemeStyle design={settings?.design} />
        <style>{TRACKING_CSS}{ACCOUNT_CSS}{SIGN_IN_CSS}</style>
        <PageBeside design={settings?.design}>
        <main {...regionProps("accountLogin")} className="fm-signin-page">
          {confirmingLink ? (
            // An emailed sign-in link opened on a device that didn't ask for it.
            <form className="fm-signin fm-acct-empty" onSubmit={async (e) => { e.preventDefault(); if (!emailLinkInput.trim()) return; setSendingLink(true); await completeEmailLinkSignIn(emailLinkInput); setSendingLink(false); }}>
              <h1 className="fm-acct-h2">{say("accountConfirmEmailTitle")}</h1>
              <p className="fm-acct-soft">{say("accountConfirmEmailPrompt")}</p>
              <input type="email" name="email" autoComplete="email" inputMode="email" required aria-label={say("accountSignInLabel")} placeholder={say("accountEmailPlaceholder")}
                value={emailLinkInput} onChange={(e) => setEmailLinkInput(e.target.value)} className="fm-track-input" />
              <button type="submit" disabled={sendingLink || !emailLinkInput.trim()} aria-busy={sendingLink} className="fm-track-btn">{say("accountConfirmEmailButton")}</button>
            </form>
          ) : <SignInBox page design={settings?.design} email={emailLinkInput} />}
          {!inChrome && <Link to="/" className="fm-acct-u">{say("accountBackToStore")}</Link>}
        </main>
        </PageBeside>
        <TemplateSections design={settings?.design} templateId="accountPage" books={books} />
        <GlobalSections design={settings?.design} books={books} />
      </div>
    );
  }

  const design = settings?.design;
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const saved = books.filter(b => wishedIds.includes(b.id) && isLiveBook(b as any));
  const choices = accountChoices((settings as any)?.accountChoices);
  const [latest, ...earlier] = orders;
  // Asked only once the account has said what they already reviewed.
  const review = home && choices.askReview && regionVisible(design, "productReviews") ? reviewAsk(orders, books, [...home.reviewed, ...reviewedHere()]) : null;
  const allLoaded = !cursor && !remaining.length;
  const shownOrder = view === "order" ? orders.find(o => o.id === orderId || o.orderId === orderId) || (oneOrder && oneOrder.id === orderId ? oneOrder.order : undefined) : undefined;
  const name = firstName(profile, user);
  const heading = view === "order" ? (shownOrder ? orderTitle(shownOrder, copy) : copy("accountOrdersMenu"))
    : view === "home" ? (name ? copy("accountGreeting", { name }) : copy("accountTitle"))
    : copy({ orders: "accountHistory", deliveries: "accountRepeats", saved: "accountWishlist", "gift-cards": "accountCards", trade: home?.trade || sampling ? "accountTradeTitle" : "accountTrade", details: "accountDetails", bookings: "accountBookingsMenu", membership: "accountMemberHeading", card: "accountShopCard" }[view]);
  const shape = aspectRatioValue((design as any)?.storefront?.imageAspectRatio ?? (design as any)?.imageAspectRatio, "4 / 5");
  const hasCard = !!home?.card && (settings as any)?.shopCard?.on === true;
  const waiting = <p role="status" className="fm-acct-sec fm-acct-wait"><Loader2 className="animate-spin" size={18} aria-hidden="true" /> {copy("accountHistoryLoading")}</p>;
  const failed = (
    <div role="alert" className="fm-acct-sec fm-acct-empty">
      <p>{copy("accountHistoryError")}</p>
      <button type="button" onClick={() => loadCustomerData(user)} className="fm-track-btn">{copy("accountHistoryRetry")}</button>
    </div>
  );
  const homeMissing = home === undefined ? <p role="status" className="fm-acct-sec fm-acct-wait"><Loader2 className="animate-spin" size={18} aria-hidden="true" /> {copy("accountPartLoading")}</p> : (
    <div role="alert" className="fm-acct-sec fm-acct-empty">
      <p>{copy("accountPartError")}</p>
      <button type="button" onClick={() => loadHome(user)} className="fm-track-btn">{copy("accountHistoryRetry")}</button>
    </div>
  );
  const none = (
    <div {...regionProps("accountOrders")} className="fm-acct-sec fm-acct-empty">
      <p className="fm-acct-soft">{copy("accountHistoryEmpty")}</p>
      <Link to="/" className="fm-track-btn">{copy("accountBackToStore")}</Link>
    </div>
  );

  return (
    <div data-fm-store data-studio-target="copy:Customer account|style:colors|style:accounts" data-studio-label="Account page" className="fm-acct fm-track min-h-screen fm-page" style={{ "--acct-shape": shape } as React.CSSProperties}>
      <StorefrontThemeStyle design={design} />
      {/* The account cards (bookings, membership, your data) use the order slip's buttons, calmed by ACCOUNT_CSS. */}
      <style>{TRACKING_CSS}{ACCOUNT_CSS}</style>
      <div className="fm-acct-wrap" data-wide={view === "trade" ? "" : undefined} style={{ maxWidth: contentMaxWidth({ ...(design || {}), ...((design as any)?.storefront || {}) }) }}>
        {view !== "trade" && <AccountMenu design={design} home={home || null} choices={choices} onSignOut={leave} />}
        <main className="fm-acct-page">
          <div {...regionProps("accountProfile")}>
            {!inChrome && <Link to="/" className="fm-acct-u">{copy("accountBackToStore")}</Link>}
            {(view === "order" || view === "orders" || view === "trade") && <Link to={view === "order" ? ACCOUNT_PATHS.orders : ACCOUNT_PATHS.home} className="fm-acct-u">{view === "order" ? copy("accountHistory") : copy("accountTitle")}</Link>}
            <h1 ref={headingRef} tabIndex={-1} className={`fm-acct-h1${view === "order" ? " fm-acct-h1-long" : ""}`}>{heading}</h1>
          </div>

          {view === "home" && <>
            {hasCard && home && <CardBand design={design} settings={settings} home={home} formatPrice={formatPrice} region="accountShopCard" />}
            {loadingData && !orders.length ? waiting
              : ordersError && !orders.length ? failed
              : latest ? <LatestOrder order={latest} design={design} books={books} onBuyAgain={buyAgain} />
              : bookingsLive ? null : none}
            {earlier.length > 0 && (
              <section {...regionProps("accountHistory")} aria-labelledby="fm-acct-earlier" className="fm-acct-sec">
                <div className="fm-acct-bar">
                  <h2 id="fm-acct-earlier" className="fm-acct-h2">{copy("accountEarlier")}</h2>
                  {(earlier.length > 3 || !allLoaded) && <Link to={ACCOUNT_PATHS.orders} className="fm-acct-u">{allLoaded ? copy("accountSeeAllCount", { count: orders.length }) : copy("accountSeeAll")}</Link>}
                  {allLoaded && earlier.length === 3 && <Link to={ACCOUNT_PATHS.orders} className="fm-acct-u md:hidden">{copy("accountSeeAllCount", { count: orders.length })}</Link>}
                </div>
                <OrderCards first orders={earlier.slice(0, 3)} design={design} books={books} formatPrice={formatPrice} onBuyAgain={buyAgain} />
              </section>
            )}
            <WaitingForYou design={design} home={home || null} cards={choices.giftCards} review={review} formatPrice={formatPrice} />
            <AccountBookings design={design} user={user} brief quiet={orders.length > 0} />
            <AccountMembership design={design} user={user} />
            {/* Library (Digital D1b): every download from every paid order, in one place. */}
            <AccountLibrary design={design} orders={orders} entriesByOrder={digitalItems} onDownload={handleDownloadDigitalAsset}
              onPlay={(item) => {
                if (!item.order.downloadToken || !item.media) { toast.error(copy("accountDownloadError")); return; }
                setPlaying({ order: item.order, itemId: item.itemId, variantId: item.variantId, file: item.file, title: item.title, kind: item.media });
              }} />
            {playing && (
              <Suspense fallback={null}>
                <MediaPlayer design={design} target={playing} onClose={() => setPlaying(null)} />
              </Suspense>
            )}
            {choices.savedProducts && <SavedItems design={design} items={saved} limit={4} />}
            {choices.suggestions && <Suggestions design={design} items={accountSuggestions(orders, books, wishedIds)} />}
            {(settings as any)?.referrals?.on === true && <div className="fm-acct-sec"><FriendShare design={design} settings={settings} email={user.email || ""} user={sampling ? null : user} region="accountFriend" /></div>}
          </>}

          {view === "orders" && (
            <section {...regionProps("accountHistory")} className="fm-acct-sec">
              {loadingData && !orders.length ? waiting : ordersError && !orders.length ? failed : !orders.length && allLoaded ? none : (
                <OrderHistorySearch key={user.uid} orders={orders} design={design}>{matches =>
                  <OrderCards orders={matches} design={design} books={books} formatPrice={formatPrice} onBuyAgain={buyAgain} />
                }</OrderHistorySearch>
              )}
              {!loadingData && !allLoaded && <div className="fm-acct-under">
                {moreState === "error" && <p role="alert">{copy("accountHistoryMoreError")}</p>}
                <button type="button" disabled={moreState === "loading"} onClick={loadOlderOrders} className="fm-track-btn fm-track-btn-ghost">
                  {moreState === "loading" ? copy("accountHistoryLoading") : copy("accountHistoryOlder")}
                </button>
              </div>}
            </section>
          )}

          {view === "order" && (shownOrder ? (
            <OrderView key={shownOrder.id} order={shownOrder} design={design} books={books} formatPrice={formatPrice} settings={settings}
              onUpdated={next => { setOrders(list => list.map(o => (o.id === next.id ? next : o))); setOneOrder(one => (one?.id === next.id ? { id: next.id, order: next } : one)); }}
              downloads={digitalItems[shownOrder.id] || []} onDownload={handleDownloadDigitalAsset} onBuyAgain={buyAgain} />
          ) : loadingData || oneOrder?.id !== orderId ? waiting : ordersError ? failed : (
            <div className="fm-acct-sec fm-acct-empty">
              <p className="fm-acct-soft">{copy("accountOrderMissing")}</p>
              <Link to={ACCOUNT_PATHS.orders} className="fm-track-btn">{copy("accountHistory")}</Link>
            </div>
          ))}

          {view === "deliveries" && <AccountRepeats design={design} user={user} books={books} />}

          {view === "saved" && <SavedItems design={design} items={saved} />}

          {view === "gift-cards" && (home ? <GiftCards design={design} home={home} formatPrice={formatPrice} /> : homeMissing)}
          {view === "trade" && <TradeOrder design={design} user={user} books={books} invoices={home?.trade?.invoices || []} formatPrice={formatPrice} />}

          {view === "details" && <>
            <section className="fm-acct-sec fm-acct-part" aria-label={copy("accountFieldName")}>
              <p className="fm-acct-soft" data-clarity-mask="true">{user.email}</p>
              {loadingData && !profile ? waiting : <NameForm design={design} value={nameForm} busy={savingName} onChange={setNameForm} onSave={handleSaveName} />}
            </section>
            {home ? <AddressBook design={design} addresses={home.addresses} name={nameForm.name} onSaved={addresses => setHome(now => (now ? { ...now, addresses } : now))} /> : homeMissing}
            {home?.birthday && <BirthdayForm design={design} day={home.birthday.day} offer={home.birthday.offer} onSaved={day => setHome(now => (now?.birthday ? { ...now, birthday: { ...now.birthday, day } } : now))} />}
            <YourDataCard design={design} user={user} />
          </>}

          {view === "card" && (home ? hasCard ? <CardPage design={design} settings={settings} home={home} formatPrice={formatPrice} />
            : <div className="fm-acct-sec fm-acct-empty"><p className="fm-acct-soft">{copy("accountShopCardNone")}</p></div> : homeMissing)}
          {view === "bookings" && <AccountBookings design={design} user={user} />}
          {view === "membership" && <AccountMembership design={design} user={user} />}
        </main>
      </div>

      <TemplateSections design={design} templateId="accountPage" books={books} />
      <GlobalSections design={design} books={books} />
    </div>
  );
}
