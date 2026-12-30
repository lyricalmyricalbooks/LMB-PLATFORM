import { openEdge, openFace } from "./buttonStyleEverywhere";
import { PAGES_BASE } from "./languageAddress";
import { catName, categoryNames } from "./navItems";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { describedAlt } from "./photoAlt";
import { inEditorPreview } from "../../lib/trackingGuard";
import { relatedRow } from "./relatedArtist";
import { shownDetailRows } from "./detailRows";
import { detailFieldRows, fieldBadges, fieldShown, type FieldShown } from "./bookFields";
import { useBookFieldDefs } from "./useBookFieldDefs";
import { m } from "motion/react";
import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { bookInCategory, shopCollections } from "./categoryMembership.mjs";
import { collectionCategoryFor } from "./collectionRules";
import { STICKY_PHOTO_LAYOUTS, useStickyPhotos } from "./pdpStickyPhotos";
import toast from "react-hot-toast";
import { useParams, Link, useNavigate, useLocation } from "react-router";
import {
  ChevronLeft, ChevronRight, ShoppingBag, ArrowLeft,
  Package, Check, BookOpen, Globe, Ruler,
  Weight, Tag, Zap, Heart, ChevronDown, Minus, Plus, Bell, Maximize2, Play,
  FileText, Sparkles, Truck, MessageSquare
} from "lucide-react";
import { useCart, catalogUnitPrice, lineQuantityCap, backorderable } from "../../CartContext";
import { useCurrency } from "../../CurrencyContext";
import { PayLaterLine } from "./PayLaterLine";
import { PickSetLine } from "./PickSetLine";
import { payLaterKey } from "./payLater";
import { useSiteData } from "./useSiteData";
import { useSampleProduct } from "./previewSample";
import { StoreHeader } from "./StoreHeader";
import { pageGridOn } from "./pageGrid";
import { contentMaxWidth } from "./headerNav";
import { StoreFooter } from "./StoreFooter";
import { TemplateSections, GlobalSections } from "../../components/sectionRender";
import { SectionPageContext } from "../../components/sectionCopy";
import { ProductPartsContext } from "../../components/productParts";
import { useMissingRedirect } from "./useMissingRedirect";
import { getCopy } from "./storeCopy";
import { ShareMenu } from "./ShareMenu";
import { OptionPicker, choiceCells, choiceRow, variantBuyable } from "./OptionPicker";
import { isSwatchOptionName } from "./colorSwatches";
import { followInPage, siteHref } from "./siteHref";
import { letterWidth } from "./wallLayout";
import { WallProduct, WallWords } from "./ProductWall";
import { CardLines } from "./CardLines";
import { findVariant, isBookKind, photosForPicks, picksPossible, productKind, productOptions, usesOptionPicker, valueAvailable, valueMade, variantPicks, type OptionPicks } from "../../../shared/productOptions";
import { preorderActive, releaseDateOf, formatReleaseDate } from "./preorder";
import { comingSoonActive, exampleProductOnly } from "./comingSoon";
import { designNumber } from "./designNumber";
import { placeholderImage } from "./constants";
import type { Book } from "./types";
import { trackBookView } from "../../lib/recentlyViewed";
import { useWishlist } from "../../lib/wishlist";
import { shopOrigin } from "../../lib/canonicalUrl";
import { bookMetadata, bookStructuredData, bookVideoData, breadcrumbData, canonicalUrl, creatorLinks, defaultBookTitle, returnPolicyData, shippingDetailsList } from "../../lib/bookSeo";
import { findCountry } from "./shippingZones";
import { ExpressCheckoutBar } from "../../components/ExpressCheckoutBar";
import { buildBuyBoxTrust } from "./buyBoxTransparency";
import { editionSummary } from "../../../shared/specialEditions";
import { parseWeightGrams } from "./shippingEngine";
import { catalogFulfillmentItems } from "./checkoutFulfillment";
import { loadShippingProfiles } from "./shippingProfilesLoad";
import { loadAutomaticOffers } from "./automaticOffersLoad";
import { reviewsApi } from "../../lib/reviews";
import { useSEO } from "../../lib/seo";
import { funnelApi } from "../../lib/commerce";
import ReviewsSection from "./ReviewsSection";
import { goToReviewForm, ReviewPhotosBand } from "./ReviewPhotos.tsx";
import { PhotoLightbox } from "./PhotoLightbox";
import { galleryPhotos, isVideoItem, muteVideo } from "./bookVideo";
import { PhotoCarousel } from "./PhotoCarousel";
import { PhotoMagnifier } from "./PhotoMagnifier.tsx";
import { magnifierLevel, magnifierOn } from "./photoMagnifier";
import RecentlyViewedRow from "./RecentlyViewedRow";
import BackInStockForm from "./BackInStockForm";
import PickupAvailability from "./PickupAvailability.tsx";
import { isPickupItem, pickupSpots } from "./pickupAvailability";
import PdpFreeShipping from "./extras/pdp-free-shipping/PdpFreeShipping.tsx";
import { madeToOrderTime } from "./madeToOrder";
import PdpShipBy from "./extras/pdp-ship-by/PdpShipBy";
import PdpAskQuestion from "./extras/pdp-ask-question/PdpAskQuestion";
import PdpBulkQuote from "./extras/pdp-bulk-quote/PdpBulkQuote";
import { wallViewOf } from "./extras/pdp-wall-view/wall";
import PdpInBag from "./extras/pdp-in-bag/PdpInBag";
import RepeatChoice from "./extras/pdp-repeat/RepeatChoice";
import { repeatOfferFor, repeatUnitPrice } from "../../../shared/repeatDeliveries";
import { extraOn } from "../../../shared/extraFeatures";
import { featureOn } from "../../../shared/featureSwitches";
import PayWhatYouWant from "./extras/pdp-pay-what-you-want/PayWhatYouWant";
import MemberFree from "./extras/pdp-member-free/MemberFree";
import { returnsPromise } from "../../../shared/returnRequests";
import { memberFreeProduct } from "../../../shared/membershipRules";
import { useMembershipsLive } from "./membershipLive";
import PdpSample from "./extras/pdp-sample/PdpSample";
import { productSample } from "./extras/pdp-sample/sample";
import { readAmount } from "./extras/pdp-pay-what-you-want/payWhatYouWantBox";
import { paysWhatTheyWant } from "../../../shared/payWhatYouWant";
import PdpPaymentIcons from "./extras/pdp-payment-icons/PdpPaymentIcons";
import { resolveFooterBadges } from "./paymentBadges";
import PdpTaxNote from "./extras/pdp-tax-note/PdpTaxNote.tsx";
import OrderLimitNote from "./extras/pdp-order-limit/OrderLimitNote.tsx";
import { limitRoom, lineLimitOf, productLimitOf, sizeLimitOf } from "../../../shared/orderLimit";
import { taxCollectionOn } from "./taxRate";
import SaleEndsLine from "./extras/pdp-sale-countdown/SaleEndsLine";
import ReleaseCountdownText from "./extras/pdp-release-countdown/ReleaseCountdownText";
import EarlyAccessBox, { EarlyLimit, type EarlyState } from "./extras/pdp-early-access/EarlyAccessBox";
import { keepLeaveLink } from "./launchList";
import { earlyPiecesLeft, keepLinkedPass, useEarlyAccess } from "./earlyAccess";
import LaunchList from "./extras/pdp-launch-list/LaunchList";
import LaunchCountdownText from "./extras/pdp-launch-countdown/LaunchCountdownText";
import { pdpFreeShipping } from "./extras/pdp-free-shipping/pdpFreeShipping";
import { pdpPolicyEntries } from "./pdpPolicyTab";
import { policyHtml, policySlug, policyTitle } from "./policyPages";
import { needsChoice as hasChoices, quickAddChoice } from "./buyable";
import { buildStorefrontTokenVars, STOREFRONT_TOKEN_CSS } from "./themeTokens";
import { themeStyleCss } from "./templateStyles";
import { StorefrontOverrides } from "./StorefrontOverrides";
import { resolveProductDesign } from "./surfaceDesign";
import { bookTemplateSurface, previewTemplate } from "./templateAlternates";
import { blockLabel, cardSections, productBlocks, ruledSections, type ProductBlock } from "./productBlocks";
import { resolveDynamicSettings } from "./dynamicSources";
import { aspectRatioValue } from "./imageAspect";
import { aspectNumber, frameAspect, frameMode, photoRatio } from "./photoFrame";
import { regionProps, regionVisible } from "./storefrontRegions";
import { orderTabs } from "./pdpTabOrder";
import { DescriptionText } from "./DescriptionText";
import DescriptionFold from "./DescriptionFold.tsx";
import { googleFontHref } from "./fonts";
import { trackStart } from "./headerOffset";
import { BandWord, StandingProducts } from "./ColourBands";
import { accentPanel, bandVars, productColour } from "./bandLayout";
import { lineSizes, roomVars } from "./roomLayout";
import { ProductRows } from "./ProductRows";
import { HalfPicture, HalfRows } from "./Halves";
import { nameFit } from "./rowLayout";
import { productPageCss, productPageFontNames, photosOnTop, productPageLayout, panelsOn, groupedLayout, drawnLayout, photosFromEdge, titleFitSize } from "./productPageStyle";
import { roomForBar } from "./roomForBar";
import { softSignupBoxCss } from "./softPagesStyle";
import { contrastRatio, schemeButtonColors } from "./colorSchemes";

import { findProduct } from "./productRoutes";
import { bookAddOns, bundleWeightGrams, isBundle, isGiftCardProduct, saleActive, saleEndDate, variantSalePrice, type GiftCardDetails } from "./promotions";
import { displayPrice, salePercentOff, showsSale } from "./displayPrice";
import { amountText, minSteps, perLabel, pricePerUnit, soldAmount } from "../../../shared/soldByAmount";
import { ga4Once, ga4PageNotFound, ga4PdpInteract, pdpTabName } from "../../lib/ga4";
import { adPixelsEvent, adProduct } from "../../lib/adPixels";
import { SoldOutBadge, SoldOutVeil } from "./SoldOutBadge";
import { AddOnPicker, BoxSetContents, GiftCardForm, addOnRequest, giftFormValid, missingWording, type AddOnPicks } from "./ProductOptions";
import { gridPhotoSizes, THUMB_PHOTO_SIZES, pdpPhotoSizes, photoSrcSet, smallPhotoUrl } from "./photoSources";
import { adjustStyle, framingStyle, motionFraming } from "./photoFraming";
import { PhotoToneDefs } from "./PhotoToneDefs";
import { ThumbStrip } from "./ThumbStrip.tsx";
import { PHONE_MAX } from "./breakpoints";
import { productHref, productSegment, variantFromSearch, withVariant } from "../../lib/productHref";
import { platformTakesCards, shopCurrency, homeCountryName } from "../../../lib/shopProfile";
import { noteLook } from "../../lib/stillThinking";
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** The title's inline variables: Studio's "Title size" preset and the phone cap that keeps its longest word whole. */
function titleStyle(autoSize: string | undefined, title: unknown, letter?: number): React.CSSProperties | undefined {
  const fit = titleFitSize(title, letter);
  if (!autoSize && !fit) return undefined;
  return { ...(autoSize ? { "--pdp-title-auto": autoSize } : {}), ...(fit ? { "--pdp-title-fit": fit } : {}) } as React.CSSProperties;
}

const WallStrip = lazy(() => import("./extras/pdp-wall-view/WallStrip"));

// ── small helper ────────────────────────────────────────────────────────────
function SpecItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 bg-white/[0.03] border border-white/[0.07] rounded-2xl p-4 hover:border-white/[0.14] transition-colors">
      <div className="flex items-center gap-2 text-white/30">
        {icon}
        <span className="text-[8px] font-black tracking-[0.35em] uppercase">{label}</span>
      </div>
      <p className="text-[13px] font-medium text-white/80 leading-tight whitespace-pre-line">{value}</p>
    </div>
  );
}

// ── main ────────────────────────────────────────────────────────────────────
export default function BookDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { books, settings, pages, loading: siteLoading, fresh, loadError, retry } = useSiteData();
  const { addToCart, setIsCartOpen, cart } = useCart();
  const { currency, formatPrice, formatBookPrice, getBookPrice, convertPrice } = useCurrency();

  const primaryColor  = settings?.design?.primaryColor || "#e8402a";

  const [activePhoto, setActivePhoto] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  // Which photo the viewer opens on when all of them are laid out on the page (a grid or a column).
  const [lightboxAt, setLightboxAt] = useState(0);
  // A format with its own photo shows it when chosen; picking a thumbnail afterwards wins.
  const [variantPhotoPinned, setVariantPhotoPinned] = useState(true);
  const pickPhoto = (next: number | ((p: number) => number)) => { setVariantPhotoPinned(false); setActivePhoto(next as any); };
  const [added, setAdded]             = useState(false);
  // Coming soon: the button opens the "email me when it's out" signup.
  const [soonOpen, setSoonOpen]       = useState(false);
  const [addingBoth, setAddingBoth]   = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  // Width ÷ height of each product photo, measured once it loads (adaptive frames, photoFrame.ts).
  const [photoRatios, setPhotoRatios] = useState<Record<string, number>>({});
  // The gallery whose remaining photos the shopper has reached for (see the loading-ahead effect below).
  const [warmGalleryKey, setWarmGalleryKey] = useState("");
  const notePhotoSize = (url: string | undefined, el: HTMLImageElement | null) => {
    const r = el ? photoRatio(el.naturalWidth, el.naturalHeight) : undefined;
    if (url && r !== undefined) setPhotoRatios((prev) => (prev[url] === r ? prev : { ...prev, [url]: r }));
  };
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  const [qty, setQty]                 = useState(1);
  // Buy-card extras: ticked add-ons (with inscription wording) and a gift card's recipient.
  const [addOnPicks, setAddOnPicks]   = useState<AddOnPicks>({});
  const [addOnError, setAddOnError]   = useState("");
  // Pay what you want (Digital D2): what the buyer typed, and why it can't be used ("low" | "high" | "number").
  const [pwywTyped, setPwywTyped]     = useState("");
  const membershipsLive = useMembershipsLive();
  // Repeat deliveries: "" = just this once, else how often ("1m").
  const [repeatPick, setRepeatPick]   = useState("");
  const [pwywError, setPwywError]     = useState("");
  const [editionError, setEditionError] = useState("");
  // Option buttons (plan 10.2): the shopper's picks so far, for a product saved with options (Size, Colour).
  const [optionPicks, setOptionPicks] = useState<OptionPicks>({});
  const emptyGift: GiftCardDetails = { recipientName: "", recipientEmail: "", senderName: "", message: "" };
  const [giftForm, setGiftForm]       = useState<GiftCardDetails>(emptyGift);
  const [giftError, setGiftError]     = useState("");

  // The designer can ask this product to look sold out, on sale… while that is being styled (previewSample.ts); "" on the shop.
  const [book, sampleName] = useSampleProduct<Book | undefined>(findProduct(books, slug, new URLSearchParams(window.location.search).get("preview") === "true"), books);
  // A book published after this browser cached the catalog isn't in that cache yet: keep showing
  // Loading (and stay indexable) until this mount's fresh read, rather than a false "not found" + noindex.
  const loading = siteLoading || (!book && !fresh);
  useMissingRedirect(!book && !loading && !loadError);
  const sectionPage = useMemo(() => ({ book }), [book]);
  // The shop's own product details (Books › edit › More details): asked for only when this product has answers.
  const fieldDefs = useBookFieldDefs(settings, !!book && Object.keys((book as any).custom || {}).length > 0);

  // Keep the chosen edition's data fresh after a refresh, and start each edition at quantity 1.
  useEffect(() => {
    if (!selectedVariant) return;
    const fresh = (book?.variants || []).find((v: any) => v.id === selectedVariant.id);
    if (fresh && fresh !== selectedVariant) setSelectedVariant(fresh);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book]);
  useEffect(() => { setQty(1); setVariantPhotoPinned(true); }, [selectedVariant?.id]);
  // A new book starts with no extras, an empty gift form, no typed amount and just this once.
  useEffect(() => { setAddOnPicks({}); setAddOnError(""); setGiftForm(emptyGift); setGiftError(""); setSoonOpen(false); setPwywTyped(""); setPwywError(""); setRepeatPick(""); }, [book?.id]);

  // Studio 2.8: the book's alternate template (Books › edit › Page template); the Studio preview can ask for one.
  const productSurface         = bookTemplateSurface(settings?.design, book, previewTemplate());
  const storefrontDesign       = resolveProductDesign(settings?.design, productSurface);
  const productImageLayout     = storefrontDesign.productImageLayout     || "slider";
  const productContentPosition = storefrontDesign.productContentPosition || "right";
  const onTop                  = photosOnTop(storefrontDesign);
  const showSoldOutBadge       = storefrontDesign.showSoldOutBadge       ?? true;
  const showSocialShare        = storefrontDesign.showSocialShare        ?? true;
  const showPdpWishlist        = storefrontDesign.showPdpWishlist        ?? true;
  const showBackInStock        = (storefrontDesign.showBackInStock ?? true) && featureOn(settings, "backinstock");
  const showComingSoonSignup   = (storefrontDesign.showComingSoonSignup ?? true) && featureOn(settings, "launches");
  const showPdpPickup          = storefrontDesign.showPdpPickup === true;
  const showPdpFreeShipping    = storefrontDesign.showPdpFreeShipping === true;
  const showPdpShipBy          = storefrontDesign.showPdpShipBy === true;
  const showPdpAskQuestion     = storefrontDesign.showPdpAskQuestion === true;
  const showPdpBulkQuote       = storefrontDesign.showPdpBulkQuote === true;
  const showPdpInBag           = storefrontDesign.showPdpInBag === true;
  const showPdpPaymentIcons    = storefrontDesign.showPdpPaymentIcons === true;
  const showPdpTaxNote         = storefrontDesign.showPdpTaxNote === true;
  const ruledCls               = storefrontDesign.pdpRuledEveryLine === true ? " fm-pdp-desc-ruled" : "";
  const showPdpPolicyTab       = storefrontDesign.showPdpPolicyTab === true;
  const showPdpArtistBio       = storefrontDesign.showPdpArtistBio !== false;
  const showPdpSizeGuide       = storefrontDesign.showPdpSizeGuide !== false;

  // Autonomy controls for book detail page
  const showAmbientGlow        = storefrontDesign.showAmbientGlow        ?? settings?.design?.showAmbientGlow        ?? true;
  const glowOpacity            = (storefrontDesign.glowIntensity ?? settings?.design?.glowIntensity ?? 18) / 100;
  const showSpecs              = storefrontDesign.showSpecs              ?? settings?.design?.showSpecs              ?? true;
  // The row under the product wears the shop page's own photo corners (Product cards & grid › Card corners) when set.
  const relatedCorners         = storefrontDesign.cardRadius == null ? null : Math.max(0, Math.min(30, Number(storefrontDesign.cardRadius) || 0));
  const showBundleWidget       = storefrontDesign.showBundleWidget       ?? settings?.design?.showBundleWidget       ?? true;

  // Redesign autonomy settings
  const productTitleSize       = storefrontDesign.productTitleSize       || "large";
  const productAlignment       = storefrontDesign.productAlignment       || "left";
  const productSubtitleWeight  = storefrontDesign.productSubtitleWeight  || "light";
  const productBorderRadius    = storefrontDesign.productBorderRadius    ?? settings?.design?.productBorderRadius ?? 32;
  const productImageGlowColor  = storefrontDesign.productImageGlowColor  || primaryColor;
  const productImageShadow     = storefrontDesign.productImageShadow     || "none";
  // Related photos keep their big shadow unless Image shadow is chosen on purpose (Gallery picks "None", 2 December 2026).
  const relatedPhotoShadow = ({ none: "shadow-none", sm: "shadow-sm", md: "shadow-md", lg: "shadow-lg", xl: "shadow-xl" } as Record<string, string>)[storefrontDesign.productImageShadow] || "shadow-xl";
  // "Image zoom" off turns the hover zoom off entirely, whatever the zoom amount is set to.
  // Style › Book page · photos & layout › Photos › Zoom follows the mouse (off by default): it replaces the
  // gentle hover zoom, so the two never stack.
  const pdpMagnifier           = magnifierOn(storefrontDesign);
  const pdpMagnifierLevel      = magnifierLevel(storefrontDesign);
  const productImageHoverScale  = storefrontDesign.showZoom === false || pdpMagnifier ? 1 : (storefrontDesign.productImageHoverScale ?? 1.05);
  const productFrameMode       = frameMode(storefrontDesign.productImageFrameMode);
  const productImageFitClass   = storefrontDesign.productImageFit === "contain" ? "object-contain" : "object-cover";
  const productImageFit        = storefrontDesign.productImageFit === "contain" ? "contain" : "cover";
  const productImageMaxWidth   = Math.max(320, Math.min(900, Number(storefrontDesign.productImageMaxWidth) || 560));
  const productImageAspect     = aspectRatioValue(storefrontDesign.productImageAspect && storefrontDesign.productImageAspect !== "grid" ? storefrontDesign.productImageAspect : storefrontDesign.imageAspectRatio || "3:4");
  // A measured shape wins over the saved one (it is what the shopper sees); they agree for every normal photo.
  const frameFor = (url: string | undefined) =>
    frameAspect(productFrameMode, url ? (photoRatios[url] ?? savedRatios[url]) : undefined, productImageAspect, storefrontDesign.productImageAspectLandscape);
  // The main photo's `sizes` uses the saved shape only, so it never changes (and re-downloads) as photos load.
  const photoSizes = (photo: any) => {
    const ratio = photo?.url ? savedRatios[photo.url] : undefined;
    const frame = aspectNumber(frameAspect(productFrameMode, ratio, productImageAspect, storefrontDesign.productImageAspectLandscape));
    return pdpPhotoSizes({ maxWidth: productImageMaxWidth, photoRatio: ratio, frameRatio: frame, cover: productImageFit === "cover" });
  };
  const productDetailsLayout   = storefrontDesign.productDetailsLayout   || "tabs";
  const productCtaAnimation    = storefrontDesign.productCtaAnimation    || "none";
  const productCtaWidth        = storefrontDesign.productCtaWidth        || "full";
  // Style › Product page › Edition picker: "dropdown" makes the shopper choose an edition themselves.
  const editionDropdown        = storefrontDesign.pdpEditionPicker === "dropdown";
  const editionShowPrice       = storefrontDesign.pdpChipShowPrice !== false;
  // Style › Product page › Sticky add-to-bag bar: a bar that follows the shopper once the buy button has scrolled away.
  const stickyBar              = storefrontDesign.pdpStickyBar === true;
  const stickyPhoneOnly        = storefrontDesign.pdpStickyPhoneOnly !== false;
  // Style › Product page › "Buy it now" button: adds the chosen copy and opens checkout straight away.
  const showBuyNow             = storefrontDesign.pdpShowBuyNow === true;
  // A search result for another size of the product already open changes only this part of the address.
  const linkedVariant = book ? variantFromSearch(book.variants, location.search)?.id : undefined;
  // Keyed on the book's id: a background catalog refresh hands us a new book
  // object, and that must not snap the shopper's chosen edition back to the first.
  useEffect(() => {
    // A "?variant=<id>" link (sizes and colours plan step 6) opens on that combination.
    const linked = book ? variantFromSearch(book.variants, location.search) : null;
    if (book && usesOptionPicker(book)) {
      // A product with options starts on its first combination that can be bought (else the first one).
      const first = linked || (editionDropdown && book.variants!.length > 1 ? null : (book.variants!.find(variantBuyable) || book.variants![0]));
      setSelectedVariant(first);
      setOptionPicks(variantPicks(first, productOptions(book)) || {});
    } else if (book?.variants && book.variants.length > 0) {
      setSelectedVariant(linked || (editionDropdown && book.variants.length > 1 ? null : book.variants[0]));
    } else {
      setSelectedVariant(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id, editionDropdown, sampleName, linkedVariant]);
  const productCtaSize         = storefrontDesign.productCtaSize         || "large";
  const productBundleLayout    = storefrontDesign.productBundleLayout    || "bordered";
  const showQtyStepper         = storefrontDesign.showQtyStepper         ?? settings?.design?.showQtyStepper         ?? false;
  // Sold by the metre or the gram: the stepper is always shown and counts the amount, from the smallest one up,
  // and prices read per metre or per 100 g (the product's own price is the price of one step).
  const amount = soldAmount(book);
  const qtyStepper = showQtyStepper || !!amount;
  const qtyMin = minSteps(amount);
  const bookPriceText = (ignoreSale = false) => formatBookPrice(book, ignoreSale);
  const editionPriceText = (price: number) => amount ? `${formatPrice(pricePerUnit(amount, price))} / ${perLabel(amount)}` : formatPrice(price);
  const productDescriptionStyle = storefrontDesign.productDescriptionStyle || settings?.design?.productDescriptionStyle || "plain";

  // Tab & Accordion states
  const [detailsTab, setDetailsTab] = useState<"description" | "artist" | "size" | "specs" | "policies" | "reviews">("description");
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({
    description: true,
    specs: false,
    reviews: false
  });
  const toggleAccordion = (section: string) => {
    setOpenAccordions(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const buttonBg = storefrontDesign?.buttonColor || settings?.design?.buttonColor || settings?.design?.primaryColor || "#e8402a";
  const buttonText = storefrontDesign?.buttonTextColor || settings?.design?.buttonTextColor || "#000000";
  const buttonRadius = Math.max(0, Math.min(999, storefrontDesign?.buttonRadius ?? settings?.design?.buttonRadius ?? 999));
  const buttonStyle = storefrontDesign?.buttonStyle || settings?.design?.buttonStyle || "solid";
  const buttonUppercase = storefrontDesign?.buttonUppercase ?? settings?.design?.buttonUppercase ?? true;
  const buttonShadow = storefrontDesign?.buttonShadow ?? settings?.design?.buttonShadow ?? true;

  const storefrontBg       = settings?.design?.backgroundColor || "#050508";
  const storefrontText     = settings?.design?.textColor || "#ffffff";

  const btnHoverBg = settings?.design?.buttonHoverBgColor || "#C1BBBB";
  const btnHoverText = settings?.design?.buttonHoverTextColor || "#FFFFFF";
  const badgeTextPrimary = settings?.design?.badgeTextPrimary || "#000000";
  const badgeBgPrimary = settings?.design?.badgeBgPrimary || "#F63737";
  const badgeTextSecondary = settings?.design?.badgeTextSecondary || "#000000";
  const badgeBgSecondary = settings?.design?.badgeBgSecondary || "#E0E0E0";
  const lowInventoryColor = settings?.design?.lowInventoryColor || "#056FFA";
  const borderColor = settings?.design?.borderColor || "rgba(255,255,255,0.05)";
  const linkHoverColor = settings?.design?.linkColorHover || "#F61515";

  // Merge top-level design with storefront-level overrides so tokens can be set
  // at either level (storefront wins).
  const tokenSource = { ...(settings?.design || {}), ...(storefrontDesign || {}) };
  // Visibility and words follow the template being shown, including an alternate template's own settings (2.8/2.9).
  const regionDesign = tokenSource;
  const inPreview = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "true";
  // Early access: the personal link's pass is kept in this browser and leaves the address, so a copied link isn't theirs.
  const early = useEarlyAccess(book);
  const earlyLeft = early ? earlyPiecesLeft(book) : null;
  const earlyMine = early?.max ? early.max - early.bought : Infinity;
  const earlyState: EarlyState | null = !early ? null : earlyMine <= 0 ? "done" : earlyLeft === 0 ? "gone" : "open";
  useEffect(() => {
    if (!book?.id || inPreview) return;
    const search = keepLeaveLink(book.id, keepLinkedPass(book.id, location.search));
    if (search !== location.search) navigate({ pathname: location.pathname, search, hash: location.hash }, { replace: true, preventScrollReset: true });
  }, [book?.id, location.search]);
  // Add to bag sits in the buy card: when the buy card follows a colour scheme, it uses the scheme's
  // button roles (the inline --btn-* would otherwise override the variables schemeCss puts on the card).
  const buyButton = schemeButtonColors(tokenSource, "buyCard", { bg: buttonBg, text: buttonText });
  // Same column as the header (Style › Layout › Content width) so the page lines up with the logo.
  const pageMaxWidth = contentMaxWidth(tokenSource);

  // Catalogue-card layout (Studio › Style › Product page · buy card & details).
  const pdpShowBackLink   = tokenSource.pdpShowBackLink   ?? true;
  const pdpShowBreadcrumb = tokenSource.pdpShowBreadcrumb ?? true;
  const pdpShowBackArrow  = tokenSource.pdpShowBackArrow  ?? true;
  const crumbSeparator    = getCopy(settings?.design, "pdpCrumbSeparator");
  const pdpShowTag        = tokenSource.pdpShowTag        ?? true;
  const pdpTagStyle       = tokenSource.pdpTagStyle === "outline" ? "outline" : "filled";
  const pdpShowStock      = tokenSource.pdpShowStock      ?? true;
  const pdpRuledRows      = tokenSource.pdpRuledRows      !== false;
  const pdpShowCaption    = tokenSource.pdpShowCaption    ?? true;
  const pdpThumbPosition  = tokenSource.pdpThumbPosition  || "side";
  // Room the side thumbnail rail takes from the photo column (Style › Thumbnail size; 64px → 90px).
  const thumbRailWidth    = Math.min(160, Math.max(40, Number(tokenSource.pdpThumbSize) || 64)) + 26;
  // Studio › Style › Book page · photos & layout › Gap between thumbnails / Thumbnail shape.
  const thumbGap          = Math.min(24, Math.max(0, Number(tokenSource.pdpThumbGap ?? 10) || 0));
  const thumbAspect       = tokenSource.pdpThumbShape ? aspectRatioValue(tokenSource.pdpThumbShape, productImageAspect) : productImageAspect;
  // Style › Thumbnails on phones (pdpThumbsPhone): "row" keeps one sideways line on phones even when
  // "Thumbnails on several rows" is on (CSS in productPageStyle.ts `phoneThumbsCss`; ThumbStrip then sizes a line).
  const thumbsPhoneRow    = tokenSource.pdpThumbsPhone === "row";
  const [onPhone, setOnPhone] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(`(max-width:${PHONE_MAX}px)`).matches);
  // Style › Product details tabs › On phones (productDetailsLayoutPhone): "accordions" folds the tabs open one under
  // another on phones, where a row of tabs wraps (plan "Starters on par", step 6). Computers keep the tabs.
  const phoneFoldOpen     = productDetailsLayout === "tabs" && tokenSource.productDetailsLayoutPhone === "accordions";
  const detailsLayout     = phoneFoldOpen && onPhone ? "accordions" : productDetailsLayout;
  useEffect(() => {
    if (!(thumbsPhoneRow || phoneFoldOpen) || typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(`(max-width:${PHONE_MAX}px)`);
    const sync = () => setOnPhone(query.matches);
    sync();
    query.addEventListener?.("change", sync);
    return () => query.removeEventListener?.("change", sync);
  }, [thumbsPhoneRow, phoneFoldOpen]);
  // Style › Book page › "You may also like" heading: a small label (as before) or a section heading in the heading font.
  const relatedAsHeading  = tokenSource.relatedHeadingStyle === "heading";
  const pdpDetailsBelow   = (tokenSource.pdpDetailsPlacement || "below") === "below";
  const pdpSpecsRecord    = (tokenSource.pdpSpecsStyle || "record") === "record";
  const pdpShowDetailIcons = tokenSource.pdpShowDetailIcons === true;
  const headingFontName   = tokenSource.headingFont || tokenSource.font || tokenSource.bodyFont;
  // The body font is loaded and given a real fallback: a bare family name the page never loaded drew tabs, "Frequently
  // bought together" and related products in the browser's default serif (plan "Starters on par", step 1).
  const photoColumnRef    = useRef<HTMLDivElement | null>(null);
  const infoColumnRef     = useRef<HTMLDivElement | null>(null);
  const stickyPhotos      = useStickyPhotos(photoColumnRef, infoColumnRef, (STICKY_PHOTO_LAYOUTS as readonly string[]).includes(productPageLayout(tokenSource)));
  const bodyFontName      = tokenSource.font || tokenSource.bodyFont || "Inter";
  const pageFontNames     = Array.from(new Set([headingFontName, bodyFontName, tokenSource.navFont, tokenSource.wordmarkFont, ...productPageFontNames(tokenSource)].filter(Boolean).map(String)));
  const titleAutoSize     = productTitleSize === "medium" ? "clamp(28px, 3.4vw, 44px)" : productTitleSize === "xlarge" ? "clamp(40px, 6vw, 84px)" : undefined;

  const css = `
    [data-fm-store] {
      ${buildStorefrontTokenVars(tokenSource)}
      --bg-color: ${storefrontBg};
      --text-color: ${storefrontText};
      --link-hover-color: ${linkHoverColor};
      --border-color: ${borderColor};
      --btn-hover-bg: ${btnHoverBg};
      --btn-hover-text: ${btnHoverText};
      --badge-text-primary: ${badgeTextPrimary};
      --badge-bg-primary: ${badgeBgPrimary};
      --badge-text-secondary: ${badgeTextSecondary};
      --badge-bg-secondary: ${badgeBgSecondary};
      --low-inventory-color: ${lowInventoryColor};
      --btn-bg: ${buttonBg};
      --btn-text: ${buttonText};
      --body-font: '${String(bodyFontName).replace(/['"\\;{}<>]/g, "")}', system-ui, -apple-system, 'Segoe UI', sans-serif;
      --heading-font: ${headingFontName ? `'${String(headingFontName).replace(/['"\\;{}<>]/g, "")}', Impact, sans-serif` : "inherit"};
    }
    [data-fm-store] :where(h1,h2,h3,h4,h5,h6){font-family:var(--heading-font);}
    ${tokenSource.navFont ? `[data-fm-store] header[data-section="navigation"]{font-family:'${String(tokenSource.navFont).replace(/['"\\;{}<>]/g, "")}',sans-serif;}` : ""}
    [data-fm-store] .custom-btn {
      background-color: var(--btn-bg) !important;
      color: var(--btn-text) !important;
      border: var(--btn-border) !important;
      box-shadow: var(--btn-shadow) !important;
    }
    [data-fm-store] .custom-btn:hover {
      background-color: var(--btn-hover-bg) !important;
      color: var(--btn-hover-text) !important;
      box-shadow: none !important;
    }
    ${STOREFRONT_TOKEN_CSS}
    ${themeStyleCss(tokenSource as any)}
    ${productPageCss(tokenSource)}
    ${softSignupBoxCss(tokenSource)}
  `;

  // Products round two, step 12, "Goes well with": the owner's picks, else the same collection, then category.
  const collectionList = useMemo(() => shopCollections((settings as any)?.collections), [settings]);
  const related = relatedRow(book, books, { byArtist: storefrontDesign.relatedByArtist === true, collections: collectionList });
  // The related row follows the shop grid's "Add to bag" switch (Style › Book cards in the shop grid): one tap adds.
  const relatedQuickAdd = storefrontDesign.showQuickAdd === true;
  // Style › Product page › You may also like › How many (`relatedLimit`): four unless fewer are chosen.
  const otherBooks = related.books.slice(0, Math.max(1, Math.min(4, Number(tokenSource.relatedLimit) || 4)));

  const { has: isWished, toggle: toggleWish } = useWishlist();
  const wished = book ? isWished(book.id) : false;

  // ── catalogue-card helpers ─────────────────────────────────────────────────
  const bk            = (book || {}) as any;
  // Only real shop categories (Studio › Menus › Shop categories) — never old genre tags like "Photography".
  const configuredCategories = settings?.design?.categories;
  const shopCats      = (Array.isArray(configuredCategories) ? configuredCategories : []).filter((c: any) => !categoryNames(c).includes("PUBLICATIONS"));
  const safeBookCategories = Array.isArray(bk.categories) ? bk.categories : [];
  const shopCat       = shopCats.find((c: any) => safeBookCategories.some((t: string) => categoryNames(c).includes(t)));
  const categoryLabel: string | undefined = shopCat ? catName(shopCat) : undefined;
  // The collection a product's page leads back to: its category, else the first of the owner's own collections it is in.
  const ownCollection = book && !shopCat ? collectionList.find((c: any) => !c.hidden && c.slug && bookInCategory(book, collectionCategoryFor(c, shopCats))) : undefined;
  const crumb = categoryLabel ? { name: categoryLabel, slug: slugify(categoryLabel) } : ownCollection ? { name: ownCollection.name, slug: ownCollection.slug } : null;

  // Approved reviews feed the search-result star rating; the snapshot waits for this read.
  const [seoReviews, setSeoReviews] = useState<{ bookId: string; list: any[]; summary: { count: number; average: number } | null } | null>(null);
  const reviewsOn = featureOn(settings, "reviews");
  useEffect(() => {
    if (!book?.id) return;
    if (!reviewsOn) { setSeoReviews({ bookId: book.id, list: [], summary: null }); return; }
    let cancelled = false;
    // The newest reviews give the snippets; Firestore's own count/average give the star rating over all of them.
    Promise.all([reviewsApi.listApproved(book.id), reviewsApi.summary(book.id).catch(() => null)])
      .then(([list, summary]) => { if (!cancelled) setSeoReviews({ bookId: book.id, list, summary }); })
      .catch(() => { if (!cancelled) setSeoReviews({ bookId: book.id, list: [], summary: null }); });
    return () => { cancelled = true; };
  }, [book?.id, reviewsOn]);
  const reviewsReady = !!book && seoReviews?.bookId === book.id;

  // Shipping rules (Settings › Shipping) give the search listing what one copy costs to ship within the shop's
  // own country (Text & labels › Site & sharing › shipping on book listings). The snapshot waits for this read too.
  const [shippingProfiles, setShippingProfiles] = useState<any[] | null | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    loadShippingProfiles().then((profiles) => { if (!cancelled) setShippingProfiles(profiles); });
    return () => { cancelled = true; };
  }, []);
  const shopCountry = findCountry(String(settings?.location?.country || homeCountryName()))?.code;
  const seoShipping = useMemo(() => {
    if (!book || !shippingProfiles || !String(getCopy(settings?.design, "seoShippingOnListings")).trim()) return null;
    const variant = selectedVariant || null;
    const unit = catalogUnitPrice(book, variant || undefined);
    if (!Number.isFinite(unit)) return null;
    const line = catalogFulfillmentItems([{ id: book.id, variantId: variant?.id, price: unit, quantity: 1 }], new Map([[book.id, book]]))?.[0];
    if (!line?.physical) return null;
    const weightGrams = parseWeightGrams(variant?.weight) ?? parseWeightGrams((book as any).weight) ?? bundleWeightGrams(book, new Map(books.map((b: any) => [b.id, b])));
    return shippingDetailsList({ price: unit, quantity: 1, shippingProfileId: (book as any).shippingProfileId || null, weightGrams },
      { country: String(settings?.location?.country || homeCountryName()), state: settings?.location?.state, zip: settings?.location?.zip }, shippingProfiles,
      { currency: shopCurrency(), handlingDays: getCopy(settings?.design, "seoHandlingDays"), liveCountries: settings?.liveRateCountries });
  }, [book, selectedVariant, shippingProfiles, settings, books]);
  // Free-shipping line (off by default): the bag's printed books count toward the shop-wide threshold.
  const [autoOffers, setAutoOffers] = useState<any[] | null>(null);
  useEffect(() => {
    if (!showPdpFreeShipping || inEditorPreview()) return;
    let live = true;
    loadAutomaticOffers().then((offers) => { if (live) setAutoOffers(offers); });
    return () => { live = false; };
  }, [showPdpFreeShipping]);
  const freeShipInfo = useMemo(() => {
    if (!showPdpFreeShipping || !book) return null;
    const bagItems = catalogFulfillmentItems(cart, new Map((books || []).map((b: any) => [b.id, b])));
    return pdpFreeShipping(shippingProfiles, book, selectedVariant, bagItems, autoOffers);
  }, [showPdpFreeShipping, book, selectedVariant, shippingProfiles, cart, books, autoOffers]);
  const siteBase = new URL(PAGES_BASE, shopOrigin()).href;

  const bookUrl = canonicalUrl(new URL(`${PAGES_BASE}${productSegment()}/${encodeURIComponent(book?.slug || book?.id || slug || "")}`, shopOrigin()).href);
  // A shirt or ring with sizes tells search engines about every version (price range, stock per size), not just the chosen one (plan 10.21).
  const goodsWithVersions = !!book && !isBookKind(productKind(book)) && (book.variants || []).length > 0;
  const seoBook = selectedVariant && book && !goodsWithVersions ? {
    ...book,
    variants: [],
    stockLevel: selectedVariant.stockLevel ?? selectedVariant.stock ?? 0,
    onBackorder: selectedVariant.onBackorder,
    sku: selectedVariant.sku || book.sku,
    edition: selectedVariant.name || book.edition,
    format: (selectedVariant as any).format || book.format,
  } : book;
  const seoPrice = book ? (selectedVariant ? convertPrice(variantSalePrice(book, selectedVariant) ?? selectedVariant.price) : getBookPrice(book)) : 0;
  // The struck-through price beside it, as on the page: only while this choice is really on sale.
  const seoRegular = !book ? undefined : selectedVariant ? convertPrice(selectedVariant.price) : showsSale(book) ? getBookPrice(book, true) : undefined;
  const returns = returnsPromise(settings);
  // A ProductGroup (sizes and colours) has no offer of its own: it is in stock while any combination is.
  const seoData: any = seoBook ? bookStructuredData(seoBook, { currency, price: seoPrice, url: bookUrl, convert: convertPrice }) : null;
  const seoOffer: string = !seoData ? "" : seoData.offers?.availability
    ?? ((seoData.hasVariant || []).map((v: any) => String(v.offers?.availability || "")).find((a: string) => a.endsWith("InStock")) || (seoData.hasVariant || [])[0]?.offers?.availability || "");
  useSEO(book ? {
    ...bookMetadata(book),
    // No custom search title: "Title by Author" (Text & labels › Site & sharing) while it stays short.
    ...(bookMetadata(book).exactTitle ? {} : { title: defaultBookTitle(book, (title, author) => getCopy(settings?.design, "seoBookTitleByline", { title, author })) }),
    description: bookMetadata(book).description || getCopy(settings?.design, "seoBookDescription", { title: book.title }),
    url: bookUrl,
    type: "product",
    product: { price: seoPrice, currency, availability: seoOffer.endsWith("InStock") ? "in stock" : seoOffer.endsWith("BackOrder") ? "backorder" : "out of stock" },
    noindex: book.seoNoindex === true || (!!book.status && book.status !== "published"),
    jsonLd: [
      bookStructuredData(seoBook!, {
        currency,
        convert: convertPrice,
        price: seoPrice,
        regularPrice: seoRegular,
        url: bookUrl,
        reviews: reviewsReady ? seoReviews!.list : [],
        ratingSummary: reviewsReady ? seoReviews!.summary : null,
        seller: getCopy(settings?.design, "siteName"),
        shopUrl: siteBase,
        returnPolicy: returnPolicyData(returns.days, shopCountry, returns.postage),
        shipping: seoShipping,
      }),
      breadcrumbData([
        { name: getCopy(settings?.design, "pdpCrumbShop"), url: siteBase },
        ...(crumb ? [{ name: crumb.name, url: new URL(`collections/${crumb.slug}`, siteBase).href }] : []),
        { name: book.title, url: bookUrl },
      ]),
      ...bookVideoData(book, storefrontDesign.showProductVideos !== false, bookMetadata(book).description),
    ],
  } : { title: getCopy(settings?.design, "seoBookLoadingTitle"), noindex: !loading });

  useEffect(() => {
    if (book?.id) {
      trackBookView(book.id);
      funnelApi.track("view");
      funnelApi.trackProductView(book.id);
      // Sold out (every edition) or coming soon: Overview › Stock › "Wanted but can't be bought".
      if (!quickAddChoice(book).inStock) funnelApi.trackUnavailableView(book.id);
      void noteLook(book.id);
      const price = Math.round((displayPrice(book) || 0) * 100) / 100;
      ga4Once(`view_${book.id}`, "view_item", { currency: shopCurrency(), value: price, items: [{ item_id: book.id, item_name: String(book.title || "Book").slice(0, 100), price, quantity: 1 }] });
      void adPixelsEvent("view", { items: adProduct(book, price), value: price, currency: shopCurrency() });
      const bookCategories = (book as any)?.categories || (book as any)?.genres || [];
      bookCategories.forEach((cat: string) => {
        funnelApi.trackCategory(cat);
      });
    }
    // Once per book: a background catalog refresh hands us a new `book` object for the same title.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id]);

  // Google Analytics: a swipe through the photos counts once per book per visit; a missing book only once the
  // fresh read confirms it (the same condition as the "not found" view and its redirect).
  const gaPhotoSwipe = () => { if (book?.id) ga4Once(`photo_swipe_${book.id}`, "pdp_interact", { action: "photo_swipe" }); };
  const gaMissing = !book && !loading && !loadError;
  useEffect(() => { if (gaMissing) ga4PageNotFound(); }, [gaMissing, slug]);

  useEffect(() => {
    window.scrollTo(0, 0);
    setActivePhoto(0);
    setImageLoaded(false);
    setQty(1);
    if (typeof window !== "undefined" && window.location.search.includes("preview=true")) {
      window.parent.postMessage({ type: "PREVIEW_READY" }, "*");
    }
  }, [slug]);

  // What goes with this line: the extras and, for a gift card, its recipient. Null (with a message
  // shown) when an inscription has no wording or the recipient email is malformed.
  const lineOptions = () => {
    const missing = missingWording(addOns, addOnPicks);
    if (missing) { setAddOnError(getCopy(settings?.design, "pdpAddOnMissingText", { label: missing.label })); return null; }
    setAddOnError("");
    if (isGiftCard && !giftFormValid(giftForm)) { setGiftError(getCopy(settings?.design, "pdpGiftEmailError")); return null; }
    setGiftError("");
    let chosenPrice: number | undefined;
    if (book && paysWhatTheyWant(book, selectedVariant || undefined)) {
      const read = readAmount(pwywTyped, catalogUnitPrice(book, undefined), convertPrice(1));
      if ("problem" in read) { setPwywError(read.problem === "high" ? "high" : "low"); return null; }
      setPwywError("");
      chosenPrice = read.amount;
    }
    return { ...(repeatEvery ? { repeat: repeatEvery } : {}), ...(early && earlyState === "open" ? { earlyPass: early.pass, earlyMax: early.max } : {}), addOns: addOnRequest(addOns, addOnPicks), ...(isGiftCard ? { giftCardDetails: giftForm } : {}), ...(chosenPrice !== undefined ? { chosenPrice } : {}) };
  };

  // Coming soon button: open the signup and put the cursor in its email box; a second press closes it.
  const openComingSoon = () => {
    if (soonOpen) { setSoonOpen(false); return; }
    setSoonOpen(true);
    window.setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>("#pdp-coming-soon-signup input[type=email]");
      input?.focus();
    }, 0);
  };

  // The "choose first" message: the first option still to pick for a product with options, else the edition one.
  const missingChoiceMessage = () => {
    const missing = book && usesOptionPicker(book) ? productOptions(book).find((o) => !optionPicks[o.name]) : undefined;
    return missing ? getCopy(settings?.design, "pdpOptionMissing", { option: missing.name }) : getCopy(settings?.design, "pdpEditionMissing");
  };
  // A shopper's own choice puts the combination in the address, so a copied link opens on it (never on page open).
  const chooseVariant = (variant: any) => {
    setSelectedVariant(variant);
    if (inPreview) return;
    const search = withVariant(location.search, variant?.id ? String(variant.id) : null);
    if (search !== location.search) navigate({ pathname: location.pathname, search, hash: location.hash }, { replace: true, preventScrollReset: true });
  };
  // A pick keeps the shopper's other picks when that combination exists, else starts over from this pick.
  const pickOption = (name: string, value: string) => {
    if (!book) return;
    const kept = { ...optionPicks, [name]: value };
    const next = picksPossible(book, kept) ? kept : { [name]: value };
    const variant = findVariant(book, next);
    if ((variant?.id || null) !== (selectedVariant?.id || null)) ga4PdpInteract("edition_switch");
    setOptionPicks(next);
    chooseVariant(variant);
    setEditionError("");
  };

  /** True only when a copy really went in; on false the page says why. */
  const handleAddToCart = (): boolean => {
    // While "Added" shows, a second tap must not add another copy.
    if (!book || added) return false;
    if (book.variants?.length && !selectedVariant) {
      setEditionError(missingChoiceMessage());
      document.getElementById("pdp-edition-select")?.focus();
      return false;
    }
    const stock = selectedVariant ? (selectedVariant.stockLevel ?? selectedVariant.stock ?? 0) : ((book as any).stockLevel ?? 999);
    if (Number(stock) <= 0) return false;
    const options = lineOptions();
    if (!options) return false;
    // Only confirm "Added" when a line really went into the bag.
    if (!addToCart(book, selectedVariant || undefined, qtyStepper ? Math.max(qty, qtyMin) : 1, options)) {
      // Already at the most this line can hold: open the bag, where the line shows its limit,
      // instead of a click that seems to do nothing.
      if (inBag > 0) setIsCartOpen(true);
      else toast.error(getCopy(settings?.design, "addToBagFailed"));
      return false;
    }
    funnelApi.track("add_to_cart");
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
    return true;
  };

  // "Buy it now": the same checks as Add to bag, then straight to checkout. A line already at its
  // limit is still in the bag, so checkout is the right place to go.
  const handleBuyNow = () => {
    if (!book || isOutOfStock) return;
    if (book.variants?.length && !selectedVariant) {
      setEditionError(missingChoiceMessage());
      document.getElementById("pdp-edition-select")?.focus();
      return;
    }
    const options = lineOptions();
    if (!options) return;
    const ok = addToCart(book, selectedVariant || undefined, qtyStepper ? Math.max(qty, qtyMin) : 1, options);
    if (!ok && inBag <= 0) { toast.error(getCopy(settings?.design, "addToBagFailed")); return; }
    if (ok) funnelApi.track("add_to_cart");
    setIsCartOpen(false);
    navigate("/checkout");
  };

  // "Add both" only pairs with a companion that can go in the bag as it is, with no size or extra to pick.
  const bundleBook = otherBooks.find(b => quickAddChoice(b).inStock && !hasChoices(b));

  const handleAddBothToBag = () => {
    if (!book || !bundleBook || isOutOfStock) return;
    // Same rule as Add to bag: a book sold in editions needs one picked first.
    if (book.variants?.length && !selectedVariant) {
      setEditionError(missingChoiceMessage());
      document.getElementById("pdp-edition-select")?.focus();
      return;
    }
    const options = lineOptions();
    if (!options) return;
    // The edition the shopper has selected (with its extras), and an in-stock edition of the companion book.
    const addedThis = addToCart(book, selectedVariant || undefined, 1, options);
    const companion = quickAddChoice(bundleBook);
    const addedCompanion = companion.inStock ? addToCart(bundleBook, companion.variant) : false;
    // Nothing went in (both lines already at their limit): just show the bag.
    if (!addedThis && !addedCompanion) { setIsCartOpen(true); return; }
    setAddingBoth(true);
    funnelApi.track("add_to_cart");
    setTimeout(() => {
      setAddingBoth(false);
      setIsCartOpen(true);
    }, 1000);
  };

  const shareWord = (key: string) => getCopy(settings?.design, key);
  const shareCopied = (ok: boolean) => {
    if (ok) toast.success(shareWord("bookLinkCopied"));
    // Clipboard blocked: say so instead of a false "copied" (or nothing at all).
    else toast.error(shareWord("bookShareCopyFailed"));
  };

  const configuredPhotos = (book as any)?.photos;
  // Videos sit in the photo list (Books › edit › Images › Add video); Studio › Style › Product page ›
  // Show book videos can leave them out. Their `url` is a still frame, so everything below that only
  // knows photos (preloading, frame shape, thumbnails) works on them unchanged.
  const openReviewForm = () => {
    setDetailsTab("reviews");
    if (detailsLayout === "accordions" && !openAccordions.reviews) toggleAccordion("reviews");
    // After the tab has opened.
    setTimeout(goToReviewForm, 80);
  };
  // "Leave a review" in a customer's account opens the product at the form.
  const wantsReview = Boolean(book) && location.hash === "#write-a-review";
  useEffect(() => {
    if (!wantsReview) return;
    const timer = setTimeout(openReviewForm, 500);
    return () => clearTimeout(timer);
  }, [wantsReview]); // eslint-disable-line react-hooks/exhaustive-deps
  const reviewPhoto = smallPhotoUrl((book as any)?.photos?.[0], 900);
  const shownPhotos   = Array.isArray(configuredPhotos) ? galleryPhotos(photosForPicks(book, configuredPhotos, optionPicks), storefrontDesign.showProductVideos !== false) : [];
  // Photos per colour (sizes and colours plan step 3): picking Red shows Red's photos first, from the first one.
  const pickedGalleryKey = shownPhotos.map((p: any) => p?.url || "").join("\n");
  useEffect(() => { setActivePhoto(0); }, [pickedGalleryKey]);
  const photos        = shownPhotos.length > 0
    ? shownPhotos
    : [{ url: placeholderImage(settings?.design, book) }];
  // Each photo's shape from the width/height saved with it (uploads and the photo-copy sweep record them).
  const savedRatios: Record<string, number> = {};
  for (const p of photos) {
    const r = p?.url ? photoRatio(p.width, p.height) : undefined;
    if (r !== undefined) savedRatios[p.url] = r;
  }
  const stockLevel    = selectedVariant ? (selectedVariant.stockLevel ?? selectedVariant.stock ?? 0) : ((book as any)?.stockLevel ?? 999);
  // Copies of this edition already in the bag count toward its stock and the 99-per-line limit.
  // Lines of this edition with different extras share its stock, so all of them count.
  const inBag = cart.filter(item => item.id === book?.id && (item.variantId || undefined) === (selectedVariant?.id || undefined)).reduce((n, item) => n + item.quantity, 0);
  // Limit per order (products round two, step 14): copies of the product (all sizes) and of this size already in the bag count.
  const orderLimit = book ? lineLimitOf(book, selectedVariant) : null;
  const limitLeft = book ? limitRoom(cart, { id: book.id, variantId: selectedVariant?.id || null, productLimit: productLimitOf(book), sizeLimit: sizeLimitOf(selectedVariant) }) : Infinity;
  const earlyRoom = earlyState === "open" ? Math.min(earlyLeft ?? Infinity, earlyMine) - cart.reduce((n, item) => n + (item.id === book?.id ? item.quantity : 0), 0) : Infinity;
  const qtyMax = Math.max(1, Math.min(lineQuantityCap(stockLevel === 999 || backorderable(book, selectedVariant) ? undefined : Number(stockLevel)) - inBag, limitLeft, earlyRoom));
  useEffect(() => { setQty(q => Math.min(q, qtyMax)); }, [qtyMax]);
  const quantityControls = () => (
    <div className="fm-pdp-qty" data-amount={amount ? amount.unit : undefined}>
      <button
        type="button"
        onClick={() => setQty((q) => Math.max(qtyMin, q - 1))}
        aria-label={getCopy(settings?.design, "ariaQtyDown")}
        disabled={qty <= qtyMin}
      >
        <Minus size={14} />
      </button>
      <output aria-live="polite">{amount ? amountText(book, Math.max(qty, qtyMin)) : qty}</output>
      <button
        type="button"
        onClick={() => setQty((q) => Math.min(qtyMax, Math.max(q, qtyMin) + 1))}
        aria-label={getCopy(settings?.design, "ariaQtyUp")}
        disabled={qty >= qtyMax}
      >
        <Plus size={14} />
      </button>
    </div>
  );
  // The sticky bar shows only after the real Add to bag button has scrolled out of view (and not while it is below the fold).
  const [buyEl, setBuyEl] = useState<HTMLElement | null>(null);
  const [buyGone, setBuyGone] = useState(false);
  useEffect(() => {
    if (!stickyBar || !buyEl || typeof IntersectionObserver === "undefined") { setBuyGone(false); return; }
    const io = new IntersectionObserver(([entry]) => {
      setBuyGone(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    io.observe(buyEl);
    return () => io.disconnect();
  }, [stickyBar, buyEl]);
  // Oversold stock goes below zero: that is sold out too, not "in stock".
  // An edition with no usable price can't be bought either; treat it like sold out rather than fake an add.
  // Coming soon (Books › Inventory › Coming soon): not for sale yet, so never "sold out" — the buy button opens the signup instead.
  // Launch day (step 13): the countdown ticks the page over at the launch moment, so Add to bag appears by itself.
  const [, setLaunchTick] = useState(0);
  // Early access (Products › Launches): someone let in before the launch buys it like anything else, while there are some to buy.
  const isComingSoon  = comingSoonActive(book) && earlyState !== "open";
  // An example product (fills a new shop) shows like a sold-out one, with its own words, and is never sold.
  const isExample     = !isComingSoon && exampleProductOnly(book);
  const isOutOfStock  = !isComingSoon && (isExample || Number(stockLevel) <= 0 || (!!book && !Number.isFinite(catalogUnitPrice(book, selectedVariant || undefined))));
  // Repeat deliveries: what this size offers, and the shopper's pick while it is still offered. Paid by card only, so a shop without cards doesn't show it.
  const takesCards    = inPreview || Boolean((settings as any)?.payments?.stripe?.connected) || platformTakesCards();
  const repeatOffer   = book && !isOutOfStock && !isComingSoon && takesCards && regionVisible(regionDesign, "productRepeat") && extraOn(settings, "repeats") ? repeatOfferFor(book, selectedVariant || undefined) : null;
  const repeatEvery   = repeatOffer?.every.includes(repeatPick) ? repeatPick : "";
  const repeatOnce    = repeatOffer ? catalogUnitPrice(book!, selectedVariant || undefined) : 0;
  const repeatEach    = repeatOffer ? repeatUnitPrice(repeatOnce, repeatOffer.percentOff) : 0;
  // A combination's own sale price while the product's sale is on (sizes and colours plan step 5): the price charged.
  const retailPrice   = selectedVariant ? (variantSalePrice(book, selectedVariant) ?? selectedVariant.price) : ((book as any)?.retailPrice ?? 0);
  const salePrice     = selectedVariant ? 0 : ((book as any)?.salePrice   ?? 0);
  // Only while the sale is on (inside its optional start/end dates) — the price the server charges.
  const isOnSale      = selectedVariant ? false : (saleActive(book) && salePrice > 0);
  // A saving is claimed only against the 30-day "was" price (displayPrice.ts › wasPrice).
  const saleShown     = isOnSale && showsSale(book);
  const saleEnds      = isOnSale ? saleEndDate(book) : "";
  const isGiftCard    = isGiftCardProduct(book);
  const isBoxSet      = isBundle(book);
  const addOns        = bookAddOns(book);
  const reviewChoices = Boolean((book?.variants?.length && !selectedVariant) || isGiftCard || addOns.length);
  const returnToChoices = () => {
    const panel = infoColumnRef.current;
    const section = panel?.querySelector<HTMLElement>(book?.variants?.length && !selectedVariant
      ? '[data-studio-label="Option choices"], [data-studio-label="Edition choices"]' : isGiftCard ? '.fm-pdp-giftcard' : '.fm-pdp-addons');
    const target = section?.querySelector<HTMLElement>("select:enabled, button:enabled, input:enabled:not([type=hidden]), textarea:enabled, [tabindex='0']") || buyEl;
    target?.focus({ preventScroll: true });
    (section || target)?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
  };

  // Loading photos ahead, at the size the main photo uses (same srcset/sizes, so the browser picks the same copy):
  //  • a photo saved without its size is loaded now, so adaptive frames know its shape before it is shown;
  //  • the rest of the gallery loads once the shopper reaches for the photos (pointer over them, a touch or keyboard
  //    focus), so jumping to any photo still shows it at once. The photos either side of the one shown always load
  //    straight away (the strip's eager neighbours). A shopper who never touches the gallery downloads only those.
  const photoUrlsKey = photos.map((p: any) => p?.url || "").join("\n");
  const warmGallery = () => { if (productFrameMode !== "fixed" && warmGalleryKey !== photoUrlsKey) setWarmGalleryKey(photoUrlsKey); };
  useEffect(() => {
    if (productFrameMode === "fixed" || !photoUrlsKey || typeof Image === "undefined") return;
    const all = warmGalleryKey === photoUrlsKey;
    let live = true;
    for (const photo of photos) {
      const url = photo?.url;
      if (!url || (!all && savedRatios[url] !== undefined)) continue;
      const img = new Image();
      img.onload = () => { if (live) notePhotoSize(url, img); };
      img.decoding = "async";
      const { srcSet, sizes } = photoSrcSet(photo, photoSizes(photo));
      if (srcSet && sizes) { img.sizes = sizes; img.srcset = srcSet; }
      img.src = url;
    }
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoUrlsKey, productFrameMode, warmGalleryKey]);
  const editionPhotoShown = !!(selectedVariant && selectedVariant.photoUrl && variantPhotoPinned);
  const activeUrl     = editionPhotoShown ? selectedVariant!.photoUrl : (photos[activePhoto]?.url || placeholderImage(settings?.design, book));
  // The photo actually on screen: a pinned edition photo is one of the gallery photos (or none of them),
  // so the current thumbnail, caption number and alt text follow it rather than the last picked photo.
  const shownIndex    = editionPhotoShown ? photos.findIndex((p: any) => p?.url === activeUrl) : activePhoto;
  const mediaName     = (item: any, i: number) => describedAlt(item?.altText) || getCopy(settings?.design, isVideoItem(item) ? "bookVideoLabel" : "bookPhotoAlt", { title: book?.title ?? "", n: i + 1 });
  const carouselIndex = shownIndex >= 0 ? shownIndex : Math.min(activePhoto, photos.length - 1);
  const shownVideo    = !(editionPhotoShown && shownIndex < 0) && isVideoItem(photos[carouselIndex]) ? photos[carouselIndex] : null;
  // A video stops when the shopper swipes away from it.
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.querySelectorAll<HTMLVideoElement>(".fm-pdp-frame video[data-fm-video]").forEach((v) => { if (!v.paused) v.pause(); });
  }, [carouselIndex]);

  const alignCls      = productAlignment === "center" ? "items-center text-center" : "items-start text-left";
  const showThumbRail = photos.length > 1 && pdpThumbPosition !== "hidden";
  // Dots under the photo: "" = only when the thumbnails are hidden (as before), "always", "never".
  const photoDotsMode = storefrontDesign.pdpPhotoDots || "";
  const showPhotoDots = photos.length > 1 && photos.length <= 20 && (photoDotsMode === "always" || (photoDotsMode === "" && !showThumbRail));
  const isLowStock    = stockLevel > 0 && stockLevel !== 999 && stockLevel <= designNumber(settings?.design, "lowStockProductThreshold", 10);
  // "Only 2 left in M" (plan step 6): a product with choices names the picked combination ("M", "Red / M").
  const lowChoice     = isLowStock && book && usesOptionPicker(book) && selectedVariant ? Object.values(variantPicks(selectedVariant, productOptions(book)) || {}).join(" / ") : "";
  const isBackorder   = !!(selectedVariant ? (selectedVariant as any).onBackorder : (book as any)?.onBackorder);
  // Pre-order (Books › Inventory › Pre-order): sold before its publication date.
  const isPreorder    = !isComingSoon && preorderActive(book);
  const preorderDate  = isPreorder ? formatReleaseDate(releaseDateOf(book)) : "";
  const comingDate    = isComingSoon ? formatReleaseDate(releaseDateOf(book)) : "";
  const madeTime      = madeToOrderTime(book);
  const stockText     = isComingSoon
    ? (comingDate ? getCopy(settings?.design, "pdpComingSoonDate", { date: comingDate }) : getCopy(settings?.design, "pdpComingSoon"))
    : isExample
    ? getCopy(settings?.design, "exampleNotForSale")
    : isOutOfStock
    ? getCopy(settings?.design, "soldOutLabel")
    : isPreorder ? (preorderDate ? getCopy(settings?.design, "pdpPreorder", { date: preorderDate }) : getCopy(settings?.design, "pdpPreorderTba"))
    : isBackorder ? getCopy(settings?.design, "pdpBackorder")
    : madeTime ? getCopy(settings?.design, "pdpMadeToOrder", { time: madeTime })
    : isLowStock ? (lowChoice ? getCopy(settings?.design, "pdpInStockChoice", { count: stockLevel, choice: lowChoice }) : getCopy(settings?.design, "pdpInStockCount", { count: stockLevel })) : getCopy(settings?.design, "pdpInStock");
  // Books › edit › Publishing details › Details tab rows: the owner's order, wording and own rows.
  const SPEC_ICONS: Record<string, React.ReactNode> = { specLanguage: <Globe size={11} />, specDimensions: <Ruler size={11} />, specIsbn: <Package size={11} />, specWeight: <Weight size={11} /> };
  const specRows = shownDetailRows(bk, (key) => getCopy(settings?.design, key), {
    showEditionFacts: storefrontDesign.showPdpEditionDetails !== false,
    showFacts: storefrontDesign.showPdpFacts !== false,
    edition: selectedVariant?.name,
  }).map((r) => ({ ...r, icon: SPEC_ICONS[r.key] || (isBookKind(productKind(bk)) ? <BookOpen size={11} /> : <Package size={11} />) }));
  // Books › edit › Search (SEO) › Artist links: the artist's own website, a normal followed link (Studio › Style ›
  // Book page · photos & layout › Show artist website links; label Text & labels › Product page › specArtistLinks).
  const artistLinks = storefrontDesign.showPdpArtistLinks !== false ? creatorLinks(bk) : [];
  // Own details marked "Show in the Details tab": words, yes or no, a photo, a file or a link.
  const fieldWords = (key: string) => getCopy(settings?.design, key);
  const fieldRows = detailFieldRows(fieldDefs, bk, fieldWords);
  const fieldValue = (shown: FieldShown, label: string): React.ReactNode => shown.image
    ? <img loading="lazy" decoding="async" src={shown.image} alt={label} className="fm-pdp-field-photo" style={{ maxWidth: "100%", height: "auto", borderRadius: "var(--rp-card-radius, 0px)" }} />
    : shown.href
    ? <a href={shown.href} target="_blank" rel="noopener" {...(shown.download ? { "data-field-file": "" } : {})} className="underline underline-offset-2">{shown.text}</a>
    : shown.text;
  const deliveryLine = tokenSource.pdpDeliveryLine === true;
  const hasSpecs = showSpecs !== false && regionVisible(regionDesign, "productSpecs") && (deliveryLine || specRows.length > 0 || fieldRows.length > 0 || artistLinks.length > 0 || isLowStock);
  const artistLink = (l: { name: string; url: string }) => <a href={l.url} target="_blank" rel="noopener" className="underline underline-offset-2">{l.name}</a>;

  const deliveryWords = () => {
    const words = getCopy(settings?.design, "specDeliveryText").trim();
    const to = String(tokenSource.pdpDeliveryLink || "").trim() || `/page/${policySlug("shipping")}`;
    const link = { className: "underline underline-offset-4", children: <span data-studio-copy="specDeliveryLink">{getCopy(settings?.design, "specDeliveryLink")}</span> };
    return <>{words && <><span data-studio-copy="specDeliveryText">{words}</span>{" "}</>}{to.startsWith("/") ? <Link to={to} {...link} /> : <a href={to} {...link} />}</>;
  };
  const renderSpecs = () => pdpSpecsRecord ? (
    <dl className="fm-pdp-record w-full text-left">
      {specRows.map((r) => (
        <Fragment key={r.key}><dt>{r.label}</dt><dd>{r.value}</dd></Fragment>
      ))}
      {fieldRows.map((r) => (
        <Fragment key={r.key}><dt>{r.label}</dt><dd data-detail-field={r.key}>{fieldValue(r.shown, r.label)}</dd></Fragment>
      ))}
      {artistLinks.map((l, i) => (
        <Fragment key={`artist-${i}`}><dt>{getCopy(settings?.design, "specArtistLinks")}</dt><dd>{artistLink(l)}</dd></Fragment>
      ))}
      {deliveryLine && (
        <><dt data-studio-copy="specDelivery">{getCopy(settings?.design, "specDelivery")}</dt><dd>{deliveryWords()}</dd></>
      )}
      {isLowStock && (
        <><dt>{getCopy(settings?.design, "specAvailability")}</dt><dd style={{ color: lowInventoryColor }}>{getCopy(settings?.design, "specRemaining", { count: stockLevel })}</dd></>
      )}
    </dl>
  ) : (
    <div className="grid grid-cols-2 gap-3 w-full text-left">
      {specRows.map((r) => <SpecItem key={r.key} icon={r.icon} label={r.label} value={r.value} />)}
      {deliveryLine && <p className="col-span-2 text-[14px]">{deliveryWords()}</p>}
      {fieldRows.map((r) => <SpecItem key={r.key} icon={<Package size={11} />} label={r.label} value={<span data-detail-field={r.key}>{fieldValue(r.shown, r.label)}</span>} />)}
      {artistLinks.map((l, i) => <SpecItem key={`artist-${i}`} icon={<Globe size={11} />} label={getCopy(settings?.design, "specArtistLinks")} value={artistLink(l)} />)}
      {isLowStock && (
        <SpecItem icon={<Zap size={11} style={{ color: lowInventoryColor }} />} label={getCopy(settings?.design, "specAvailability")} value={getCopy(settings?.design, "specRemaining", { count: stockLevel })} />
      )}
    </div>
  );

  // Shipping & returns tab (off by default): the shop's own policies from Settings › General › Store policies.
  const policyEntries = showPdpPolicyTab && regionVisible(regionDesign, "productPolicies") ? pdpPolicyEntries(settings?.policies, book, selectedVariant) : [];
  const artistBio = showPdpArtistBio && regionVisible(regionDesign, "productArtistBio") && typeof bk.artistBio === "string" ? bk.artistBio.trim() : "";
  // Size guide tab (plan 10.3): the product's own size guide, written in the product editor, with its picture if chosen.
  const sizeGuide = showPdpSizeGuide && regionVisible(regionDesign, "productSizeGuide") && typeof bk.sizeChart === "string" ? bk.sizeChart.trim() : "";
  const sizeGuidePhoto = showPdpSizeGuide && regionVisible(regionDesign, "productSizeGuide") && typeof bk.sizeChartPhoto === "string" ? bk.sizeChartPhoto.trim() : "";
  const detailTabs: { id: "description" | "artist" | "size" | "specs" | "policies" | "reviews"; label: string }[] = orderTabs([
    // A product with no description shows no Description tab to shoppers (an empty "No description available." box
    // reads as unfinished); Studio's preview keeps it so the owner can still find and style that part.
    ...(regionVisible(regionDesign, "productDescription") && (bk.description || inEditorPreview()) ? [{ id: "description" as const, label: getCopy(settings?.design, "tabDescription") }] : []),
    ...(artistBio ? [{ id: "artist" as const, label: getCopy(settings?.design, "tabArtistBio") }] : []),
    ...(sizeGuide || sizeGuidePhoto ? [{ id: "size" as const, label: getCopy(settings?.design, "tabSizeGuide") }] : []),
    ...(hasSpecs ? [{ id: "specs" as const, label: getCopy(settings?.design, detailsLayout === "accordions" ? "tabSpecs" : "tabDetails") }] : []),
    ...(policyEntries.length ? [{ id: "policies" as const, label: getCopy(settings?.design, "tabShippingReturns") }] : []),
    ...(regionVisible(regionDesign, "productReviews") ? [{ id: "reviews" as const, label: getCopy(settings?.design, "tabReviews") }] : []),
  ], storefrontDesign);
  const activeTab = detailTabs.some((t) => t.id === detailsTab) ? detailsTab : detailTabs[0]?.id;
  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const n = detailTabs.length;
    const next = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + n) % n;
    if (detailTabs[next].id !== activeTab) ga4PdpInteract("tab_open", { tab: pdpTabName(detailTabs[next].id) });
    setDetailsTab(detailTabs[next].id);
    document.getElementById(`pdp-tab-${detailTabs[next].id}`)?.focus();
  };
  const detailContent = (id: string) =>
    id === "description" ? (
      <div {...regionProps("productDescription")} className={`fm-pdp-desc fm-pdp-desc-text${ruledCls} text-[15px] leading-[1.75] whitespace-pre-line`}>{bk.description ? <DescriptionFold design={settings?.design} look={storefrontDesign} text={bk.description}><DescriptionText text={bk.description} /></DescriptionFold> : getCopy(settings?.design, "noDescription")}</div>
    ) : id === "artist" ? (
      <div {...regionProps("productArtistBio")} className={`fm-pdp-desc fm-pdp-desc-text${ruledCls} text-[15px] leading-[1.75] whitespace-pre-line`}><DescriptionText text={artistBio} /></div>
    ) : id === "size" ? (
      <div {...regionProps("productSizeGuide")} className={`fm-pdp-desc fm-pdp-desc-text${ruledCls} text-[15px] leading-[1.75] whitespace-pre-line flex flex-col gap-4`}>
        {sizeGuide && <div><DescriptionText text={sizeGuide} /></div>}
        {sizeGuidePhoto && <img loading="lazy" src={sizeGuidePhoto} alt={getCopy(settings?.design, "tabSizeGuide")} className="max-w-full h-auto" />}
      </div>
    ) : id === "specs" ? <div {...regionProps("productSpecs")}>{renderSpecs()}</div> : id === "policies" ? (
      <div {...regionProps("productPolicies")} className="fm-pdp-policies flex flex-col gap-5 text-left">
        {policyEntries.map((e) => (
          <div key={e.key} className="flex flex-col gap-2">
            {policyEntries.length > 1 && <p className="fm-pdp-meta">{policyTitle(settings?.design, e.key)}</p>}
            <div className={`fm-pdp-desc-text${ruledCls} text-[14px] leading-[1.75] [&_p+p]:mt-3`} dangerouslySetInnerHTML={{ __html: policyHtml(e.text) }} />
            <Link to={`/page/${policySlug(e.key)}`} className="fm-pdp-meta underline underline-offset-2 self-start">
              {getCopy(settings?.design, "pdpPolicyReadMore", { policy: policyTitle(settings?.design, e.key) })}
            </Link>
          </div>
        ))}
      </div>
    ) : book ? (
      <div {...regionProps("productReviews")}><ReviewsSection key={book.id} bookId={book.id} title={book.title} photo={reviewPhoto} hideHeader={true} /></div>
    ) : null;

  const detailIcon = (id: "description" | "artist" | "size" | "specs" | "policies" | "reviews") => {
    if (!pdpShowDetailIcons) return null;
    const cls = "shrink-0 opacity-75";
    switch (id) {
      case "description": return <FileText size={14} aria-hidden="true" className={cls} />;
      case "artist": return <Sparkles size={14} aria-hidden="true" className={cls} />;
      case "size": return <Ruler size={14} aria-hidden="true" className={cls} />;
      case "specs": return <Package size={14} aria-hidden="true" className={cls} />;
      case "policies": return <Truck size={14} aria-hidden="true" className={cls} />;
      case "reviews": return <MessageSquare size={14} aria-hidden="true" className={cls} />;
    }
  };

  // Inactive tab/accordion text stays in the shop's HTML (hidden) for search engines; Studio's preview leaves it
  // out so its page scan and click-to-edit see each part once.
  const keepHiddenText = !inEditorPreview();
  const detailsBlock = !book || !detailTabs.length ? null : detailsLayout === "tabs" ? (
    <div className="fm-pdp-tabs w-full" data-studio-target="style:productCard|copy:Product page" data-studio-label="Product details tabs">
      <div role="tablist" aria-label={getCopy(settings?.design, "pdpDetailsAria")}>
        {detailTabs.map((t, i) => (
          <button
            key={t.id}
            id={`pdp-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            aria-controls="pdp-tabpanel"
            tabIndex={activeTab === t.id ? 0 : -1}
            onClick={() => { if (activeTab !== t.id) ga4PdpInteract("tab_open", { tab: pdpTabName(t.id) }); setDetailsTab(t.id); }}
            onKeyDown={(e) => onTabKey(e, i)}
            className="fm-pdp-tab inline-flex items-center gap-2"
          >
            {detailIcon(t.id)}
            <span>{t.label}</span>
          </button>
        ))}
      </div>
      <div id="pdp-tabpanel" role="tabpanel" aria-labelledby={`pdp-tab-${activeTab}`} className="fm-pdp-panel">
        {detailContent(activeTab)}
        {/* The other text tabs stay in the page, hidden, so search engines (and the prerendered HTML) read the
            description and the Details record whichever tab is open. Reviews load only when opened. */}
        {keepHiddenText && detailTabs.filter((t) => t.id !== activeTab && t.id !== "reviews" && t.id !== "policies").map((t) => (
          <div key={t.id} hidden data-pdp-hidden-tab={t.id}>{detailContent(t.id)}</div>
        ))}
      </div>
    </div>
  ) : detailsLayout === "accordions" ? (
    <div className="w-full flex flex-col gap-2.5" data-studio-target="style:productCard|copy:Product page" data-studio-label="Product details tabs">
      {detailTabs.map((t) => (
        <div key={t.id} className="fm-pdp-panel" style={{ padding: 0 }}>
          <button
            type="button"
            aria-expanded={!!openAccordions[t.id]}
            aria-controls={`pdp-acc-${t.id}`}
            onClick={() => { if (!openAccordions[t.id]) ga4PdpInteract("tab_open", { tab: pdpTabName(t.id) }); toggleAccordion(t.id); }}
            className="w-full min-h-[56px] px-5 flex items-center justify-between gap-4 text-[10px] font-black tracking-[0.28em] uppercase text-left"
          >
            <span className="inline-flex items-center gap-2.5">
              {detailIcon(t.id)}
              <span>{t.label}</span>
            </span>
            <ChevronDown size={14} className={`shrink-0 transition-transform duration-300 ${openAccordions[t.id] ? "rotate-180" : ""}`} />
          </button>
          {openAccordions[t.id]
            ? <div id={`pdp-acc-${t.id}`} className="px-5 pb-5">{detailContent(t.id)}</div>
            : keepHiddenText && t.id !== "reviews" && t.id !== "policies" && <div id={`pdp-acc-${t.id}`} hidden>{detailContent(t.id)}</div>}
        </div>
      ))}
    </div>
  ) : null;

  // ── could not load ─────────────────────────────────────────────────────────
  // The read failed and there is no book to show: say so and offer Retry, instead of "not found".
  if (!book && loadError) {
    return (
      <div
        data-fm-store data-studio-target="style:productPage|copy:Product page" data-studio-label="Product page"
        className="min-h-screen flex flex-col items-center justify-center gap-6"
        style={{ backgroundColor: storefrontBg, color: storefrontText }}
      >
        <p role="alert" className="text-sm tracking-[0.3em] uppercase text-center px-6" style={{ color: `${storefrontText}80` }}>{getCopy(settings?.design, "catalogLoadError")}</p>
        <button
          type="button"
          onClick={retry}
          className="text-[10px] font-black tracking-[0.4em] px-8 py-3 transition-all uppercase custom-btn"
          style={{
            "--btn-bg": buttonStyle === "solid" ? buttonBg : openFace(tokenSource),
            "--btn-text": buttonStyle === "solid" ? buttonText : buttonBg,
            "--btn-border": buttonStyle !== "solid" ? openEdge(tokenSource, buttonBg) : `1px solid ${borderColor}`,
            borderRadius: buttonRadius,
          } as React.CSSProperties}
        >
          {getCopy(settings?.design, "catalogRetry")}
        </button>
      </div>
    );
  }

  // ── loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div
        className="h-screen flex items-center justify-center"
        style={{ backgroundColor: settings?.design?.backgroundColor || "#050508" }}
      >
        <div className="flex flex-col items-center gap-5">
          <m.div
            animate={{ scale: [1, 1.08, 1], opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="w-14 h-14 rounded-[1.2rem] bg-white/[0.06] border border-white/10 flex items-center justify-center"
          >
            <Package size={20} className="text-white/50" />
          </m.div>
          <p className="text-white/30 text-[9px] font-black tracking-[0.5em] uppercase">{getCopy(settings?.design, "bookLoading")}</p>
        </div>
      </div>
    );
  }

  // ── not found ──────────────────────────────────────────────────────────────
  if (!book) {
    return (
      <div
        data-fm-store data-studio-target="style:productPage|copy:Product page" data-studio-label="Product page"
        className="fm-missing min-h-screen flex flex-col items-center justify-center gap-6"
        style={{
          backgroundColor: storefrontBg,
          color: storefrontText,
        }}
      >
        <StorefrontThemeStyle design={settings?.design} />
        <Package size={48} strokeWidth={1} style={{ color: `${storefrontText}33` }} />
        <p className="fm-missing-text text-sm tracking-[0.3em] uppercase" style={{ color: `${storefrontText}80` }}>{getCopy(settings?.design, "bookNotFound")}</p>
        <Link
          to="/"
          className="fm-missing-btn text-[10px] font-black tracking-[0.4em] px-8 py-3 transition-all uppercase custom-btn"
          style={{
            "--btn-bg": buttonStyle === "solid" ? buttonBg : openFace(tokenSource),
            "--btn-text": buttonStyle === "solid" ? buttonText : buttonBg,
            "--btn-border": buttonStyle !== "solid" ? openEdge(tokenSource, buttonBg) : `1px solid ${borderColor}`,
            borderRadius: buttonRadius,
          } as React.CSSProperties}
        >
          {getCopy(settings?.design, "bookReturn")}
        </Link>
      </div>
    );
  }

  // In Studio's preview each piece of "Photos and buying" can be picked on its own. The wrapper takes no space and is
  // left out of the shop itself, so shoppers get exactly the same page.
  const piece = (id: string, node: React.ReactNode): React.ReactNode =>
    !inPreview || node === null || node === undefined || node === false ? node
      : <div key={id} data-fm-block={id} style={{ display: "contents" }}>{node}</div>;

  // ── page ───────────────────────────────────────────────────────────────────
  // Blocks the owner added in Studio (Page › Photos and buying). Their words can be connected to this book's
  // details (2.7); with Hide when empty a block whose connected detail is missing is left out.
  // Product page › Description above the choices (`pdpDescriptionFirst`, the Sections layout): the words come right after
  // the price and the details keep only the facts.
  const descriptionFirst = productDetailsLayout === "sections" && tokenSource.pdpDescriptionFirst === true;
  // "Panels" (productPageStyle.ts): the words always stand beside the photo, whichever way the details are drawn.
  const panels = panelsOn(tokenSource);
  // The other designs that fill the page draw the owner's parts in named groups (`groupedParts` below).
  const grouped = groupedLayout(tokenSource), pageWide = panels || !!grouped;
  const descriptionPart = () => bk.description && regionVisible(regionDesign, "productDescription") && (
                      productDescriptionStyle === "designed" ? (
                        <div {...regionProps("productDescription")} className="w-full">
                          {getCopy(settings?.design, "productDescriptionLabel").trim() && <p className="fm-pdp-meta mb-3" style={{ color: (contrastRatio(settings?.design?.primaryColor || "", storefrontBg) ?? 21) < 4.5 ? "inherit" : "var(--accent, #e8402a)" }}>
                            {getCopy(settings?.design, "productDescriptionLabel")}
                          </p>}
                          <div className={`fm-pdp-desc-text${ruledCls} text-[15px] leading-[1.8] whitespace-pre-line`}><DescriptionFold design={settings?.design} look={storefrontDesign} text={bk.description}><DescriptionText text={bk.description} /></DescriptionFold></div>
                        </div>
                      ) : (
                        <div {...regionProps("productDescription")} className={`fm-pdp-desc-text${ruledCls} text-white/50 text-[14px] leading-[1.8] whitespace-pre-line`}><DescriptionFold design={settings?.design} look={storefrontDesign} text={bk.description}><DescriptionText text={bk.description} /></DescriptionFold></div>
                      )
                    );
  const renderCustomBlock = (block: ProductBlock): React.ReactNode => {
    const resolved = resolveDynamicSettings(block.settings || {}, { book }, { preview: inPreview });
    if (resolved.hidden) return null;
    const v = resolved.settings as Record<string, any>;
    const text = (key: string) => (typeof v[key] === "string" ? v[key].trim() : "");
    const hook = { "data-studio-target": "style:productCard|copy:Product page", "data-studio-label": blockLabel(block), "data-pdp-block": block.id };
    switch (block.type) {
      case "text":
        return text("text") || text("bold") ? (
          <p key={block.id} {...hook} data-box={v.box ? "on" : undefined} style={v.box ? { background: "rgba(var(--fg-rgb), .06)", borderRadius: productBorderRadius } : undefined}
            className={`fm-pdp-text w-full text-[14px] leading-[1.7] whitespace-pre-line${v.box ? " px-4 py-3" : ""}`}>
            {text("bold") && <strong className="font-semibold">{text("bold")}{text("text") ? " " : ""}</strong>}{text("text")}
          </p>
        ) : null;
      case "collapsible":
        return text("heading") ? (
          <details key={block.id} {...hook} className="fm-pdp-collapsible w-full">
            <summary className="fm-pdp-meta cursor-pointer">{text("heading")}</summary>
            {text("body") && <p className="mt-2 text-[14px] leading-[1.7] whitespace-pre-line">{text("body")}</p>}
          </details>
        ) : null;
      case "badge": {
        const tone = ["accent", "success", "warning", "danger"].includes(v.tone) ? v.tone : "accent";
        return text("label") ? <div key={block.id} {...hook}><span className="fm-pdp-tag fm-pdp-badge" data-style="outline" style={{ color: `var(--${tone}, currentColor)`, borderColor: `var(--${tone}, currentColor)` }}>{text("label")}</span></div> : null;
      }
      case "lookInside": {
        const href = text("link");
        if (!href || !text("label")) return null;
        return /^https?:\/\//i.test(href)
          ? <a key={block.id} {...hook} href={href} target="_blank" rel="noopener noreferrer" className="fm-pdp-meta fm-pdp-look-inside underline underline-offset-4">{text("label")}</a>
          : <Link key={block.id} {...hook} to={href} className="fm-pdp-meta fm-pdp-look-inside underline underline-offset-4">{text("label")}</Link>;
      }
      case "customField": {
        // A detail of this product (Books › edit › More details), shown the way its kind reads: a yes or no in the
        // shop's words, a photo, a file or web link, or the words as typed.
        const def = fieldDefs.find(d => d.key === v.fieldKey) || { kind: "text" as const, label: "" };
        const shown = fieldShown(def, bk.custom?.[v.fieldKey], fieldWords);
        if (!shown) return null;
        if (shown.image) return <figure key={block.id} {...hook} className="fm-pdp-detail w-full m-0">{text("label") && <figcaption className="fm-pdp-meta mb-2">{text("label")}</figcaption>}{fieldValue(shown, text("label") || def.label)}</figure>;
        return <p key={block.id} {...hook} className="fm-pdp-detail w-full">{text("label") && <span className="fm-pdp-meta mr-2">{text("label")}</span>}<span>{fieldValue(shown, text("label") || def.label)}</span></p>;
      }
      default: return null;
    }
  };
  // A launch countdown shows even where the stock line is turned off (Larder): the owner set a launch time to show it.
  const earlyBoxOn = storefrontDesign.showPdpEarlyAccess !== false && regionVisible(regionDesign, "productEarlyAccess");
  // The buy button's own look, also worn by Join the list.
  const buyLook = {
    // On the bar of colour the button takes the bar's words colour, so it reads on whichever colour the owner picks.
    ...(groupedLayout(tokenSource) === "counter" ? { "--btn-bg": "var(--band-ink)", "--btn-text": "var(--band)", "--btn-hover-bg": "var(--band-ink)", "--btn-hover-text": "var(--band)" } as Record<string, string> : {
      "--btn-bg": buttonStyle === "solid" ? buyButton.bg : openFace(tokenSource),
      "--btn-text": buttonStyle === "solid" ? buyButton.text : buyButton.bg } as Record<string, string>),
    "--btn-border": buttonStyle !== "solid" ? openEdge(tokenSource, buyButton.bg) : "none",
    "--btn-shadow": buttonStyle === "solid" && buttonShadow ? `0 20px 60px ${buyButton.bg}50` : "none",
    borderRadius: panels ? 0 : buttonRadius,
  } as React.CSSProperties;
  const wallView = wallViewOf(book);
  // Not on sale yet: the date, the time left and an email box take the button's place (extras/pdp-launch-list).
  const launchList = isComingSoon && showComingSoonSignup && !!book && storefrontDesign.showPdpLaunchList !== false && regionVisible(regionDesign, "productLaunchList");
  const launchShown = isComingSoon && !!book?.launchAt && storefrontDesign.showPdpLaunchCountdown !== false;
  const stockLine = (pdpShowStock || launchShown) && !isGiftCard && !launchList ? (
    <span className="fm-pdp-meta fm-pdp-stock" data-state={isComingSoon ? "soon" : isOutOfStock ? "out" : isPreorder ? "preorder" : isLowStock ? "low" : "in"}>
      {isComingSoon && book?.launchAt
        ? <LaunchCountdownText book={book} fallback={stockText} design={settings?.design} look={storefrontDesign} onArrive={() => setLaunchTick((n) => n + 1)} />
        : isPreorder && !isOutOfStock && preorderDate
        ? <ReleaseCountdownText releaseDate={releaseDateOf(book)} fallback={stockText} design={settings?.design} look={storefrontDesign} />
        : stockText}
    </span>
  ) : null;
  // Ruled rows: the stock line moves up beside the category tag (when the tag row shows).
  const buyBlocks = productBlocks(tokenSource);
  const stockInTagRow = pdpRuledRows && pdpShowTag && buyBlocks.some(b => b.type === "tag" && !b.hidden);
  // ── Buy card blocks (Studio 2.9) ── each built-in returns exactly the JSX the card had before it became a list.
  /** How many choices share the wide row with the button ("Panels"): colours stand beside the photo instead. */
  const choiceCount = !panels || !book ? 1 : usesOptionPicker(book) ? productOptions(book).find((o) => !(tokenSource.pdpSwatchStyle === "swatches" && isSwatchOptionName(o.name)))?.values.length || 0 : editionDropdown ? 2 : book.variants?.length || 1;
  // "The price inside the button" (`pdpButtonPrice`): the line with the price goes while the button says it.
  const priceInButton = tokenSource.pdpButtonPrice === true && retailPrice > 0 && !isOnSale && !isOutOfStock && !isComingSoon && !launchList && !repeatEvery && !paysWhatTheyWant(book, selectedVariant || undefined)
    ? formatPrice(retailPrice * (qtyStepper ? Math.max(qty, qtyMin) : 1)) : "";
  const renderBlock = (block: ProductBlock): React.ReactNode => {
    switch (block.type) {
      case "tag": {
        // Badges from the shop's own yes-or-no details sit beside the category tag (Style › Badges & shop labels).
        const detailBadges = (storefrontDesign.showDetailBadges ?? settings?.design?.showDetailBadges ?? true) ? fieldBadges(fieldDefs, bk) : [];
        if (!pdpShowTag && !detailBadges.length) return null;
        const badgeTags = detailBadges.map((b) => (
          <span key={b.key} className="fm-pdp-tag fm-pdp-badge" data-style="outline" data-detail-badge={b.key} data-studio-target="style:labels" data-studio-label="Badge from your own detail">{b.label}</span>
        ));
        return <Fragment key={block.id}>
                  {pdpShowTag ? (
                    <div className={stockInTagRow || detailBadges.length ? "fm-pdp-tagrow" : undefined}>
                      {(() => {
                        const tag = <span className="fm-pdp-tag" data-style={pdpTagStyle}><Tag size={10} aria-hidden="true" />{categoryLabel || getCopy(settings?.design, "categoryFallback")}</span>;
                        return badgeTags.length ? <span className="fm-pdp-tags" style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>{tag}{badgeTags}</span> : tag;
                      })()}
                      {stockInTagRow && stockLine}
                    </div>
                  ) : <div className="fm-pdp-tags" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{badgeTags}</div>}
        </Fragment>;
      }
      case "heading": {
        return <Fragment key={block.id}>
                  <div className="space-y-3 w-full">
                    <h1
                      className="fm-pdp-title"
                      data-studio-target="style:productCard" data-studio-label="Product title & price"
                      style={titleStyle(titleAutoSize, book.title, panels ? letterWidth(headingFontName) : undefined)}
                    >
                      {book.title}
                    </h1>
                    {bk.subtitle && (
                      <p className={`text-white/40 text-xl leading-snug ${
                        productSubtitleWeight === "bold" ? "font-bold" :
                        productSubtitleWeight === "medium" ? "font-normal" : "font-light"
                      }`}>{bk.subtitle}</p>
                    )}
                    {bk.authorName && (
                      <p className="fm-pdp-meta">{bk.authorName}</p>
                    )}
                  </div>
        </Fragment>;
      }
      case "price": {
        // Every choice shows its own price on a line of its own, so the one above them can go (`pdpPriceOnChoices`).
        if (!panels && tokenSource.pdpPriceOnChoices === true && tokenSource.pdpChipRows === true && editionShowPrice && !isOnSale && (usesOptionPicker(book) ? productOptions(book).length === 1 : (book.variants?.length || 0) > 1)) return descriptionFirst ? <Fragment key={block.id}>{descriptionPart()}</Fragment> : null;
        return <Fragment key={block.id}>
                  <div data-section="colors" className={`flex flex-wrap items-end gap-x-5 gap-y-3 w-full ${productAlignment === "center" ? "justify-center" : "justify-between"}`}>
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
                      {isOnSale ? (
                        <>
                          <span className="fm-pdp-price" translate="no">{bookPriceText()}</span>
                          {saleShown && regionVisible(regionDesign, "productOldPrice") && <span {...regionProps("productOldPrice")} className="text-white/25 line-through text-xl">{bookPriceText(true)}</span>}
                          {saleShown && regionVisible(regionDesign, "productSaveBadge") && <span
                            {...regionProps("productSaveBadge")}
                            className="text-[9px] font-black tracking-widest border px-3 py-1.5 uppercase"
                            style={{
                              color: "var(--success)",
                              backgroundColor: "rgba(var(--success-rgb), 0.1)",
                              borderColor: "rgba(var(--success-rgb), 0.2)",
                            }}
                          >
                            {getCopy(settings?.design, "saveAmount", { amount: formatPrice(getBookPrice(book, true) - getBookPrice(book)) })}
                          </span>}
                        </>
                      ) : priceInButton ? null : (
                        <span className="fm-pdp-price" translate={retailPrice > 0 ? "no" : undefined} data-long={retailPrice > 0 && (selectedVariant ? editionPriceText(retailPrice) : bookPriceText()).length > 10 ? "" : undefined}>
                          {retailPrice > 0 ? (selectedVariant ? editionPriceText(retailPrice) : bookPriceText()) : getCopy(settings?.design, "priceOnRequest")}
                        </span>
                      )}
                    </div>
                    {saleEnds && !isOutOfStock && regionVisible(regionDesign, "productSaleEnds") && (
                      <SaleEndsLine endDate={saleEnds} design={settings?.design} look={storefrontDesign} />
                    )}
                    {!stockInTagRow && stockLine}
                    {/* Tax & shipping note (off by default): display only, checkout works both out. */}
                    {showPdpTaxNote && retailPrice > 0 && regionVisible(regionDesign, "productTaxNote") && (
                      <PdpTaxNote design={settings?.design} policies={settings?.policies}
                        physical={!isGiftCard && isPickupItem(book, selectedVariant)}
                        taxed={!isGiftCard && taxCollectionOn(settings)} />
                    )}
                    {storefrontDesign.showPdpOrderLimit !== false && !isComingSoon && regionVisible(regionDesign, "productOrderLimit") && (
                      <OrderLimitNote design={settings?.design} limit={orderLimit} reached={limitLeft <= 0} />
                    )}
                    {(settings as any)?.setsLive === true && !isOutOfStock && !isComingSoon && <PickSetLine book={book} design={settings?.design} />}
                    {storefrontDesign.pdpShowPayLater === true && retailPrice > 0 && !isOutOfStock && !isComingSoon && !isPreorder && !isGiftCard && !paysWhatTheyWant(book) && (
                      <PayLaterLine {...payLaterKey(settings)} currency={currency}
                        price={selectedVariant ? convertPrice(variantSalePrice(book, selectedVariant) ?? selectedVariant.price) : getBookPrice(book)} />
                    )}
                  </div>
                  {descriptionFirst && !pageWide && descriptionPart()}
        </Fragment>;
      }
      case "formats": {
        if (!(book.variants && book.variants.length > 0)) return null;
        if (usesOptionPicker(book)) {
          return <Fragment key={block.id}>
                  <div className={panels ? "fm-pn-choose" : "w-full"} style={panels ? { "--count": choiceCount } as React.CSSProperties : undefined} data-studio-target="style:productCard|copy:Product page" data-studio-label="Option choices">
                    <OptionPicker part={panels ? "cells" : undefined} design={settings?.design} product={book} picks={optionPicks} onPick={pickOption} error={editionError} align={productAlignment === "center" ? "center" : "start"}
                      priceOf={(v) => (Number(v?.price) > 0 ? formatPrice(Number(v.price)) : "")} sizeGuide={sizeGuide || sizeGuidePhoto ? detailContent("size") : undefined} />
                  </div>
          </Fragment>;
        }
        return <Fragment key={block.id}>
                  {book.variants && book.variants.length > 0 && (
                    <div className={panels ? "fm-pn-choose" : `flex flex-col gap-2.5 w-full ${productAlignment === "center" ? "items-center" : "items-start"}`} style={panels ? { "--count": choiceCount } as React.CSSProperties : undefined} data-studio-target="style:productCard|copy:Product page" data-studio-label="Edition choices">
                      <span id="pdp-format-label" className={panels ? "sr-only" : "fm-pdp-meta"}>{getCopy(settings?.design, isGiftCard ? "pdpGiftAmountLabel" : "bookFormatLabel")}</span>
                      {editionDropdown ? (
                        <div className={panels ? "fm-pn-options" : "flex flex-col gap-1.5 w-full max-w-[420px]"}>
                          <select
                            id="pdp-edition-select"
                            aria-labelledby="pdp-format-label"
                            aria-invalid={!!editionError}
                            aria-describedby={editionError ? "pdp-edition-error" : undefined}
                            value={selectedVariant?.id || ""}
                            onChange={(e) => { chooseVariant(book.variants?.find((v: any) => v.id === e.target.value) || null); setEditionError(""); ga4PdpInteract("edition_switch"); }}
                            className="fm-pdp-select"
                          >
                            <option value="" disabled>{getCopy(settings?.design, "pdpEditionChoose")}</option>
                            {book.variants.map((v: any) => (
                              <option key={v.id} value={v.id}>
                                {v.name}{editionShowPrice && Number.isFinite(Number(v.price)) && v.price !== null && v.price !== "" ? ` · ${formatPrice(Number(v.price))}` : ""}{Number(v.stockLevel ?? v.stock ?? 0) <= 0 && !v.onBackorder ? ` · ${getCopy(settings?.design, "pdpEditionSoldOut")}` : ""}
                              </option>
                            ))}
                          </select>
                          {editionError && <span id="pdp-edition-error" role="alert" className="fm-pdp-meta" style={{ color: "var(--danger)" }}>{editionError}</span>}
                        </div>
                      ) : (
                      <div role="group" aria-labelledby="pdp-format-label" {...(panels ? choiceCells((book.variants || []).map((v: any) => String(v.name || ""))) : choiceRow(tokenSource, productAlignment === "center" ? "center" : "start", (book.variants || []).map((v: any) => `${v.name || ""}${editionShowPrice ? " · CA$00" : ""}`)))}>
                        {book.variants.map((v: any) => {
                          const vStock = v.stockLevel ?? v.stock ?? 0;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => { if (selectedVariant?.id !== v.id) ga4PdpInteract("edition_switch"); chooseVariant(v); }}
                              aria-pressed={selectedVariant?.id === v.id}
                              data-soldout={Number(vStock) <= 0}
                              className="fm-pdp-chip"
                            >
                              {panels ? <span>{v.name}</span> : tokenSource.pdpChipRows === true
                                ? <><span>{v.name}</span>{editionShowPrice && Number(v.price) > 0 && <span translate="no">{formatPrice(Number(v.price))}</span>}</>
                                : <>{v.name}{editionShowPrice && Number.isFinite(Number(v.price)) && v.price !== null && v.price !== "" ? ` · ${formatPrice(Number(v.price))}` : ""}</>}
                            </button>
                          );
                        })}
                      </div>
                      )}
                    </div>
                  )}
        </Fragment>;
      }
      case "boxSet": {
        if (!isBoxSet) return null;
        return <Fragment key={block.id}>
                  {isBoxSet && <BoxSetContents design={regionDesign} book={book} books={books} />}
        </Fragment>;
      }
      case "addOns": {
        if (isOutOfStock || !addOns.length) return null;
        return <Fragment key={block.id}>
                  {!isOutOfStock && (
                    <AddOnPicker
                      design={regionDesign}
                      addOns={addOns}
                      picks={addOnPicks}
                      onChange={(next) => { setAddOnPicks(next); setAddOnError(""); }}
                      error={addOnError}
                      formatPrice={formatPrice}
                      unitPrice={catalogUnitPrice(book, selectedVariant || undefined)}
                    />
                  )}
        </Fragment>;
      }
      case "giftCard": {
        if (!(isGiftCard && !isOutOfStock)) return null;
        return <Fragment key={block.id}>
                  {isGiftCard && !isOutOfStock && (
                    <GiftCardForm design={regionDesign} value={giftForm} onChange={(next) => { setGiftForm(next); setGiftError(""); }} error={giftError} />
                  )}
        </Fragment>;
      }
      case "buy": {
        return <Fragment key={block.id}>
                  {!isOutOfStock && !isComingSoon && paysWhatTheyWant(book, selectedVariant || undefined) && regionVisible(regionDesign, "productPayWhatYouWant") && (
                    <PayWhatYouWant
                      design={regionDesign}
                      lowest={catalogUnitPrice(book, undefined)}
                      value={pwywTyped}
                      onChange={(next) => { setPwywTyped(next); setPwywError(""); }}
                      error={pwywError}
                      formatPrice={formatPrice}
                      currencySign={formatPrice(0).replace(/[0-9.,\s]/g, "")}
                    />
                  )}
                  {repeatOffer && (
                    <RepeatChoice design={regionDesign} offer={repeatOffer} once={repeatOnce} repeat={repeatEach}
                      value={repeatEvery} onChange={setRepeatPick} formatPrice={formatPrice} />
                  )}
                  {/* Free for members (Memberships M2b, Beta): a download the owner gives to members. */}
                  {!isOutOfStock && membershipsLive && memberFreeProduct(book, selectedVariant || undefined) && regionVisible(regionDesign, "productMemberFree") && (
                    <MemberFree design={regionDesign} />
                  )}
                  {/* Free sample (Digital D3b, Beta): shown whenever the product has one, sold out or not. */}
                  {book && productSample(book) && regionVisible(regionDesign, "productSample") && (
                    <PdpSample design={regionDesign} sample={productSample(book)!} title={book.title || ""} />
                  )}
                  {early && earlyState && earlyBoxOn && (
                    <EarlyAccessBox design={regionDesign} look={storefrontDesign} book={book} early={early} state={earlyState} />
                  )}
                  {/* Someone who already bought theirs early has nothing to join. */}
                  {launchList && !(early && earlyState === "done") && (
                    <LaunchList design={regionDesign} look={storefrontDesign} book={book} soon={stockText} bare={!!early}
                      onArrive={() => setLaunchTick((n) => n + 1)}
                      button={{ radius: buttonRadius, style: buyLook, className: `custom-btn text-[10px] font-black tracking-[0.2em] ${buttonUppercase ? "uppercase" : ""}` }} />
                  )}
                  {/* CTA */}
                  <div
                    className={panels ? "fm-pn-buy" : `flex flex-wrap gap-2.5 w-full ${
                      productCtaWidth === "auto" && productAlignment === "center" ? "justify-center" : "justify-start"
                    }${productCtaWidth === "full" ? " fm-pdp-cta" : ""}`}
                    data-icons={productCtaWidth === "full" ? (showPdpWishlist ? 1 : 0) + (showSocialShare ? 1 : 0) : undefined}
                  >
                    {qtyStepper && !isOutOfStock && !isComingSoon && quantityControls()}
                    {!launchList && <m.button
                      ref={setBuyEl}
                      data-section="buttons"
                      onClick={isComingSoon ? openComingSoon : handleAddToCart}
                      disabled={isOutOfStock || (isComingSoon && !showComingSoonSignup)}
                      aria-expanded={isComingSoon && showComingSoonSignup ? soonOpen : undefined}
                      aria-controls={isComingSoon && showComingSoonSignup && soonOpen ? "pdp-coming-soon-signup" : undefined}
                      whileTap={!isOutOfStock ? { scale: 0.97 } : {}}
                      animate={
                        !isOutOfStock && !added && productCtaAnimation === "pulse"
                          ? { scale: [1, 1.02, 1] }
                          : !isOutOfStock && !added && productCtaAnimation === "glow"
                          // .custom-btn draws box-shadow from --btn-shadow with !important, so the glow animates that variable.
                          ? { "--btn-shadow": [`0 0 0px ${buttonBg}00`, `0 0 20px ${buttonBg}50`, `0 0 0px ${buttonBg}00`] } as any
                          : {}
                      }
                      transition={
                        !isOutOfStock && !added && (productCtaAnimation === "pulse" || productCtaAnimation === "glow")
                          ? { duration: 2, repeat: Infinity, ease: "easeInOut" }
                          : {}
                      }
                      whileHover={
                        !isOutOfStock && !added && productCtaAnimation === "scale"
                          ? { scale: 1.04, y: -2 }
                          : {}
                      }
                      className={`${productCtaWidth === "full" ? "flex-1 min-w-[170px]" : "px-8"} ${
                        // Large (default) keeps the 52px button; Medium is visibly shorter (both used to draw at 52px).
                        productCtaSize === "medium" ? "min-h-[44px]" : "min-h-[52px]"
                      } flex items-center justify-center gap-3 ${
                        productCtaSize === "medium" ? "py-3" : "py-4"
                      } ${galleryLayout || panels || grouped ? "" : "text-[10px]"} font-black tracking-[0.3em] transition-colors duration-300 ${
                        isOutOfStock
                          ? "bg-white/[0.06] text-white/60 cursor-not-allowed border border-current/30"
                          : added
                          ? "fm-success-solid"
                          : `custom-btn${productCtaAnimation === "glow" ? " fm-cta-glow" : ""} ${buttonShadow ? "shadow-2xl" : ""} ${buttonUppercase ? "uppercase" : ""}`
                      }`}
                      style={
                        !isOutOfStock && !added
                          ? buyLook
                          : { borderRadius: panels ? 0 : buttonRadius }
                      }
                    >
                      {isOutOfStock ? (
                        getCopy(settings?.design, isExample ? "exampleNotForSale" : "soldOutLabel")
                      ) : isComingSoon ? (
                        <><Bell size={14} /> {getCopy(settings?.design, showComingSoonSignup ? "comingSoonButton" : "pdpComingSoon")}</>
                      ) : added ? (
                        <><Check size={14} strokeWidth={3} /> {getCopy(settings?.design, "bookAdded")}</>
                      ) : (
                        <>{storefrontDesign.buttonIcons !== false && <ShoppingBag size={14} />} {isPreorder ? getCopy(settings?.design, "preorderButton") : repeatEvery ? getCopy(settings?.design, "pdpRepeatStart", { price: formatPrice(repeatEach * (qtyStepper ? Math.max(qty, qtyMin) : 1)) }) : (storefrontDesign.addToBagLabel || settings?.design?.addToBagLabel || getCopy(settings?.design, "addToBagLabel"))}{priceInButton && <span className="fm-cta-price" translate="no">{priceInButton}</span>}</>
                      )}
                    </m.button>}

                    {showPdpWishlist && (
                    <button
                      type="button"
                      data-section="colors"
                      onClick={() => book && toggleWish(book.id)}
                      aria-pressed={wished}
                      aria-label={getCopy(settings?.design, wished ? "wishlistRemoveAria" : "wishlistAddAria")}
                      title={getCopy(settings?.design, wished ? "wishlistInTitle" : "wishlistSaveTitle")}
                      className={`fm-pdp-sq transition-all ${wished ? "fm-favorite-active" : ""}`}
                    >
                      <Heart size={16} fill={wished ? "currentColor" : "none"} />
                    </button>
                    )}

                    {showSocialShare && (
                      <ShareMenu title={book?.title || ""} image={photos[0]?.url} word={shareWord}
                        onShare={() => ga4PdpInteract("share")} onCopied={shareCopied} />
                    )}
                  </div>
                  {early && earlyState === "open" && earlyBoxOn && <EarlyLimit design={regionDesign} max={early.max} />}
                  {isComingSoon && showComingSoonSignup && !launchList && soonOpen && book && (
                    <BackInStockForm
                      key={`soon:${book.id}`}
                      id="pdp-coming-soon-signup"
                      comingSoon
                      design={settings?.design}
                      bookId={book.id}
                      bookTitle={book.title}
                    />
                  )}
                  {showBuyNow && !isOutOfStock && !isComingSoon && (
                    <button
                      type="button"
                      onClick={handleBuyNow}
                      className={`fm-pdp-buynow ${buttonUppercase ? "uppercase" : ""}`}
                      style={{ borderRadius: buttonRadius }}
                      data-studio-target="style:productCard"
                      data-studio-label="Buy it now button"
                    >
                      {getCopy(settings?.design, "pdpBuyNow")}
                    </button>
                  )}
                  {storefrontDesign.pdpShowExpressCheckout === true && !repeatEvery && !isOutOfStock && !isComingSoon && (
                    <ExpressCheckoutBar
                      design={settings?.design}
                      stripeEnabled={Boolean((settings as any)?.payments?.stripe?.enabled !== false && !(settings as any)?.payments?.square?.enabled)}
                      hostedSquare={Boolean((settings as any)?.payments?.square?.enabled)}
                      walletSwitches={(settings as any)?.payments?.stripe}
                      items={[book]}
                      totalCents={Math.round((Number(catalogUnitPrice(book, selectedVariant || undefined)) || 0) * 100)}
                      source="pdp"
                      onExpressCheckout={() => {
                        if (book.variants?.length && !selectedVariant) {
                          setEditionError(missingChoiceMessage());
                          document.getElementById("pdp-edition-select")?.focus();
                          return;
                        }
                        const options = lineOptions();
                        if (!options) return;
                        const ok = addToCart(book, selectedVariant || undefined, qtyStepper ? Math.max(qty, qtyMin) : 1, options);
                        if (!ok && inBag <= 0) { toast.error(getCopy(settings?.design, "addToBagFailed")); return; }
                        if (ok) funnelApi.track("add_to_cart");
                        setIsCartOpen(false);
                        navigate("/checkout?express=1");
                      }}
                    />
                  )}
                  {/* See it on your wall: a product whose owner marked the picture and gave its sizes. Loads by itself. */}
                  {wallView && book && regionVisible(regionDesign, "productWallView") && <Suspense fallback={<span aria-hidden="true" style={{ display: "block", height: 106 }} />}>
                    <WallStrip design={settings?.design} product={book} view={wallView} unit={shopCountry === "US" ? "in" : "cm"} country={shopCountry || "CA"} picks={optionPicks} variant={selectedVariant}
                      choices={usesOptionPicker(book)
                        ? productOptions(book).map((o) => ({ name: o.name, label: o.name, now: optionPicks[o.name] || "", pick: (value: string) => pickOption(o.name, value),
                          values: o.values.filter((v) => valueMade(book, o.name, v)).map((v) => ({ value: v, label: v, out: !valueAvailable(book, { ...optionPicks, [o.name]: v }, o.name, v, variantBuyable) })) })).filter((o) => o.values.length)
                        : book.variants?.length ? [{ name: "edition", label: getCopy(settings?.design, "pdpWallEdition"), now: String(selectedVariant?.id || ""), pick: (id: string) => { chooseVariant(book.variants?.find((v: any) => v.id === id) || null); setEditionError(""); },
                          values: book.variants.map((v: any) => ({ value: String(v.id), label: String(v.name || ""), out: !variantBuyable(v) })) }] : []}
                      buy={{ add: handleAddToCart, added, off: isOutOfStock || isComingSoon, look: { className: `custom-btn${buttonUppercase ? " uppercase" : ""}`, style: buyLook },
                        label: isOutOfStock ? getCopy(settings?.design, isExample ? "exampleNotForSale" : "soldOutLabel") : isComingSoon ? getCopy(settings?.design, "pdpComingSoon") : added ? getCopy(settings?.design, "bookAdded")
                          : isPreorder ? getCopy(settings?.design, "preorderButton") : storefrontDesign.addToBagLabel || settings?.design?.addToBagLabel || getCopy(settings?.design, "addToBagLabel"),
                        price: retailPrice > 0 && !isOutOfStock && !isComingSoon ? (selectedVariant ? editionPriceText(retailPrice) : bookPriceText()) : undefined }} />
                  </Suspense>}
                  {/* Payment icons (off by default): the footer's card and wallet logos, while the book can be bought. */}
                  {showPdpPaymentIcons && !isOutOfStock && !isComingSoon && regionVisible(regionDesign, "productPaymentIcons") && (
                    <PdpPaymentIcons badges={resolveFooterBadges(settings?.design, settings)} design={settings?.design} />
                  )}
                  {/* Already in your bag (off by default): copies of the chosen edition the bag holds. */}
                  {showPdpInBag && inBag > 0 && regionVisible(regionDesign, "productInBag") && (
                    <PdpInBag count={inBag} design={settings?.design} onOpenBag={() => setIsCartOpen(true)} />
                  )}
                  {showPdpFreeShipping && !isOutOfStock && !isComingSoon && regionVisible(regionDesign, "productFreeShipping") && (
                    <PdpFreeShipping info={freeShipInfo} design={settings?.design} formatPrice={formatPrice} />
                  )}
                  {storefrontDesign.pdpShowBuyBoxTrust === true && (() => {
                    const trust = buildBuyBoxTrust({
                      price: Number(catalogUnitPrice(book, selectedVariant || undefined)) || 0,
                      stock: stockLevel,
                      lowStockThreshold: 5,
                      freeShipThreshold: null,
                      returnDays: returns.days ?? 0,
                      isDigital: !isGiftCard && !isPickupItem(book, selectedVariant),
                      isPreorder,
                      releaseDate: releaseDateOf(book) || null,
                    });
                    return (
                      <div className="mt-3 pt-3 border-t border-white/10 space-y-1.5 text-xs opacity-80" data-testid="pdp-buybox-trust">
                        {(() => {
                          const edition = editionSummary(book, selectedVariant, (settings as any)?.sells);
                          return edition ? (
                            <p className="font-semibold text-[var(--accent)]" data-testid="pdp-special-edition">{edition.label}</p>
                          ) : null;
                        })()}
                        <p className="font-semibold">{getCopy(settings?.design, trust.stockBadge.key, trust.stockBadge.vars)}</p>
                        <p>{getCopy(settings?.design, trust.shippingLine.key, trust.shippingLine.vars)}</p>
                        {trust.returnLine && <p>{getCopy(settings?.design, trust.returnLine.key, trust.returnLine.vars)}</p>}
                      </div>
                    );
                  })()}
                  {/* Ships-by line (off by default): printed copies in stock now only (not pre-orders or backorders). */}
                  {showPdpShipBy && !isOutOfStock && !isComingSoon && !isPreorder && !isBackorder && !madeTime && stockLevel > 0 && book && isPickupItem(book, selectedVariant) && regionVisible(regionDesign, "productShipBy") && (
                    <PdpShipBy design={settings?.design} look={storefrontDesign} />
                  )}
                  {showPdpPickup && !isOutOfStock && !isComingSoon && regionVisible(regionDesign, "productPickup") && (
                    <PickupAvailability
                      spots={pickupSpots(settings?.localFulfillment, book, selectedVariant)}
                      design={settings?.design}
                      formatPrice={formatPrice}
                    />
                  )}
                  {/* Ask a question (off by default): any book, sold out or not; sends to Admin › Messages. */}
                  {showPdpAskQuestion && book && regionVisible(regionDesign, "productAskQuestion") && (
                    <PdpAskQuestion key={book.id} design={settings?.design} title={book.title} edition={selectedVariant?.name} />
                  )}
                  {/* Ask for a bulk quote (off by default): any book; sends to Admin › Messages. */}
                  {showPdpBulkQuote && book && regionVisible(regionDesign, "productBulkQuote") && (
                    <PdpBulkQuote key={book.id} design={settings?.design} title={book.title} edition={selectedVariant?.name} />
                  )}
        </Fragment>;
      }
      case "backInStock": {
        if (!(isOutOfStock && showBackInStock && book)) return null;
        return <Fragment key={block.id}>
                  {isOutOfStock && showBackInStock && book && (
                    <BackInStockForm
                      key={`${book.id}:${selectedVariant?.id || "base"}`}
                      design={settings?.design}
                      bookId={book.id}
                      bookTitle={book.title}
                      variantId={selectedVariant?.id}
                      variantName={selectedVariant?.name}
                    />
                  )}
        </Fragment>;
      }
      case "details": {
        if (!(productDetailsLayout === "sections" && ((bk.description && regionVisible(regionDesign, "productDescription")) || hasSpecs))) return null;
        return <Fragment key={block.id}>
                    {!descriptionFirst && !pageWide && descriptionPart()}
                    {hasSpecs && <div {...regionProps("productSpecs")}>{renderSpecs()}</div>}
        </Fragment>;
      }
      default: return renderCustomBlock(block);
    }
  };

  // "Panels": the owner's parts in three groups, each in the owner's order. The name with the facts under it, the price with
  // the colours and words under it, and everything a shopper chooses or presses in the wide row below.
  const panelParts = () => {
    const shown = buyBlocks.filter((b) => !b.hidden && b.type !== "divider");
    const draw = (types: (b: ProductBlock) => boolean) => shown.filter(types).map((b) => piece(b.id, renderBlock(b))).filter(Boolean);
    const inBar = ["formats", "buy", "addOns", "giftCard", "backInStock"], top = ["tag", "heading"];
    const colours = usesOptionPicker(book) && shown.some((b) => b.type === "formats") && (
      <OptionPicker part="swatches" design={settings?.design} product={book} picks={optionPicks} onPick={pickOption} align="start" sizeGuide={sizeGuide || sizeGuidePhoto ? detailContent("size") : undefined} />
    );
    const words = productDetailsLayout === "sections" && shown.some((b) => b.type === "details") && descriptionPart();
    const side = (name: string, first: React.ReactNode, last: React.ReactNode) => <div className={`fm-pn-side ${name}`}><div><div className="fm-pn-top">{first}</div><div className="fm-pn-foot">{last}</div></div></div>;
    return <>
      {side("fm-pn-name", draw((b) => top.includes(b.type)), draw((b) => b.type === "details"))}
      {side("fm-pn-words", draw((b) => b.type === "price"), <>{colours && <div data-studio-target="style:productCard|copy:Product page" data-studio-label="Colour choices">{colours}</div>}{words}{draw((b) => ![...top, ...inBar, "price", "details"].includes(b.type))}</>)}
      <div className="fm-pn-bar">{draw((b) => inBar.includes(b.type))}</div>
    </>;
  };

  // The full-width designs of `groupedLayout`: the same parts in two groups a design places where it likes. What it is (the
  // name, the words) and how to buy it (the price, the facts, the choices, the button).
  const groupedParts = () => {
    const shown = buyBlocks.filter((b) => !b.hidden && b.type !== "divider");
    const draw = (types: (type: string) => boolean) => shown.filter((b) => types(b.type)).map((b) => piece(b.id, renderBlock(b))).filter(Boolean);
    const buying = ["buy", "addOns", "giftCard", "backInStock"], named = ["tag", "heading", "price", "formats", "details", ...buying];
    const words = productDetailsLayout === "sections" && shown.some((b) => b.type === "details") && descriptionPart();
    const group = (name: string, parts: React.ReactNode) => (Array.isArray(parts) ? parts.length : parts) ? <div className={`fm-gp-${name}`}>{parts}</div> : null;
    // The price as a very large number behind the photo; a product without one shows the first word of its name.
    const behind = grouped === "band" && tokenSource.pdpBandWord !== "none" && (
      (tokenSource.pdpBandWord !== "name" && retailPrice > 0 && (bookPriceText().match(/\d[\d.,\s]*/)?.[0].trim().replace(/[.,]00$/, "") || "")) || String(book?.title || "").split(/\s+/)[0]);
    return <>
      {behind && <div className="fm-gp-behind" data-studio-target="style:productCard" data-studio-label="Large letters behind the photo"><BandWord text={behind} design={tokenSource} /></div>}
      <div className="fm-gp-what">{group("name", draw((t) => t === "tag" || t === "heading"))}{group("words", <>{words}{draw((t) => !named.includes(t))}</>)}</div>
      {/* "Half and half": the facts are a second pair of halves, beside the product's second photo. */}
      {grouped === "halves" && photos[1] && !isVideoItem(photos[1]) && <div className="fm-gp-second fm-hv-side" data-studio-target="style:productCard" data-studio-label="Second photo">
        <img alt="" loading="lazy" decoding="async" src={photos[1].url} {...photoSrcSet(photos[1], "(min-width: 1024px) 50vw, 100vw")} className={productImageFitClass} style={framingStyle(photos[1])} />
        <PhotoToneDefs photo={photos[1]} />
      </div>}
      <div className="fm-gp-how">{group("price", draw((t) => t === "price"))}{group("facts", draw((t) => t === "details"))}{group("pick", draw((t) => t === "formats"))}{group("buy", draw((t) => buying.includes(t)))}</div>
    </>;
  };

  // The "gallery" design: a big photo with two under it beside the words; with five or more photos the rest go under both
  // columns, two across the whole page.
  const galleryLayout = photosFromEdge(tokenSource) && !onTop;
  const galleryUnder = productPageLayout(tokenSource) === "gallery" && !onTop && productImageLayout === "grid" && photos.length >= 5 && tokenSource.pdpGalleryWide !== false ? 3 : photos.length;
  /** One photo when they are all laid out (one below the other, or in a grid). */
  const laidOutPhoto = (photo: any, i: number) => (
                    <div key={i} data-photo-at={i} className={`${productImageLayout !== "grid" ? `shrink-0 snap-start lg:w-full ${photos.length > 1 ? "w-[88%]" : "w-full"}` : i === 0 || (i === photos.length - 1 && photos.length % 2 === 0) ? "col-span-2" : ""} relative fm-surface fm-pdp-frame fm-photo-frame-pdp overflow-hidden`} style={{ aspectRatio: galleryLayout || pageWide ? undefined : frameFor(photo.url), borderRadius: `${productBorderRadius}px` }}>
                      {isVideoItem(photo)
                        ? <video src={photo.videoUrl} poster={photo.url} controls muted ref={muteVideo} playsInline preload="none" aria-label={mediaName(photo, i)} data-fm-video className={`w-full h-full bg-black ${productImageFitClass}`} />
                        : <PhotoMagnifier on={pdpMagnifier} level={pdpMagnifierLevel}><img loading={i === 0 ? "eager" : "lazy"} {...(i === 0 ? { fetchpriority: "high" } : {})} onLoad={(e) => notePhotoSize(photo.url, e.currentTarget)} src={photo.url} {...photoSrcSet(photo, photoSizes(photo))} alt={mediaName(photo, i)} decoding="async" className={`w-full h-full ${productImageFitClass}`} style={framingStyle(photo)} /></PhotoMagnifier>}
                      <PhotoToneDefs photo={photo} />
                      {/* The same switch as the slider's: Studio › Style › Product page › Click photo to enlarge */}
                      {storefrontDesign.showPhotoLightbox !== false && !isVideoItem(photo) && (
                        <button
                          type="button"
                          onClick={() => { setLightboxAt(i); setLightboxOpen(true); ga4PdpInteract("photo_enlarge"); }}
                          aria-label={`${getCopy(settings?.design, "ariaEnlargePhoto")}${i ? ` ${i + 1}` : ""}`}
                          aria-haspopup="dialog"
                          data-fm-enlarge
                          className="fm-lightbox-btn absolute top-3 right-3 z-10 w-10 h-10 bg-black/50 backdrop-blur-md rounded-full flex items-center justify-center border border-white/10 text-white hover:bg-black/80 hover:border-white/20 transition-all"
                        >
                          <Maximize2 size={15} />
                        </button>
                      )}
                      {i === 0 && isOutOfStock && !isExample && (
                        <>
                          <SoldOutVeil design={settings?.design} />
                          <SoldOutBadge design={settings?.design} label={getCopy(settings?.design, "soldOutLabel")} scale={1.5} />
                        </>
                      )}
                    </div>
  );

  // The full-screen viewer, the same whether the photos slide or are all laid out.
  const photoViewer = lightboxOpen && (
    <PhotoLightbox
      photos={photos.map((ph: any, i: number) => ({
        url: ph.url,
        srcSet: photoSrcSet(ph, "100vw").srcSet,
        alt: mediaName(ph, i),
        style: adjustStyle(ph),
        source: ph,
        ...(isVideoItem(ph) ? { videoUrl: ph.videoUrl } : {}),
      }))}
      start={productImageLayout === "slider" ? Math.max(0, shownIndex) : lightboxAt}
      onIndex={productImageLayout === "slider" ? (i) => pickPhoto(i) : undefined}
      onSwipe={gaPhotoSwipe}
      onClose={() => setLightboxOpen(false)}
      showCount={storefrontDesign.pdpViewerShowCount !== false}
      labels={{
        close: getCopy(settings?.design, "ariaClosePhoto"),
        prev: getCopy(settings?.design, "ariaPrevPhoto"),
        next: getCopy(settings?.design, "ariaNextPhoto"),
        dialog: getCopy(settings?.design, "ariaPhotoViewer"),
        count: getCopy(settings?.design, "pdpCaptionCount"),
      }}
    />
  );

  return (
    <div
      data-fm-store data-studio-target="style:productPage|copy:Product page|style:labels" data-studio-label="Product page"
      data-seo-reviews={reviewsReady && shippingProfiles !== undefined ? "ready" : undefined}
      className="min-h-screen flow-root selection:bg-white/20"
      style={{
        fontFamily: "var(--body-font)",
        backgroundColor: storefrontBg,
        color: storefrontText,
      }}
    >
      {pageFontNames.map((n) => <link key={n} rel="stylesheet" href={googleFontHref(n)} />)}
      <style>{css}</style>
      <StorefrontOverrides design={tokenSource} />

      {/* ── ambient glow that follows the book cover ── */}
      {showAmbientGlow !== false && (
        <div
          className="fixed inset-0 pointer-events-none z-0 transition-all duration-1000"
          style={{
            background: `radial-gradient(ellipse 70% 55% at 65% 35%, ${productImageGlowColor} 0%, transparent 70%)`,
            opacity: glowOpacity,
          }}
        />
      )}

      {/* ── the same header + footer as the rest of the shop ── */}
      <StoreHeader design={settings?.design} pages={pages} books={books} settings={settings} />

      {/* ── hero layout ── */}
      {/* The page's parts and its sections, in the order the owner chose (pageParts.ts): each part is drawn here and
          placed by TemplateSections. */}
      <main className="relative z-10">
        <SectionPageContext.Provider value={sectionPage}>
        <ProductPartsContext.Provider value={{ ProductMainSection: (
        <div className="mx-auto px-6 pt-2 pb-12 lg:pb-20" data-pdp-page={drawnLayout(tokenSource) || undefined} style={{ maxWidth: galleryLayout || pageWide ? undefined : pageMaxWidth }}>
          {/* ── back link (Studio › Style › Product page · "Show Back link") ── */}
          {pdpShowBackLink && (
            <button
              type="button"
              // Arriving straight from a link (search, email, social) has no shop page to go back to.
              onClick={() => (location.key === "default" ? navigate("/") : navigate(-1))}
              aria-label={getCopy(settings?.design, "backToCatalog")}
              data-studio-target="style:productCard|copy:Product page" data-studio-label="Back link"
              className="fm-pdp-meta mt-4 mb-2 inline-flex items-center gap-2 hover:underline underline-offset-4"
            >
              {pdpShowBackArrow && <ArrowLeft size={13} aria-hidden="true" />}
              {getCopy(settings?.design, "backToCatalog")}
            </button>
          )}
          {/* ── breadcrumb ── */}
          {pdpShowBreadcrumb && (
            <nav
              aria-label={getCopy(settings?.design, "pdpBreadcrumbAria")}
              data-studio-target="style:productCard|copy:Product page" data-studio-label="Breadcrumb"
              className="fm-pdp-crumb fm-pdp-meta"
            >
              <Link to="/">{getCopy(settings?.design, "pdpCrumbShop")}</Link>
              {crumb && (
                <>
                  {crumbSeparator && <span aria-hidden="true">{crumbSeparator}</span>}
                  <Link to={`/collections/${crumb.slug}`}>{crumb.name}</Link>
                </>
              )}
              {crumbSeparator && <span aria-hidden="true">{crumbSeparator}</span>}
              <span aria-current="page" className="min-w-0 truncate">{book.title}</span>
            </nav>
          )}

          {/* Style › Product page › Product page design (frame designs): empty is the boxed buy card. */}
          <div ref={pageWide ? trackStart : undefined} style={grouped === "band" ? bandVars(productColour(settings?.design, book), tokenSource, tokenSource.bandWordColor) : grouped === "counter" ? { ...accentPanel(tokenSource, tokenSource.pdpBarColor), ...nameFit(tokenSource, book?.title) } : grouped === "halves" ? bandVars(productColour(settings?.design, book), tokenSource) : grouped === "scene" ? roomVars(tokenSource, book, tokenSource.pdpWallColor) : undefined} data-pdp-layout={drawnLayout(tokenSource) || undefined} className={`fm-pdp-grid mt-8 lg:mt-10 grid grid-cols-1 ${onTop ? "" : "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"} gap-10 xl:gap-14 items-start ${
            productContentPosition === "left" ? "lg:[&>*:first-child]:order-2 lg:[&>*:last-child]:order-1" : ""
          }`}>

            {/* ── PHOTO COLUMN ── */}
            <div
              data-section="products"
              data-studio-target="style:productCard" data-studio-label="Product photos"
              ref={photoColumnRef}
              onPointerEnter={warmGallery} onTouchStart={warmGallery} onFocus={warmGallery}
              data-fm-block={inPreview ? "photos" : undefined}
              className={`fm-pdp-photos w-full min-w-0 mx-auto${onTop ? "" : " lg:mx-0 lg:justify-self-end"}${stickyPhotos && !onTop ? " lg:sticky lg:top-[calc(var(--fm-header-offset,0px)+1.5rem)]" : ""}`}
              style={{
                // The gallery fills its column unless the owner sets a size (its own rule reads --pdp-photo-max).
                maxWidth: galleryLayout || pageWide ? undefined : (onTop ? Math.max(productImageMaxWidth, 760) : productImageMaxWidth) + (showThumbRail && pdpThumbPosition === "side" ? thumbRailWidth : 0),
                // A layout that lets the photos fill their column still takes the owner's own Photo size (max width).
                ...(storefrontDesign.productImageMaxWidth != null && storefrontDesign.productImageMaxWidth !== ""
                  ? { "--pdp-photo-max": `${productImageMaxWidth + (showThumbRail && pdpThumbPosition === "side" ? thumbRailWidth : 0)}px` } : {}),
              } as React.CSSProperties}
            >
              {productImageLayout === "slider" ? (
                <div className="fm-pdp-media" data-thumbs={showThumbRail ? pdpThumbPosition : "none"}>
                  {/* Thumbnail rail */}
                  {showThumbRail && (
                    <ThumbStrip
                      count={photos.length}
                      position={pdpThumbPosition}
                      fill={tokenSource.pdpThumbFill !== false}
                      wrap={tokenSource.pdpThumbWrap === true && !(thumbsPhoneRow && onPhone)}
                      size={Math.min(160, Math.max(40, Number(tokenSource.pdpThumbSize) || 64))}
                      gap={thumbGap}
                      perRow={Math.min(12, Math.max(0, Number(tokenSource.pdpThumbPerRow) || 0))}
                      ratio={aspectNumber(thumbAspect) || 0.75}
                      lastRow={tokenSource.pdpThumbLastRow}
                      ariaLabel={getCopy(settings?.design, "pdpPhotosAria")}
                    >
                      {photos.map((photo: any, i: number) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => pickPhoto(i)}
                          aria-current={shownIndex === i}
                          aria-label={getCopy(settings?.design, isVideoItem(photo) ? "ariaGoToVideo" : "ariaGoToPhoto", { n: i + 1 })}
                          className="fm-pdp-thumb relative"
                          style={{ aspectRatio: thumbAspect }}
                        >
                          <img loading="lazy" fetchPriority="low" src={photo.url} {...photoSrcSet(photo, THUMB_PHOTO_SIZES)} alt={mediaName(photo, i)} decoding="async" className="w-full h-full" style={{ objectFit: productImageFit, ...framingStyle(photo) }} onLoad={(e) => notePhotoSize(photo.url, e.currentTarget)} />
                          <PhotoToneDefs photo={photo} />
                          {isVideoItem(photo) && <span className="fm-video-mark absolute inset-0 m-auto w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center pointer-events-none" aria-hidden="true"><Play size={12} fill="currentColor" /></span>}
                        </button>
                      ))}
                    </ThumbStrip>
                  )}

                  <figure className="m-0 min-w-0">
                    {/* Main image */}
                    <div
                      className={`relative overflow-hidden fm-surface fm-pdp-frame fm-photo-frame-pdp transition-all duration-300 ${
                        productImageShadow === "none" ? "shadow-none" :
                        productImageShadow === "sm" ? "shadow-sm" :
                        productImageShadow === "md" ? "shadow-md" :
                        productImageShadow === "xl" ? "shadow-[0_50px_150px_rgba(0,0,0,0.85)]" : "shadow-[0_40px_120px_rgba(0,0,0,0.7)]"
                      }`}
                      style={{ borderRadius: `${productBorderRadius}px`, aspectRatio: pageWide ? undefined : frameFor(activeUrl) }}
                    >
                      {/* Still placeholder while the first photo loads (no pulsing: it flashed over the photo). */}
                      {!imageLoaded && (
                        <div className="absolute inset-0 fm-surface-2 pointer-events-none" aria-hidden="true" />
                      )}

                      {/* Instagram-style strip: swipe (phones, trackpads) or drag (mouse) and it snaps to the
                          next photo; arrows, thumbnails and dots glide it there. */}
                      <PhotoCarousel
                        count={photos.length}
                        index={carouselIndex}
                        onIndex={(i) => pickPhoto(i)}
                        onSwipe={gaPhotoSwipe}
                        className="absolute inset-0"
                        label={getCopy(settings?.design, "pdpPhotosAria")}
                        renderSlide={(i) => {
                          const photo = photos[i];
                          const url = photo?.url || placeholderImage(settings?.design, book);
                          if (isVideoItem(photo)) return (
                            // A video: still frame first, the file downloads only when the shopper presses play.
                            <video
                              src={photo.videoUrl}
                              poster={photo.url}
                              controls
                              muted
                              playsInline
                              preload={i === carouselIndex ? "metadata" : "none"}
                              aria-label={mediaName(photo, i)}
                              data-fm-video
                              className={`w-full h-full bg-black ${productImageFitClass}`}
                              ref={(el) => { muteVideo(el); if (el && i === carouselIndex) setImageLoaded(true); }}
                            />
                          );
                          const framed = motionFraming(photo, productImageHoverScale);
                          return (
                            <PhotoMagnifier on={pdpMagnifier} level={pdpMagnifierLevel}>
                            <PhotoToneDefs photo={photo} />
                            <m.img
                              // `loading` before `src`: React sets attributes in this order, and Chrome loads a new
                              // <img> at once when its src is already in the memory cache, which a lazy photo of the
                              // prerendered page puts there unloaded. Set after src, every gallery photo downloaded
                              // when the app took over (lazyFirst.test.ts).
                              // The photo shown and its neighbours load now, so a swipe never reveals an empty frame;
                              // only the shown one goes first, the rest wait their turn behind it.
                              loading={Math.abs(i - carouselIndex) <= 1 ? "eager" : "lazy"}
                              {...{ fetchpriority: i === carouselIndex ? "high" : "low" }}
                              src={url}
                              {...photoSrcSet(photo, photoSizes(photo))}
                              alt={mediaName(photo, i)}
                              className={`w-full h-full select-none ${productImageFitClass}`}
                              decoding="async"
                              draggable={false}
                              // Books › edit › Images › Crop & edit: placement and quick edits as style, the zoom and
                              // flip as motion values (motion owns `transform`), so the hover zoom grows from the cropped size;
                              // a straightened photo's turn goes in front through transformTemplate.
                              style={framed.style}
                              transformTemplate={framed.transformTemplate}
                              whileHover={framed.hover}
                              transition={{ duration: 0.45 }}
                              // A photo already in the browser cache (or loaded before the page woke up) never
                              // fires onLoad, which left the placeholder over it; check `complete` too.
                              ref={(el: HTMLImageElement | null) => { if (el?.complete && el.naturalWidth) { if (i === carouselIndex) setImageLoaded(true); notePhotoSize(url, el); } }}
                              onLoad={(e: any) => { if (i === carouselIndex) setImageLoaded(true); notePhotoSize(url, e.currentTarget); }}
                              onError={() => { if (i === carouselIndex) setImageLoaded(true); }}
                            />
                            </PhotoMagnifier>
                          );
                        }}
                      />
                      {/* An edition's own photo that isn't one of the book's photos sits on top of the strip. */}
                      {editionPhotoShown && shownIndex < 0 && (
                        <img
                          src={activeUrl}
                          alt={getCopy(settings?.design, "bookPhotoAlt", { title: book.title, n: 1 })}
                          className={`absolute inset-0 w-full h-full ${productImageFitClass}`}
                          decoding="async"
                          ref={(el) => { if (el?.complete) { setImageLoaded(true); notePhotoSize(activeUrl, el); } }}
                          onLoad={(e) => { setImageLoaded(true); notePhotoSize(activeUrl, e.currentTarget); }}
                          onError={() => setImageLoaded(true)}
                        />
                      )}

                      {/* Enlarge: Studio › Style › Product page · buy card & details › Click photo to enlarge */}
                      {storefrontDesign.showPhotoLightbox !== false && activeUrl && (
                        <button
                          type="button"
                          onClick={() => { setLightboxOpen(true); ga4PdpInteract("photo_enlarge"); }}
                          aria-label={getCopy(settings?.design, "ariaEnlargePhoto")}
                          aria-haspopup="dialog"
                          data-fm-enlarge
                          className="fm-lightbox-btn absolute top-4 right-4 z-10 w-10 h-10 bg-black/50 backdrop-blur-md rounded-full flex items-center justify-center border border-white/10 text-white hover:bg-black/80 hover:border-white/20 transition-all"
                        >
                          <Maximize2 size={15} />
                        </button>
                      )}

                      {/* Sold out: Studio › Style › Product cards & grid › Sold-out badge (not over a video's controls) */}
                      {isOutOfStock && !isExample && !shownVideo && (
                        <>
                          <SoldOutVeil design={settings?.design} />
                          <SoldOutBadge design={settings?.design} label={getCopy(settings?.design, "soldOutLabel")} scale={1.5} />
                        </>
                      )}

                      {/* Sale badge */}
                      {saleShown && !isOutOfStock && storefrontDesign.showSaleBadge !== false && (
                        <div className="absolute top-5 left-5">
                          <span
                            className="text-[9px] font-black tracking-[0.3em] uppercase px-4 py-2 rounded-full"
                            style={{
                              backgroundColor: badgeBgPrimary,
                              color: badgeTextPrimary,
                            }}
                          >
                            {(() => { const pct = storefrontDesign.showSalePercent ? salePercentOff(book) : 0; const label = getCopy(settings?.design, "saleBadgeLabel"); return pct ? getCopy(settings?.design, "saleBadgePercent", { label, percent: pct }) : label; })()}
                          </span>
                        </div>
                      )}

                      {/* Low stock */}
                      {!shownVideo && stockLevel > 0 && stockLevel !== 999 && stockLevel <= designNumber(settings?.design, "lowStockCardThreshold", 5) && (
                        <div className="absolute bottom-5 left-5 right-5">
                          <div
                            className="bg-black/70 backdrop-blur-md border rounded-2xl px-4 py-3 flex items-center gap-2"
                            style={{ borderColor: `${lowInventoryColor}40` }}
                          >
                            <Zap size={12} className="shrink-0" style={{ color: lowInventoryColor }} />
                            <span className="text-[9px] font-black tracking-widest uppercase" style={{ color: lowInventoryColor }}>
                              {getCopy(settings?.design, "onlyLeft", { count: stockLevel })}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Arrow nav */}
                      {photos.length > 1 && (
                        <>
                          <button
                            onClick={() => pickPhoto(p => Math.max(0, p - 1))}
                            disabled={!editionPhotoShown && activePhoto === 0}
                            aria-label={getCopy(settings?.design, "ariaPrevPhoto")}
                            className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/50 backdrop-blur-md rounded-full flex items-center justify-center border border-white/10 hover:bg-black/80 hover:border-white/20 transition-all disabled:opacity-20"
                          >
                            <ChevronLeft size={16} />
                          </button>
                          <button
                            onClick={() => pickPhoto(p => Math.min(photos.length - 1, p + 1))}
                            disabled={!editionPhotoShown && activePhoto === photos.length - 1}
                            aria-label={getCopy(settings?.design, "ariaNextPhoto")}
                            className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/50 backdrop-blur-md rounded-full flex items-center justify-center border border-white/10 hover:bg-black/80 hover:border-white/20 transition-all disabled:opacity-20"
                          >
                            <ChevronRight size={16} />
                          </button>
                        </>
                      )}

                    </div>

                    {/* Dots under the photo, like a social media carousel. Studio › Style › Product page · buy card
                        & details › Photo frame & thumbnails › Dots under the photo. */}
                    {showPhotoDots && (
                      <div className="fm-pdp-dots flex justify-center items-center gap-1.5 pt-3" role="group" aria-label={getCopy(settings?.design, "pdpPhotosAria")}>
                        {photos.map((_: any, i: number) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => pickPhoto(i)}
                            aria-label={getCopy(settings?.design, isVideoItem(photos[i]) ? "ariaGoToVideo" : "ariaGoToPhoto", { n: i + 1 })}
                            aria-current={shownIndex === i}
                            className={`rounded-full transition-all duration-300 ${shownIndex === i ? "w-5 h-1.5 bg-white" : "w-1.5 h-1.5 bg-white/30"}`}
                          />
                        ))}
                      </div>
                    )}

                    {photoViewer}

                    {pdpShowCaption && shownIndex >= 0 && (
                      <figcaption className="fm-pdp-caption fm-pdp-meta">
                        <span>{getCopy(settings?.design, "pdpCaption", { n: shownIndex + 1 })}</span>
                        {photos.length > 1 && <span>{getCopy(settings?.design, "pdpCaptionCount", { n: shownIndex + 1, total: photos.length })}</span>}
                      </figcaption>
                    )}
                  </figure>
                </div>
              ) : (
                // One below the other on a computer; a phone swipes through them, so the price stays close.
                <div data-photos={productImageLayout} className={productImageLayout === "grid" ? "grid grid-cols-2 gap-4" : "flex gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory lg:block lg:space-y-4 lg:overflow-visible"}>
                  {(galleryLayout ? photos.slice(0, galleryUnder) : photos).map(laidOutPhoto)}
                  {photoViewer}
                </div>
              )}
            </div>

            {/* ── INFO COLUMN ── */}
            <div ref={infoColumnRef} data-section="products" className={`fm-pdp-info flex flex-col gap-8 w-full min-w-0 ${onTop ? "mx-auto max-w-[760px]" : "lg:sticky lg:top-[calc(var(--fm-header-offset,0px)+1.5rem)]"}`}>
              <div className="fm-pdp-card" data-studio-target="style:productCard|copy:Product page" data-studio-label="Buy card">

                {panels ? panelParts() : grouped ? groupedParts() : (pdpRuledRows ? ruledSections(cardSections(buyBlocks)) : cardSections(buyBlocks)).map((section, index) => {
                  // A section shows only when something in it does (the description section used to be conditional).
                  const parts = section.map(b => piece(b.id, renderBlock(b))).filter(part => part !== null && part !== false && part !== undefined);
                  return parts.length ? <div key={index} className={`fm-pdp-card-section ${alignCls}`}>{parts}</div> : null;
                })}
              </div>

              {!pdpDetailsBelow && !pageWide && piece("details", detailsBlock)}

              {/* Frequently Bought Together Widget */}
              {showBundleWidget !== false && bundleBook && (
                <div className="mt-8 pt-8 border-t border-white/5 space-y-6">
                  <h4 className="text-[10px] font-black tracking-[0.3em] uppercase text-white/40">{getCopy(settings?.design, "bundleHeading")}</h4>
                  <div className={`flex flex-col sm:flex-row items-center gap-6 rounded-3xl p-6 relative overflow-hidden group/bundle transition-all duration-300 ${
                    productBundleLayout === "glassmorphic"
                      ? "bg-white/[0.01] backdrop-blur-xl border border-white/10 fm-accent-hover-border"
                      : productBundleLayout === "card"
                      ? "fm-surface-2 shadow-2xl border-none"
                      : "bg-white/[0.02] border border-white/5 fm-accent-hover-border"
                  }`}>
                    {/* Cover Art Previews */}
                    <div className="flex items-center gap-4">
                      <div className="w-16 fm-surface rounded-xl border border-white/10 shadow-lg shrink-0 overflow-hidden" style={{ aspectRatio: productImageAspect }}>
                        <img src={smallPhotoUrl(photos[0]) || placeholderImage(settings?.design, book)} alt={book.title} className="w-full h-full" style={{ objectFit: productImageFit }} />
                      </div>
                      <span className="text-white/20 font-black text-lg">+</span>
                      <div className="w-16 fm-surface rounded-xl border border-white/10 shadow-lg shrink-0 overflow-hidden" style={{ aspectRatio: productImageAspect }}>
                        <img loading="lazy" decoding="async" src={smallPhotoUrl(bundleBook.photos?.[0]) || placeholderImage(settings?.design, bundleBook)} alt={bundleBook.title} className="w-full h-full" style={{ objectFit: productImageFit }} />
                      </div>
                    </div>

                    {/* Bundle Info & CTA */}
                    <div className="flex-1 flex flex-col gap-4 text-center sm:text-left">
                      <div>
                        <p className="text-[11px] font-bold text-white uppercase leading-tight truncate max-w-[200px]">{book.title} + {bundleBook.title}</p>
                        <p className="text-[10px] text-white/40 mt-1.5 font-mono">
                          {getCopy(settings?.design, "bundleTotal")} <span className="text-white font-black">{formatPrice((Number(isOnSale ? salePrice : retailPrice) || 0) + (catalogUnitPrice(bundleBook, quickAddChoice(bundleBook).variant) || 0))}</span>
                        </p>
                      </div>
                      <button
                        onClick={handleAddBothToBag}
                        disabled={addingBoth || isOutOfStock}
                        className={`w-full sm:w-fit text-[9px] font-black tracking-[0.2em] px-6 py-3.5 transition-all active:scale-95 custom-btn ${
                          buttonShadow ? "fm-accent-shadow" : ""
                        } ${buttonUppercase ? "uppercase" : ""}`}
                        style={{
                          "--btn-bg": buttonStyle === "solid" ? buttonBg : openFace(tokenSource),
                          "--btn-text": buttonStyle === "solid" ? buttonText : buttonBg,
                          "--btn-border": buttonStyle !== "solid" ? openEdge(tokenSource, buttonBg) : "none",
                          borderRadius: buttonRadius,
                        } as React.CSSProperties}
                      >
                        {getCopy(settings?.design, addingBoth ? "bundleAdding" : "bundleAdd")}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {galleryUnder < photos.length && (
            <div className="fm-pdp-wide" data-section="products" data-studio-target="style:productCard" data-studio-label="Product photos">
              {photos.slice(galleryUnder).map((photo: any, i: number) => laidOutPhoto(photo, galleryUnder + i))}
            </div>
          )}
          {(pdpDetailsBelow || pageWide) && detailsBlock && <div className={pageWide ? "fm-pn-below" : "mt-12 lg:mt-16"}>{piece("details", detailsBlock)}</div>}
        </div>
        ),

        /* ── Related books ── */
        ProductRelatedSection: otherBooks.length > 0 && (tokenSource.relatedLook === "wall" ? (
          // "Wall": the heading in a cell of words, the products beside it, all sharing their lines (ProductWall.tsx).
          <section data-section="products" {...regionProps("relatedBooks")} data-ga-list="Related books" className="fm-related-wall relative z-10">
            <div {...regionProps("relatedGrid")} className="fm-wall">
              <WallWords attrs={regionProps("relatedHeading")} cell={{ across: Math.max(1, otherBooks.length === 4 ? 4 : 4 - otherBooks.length), down: 1, phone: 2 }} short={otherBooks.length === 4}
                title={related.artist ? getCopy(settings?.design, "relatedArtistHeading", { artist: related.artist }) : getCopy(settings?.design, "relatedHeading")}
                linkText={crumb?.name} linkHref={crumb ? siteHref(`/collections/${crumb.slug}`) : undefined} />
              {otherBooks.map((rel, i) => {
                const to = productHref((rel as any).slug || rel.id);
                return <WallProduct key={rel.id} product={rel} design={tokenSource} href={siteHref(to)} cell={{ across: 1, down: 1, phone: otherBooks.length % 2 && i === otherBooks.length - 1 ? 2 : 1 }} label={rel.title || ""} onOpen={(e) => followInPage(e, () => navigate(to))} />;
              })}
            </div>
          </section>
        ) : tokenSource.relatedLook === "halves" ? (
          // "Half and half": the one under the pointer large on one side, all of them as ruled rows on the other (Halves.tsx).
          <section data-section="products" {...regionProps("relatedBooks")} data-ga-list="Related books" className="fm-hv relative z-10" data-side="right">
            <HalfPicture products={otherBooks} design={settings?.design} />
            <div className="fm-hv-words">
              <h2 {...regionProps("relatedHeading")} className="fm-hv-title">{related.artist ? getCopy(settings?.design, "relatedArtistHeading", { artist: related.artist }) : getCopy(settings?.design, "relatedHeading")}</h2>
              <HalfRows attrs={regionProps("relatedGrid")} design={tokenSource} items={otherBooks.map((rel) => {
                const to = productHref((rel as any).slug || rel.id);
                return { product: rel, href: siteHref(to), label: rel.title || "", onOpen: (e: any) => followInPage(e, () => navigate(to)) };
              })} />
            </div>
          </section>
        ) : tokenSource.relatedLook === "rows" ? (
          <section data-section="products" {...regionProps("relatedBooks")} data-ga-list="Related books" className="fm-related-rows relative z-10">
            <h2 {...regionProps("relatedHeading")} className="fm-related-standing-head">{related.artist ? getCopy(settings?.design, "relatedArtistHeading", { artist: related.artist }) : getCopy(settings?.design, "relatedHeading")}</h2>
            <ProductRows attrs={regionProps("relatedGrid")} design={tokenSource} items={otherBooks.map((rel) => {
              const to = productHref((rel as any).slug || rel.id);
              return { product: rel, href: siteHref(to), label: rel.title || "", onOpen: (e: any) => followInPage(e, () => navigate(to)) };
            })} />
          </section>
        ) : tokenSource.relatedLook === "standing" || tokenSource.relatedLook === "line" ? (
          // "Standing": the products stand side by side on the page, each as tall as its photo (ColourBands.tsx).
          <section data-section="products" {...regionProps("relatedBooks")} data-ga-list="Related books" className={`${tokenSource.relatedLook === "line" ? "fm-related-line" : "fm-related-standing"} relative z-10`}>
            <h2 {...regionProps("relatedHeading")} className="fm-related-standing-head">{related.artist ? getCopy(settings?.design, "relatedArtistHeading", { artist: related.artist }) : getCopy(settings?.design, "relatedHeading")}</h2>
            <StandingProducts attrs={regionProps("relatedGrid")} design={tokenSource} line={tokenSource.relatedLook === "line"} sizes={tokenSource.relatedLook === "line" ? lineSizes(otherBooks, true) : undefined} items={otherBooks.map((rel) => {
              const to = productHref((rel as any).slug || rel.id);
              return { product: rel, href: siteHref(to), label: rel.title || "", onOpen: (e: any) => followInPage(e, () => navigate(to)) };
            })} />
          </section>
        ) : (
          <section data-section="products" {...regionProps("relatedBooks")} data-ga-list="Related books" className="fm-related relative z-10 mt-16 border-t border-white/[0.06]">
            <div className="fm-related-in mx-auto px-6 py-20" style={{ maxWidth: pageGridOn(tokenSource) ? undefined : pageMaxWidth }}>
              <div {...regionProps("relatedHeading")} className="flex items-center gap-6 mb-12">
                <h2
                  className={relatedAsHeading ? "fm-related-title" : "text-[10px] font-black tracking-[0.5em] text-white/30 uppercase"}
                  style={relatedAsHeading
                    ? { fontFamily: "var(--heading-font)", fontWeight: "var(--rp-heading-weight, 600)" as any, fontSize: Number(tokenSource.relatedHeadingSize) > 0 ? "var(--related-head)" : pageGridOn(tokenSource) ? "clamp(30px, 2.8vw, 40px)" : "clamp(22px, 2.4vw, 30px)", lineHeight: 1.2, letterSpacing: "normal", textTransform: tokenSource.themeStyle === "riso" && tokenSource.risoUppercaseHeadings !== false ? "uppercase" : "none", color: "var(--text-color)" }
                    : { fontFamily: "var(--body-font)" }}
                >
                  {related.artist ? getCopy(settings?.design, "relatedArtistHeading", { artist: related.artist }) : getCopy(settings?.design, "relatedHeading")}
                </h2>
                <div className="fm-related-rule flex-1 h-px bg-white/[0.06]" />
              </div>
              <div {...regionProps("relatedGrid")} className="fm-related-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6 lg:gap-8">
                {otherBooks.map((rel, i) => {
                  // Link by id when there is no slug (the product page resolves ids too).
                  const relSlug  = (rel as any).slug || rel.id;
                  const relChoice = quickAddChoice(rel);
                  const relStock = relChoice.inStock ? 999 : 0;
                  const relPrice = getBookPrice(rel);
                  return (
                    <m.article
                      key={rel.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.07 }}
                      className="fm-card group min-w-0"
                    >
                      <Link to={productHref(relSlug)}>
                        <div {...regionProps("relatedPhoto")} className={`fm-related-photo relative fm-surface rounded-[1.5rem] overflow-hidden mb-4 border border-white/[0.05] group-hover:border-white/[0.12] transition-all ${relatedPhotoShadow}`} style={{ aspectRatio: productImageAspect, ...(relatedCorners == null ? {} : { borderRadius: relatedCorners }) }}>
                          <img
                            loading="lazy"
                            src={(rel as any).photos?.[0]?.url || placeholderImage(settings?.design, rel)}
                            {...photoSrcSet((rel as any).photos?.[0], gridPhotoSizes([{ from: 0, cols: 2 }, { from: 640, cols: 3 }, { from: 768, cols: 4 }], { photo: (rel as any).photos?.[0], frame: productImageAspect, cover: productImageFit === "cover" }))}
                            alt={rel.title}
                            className="w-full h-full transition-transform duration-700 group-hover:scale-105"
                            style={{ objectFit: (rel as any).photos?.[0]?.url ? productImageFit : "cover", ...framingStyle((rel as any).photos?.[0]) }}
                          />
                          <PhotoToneDefs photo={(rel as any).photos?.[0]} />
                          {/* Sold out: same mark as the shop grid (Studio › Style › Product cards & grid › Sold-out badge) */}
                          {relChoice.comingSoon && showSoldOutBadge && (
                            <SoldOutBadge design={settings?.design} label={getCopy(settings?.design, "comingSoonBadge")} />
                          )}
                          {relStock === 0 && !relChoice.comingSoon && showSoldOutBadge && (
                            <>
                              <SoldOutVeil design={settings?.design} />
                              <SoldOutBadge design={settings?.design} label={getCopy(settings?.design, "soldOutLabel")} />
                            </>
                          )}
                          {/* hover shine */}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                        </div>
                        <div className="fm-related-meta">
                        <p className="fm-card-title text-[10px] font-black tracking-wider text-white/50 group-hover:text-white transition-colors uppercase leading-tight mb-1" data-studio-target="style:products" data-studio-label="Card title & price">
                          {rel.title}
                        </p>
                        {relPrice > 0 && (
                          <p className="fm-card-price-wrap fm-card-price text-[11px] font-medium text-white/25 group-hover:text-white/50 transition-colors" data-studio-target="style:products" data-studio-label="Card title & price">
                            {formatBookPrice(rel)}
                          </p>
                        )}
                        </div>
                        <CardLines design={settings?.design} product={rel} />
                      </Link>
                      {relatedQuickAdd && (() => {
                        const needsChoice = (Array.isArray(rel.variants) && rel.variants.length > 1) || (Array.isArray((rel as any).addOns) && (rel as any).addOns.length > 0) || (rel as any).productType === "giftCard" || (Array.isArray((rel as any).bundleItems) && (rel as any).bundleItems.length > 0);
                        const btnClass = "fm-card-quickadd mt-3 w-full min-h-[44px] flex items-center justify-center text-[10px] font-bold tracking-[0.2em] uppercase border border-current hover:opacity-80 transition-opacity";
                        if (needsChoice) return <Link to={productHref(relSlug)} data-studio-target="style:products|copy:Product page" data-studio-label="Quick add button" className={btnClass}>{getCopy(settings?.design, "quickAddChoose")}</Link>;
                        if (!relChoice.inStock || relChoice.comingSoon) return null;
                        return (
                          <button type="button" data-studio-target="style:products|copy:Product page" data-studio-label="Quick add button" className={btnClass}
                            onClick={() => addToCart(rel, relChoice.variant)}>
                            {/* Visible words first, title for screen readers after, so the spoken name contains what is shown */}
                            {getCopy(settings?.design, "quickAddButton")}<span className="sr-only">: {rel.title}</span>
                          </button>
                        );
                      })()}
                    </m.article>
                  );
                })}
              </div>
            </div>
          </section>
        )),

        /* ── Reviews ── */
        ProductReviewsSection: productDetailsLayout === "sections" && book && regionVisible(tokenSource, "productReviews") && (
          <div {...regionProps("productReviews")}><ReviewsSection key={book.id} bookId={book.id} title={book.title} photo={reviewPhoto} /></div>
        ) || (
          // Reviews in a tab: the photos from customers still get their own full-width row.
          book && regionVisible(tokenSource, "productReviews") && <ReviewPhotosBand reviews={reviewsReady ? seoReviews!.list : []} summary={reviewsReady ? seoReviews!.summary : null}
            title={book.title} photo={reviewPhoto} settings={settings} onWrite={openReviewForm} />
        ),

        /* ── Recently viewed ── */
        ProductRecentSection: <RecentlyViewedRow excludeId={book?.id} onProductPage />,
        }}>
          <TemplateSections design={settings?.design} templateId={productSurface} books={books} />
        </ProductPartsContext.Provider>

        {/* ── Sticky add-to-bag bar ── */}
        {stickyBar && book && !isOutOfStock && !isComingSoon && buyGone && (
          <div
            ref={roomForBar}
            className={`fm-pdp-sticky${stickyPhoneOnly ? " fm-pdp-sticky-phone" : ""}`}
            role="region"
            aria-label={book.title}
            data-studio-target="style:productCard|copy:Product page"
            data-studio-label="Sticky add-to-bag bar"
          >
            <div className="fm-pdp-sticky-inner">
              <div className="flex items-center gap-3 min-w-0">
                {!stickyPhoneOnly && activeUrl && (
                  <img
                    src={activeUrl}
                    alt=""
                    className="hidden sm:block w-10 h-10 object-cover shrink-0"
                    style={{ borderRadius: `${Math.min(8, Number(productBorderRadius) || 0)}px` }}
                  />
                )}
                <div className="fm-pdp-sticky-text">
                  <span className="fm-pdp-sticky-title">{book.title}</span>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    {selectedVariant?.name && (
                      <span className="fm-pdp-meta">{selectedVariant.name}</span>
                    )}
                    {retailPrice > 0 || !selectedVariant ? (
                      <span className="fm-pdp-sticky-price">
                        {isOnSale ? formatPrice(Number(salePrice)) : selectedVariant ? formatPrice(retailPrice) : formatBookPrice(book)}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
              {qtyStepper && !reviewChoices && quantityControls()}
              <button
                type="button"
                className="fm-pdp-sticky-btn custom-btn"
                style={{
                  "--btn-bg": buyButton.bg,
                  "--btn-text": buyButton.text,
                  "--btn-border": "none",
                  "--btn-shadow": "none",
                  borderRadius: buttonRadius,
                } as React.CSSProperties}
                disabled={added}
                onClick={reviewChoices ? returnToChoices : handleAddToCart}
              >
                {reviewChoices ? getCopy(settings?.design, "quickAddChoose") : added
                  ? <><Check size={14} strokeWidth={3} /> {getCopy(settings?.design, "bookAdded")}</>
                  : <>{storefrontDesign.buttonIcons !== false && <ShoppingBag size={14} />} {isPreorder ? getCopy(settings?.design, "preorderButton") : repeatEvery ? getCopy(settings?.design, "pdpRepeatStart", { price: formatPrice(repeatEach * (qtyStepper ? Math.max(qty, qtyMin) : 1)) }) : (storefrontDesign.addToBagLabel || settings?.design?.addToBagLabel || getCopy(settings?.design, "addToBagLabel"))}</>}
              </button>
            </div>
          </div>
        )}

          <GlobalSections design={settings?.design} books={books} />
        </SectionPageContext.Provider>

      </main>
      <StoreFooter settings={settings} pages={pages} />
    </div>
  );
}
