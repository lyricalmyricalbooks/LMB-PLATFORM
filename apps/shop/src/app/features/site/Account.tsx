import { historyPage, PAGE_SIZE } from "./orderHistoryPage";
import { OrderHistorySearch } from "./OrderHistorySearch";
import { homeCountryName } from "../../../lib/shopProfile";
import { finishEmailLinkSignIn } from "./emailLinkSignIn";
import { digitalEntries, downloadBookIds, UNREADABLE_BOOK, type DigitalEntry } from "./digitalLine";
import { publicApi } from "../../lib/publicApi";
import { regionProps } from "./storefrontRegions";
import { accountsEnabled } from "./customerAccounts";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  sendSignInLinkToEmail,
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
import { auth, db, googleProvider } from "../../../lib/firebase";
import { Loader2, Mail, Package, User as UserIcon } from "lucide-react";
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
import { AccountLoyaltyHub } from "./AccountLoyaltyHub";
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
import { AddressForm } from "./account/AddressForm";
import { LatestOrder, OrderCards, OrderView } from "./account/AccountOrders";
import { SavedItems } from "./account/SavedItems";
import { inAccountPreview, SAMPLE_PROFILE, SAMPLE_USER, sampleOrders, wantsSampleAccount } from "./account/accountPreview";

type CustomerProfile = {
  uid: string;
  email: string;
  name: string;
  phone?: string;
  defaultAddress?: {
    street: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
};

// Card/PayPal checkouts that were never paid are abandoned attempts, not orders.
const isAbandonedCheckout = (o: any) => o.paymentStatus === "unpaid" && o.status === "pending_payment" && ["Stripe", "PayPal"].includes(o.paymentMethod);

const EMPTY_ADDRESS = { street: "", city: "", state: "", zip: "", country: homeCountryName(), phone: "", name: "" };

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
  const [savingAddress, setSavingAddress] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const buyAgainBusy = useRef(false);
  const [digitalItems, setDigitalItems] = useState<Record<string, DigitalEntry[]>>({});
  
  // Auth states
  const [emailLinkInput, setEmailLinkInput] = useState("");
  const [sendingLink, setSendingLink] = useState(false);
  // Email the sign-in link went to; switches the card to its "check your inbox" state.
  const [linkSentTo, setLinkSentTo] = useState("");
  // Sign-in link opened on a device that didn't request it: ask for the email on the card.
  const [confirmingLink, setConfirmingLink] = useState(false);
  
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS);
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

  // Prefill the email field when arriving from the order confirmation page.
  useEffect(() => {
    const fromCheckout = new URLSearchParams(window.location.search).get("email");
    if (fromCheckout) setEmailLinkInput(fromCheckout);
  }, []);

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
        setAddressForm(EMPTY_ADDRESS);
      }
      setUser(u);
      setAuthLoading(false);
      if (u) {
        loadCustomerData(u);
      }
    });
    return () => unsub();
  }, []);

  function showSample() {
    activeUid.current = SAMPLE_USER.uid;
    setUser(SAMPLE_USER);
    setProfile(SAMPLE_PROFILE);
    setAddressForm({ ...SAMPLE_PROFILE.defaultAddress, phone: "", name: SAMPLE_PROFILE.name });
    setAuthLoading(false);
  }
  // The sample's orders follow the shop's own products, so they appear with the catalog.
  useEffect(() => {
    if (user === SAMPLE_USER) setOrders(sampleOrders(books));
  }, [user, books]);

  // Signing out of the sample only shows the sign-in page; the owner stays signed in to their admin.
  const leave = () => { if (sampling) { activeUid.current = null; setOrders([]); setUser(null); } else void signOut(auth); };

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
        // Pre-fill address edit form
        setAddressForm({
          street: data.defaultAddress?.street || "",
          city: data.defaultAddress?.city || "",
          state: data.defaultAddress?.state || "",
          zip: data.defaultAddress?.zip || "",
          country: data.defaultAddress?.country || homeCountryName(),
          phone: data.phone || "",
          name: data.name || u.displayName || "",
        });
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
        setAddressForm({ ...EMPTY_ADDRESS, name: fresh.name });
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

  // Passwordless Email Link triggers
  async function handleSendMagicLink(e?: React.FormEvent, resendTo?: string) {
    e?.preventDefault();
    const email = (resendTo || emailLinkInput).trim();
    if (!email) return;
    setSendingLink(true);
    try {
      const actionCodeSettings = {
        url: window.location.origin + window.location.pathname,
        handleCodeInApp: true,
      };
      await sendSignInLinkToEmail(auth, email, actionCodeSettings);
      // The link was sent; a blocked store only means the shopper confirms their email on return.
      try { window.localStorage.setItem("emailForSignIn", email); } catch { /* storage blocked */ }
      if (resendTo) toast.success(getCopy(designRef.current, "accountLinkSent"));
      setLinkSentTo(email);
    } catch (err: any) {
      console.error(err);
      toast.error(getCopy(designRef.current, "accountMagicLinkError"));
    } finally {
      setSendingLink(false);
    }
  }

  async function handleGoogleSignIn() {
    if (googleBusy) return;
    setGoogleBusy(true);
    try {
      const provider = googleProvider || new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      toast.success(getCopy(designRef.current, "accountSignedIn"));
    } catch (err: any) {
      // Closing the Google window (or a second click replacing it) is the shopper's choice, not an error.
      if (err?.code === "auth/popup-closed-by-user" || err?.code === "auth/cancelled-popup-request") return;
      console.error(err);
      toast.error(getCopy(designRef.current, "accountGoogleError"));
    } finally {
      setGoogleBusy(false);
    }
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

  async function handleSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!user || savingAddress || sampling) return;
    setSavingAddress(true);
    try {
      const updatedProfile: CustomerProfile = {
        uid: user.uid,
        email: user.email || "",
        name: addressForm.name,
        phone: addressForm.phone,
        defaultAddress: {
          street: addressForm.street,
          city: addressForm.city,
          state: addressForm.state,
          zip: addressForm.zip,
          country: addressForm.country,
        }
      };
      await setDoc(doc(db, "customers", user.uid), updatedProfile);
      setProfile(updatedProfile);
      toast.success(getCopy(settings?.design, "accountAddressSaved"));
    } catch (err: any) {
      toast.error(getCopy(settings?.design, "accountAddressError"));
    } finally {
      setSavingAddress(false);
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
    return (
      <div data-fm-store data-studio-target="copy:Customer account|style:colors|style:accounts" data-studio-label="Account page" className="min-h-screen fm-page text-white flex flex-col relative overflow-hidden">
        <StorefrontThemeStyle design={settings?.design} />
        {/* Glow Effects */}
        <div {...regionProps("accountGlow")} className="absolute top-0 right-0 w-[500px] h-[500px] blur-[120px] rounded-full pointer-events-none" style={{ backgroundColor: "rgba(var(--accent-rgb), 0.05)" }} />
        <div {...regionProps("accountGlow")} className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-cyan-600/5 blur-[120px] rounded-full pointer-events-none" />

        {/* The sign-in card sits in the middle of the screen; the every-page sections (sign-up strip) follow it, full width. */}
        <div className="flex-1 w-full flex items-center justify-center px-6 py-16">
          <div {...regionProps("accountLogin")} className="glass-card max-w-md w-full border border-white/10 p-8 sm:p-10 relative z-10 space-y-7 shadow-2xl">
            <div {...regionProps("accountIntro")} className="text-center space-y-3">
              <div className="w-12 h-12 border border-white/10 flex items-center justify-center mx-auto">
                <UserIcon size={22} style={{ color: "var(--accent)" }} strokeWidth={1.5} />
              </div>
              <h1 className="text-3xl font-black tracking-tight uppercase leading-none">{getCopy(settings?.design, "accountTitle")}</h1>
              <p className="text-sm fm-muted leading-relaxed max-w-xs mx-auto">{getCopy(settings?.design, "accountSubtitle")}</p>
            </div>

            {confirmingLink ? (
              <form
                onSubmit={async (e) => { e.preventDefault(); if (!emailLinkInput.trim()) return; setSendingLink(true); await completeEmailLinkSignIn(emailLinkInput); setSendingLink(false); }}
                className="space-y-4 text-center"
              >
                <h2 className="text-lg font-black uppercase tracking-wide">{getCopy(settings?.design, "accountConfirmEmailTitle")}</h2>
                <p className="text-sm fm-muted leading-relaxed">{getCopy(settings?.design, "accountConfirmEmailPrompt")}</p>
                <div className="relative text-left">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 fm-muted pointer-events-none" size={16} aria-hidden="true" />
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    aria-label={getCopy(settings?.design, "accountSignInLabel")}
                    placeholder={getCopy(settings?.design, "accountEmailPlaceholder")}
                    value={emailLinkInput}
                    onChange={(e) => setEmailLinkInput(e.target.value)}
                    className="w-full bg-white/[0.03] border border-white/10 py-3.5 pl-11 pr-4 text-sm text-white outline-none focus:border-white/40 transition-all"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sendingLink || !emailLinkInput.trim()}
                  className="w-full fm-active py-4 text-[11px] font-black tracking-[0.2em] uppercase hover:bg-white/90 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                >
                  {sendingLink ? <Loader2 size={14} className="animate-spin" /> : getCopy(settings?.design, "accountConfirmEmailButton")}
                </button>
              </form>
            ) : linkSentTo ? (
              <div className="space-y-5 text-center" role="status" aria-live="polite">
                <div className="w-12 h-12 border border-white/10 flex items-center justify-center mx-auto">
                  <Mail size={20} style={{ color: "var(--accent)" }} strokeWidth={1.5} />
                </div>
                <h2 className="text-lg font-black uppercase tracking-wide">{getCopy(settings?.design, "accountCheckInboxTitle")}</h2>
                <p className="text-sm fm-muted leading-relaxed">
                  {getCopy(settings?.design, "accountCheckInboxText").replace("{email}", linkSentTo)}
                </p>
                <button
                  type="button"
                  disabled={sendingLink}
                  onClick={() => handleSendMagicLink(undefined, linkSentTo)}
                  className="w-full bg-white/5 border border-white/10 hover:bg-white/10 text-white py-3.5 text-[11px] font-black tracking-[0.2em] uppercase transition-all flex items-center justify-center gap-2"
                >
                  {sendingLink ? <Loader2 size={14} className="animate-spin" /> : getCopy(settings?.design, "accountResendLink")}
                </button>
                <button
                  type="button"
                  onClick={() => setLinkSentTo("")}
                  className="text-[11px] tracking-[0.2em] text-white/40 hover:text-white uppercase transition-colors"
                >
                  {getCopy(settings?.design, "accountUseDifferentEmail")}
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleBusy}
                  aria-busy={googleBusy}
                  className="w-full disabled:opacity-60 fm-active py-4 text-[11px] font-black tracking-[0.2em] uppercase hover:bg-white/90 transition-all flex items-center justify-center gap-2"
                >
                  {getCopy(settings?.design, "accountGoogle")}
                </button>

                <div className="relative flex items-center" aria-hidden="true">
                  <div className="flex-grow border-t border-white/10"></div>
                  <span className="flex-shrink mx-4 text-[11px] tracking-[0.2em] text-white/40 uppercase">{getCopy(settings?.design, "accountOr")}</span>
                  <div className="flex-grow border-t border-white/10"></div>
                </div>

                <form onSubmit={handleSendMagicLink} className="space-y-3" noValidate={false}>
                  <label htmlFor="account-email" className="text-[11px] font-bold fm-muted uppercase tracking-[0.15em] block">{getCopy(settings?.design, "accountSignInLabel")}</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 fm-muted pointer-events-none" size={16} aria-hidden="true" />
                    <input
                      id="account-email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      inputMode="email"
                      required
                      placeholder={getCopy(settings?.design, "accountEmailPlaceholder")}
                      value={emailLinkInput}
                      onChange={(e) => setEmailLinkInput(e.target.value)}
                      className="w-full bg-white/[0.03] border border-white/10 py-3.5 pl-11 pr-4 text-sm text-white outline-none focus:border-white/40 transition-all"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={sendingLink || !emailLinkInput.trim()}
                    className="w-full bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-50 text-white py-3.5 text-[11px] font-black tracking-[0.2em] uppercase transition-all flex items-center justify-center gap-2"
                  >
                    {sendingLink ? <Loader2 size={14} className="animate-spin" /> : getCopy(settings?.design, "accountMagicLink")}
                  </button>
                  <p className="text-xs fm-muted leading-relaxed text-center">{getCopy(settings?.design, "accountEmailHint")}</p>
                </form>
              </>
            )}

            <div className="text-center">
              <Link to="/" className="text-[11px] tracking-[0.2em] text-white/40 hover:text-white uppercase transition-colors">
                {getCopy(settings?.design, "accountBackToStore")}
              </Link>
            </div>
          </div>
        </div>
        <div className="w-full relative z-10">
          <TemplateSections design={settings?.design} templateId="accountPage" books={books} />
          <GlobalSections design={settings?.design} books={books} />
        </div>
      </div>
    );
  }

  const design = settings?.design;
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const saved = books.filter(b => wishedIds.includes(b.id) && isLiveBook(b as any));
  const [latest, ...earlier] = orders;
  const allLoaded = !cursor && !remaining.length;
  const shownOrder = view === "order" ? orders.find(o => o.id === orderId || o.orderId === orderId) || (oneOrder && oneOrder.id === orderId ? oneOrder.order : undefined) : undefined;
  const name = firstName(profile, user);
  const heading = view === "order" ? (shownOrder ? orderTitle(shownOrder, copy) : copy("accountOrdersMenu"))
    : view === "home" ? (name ? copy("accountGreeting", { name }) : copy("accountTitle"))
    : copy({ orders: "accountHistory", saved: "accountWishlist", details: "accountDetails", bookings: "accountBookingsMenu", membership: "accountMemberHeading" }[view]);
  const shape = aspectRatioValue((design as any)?.storefront?.imageAspectRatio ?? (design as any)?.imageAspectRatio, "4 / 5");
  const waiting = <p role="status" className="fm-acct-sec fm-acct-wait"><Loader2 className="animate-spin" size={18} aria-hidden="true" /> {copy("accountHistoryLoading")}</p>;
  const failed = (
    <div role="alert" className="fm-acct-sec fm-acct-empty">
      <p>{copy("accountHistoryError")}</p>
      <button type="button" onClick={() => loadCustomerData(user)} className="fm-track-btn">{copy("accountHistoryRetry")}</button>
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
      <div className="fm-acct-wrap" style={{ maxWidth: contentMaxWidth({ ...(design || {}), ...((design as any)?.storefront || {}) }) }}>
        <AccountMenu design={design} onSignOut={leave} />
        <main className="fm-acct-page">
          <div {...regionProps("accountProfile")}>
            {!inChrome && <Link to="/" className="fm-acct-u">{copy("accountBackToStore")}</Link>}
            {(view === "order" || view === "orders") && <Link to={view === "order" ? ACCOUNT_PATHS.orders : ACCOUNT_PATHS.home} className="fm-acct-u">{view === "order" ? copy("accountHistory") : copy("accountTitle")}</Link>}
            <h1 ref={headingRef} tabIndex={-1} className={`fm-acct-h1${view === "order" ? " fm-acct-h1-long" : ""}`}>{heading}</h1>
          </div>

          {view === "home" && <>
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
            <SavedItems design={design} items={saved} limit={4} />
            <AccountLoyaltyHub design={design} loyaltySettings={(settings as any)?.loyalty} formatPrice={formatPrice} />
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
            <OrderView key={shownOrder.id} order={shownOrder} design={design} books={books} formatPrice={formatPrice} returns={settings?.returns}
              downloads={digitalItems[shownOrder.id] || []} onDownload={handleDownloadDigitalAsset} onBuyAgain={buyAgain} />
          ) : loadingData || oneOrder?.id !== orderId ? waiting : ordersError ? failed : (
            <div className="fm-acct-sec fm-acct-empty">
              <p className="fm-acct-soft">{copy("accountOrderMissing")}</p>
              <Link to={ACCOUNT_PATHS.orders} className="fm-track-btn">{copy("accountHistory")}</Link>
            </div>
          ))}

          {view === "saved" && <SavedItems design={design} items={saved} />}

          {view === "details" && <>
            <section className="fm-acct-sec fm-acct-part" aria-labelledby="fm-acct-address">
              <div {...regionProps("accountAddress")}>
                <h2 id="fm-acct-address" className="fm-acct-h2">{copy("accountAddressTitle")}</h2>
                <p className="fm-acct-soft" data-clarity-mask="true">{user.email}</p>
              </div>
              {loadingData && !profile ? waiting : <AddressForm design={design} value={addressForm} busy={savingAddress} onChange={setAddressForm} onSave={handleSaveAddress} />}
            </section>
            <YourDataCard design={design} user={user} />
          </>}

          {view === "bookings" && <AccountBookings design={design} user={user} />}
          {view === "membership" && <AccountMembership design={design} user={user} />}
        </main>
      </div>

      <TemplateSections design={design} templateId="accountPage" books={books} />
      <GlobalSections design={design} books={books} />
    </div>
  );
}
