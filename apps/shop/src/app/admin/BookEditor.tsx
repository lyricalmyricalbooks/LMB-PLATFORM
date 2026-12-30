import { withKind } from "./bulkKind";
import { sizeGuideStarter } from "./sizeGuideStarters";
import { kindHint } from "./kindFieldHints";
import { CatalogReviewDialog } from "./CatalogReviewDialog";
import { useState, useEffect, useMemo, useRef, lazy, Suspense } from "react";
import { Camera, 
  X, 
  Upload, 
  Trash2, 
  ExternalLink,
  ChevronRight,
  Plus,
  Loader2,
  Copy,
  RefreshCw,
  Link2,
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Minus,
  Eye,
  GripVertical,
  Sparkles,
  Undo2,
  Play,
  Film, Crop, CopyPlus } from "lucide-react";
import toast from "react-hot-toast";
import { 
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { adminApi } from "./api";
import { CATEGORIES } from "../features/site/constants";
import { normalizeCategories, parentOf } from "../features/site/navItems";
import { ProductCollections } from "./ProductCollections";
import { cleanTags, shopTags, tagKey } from "./productTags";
import { isoToTorontoLocal, SHOP_TZ, torontoLocalToIso } from "../features/site/shopTime";
import { Book, Variant } from "../features/site/types";
import { useCurrency } from "../CurrencyContext";
import { BookCustomFields } from "./BookCustomFields";
import { BookTemplatePicker } from "./BookTemplatePicker";
import { BUILTIN_DETAILS, builtinDetailValue, editorDetailRows, productFacts, type DetailRow } from "../features/site/detailRows";
import { LicenceKeysCard } from "./LicenceKeysCard";
import { DigitalFilesEditor } from "./DigitalFilesEditor";
import { DigitalUpdateCard } from "./DigitalUpdateCard";
import { SampleFileField } from "./SampleFileField";
import { filesPatch } from "../../shared/digitalFiles";
import { CardsAsSections, PageActions, PageHead, ActionMenu, SecondaryButton, ConfirmDialog, SectionCard, TextField, TextArea, SelectField, Toggle, StatusBadge, Tabs, useConfirm } from "./riso/components";
import { CountrySelect } from "./CountrySelect";
import { FormChoice, StatusBar, SummaryRail } from "./riso/FormKit";
import { combinedAdmin } from "./combined";
import { StockroomBookPanel } from "./StockroomBookPanel";
import { stockroomBridge } from "./stockroomBridge";
import "./books.css";
import "./productEditor.css";
import { uploadBookPhoto } from "./bookPhotoUpload";
import { BOOK_VIDEO_ACCEPT, MAX_BOOK_VIDEOS, MAX_BOOK_VIDEO_BYTES, formatMegabytes, isVideoFile, uploadBookVideo, videoProblem } from "./bookVideoUpload";
import { isVideoItem } from "../features/site/bookVideo";
import { framingStyle, photoAdjust, photoFraming } from "../features/site/photoFraming";
import { smallPhotoUrl } from "../features/site/photoSources";
import { ChoiceDots } from "./ChoiceDots";
import { PhotoToneDefs } from "../features/site/PhotoToneDefs";
import { PhotoCropDialog } from "./PhotoCropDialog";
import { ScanBarcodeButton } from "./ScanBarcodeButton";
import { productOnWebsite } from "./connections";
import { WebsiteLinks } from "./OnYourWebsite";
import { menuLines, menuPlaces } from "./studio/menuPlaces";
import { openInDesigner } from "./studioBridge";

import { BookSeoPane } from "./BookSeoPane";
import { ProductReportCard } from "./ProductReportCard";
import { lowLineFor } from "../../shared/lowStock";
import { withAiWords } from "../../shared/aiWords";
import { askAi, bookAiInput, photoAiUrl, runPool, DESCRIBE_AT_ONCE } from "./aiWriter";
import { aiWriterPlace, useAiWriter, useHelperChat } from "./shopHelper";
import { writeInChat } from "./helper/chat";
import { useSamePage } from "./helper/samePage";
import { describedAlt } from "../features/site/photoAlt";
import { preorderActive, releaseDateOf, formatReleaseDate } from "../features/site/preorder";
import { customsDefaultsFor, validHsCode } from "./customsFields";
import { AddOnsEditor, BoxSetEditor, ProductTypeCard, SaleWindowFields } from "./BookEditorExtras";
import { ProductOptionsEditor } from "./ProductOptionsEditor";
import { VariantGrid } from "./VariantGrid";
import { ShopWordsContext } from "./shopWords";
import { currentSells, goodsWords, startingKind } from "./sells";
import { useWallView } from "./featuresApi";
import { wallToSave } from "../features/site/extras/pdp-wall-view/wall";
import { SIZE_UNIT } from "./parcelUnits";
import { Part, PartsFold, revealPart } from "./BookEditorParts";
import { DETAILS_SUBTABS, readFocusPref, subTabForBookTab, subTabForSection, writeFocusPref, type DetailsSubTab } from "./bookEditorTabs";
import { EditorJumpList } from "./EditorJumpList";
import { editorJumpList } from "./bookEditorJump";
import { descriptionHint, otherPricesLine, photosHint, saveBarWords } from "./productPageWords";
import { forgetLastDraft, rememberLastDraft } from "./lastDraft";
import { hasColourChoice, nextProductStart } from "./addAnother";
import { typeById, typeOfProduct, type OwnType, type ProductType } from "../../shared/productTypes";
import { SoldByAmountFields } from "./SoldByAmountFields";
import { PersonalTextFields } from "./PersonalTextFields";
import { soldAmount, startingAmount, stepText, stockText } from "../../shared/soldByAmount";
import { missingLawFacts, safetyForType } from "./typeFacts";
import { TypeApprovalCard } from "./TypeApprovalCard";
import { useTypeApproval } from "./typeApprovalApi";
import { TakenDownCard } from "./TakenDownCard";
import { useTakenDown } from "./takenDownApi";
import { TypeFactsCard } from "./TypeFactsCard";
import { KindDetailsCard, withKindFacets } from "./KindDetailsCard";
import { TaxGroupField } from "./TaxGroupField";
import { adoptEditions, carryRenamedPicks, isBookKind, photoChoice, photoOption, productKind, productOptions, usesOptionPicker, variantsForOptions, type ProductKind, type ProductOption } from "../../shared/productOptions";
import { gridStock } from "./variantGridRules";
import { MediaLibraryDialog, WeightField, DescriptionLinkDialog } from "./BookEditorFields";
import { applyFormat, linkMarkup, type FormatAction } from "../features/site/descriptionLinks";
import { DescriptionText } from "../features/site/DescriptionText";
import { editorDirty, fillEmpty, isbnWarning, lookupIsbn, needsPublishReview, slugClash, slugFollowsTitle, slugLocked, slugifyTitle, withMetricWeights, withPhotoIds } from "./bookEditorState";
import { LOW_STOCK } from "./catalogList";
import { lowStockThreshold } from "./inventoryInsights";
import { inventoryLinkApi } from "./inventoryLinkApi";
import { isStockLinked, type InventoryLinks } from "./inventoryLink";
import { releaseArrived } from "../features/site/liveBook";
import { withStandardKind } from "./ProductKindField";
import { PhotoReviewCard } from "./helper/PhotoReviewCard";
import type { PhotoReview } from "./helper/photos";
import type { StandardKind } from "../../shared/productKinds";
import { productPhoto } from "./productPhoto";
import { repeatSummary } from "./repeatSummary";
import { repeatOfferOf } from "../../shared/repeatDeliveries";
import { addOnProblems, bundleProblems, giftCardProblems, isBoxSet, isGiftCardProduct, productForSave, saleStatus, saleWindowProblem } from "./productExtras";
import { productHref } from "../lib/productHref";
import { followAutoSeo, seoChecks } from "../lib/bookSeo";
import { withProductMove } from "../features/site/redirects";
import { PHOTO_VIEWS, followPhotoAlts, needsDescribing, startingAlt, startingView, type PhotoView } from "./photoStartAlt";
import { getCopy } from "../features/site/storeCopy";
import { MONEY_SIGN, SHOP_CURRENCY, US_SHOP } from "./moneySign";
import { useWaysOn } from "./waysApi";
import { useExtrasShown } from "./extrasApi";
import { plainError } from "./plainError";

const MAX_BOOK_PHOTOS = 50;

type BookTab = "details" | "media" | "pricing" | "inventory" | "stock" | "editions" | "addons" | "boxset" | "organize" | "more" | "seo";

function SortablePhoto({ photo, index, onRemove, onAlt, onMakeCover, onCrop, onDescribe, describing, aiLocked, choiceOption, onChoice, productTitle, onView }: {
  photo: any; index: number; onRemove: (id: string) => void; onAlt: (id: string, alt: string) => void; onMakeCover: (id: string) => void;
  onCrop: (id: string) => void; onDescribe: (id: string) => void; describing: boolean; aiLocked: boolean;
  /** Photos per colour (sizes and colours plan step 3): the option photos follow, when the product has one. */
  choiceOption?: { name: string; values: string[] } | null; onChoice?: (id: string, value: string) => void;
  /** Starting descriptions (plan step 13): one tap on a view rewrites "Name in colour, from the back". */
  productTitle?: string; onView?: (id: string, view: PhotoView) => void;
}) {
  const altRef = useRef<HTMLInputElement>(null);
  const aiOn = useAiWriter();
  const pickedView = startingView(photo.altText, productTitle, photoChoice(photo));
  const fileNameAlt = !isVideoItem(photo) && !!String(photo.altText || "").trim() && !describedAlt(photo.altText);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id });
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 2 : 1, opacity: isDragging ? 0.6 : 1 };
  return (
    <div ref={setNodeRef} style={style} className="be-photo">
      <div className="be-photo-img">
        <img src={smallPhotoUrl(photo, 480 * (photoFraming(photo)?.zoom || 1))} alt={photo.altText || ""} style={framingStyle(photo)} />
        <PhotoToneDefs photo={photo} />
        {(photoFraming(photo) || photoAdjust(photo)) && <span className="be-photo-framed">{photoFraming(photo) && photoAdjust(photo) ? "Cropped · edited" : photoFraming(photo) ? "Cropped" : "Edited"}</span>}
        <span className="be-photo-badge">{index === 0 ? "Cover" : isVideoItem(photo) ? `Video · ${index + 1}` : `Image ${index + 1}`}</span>
        {isVideoItem(photo) && (
          <a className="be-photo-play" href={photo.videoUrl} target="_blank" rel="noopener noreferrer" aria-label={`Play video ${index + 1} in a new tab`}>
            <Play size={18} aria-hidden />
            {photo.videoDuration ? <span>{Math.floor(photo.videoDuration / 60)}:{String(photo.videoDuration % 60).padStart(2, "0")}</span> : null}
          </a>
        )}
        <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} className="be-photo-grip" aria-label={`Reorder image ${index + 1}`}><GripVertical size={16} aria-hidden /></button>
      </div>
      <input ref={altRef} className="rp-input" aria-label={`${isVideoItem(photo) ? "Description of video" : "Alt text for image"} ${index + 1}`} placeholder={isVideoItem(photo) ? "What the video shows" : startingAlt(productTitle, photoChoice(photo)) || "Describe this photo"} value={photo.altText || ""} onChange={(e) => onAlt(photo.id, e.target.value)}
        aria-describedby={fileNameAlt ? `be-alt-hint-${photo.id}` : undefined} />
      {fileNameAlt && <p className="rp-hint" id={`be-alt-hint-${photo.id}`}>This is a file name, so the shop shows its own wording instead. Describe the photo{aiOn ? ", or use Describe with AI" : ""}.</p>}
      {!isVideoItem(photo) && onView && String(productTitle || "").trim() && (
        <div className="be-photo-views" role="group" aria-label={`What ${index === 0 ? "the cover" : `image ${index + 1}`} shows`}>
          {PHOTO_VIEWS.map((view) => (
            <button key={view.id} type="button" className="be-photo-view" aria-pressed={pickedView === view.id} onClick={() => onView(photo.id, view.id)}>{view.label}</button>
          ))}
          <button type="button" className="be-photo-view" onClick={() => { altRef.current?.focus(); altRef.current?.select(); }}>Other</button>
        </div>
      )}
      {choiceOption && onChoice && (() => {
        const tied = photoChoice(photo);
        const values = tied && !choiceOption.values.includes(tied) ? [...choiceOption.values, tied] : choiceOption.values;
        return (
          <label className="be-photo-choice">
            <span>Shows which {choiceOption.name.toLowerCase()}</span>
            <select className="rp-input" value={tied} onChange={(e) => onChoice(photo.id, e.target.value)}
              aria-label={`${choiceOption.name} shown in ${index === 0 ? "the cover" : `image ${index + 1}`}`}>
              <option value="">Every {choiceOption.name.toLowerCase()}</option>
              {values.map((v) => <option key={v} value={v}>{v}{choiceOption.values.includes(v) ? "" : " (no longer a choice)"}</option>)}
            </select>
          </label>
        );
      })()}
      <div className="be-photo-actions">
        {!isVideoItem(photo) && aiOn && (
          <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => onDescribe(photo.id)} disabled={aiLocked}
            aria-label={`Describe ${index === 0 ? "the cover" : `image ${index + 1}`} with AI`}>
            {describing ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <Sparkles size={13} aria-hidden />} {describing ? "Describing…" : "Describe with AI"}
          </button>
        )}
        {!isVideoItem(photo) && <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => onCrop(photo.id)} aria-label={`Crop and edit ${index === 0 ? "the cover" : `image ${index + 1}`}`}><Crop size={13} aria-hidden /> Crop & edit</button>}
        {index !== 0 && <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => onMakeCover(photo.id)}>Make cover</button>}
        <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => onRemove(photo.id)}><Trash2 size={13} aria-hidden /> Remove</button>
      </div>
    </div>
  );
}

interface BookEditorProps {
  book: Book | null;
  onClose: () => void;
  /** `stayOpen`: the owner pressed Save (not Save & close) — refresh lists but keep the editor open. */
  onSave: (opts?: { stayOpen?: boolean }) => void;
  /** A new book only: fields to start from (e.g. "Add to the shop" from a stockroom book). */
  prefill?: Record<string, any> | null;
  /** Filled in from photos: what to check, noted at the top of the page. */
  photoReview?: PhotoReview | null;
  /** A new book only: called once with its id after the first save creates it. */
  onCreated?: (id: string) => void;
  /** A new product only: after it is saved, start the next one from it (product types plan, change 11). */
  onAddAnother?: (start: Record<string, any>) => void;
  /** Round 3, Make a copy: open the copy just made (a saved draft). */
  onOpenCopy?: (copy: any) => void;
  /** Open with the name selected, ready to type over (a copy just made). */
  renameOnOpen?: boolean;
  /** Opens on one part instead of the top ("seo": its search title and summary). */
  openAt?: "seo";
  /** Where Close and the link at the top go, when that is not the list of products. */
  backLabel?: string;
}

const DESC_TOOLS: { action: FormatAction; label: string; Icon: typeof Bold }[] = [
  { action: "bold", label: "Bold", Icon: Bold },
  { action: "italic", label: "Italic", Icon: Italic },
  { action: "heading", label: "Heading", Icon: Heading2 },
  { action: "subheading", label: "Small heading", Icon: Heading3 },
  { action: "bullets", label: "Bullet list", Icon: List },
  { action: "numbers", label: "Numbered list", Icon: ListOrdered },
  { action: "quote", label: "Quote", Icon: Quote },
  { action: "divider", label: "Divider line", Icon: Minus },
];

// The combined admin (shop + stockroom plan): the book page has a Stock and sales tab from the stockroom.
const COMBINED_ADMIN = combinedAdmin();

const RepeatOfferEditor = lazy(() => import("./RepeatOfferEditor").then((m) => ({ default: m.RepeatOfferEditor })));
const WallSetting = lazy(() => import("./WallSetting").then((m) => ({ default: m.WallSetting })));
const PriceDropOffer = lazy(() => import("./PriceDropOffer").then((m) => ({ default: m.PriceDropOffer })));

export function BookEditor({ book: bookProp, onClose, onSave, prefill = null, photoReview = null, onCreated, onAddAnother, onOpenCopy, renameOnOpen, openAt, backLabel }: BookEditorProps) {
  const { rates } = useCurrency();
  const usdRate = US_SHOP ? 1 : rates.USD || 0.73;
  const eurRate = rates.EUR || (US_SHOP ? 0.67 / 0.73 : 0.67);
  // The record being edited: the opened book, or the new one once a first Save has created it.
  const [book, setBook] = useState<Book | null>(bookProp);
  useEffect(() => { setBook(bookProp); }, [bookProp]);
  // Books matched to the stockroom take their stock from it.
  const [stockLinks, setStockLinks] = useState<InventoryLinks>({});
  // Unknown links (the check failed) keep stock read-only rather than looking editable.
  const [stockLinksFailed, setStockLinksFailed] = useState(false);
  useEffect(() => { inventoryLinkApi.links().then(setStockLinks).catch(() => { setStockLinks({}); setStockLinksFailed(true); }); }, []);
  // Calmer admin plan, part 4: the combined admin fixes the count right here, on Stock and sales (StockroomBookPanel).
  const LINKED_HINT = COMBINED_ADMIN && book?.id ? "Counted in the stockroom. Fix the count on the Stock and sales tab above." : "Counted in the stockroom. Change it there; the website follows it.";
  const LINKS_FAILED_HINT = "Couldn't check whether this stock is counted in the stockroom. Close and reopen it to edit it.";
  const stockLocked = (variantId: string | null) => !!book?.id && (stockLinksFailed || isStockLinked(stockLinks, book.id, variantId));
  const stockLockHint = (variantId: string | null) => (stockLocked(variantId) ? (stockLinksFailed ? LINKS_FAILED_HINT : LINKED_HINT) : undefined);
  const [askConfirm, confirmNode] = useConfirm();
  const [defaultProfileId, setDefaultProfileId] = useState("");
  const [fieldsDirty, setFieldsDirty] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [isbnBusy, setIsbnBusy] = useState(false);
  const [isbnResult, setIsbnResult] = useState<{ text: string; cover?: string } | null>(null);
  const [formData, setFormData] = useState<any>({
    title: "",
    subtitle: "",
    description: "",
    artistBio: "",
    isbn: "",
    barcode: "",
    sku: "",
    retailPrice: 0,
    usdPrice: 0,
    eurPrice: 0,
    costPrice: 0,
    wholesalePrice: 0,
    usdCostPrice: 0,
    eurCostPrice: 0,
    stockLevel: 0,
    format: "Paperback",
    dimensions: "",
    weight: "",
    language: "English",
    status: "draft",
    shippingProfileId: "",
    authorId: "",
    isFeatured: false,
    photos: [],
    slug: "",
    isOnSale: false,
    salePrice: 0,
    usdSalePrice: 0,
    eurSalePrice: 0,
    manualCurrencyOverrides: false,
    categories: [],
    tags: [],
    variants: [],
    scheduleDate: "",
    publisher: "",
    publishDate: "",
    pageCount: 0,
    edition: "",
    chargeTax: true,
    trackInventory: true,
    allowBackorder: false,
    preorder: false,
    metaTitle: "",
    metaDescription: "",
    saleStartsAt: "",
    saleEndsAt: "",
    addOns: [],
    bundleItems: [],
  });

  // Plan 10.23: the editor's words follow the product's kind: "Product images" for a shirt, "Book images" for a book.
  const w = isBookKind(productKind(formData)) ? (text: string) => text : goodsWords;
  const addressExample = isBookKind(productKind(formData)) ? "your-book" : "your-product";
  const [publishReview, setPublishReview] = useState(false);
  const [shippingProfiles, setShippingProfiles] = useState<any[]>([]);
  const [authors, setAuthors] = useState<any[]>([]);
  const [recommendationCatalog, setRecommendationCatalog] = useState<any[]>([]);
  const [recommendationError, setRecommendationError] = useState(false);
  const [recommendationSearch, setRecommendationSearch] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [categoryDefinitions, setCategoryDefinitions] = useState<any[]>([]);
  // Sub-category name → its parent's name (Studio › Menus › Shop categories › "Sits under").
  const [categoryParents, setCategoryParents] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [slugUnlocked, setSlugUnlocked] = useState(false);
  const [confirmSlug, setConfirmSlug] = useState(false);
  // Each problem names the tab that fixes it, so the summary can jump there.
  const [validationErrors, setValidationErrors] = useState<Array<{ text: string; tab: BookTab; field?: string }>>([]);
  const [uploading, setUploading] = useState(false);
  // Books › edit › Images › Crop & edit (PhotoCropDialog); the design gives the shop's frame shapes.
  const [cropId, setCropId] = useState<string | null>(null);
  const [liveDesign, setLiveDesign] = useState<any>(null);
  /** The website's menus, when one links straight to this product: by its address, or by its id when it has none or shares it. */
  const menuLinks = useMemo(() => {
    if (!liveDesign || !book?.id || book.status !== "published") return [];
    const menus = menuPlaces({ design: liveDesign, pages: [] });
    return [book.id, book.slug].filter(Boolean).map((at) => menuLines(menus, `/products/${at}`)).find((lines) => lines.length) || [];
  }, [liveDesign, book?.id, book?.slug, book?.status]);
  // Inventory's low-stock line (Inventory › Low-stock at or below), the same line Overview and the 8am email use.
  const [lowLine, setLowLine] = useState(LOW_STOCK);
  // A product sold in options edits its combinations in the Every combination grid; the full card per combination
  // (weight, shelf, photo, file) opens on request, so a 24-combination shirt is not 24 long cards.
  const [showEachVariant, setShowEachVariant] = useState(false);
  const uploadingRef = useRef(false);
  const [metadataError, setMetadataError] = useState(false);
  const [photoInput, setPhotoInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  // "Uploading video 2 of 3 · 45%" while a video goes up (Images tab).
  const [videoStatus, setVideoStatus] = useState("");
  const [initialData, setInitialData] = useState<any>(null);

  const [tab, setTab] = useState<BookTab>("details");
  // Simpler admin, change 8: a new product opens on the essentials (name, price, photos, stock); every other part
  // waits behind "More details". Parts stay mounted (CSS hides them), so nothing typed is lost.
  const [allParts, setAllParts] = useState(false);
  const [focusEssentials, setFocusEssentials] = useState(() => readFocusPref());
  const [detailsSubTab, setDetailsSubTab] = useState<DetailsSubTab>("basics");
  const showSubTab = (group: Exclude<DetailsSubTab, "all">) => detailsSubTab === "all" || detailsSubTab === group;
  // v4: one Details page, so going to a part scrolls to its field or section instead of switching tabs.
  const goTo = (next: BookTab, field?: string) => {
    setTab(next === "stock" ? "stock" : "details");
    if (next !== "organize") {
      const targetSub = subTabForBookTab(next, field);
      setDetailsSubTab((cur) => (cur === "all" ? "all" : targetSub));
    }
    setAllParts(true);
    setFocusEssentials(false);
    writeFocusPref(false);
    requestAnimationFrame(() => {
      const root = document.querySelector(".book-editor-riso");
      const section = next === "addons" ? "boxset" : next;
      const target = (field && root?.querySelector<HTMLElement>(`[name="${field}"]`)) || root?.querySelector<HTMLElement>(`[data-be-section="${section}"] > *`);
      // Focus first and scroll a frame later: the save bar nudges a focused box into view, which would stop this scroll.
      if (field) target?.focus({ preventScroll: true });
      requestAnimationFrame(() => target?.scrollIntoView({ block: "center", behavior: "smooth" }));
    });
  };
  const [dragOver, setDragOver] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newCategoryParent, setNewCategoryParent] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);
  const savingCategoryRef = useRef(false);
  // What a book had before it was switched to Gift card, so switching back restores it.
  const preGiftRef = useRef<{ trackInventory: any; variants: any[] } | null>(null);
  const saveRef = useRef<() => void>(() => {});
  // Box set switch: on while the owner is choosing the books, even before the first is added.
  const [boxSetOn, setBoxSetOn] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setFormData((prev: any) => {
        const oldIndex = prev.photos.findIndex((p: any) => p.id === active.id);
        const newIndex = prev.photos.findIndex((p: any) => p.id === over.id);
        return {
          ...prev,
          photos: arrayMove(prev.photos, oldIndex, newIndex),
        };
      });
    }
  }

  useEffect(() => {
    loadMetadata();
    preGiftRef.current = null;
    adminApi.getAllBooks().then(setRecommendationCatalog).catch(() => setRecommendationError(true));
    const book = bookProp;
    if (book) {
      const defaults = {
        title: "",
        subtitle: "",
        description: "",
        artistBio: "",
        isbn: "",
        barcode: "",
        sku: "",
        retailPrice: 0,
        usdPrice: 0,
        eurPrice: 0,
        costPrice: 0,
        wholesalePrice: 0,
        usdCostPrice: 0,
        eurCostPrice: 0,
        stockLevel: 0,
        format: "Paperback",
        dimensions: "",
        weight: "",
        language: "English",
        status: "draft",
        shippingProfileId: "",
        authorId: "",
        isFeatured: false,
        slug: "",
        isOnSale: false,
        salePrice: 0,
        usdSalePrice: 0,
        eurSalePrice: 0,
        manualCurrencyOverrides: false,
        scheduleDate: "",
        publisher: "",
        publishDate: "",
        pageCount: 0,
        edition: "",
        chargeTax: true,
        trackInventory: true,
        allowBackorder: false,
        preorder: false,
        metaTitle: "",
        metaDescription: "",
        saleStartsAt: "",
        saleEndsAt: "",
      };

      const dataToLoad = {
        ...defaults,
        ...book,
        photos: withPhotoIds(book.photos),
        variants: Array.isArray(book.variants) ? book.variants : [],
        categories: Array.isArray(book.categories) ? book.categories : [],
        tags: Array.isArray((book as any).tags) ? (book as any).tags : [],
        addOns: Array.isArray((book as any).addOns) ? (book as any).addOns : [],
        bundleItems: Array.isArray((book as any).bundleItems) ? (book as any).bundleItems : [],
      };
      // Sanitize through JSON round-trip to strip any non-serializable Firebase
      // SDK internals (e.g. PlatformLoggerServiceImpl) that Firestore may attach
      // to document objects. Without this they end up in formData and cause a
      // DataCloneError when the live-preview postMessage fires, crashing the editor.
      const safeData = JSON.parse(JSON.stringify(dataToLoad));
      setFormData(safeData);
      setInitialData(JSON.parse(JSON.stringify(safeData)));
      setBoxSetOn(isBoxSet(safeData));
    } else {
      // Set initial data for new books to current empty formData state
      setInitialData(JSON.parse(JSON.stringify(formData)));
      // Filled-in starting values count as unsaved edits until the owner saves.
      if (prefill) setFormData((prev: any) => ({ ...prev, ...JSON.parse(JSON.stringify(prefill)) }));
      // Plan 10.1: a shop that signed up selling something other than books starts each new product as that kind
      // (sells.ts). The starting kind isn't an edit, so it goes into both the form and what "unsaved" compares with.
      // A gift card picked in "What is it?" becomes the gift card product the editor already knows (amounts, no stock).
      if ((prefill as any)?.typeId === "gift-cards") setProductType("giftCard");
      // The picked type's safety line (a candle's) starts on the page; the owner can change or clear it.
      const startType = typeById((prefill as any)?.typeId);
      if (startType) setFormData((prev: any) => ({ ...prev, ...safetyForType(prev, startType) }));
      // Fabric starts sold by the metre and beads by weight (round 2); the owner can turn it off in Price.
      const startAmount = startingAmount(startType?.traits.soldBy);
      if (startAmount) setFormData((prev: any) => (prev.amount === undefined ? { ...prev, amount: startAmount } : prev));
      // A product whose type was picked already has its kind (a printed book keeps none), so the sign-up kind stays out.
      if (!(prefill as any)?.kind && !(prefill as any)?.typeId) {
        Promise.resolve().then(() => adminApi.getFirstWeek()).then(doc => {
          const kind = startingKind(currentSells(doc));
          if (kind === "book") return;
          const start = (prev: any) => (prev && !prev.kind && !prev.id && !prev.productType ? { ...prev, kind, format: "" } : prev);
          setFormData(start);
          setInitialData(start);
        }).catch(() => { /* no sign-up answer to go on: a book, as before */ });
      }
    }
  }, [bookProp]);

  // Live preview: debounced (typing used to clone the whole book on every keystroke) through one channel.
  const channelRef = useRef<BroadcastChannel | null>(null);
  useEffect(() => () => { channelRef.current?.close(); channelRef.current = null; }, []);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timer = window.setTimeout(() => {
      try {
        // Sanitize before postMessage — structured clone rejects non-serializable
        // values such as Firebase SDK service instances.
        const update = {
          type: "BOOK_PREVIEW_UPDATE",
          book: JSON.parse(JSON.stringify({
            ...formData,
            id: book?.id || 'new-book-preview'
          }))
        };

        // Iframe communication
        window.parent.postMessage(update, "*");

        // Cross-tab communication
        if (!channelRef.current && typeof BroadcastChannel !== "undefined") channelRef.current = new BroadcastChannel("site_preview_updates");
        channelRef.current?.postMessage(update);
      } catch (err) {
        // Non-fatal: preview broadcast failed but the editor stays functional
        console.warn("[BookEditor] Could not broadcast live preview update:", err);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [formData, book?.id]);

  // Auto-calculate USD/EUR prices using exchange rates if manual overrides are disabled
  useEffect(() => {
    if (!formData.manualCurrencyOverrides) {
      
      setFormData((prev: any) => {
        const retailPrice = prev.retailPrice || 0;
        const costPrice = prev.costPrice || 0;
        const salePrice = prev.salePrice || 0;

        const newUsdPrice = Number((retailPrice * usdRate).toFixed(2));
        const newEurPrice = Number((retailPrice * eurRate).toFixed(2));
        const newUsdCostPrice = Number((costPrice * usdRate).toFixed(2));
        const newEurCostPrice = Number((costPrice * eurRate).toFixed(2));
        const newUsdSalePrice = Number((salePrice * usdRate).toFixed(2));
        const newEurSalePrice = Number((salePrice * eurRate).toFixed(2));

        if (
          prev.usdPrice === newUsdPrice &&
          prev.eurPrice === newEurPrice &&
          prev.usdCostPrice === newUsdCostPrice &&
          prev.eurCostPrice === newEurCostPrice &&
          prev.usdSalePrice === newUsdSalePrice &&
          prev.eurSalePrice === newEurSalePrice
        ) {
          return prev;
        }

        return {
          ...prev,
          usdPrice: newUsdPrice,
          eurPrice: newEurPrice,
          usdCostPrice: newUsdCostPrice,
          eurCostPrice: newEurCostPrice,
          usdSalePrice: newUsdSalePrice,
          eurSalePrice: newEurSalePrice,
        };
      });
    }
  }, [
    formData.retailPrice,
    formData.costPrice,
    formData.salePrice,
    formData.manualCurrencyOverrides,
    usdRate, eurRate
  ]);

  // Auto-calculate variant pricing if overrides are disabled
  const prevVariantPricesRef = useRef<string>("");
  useEffect(() => {
    if (formData.manualCurrencyOverrides) prevVariantPricesRef.current = "";
    if (!formData.manualCurrencyOverrides && Array.isArray(formData.variants)) {
      
      const currentPricesHash = `${usdRate}:${eurRate}:` + formData.variants.map((v: any) => `${v.id}:${v.price}`).join(",");
      if (currentPricesHash !== prevVariantPricesRef.current) {
        prevVariantPricesRef.current = currentPricesHash;
        
        setFormData((prev: any) => ({
          ...prev,
          variants: prev.variants.map((v: any) => ({
            ...v,
            usdPrice: Number((v.price * usdRate).toFixed(2)),
            eurPrice: Number((v.price * eurRate).toFixed(2)),
          }))
        }));
      }
    }
  }, [
    formData.variants,
    formData.manualCurrencyOverrides,
    usdRate, eurRate
  ]);

  // Aggregate stock calculation
  useEffect(() => {
    if (Array.isArray(formData.variants) && formData.variants.length > 0) {
      const totalStock = formData.variants.reduce((sum: number, v: Variant) => sum + (Number((v as any).stockLevel ?? (v as any).stock) || 0), 0);
      if (totalStock !== formData.stockLevel) {
        setFormData((prev: any) => ({ ...prev, stockLevel: totalStock }));
      }
    }
  }, [formData.variants]);

  async function loadMetadata() {
    setMetadataError(false);
    try {
      const [sh, au, settings] = await Promise.all([
        adminApi.getShippingProfiles(),
        adminApi.getAuthors(),
        adminApi.getSettings() as Promise<any>,
      ]);
      setShippingProfiles(sh);
      setAuthors(au);
      setLiveDesign(settings?.design || null);
      setLowLine(lowStockThreshold(settings));
      
      // Published categories only: a book can't be filed under a category shoppers can't see yet
      // (publish new Studio categories first).
      const siteCats = settings?.design?.categories || CATEGORIES;
      const all = normalizeCategories(Array.isArray(siteCats) ? siteCats : [...CATEGORIES]);
      setCategoryDefinitions(all);
      // PUBLICATIONS already shows every book, so it isn't something to file a book under.
      const pickable = all.filter((c: any) => c?.name && c.name !== 'PUBLICATIONS');
      setCategories(pickable.map((c: any) => c.name));
      setCategoryParents(Object.fromEntries(pickable.map((c: any) => {
        const pid = parentOf(c, all);
        return [c.name, pid ? all.find((p: any) => p.id === pid)?.name || "" : ""];
      })));

      if (sh.length > 0) {
        const defaultProfile = sh.find(p => p.id === "general-profile") || sh[0];
        setDefaultProfileId(defaultProfile.id);
        if (!book) {
          setFormData((prev: any) => ({ ...prev, shippingProfileId: defaultProfile.id }));
        } else if (!book.shippingProfileId) {
          setFormData((prev: any) => ({ ...prev, shippingProfileId: defaultProfile.id }));
        }
      }
    } catch (err) {
      console.error("Failed to load metadata", err);
      setMetadataError(true);
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    let val: any = value;
    if (type === "number") val = Number(value);
    if (type === "checkbox") val = (e.target as HTMLInputElement).checked;
    
    setFormData((prev: any) => {
      const newData = { ...prev, [name]: val };
      // A published book keeps its web address when the title is edited (old links would break).
      if (name === "title" && slugFollowsTitle(prev, slugLocked(initialData, slugUnlocked))) {
        newData.slug = slugifyTitle(value);
      }
      return followPhotoAlts(prev, followAutoSeo(prev, newData, name, getCopy(liveDesign, "siteName")));
    });
  };

  // Reference-only values recalculated on open (USD/EUR, edition stock total, default profile) aren't edits;
  // unsaved shared book-field definitions (More details) are.
  const isDirty = editorDirty(formData, initialData, { defaultProfileId, extraDirty: fieldsDirty });

  // Warn before the tab is closed or reloaded with unsaved edits.
  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  // "Change stock in the stockroom": the stockroom's page for that book, inside the admin. Leaving drops unsaved edits.
  const openInStockroom = async (stockroomBookId: string) => {
    if (isDirty && !(await askConfirm({ title: "Leave without saving?", confirmLabel: w("Leave this book"),
      message: w("Your changes to this book aren't saved yet. Save first to keep them.") }))) return;
    stockroomBridge.openBook("dashboard", stockroomBookId);
  };

  const handleClose = () => {
    if (isDirty) { setConfirmDiscard(true); return; }
    onClose();
  };

  const closeAfterSave = useRef(true);
  // The product this editor just created, for "Saved. Add another" (product types plan, change 11).
  const [justCreated, setJustCreated] = useState<any>(null);
  // Types that need a check (alcohol, supplements, CBD): where this product's check stands, null for every other type.
  const approval = useTypeApproval(formData);
  const takenDown = useTakenDown()(formData.id);
  const pendingStatus = useRef<"draft" | "published" | undefined>(undefined);
  // "Save and tell 17 people" (PriceDropOffer): the price it was, until that save is through.
  const tellFrom = useRef<number | null>(null);
  const handleSave = async (e?: React.FormEvent, reviewed = false, close = closeAfterSave.current, status?: "draft" | "published") => {
    closeAfterSave.current = close;
    // Round 3, change 7: Save draft and Publish save the form with that status.
    pendingStatus.current = status;
    const form = status ? { ...formData, status } : formData;
    if (e) e.preventDefault();
    if (loading) return;

    // Collect every problem so the editor can list them together (not one toast at a time), with the tab that fixes it.
    const found: Array<{ text: string; tab: BookTab; field?: string }> = [];
    const add = (tab: BookTab, ...texts: string[]) => texts.forEach((text) => found.push({ text, tab }));
    if (form.seoImage?.trim()) {
      try {
        if (new URL(form.seoImage.trim()).protocol !== "https:") add("seo", "Sharing image must use an HTTPS URL.");
      } catch { add("seo", "Sharing image must be a valid HTTPS URL."); }
    }
    if (!form.title.trim()) found.push({ text: w("Book title is required."), tab: "details", field: "title" });
    if (approval && approval.state !== "approved" && form.status === "published") {
      found.push({ text: `${typeOfProduct(form)?.name || "This kind of product"} needs our check before it goes on sale. Save it as a draft and ask for a check under Visibility.`, tab: "details", field: "status" });
    }
    if (takenDown && form.status === "published") {
      found.push({ text: "We took this product off your website. Save it as a draft; the reason is under Visibility.", tab: "details", field: "status" });
    }
    if (form.retailPrice < 0) add("pricing", "Retail price cannot be negative.");
    // An edition saved with a blank price would sell for $0.
    (form.variants || []).forEach((v: any, i: number) => {
      const p = v?.price;
      if (p === "" || p == null || !Number.isFinite(Number(p)) || Number(p) < 0) add("editions", `Edition ${v?.name || i + 1} needs a price (0 or more).`);
      // Sizes and colours plan step 5: a combination's sale price must be below its own price, or it is never charged.
      const sale = v?.salePrice;
      if (sale !== "" && sale != null && !v?.notMade && (!(Number(sale) > 0) || Number(sale) >= Number(p))) add("editions", `The sale price of ${v?.name || `edition ${i + 1}`} must be above 0 and below its price.`);
    });
    const giftCard = isGiftCardProduct(form);
    const boxSet = !giftCard && isBoxSet(form);
    if (form.isOnSale && !giftCard) { const sale = saleWindowProblem(form); if (sale) add("pricing", sale); }
    if (giftCard) add("editions", ...giftCardProblems(form));
    else if (boxSet) add("boxset", ...bundleProblems({ ...form, id: book?.id }, (id) => recommendationCatalog.find((b: any) => b.id === id)));
    else add("boxset", ...addOnProblems(form.addOns || []));
    if (form.manualCurrencyOverrides) {
      if (form.usdPrice < 0 || form.eurPrice < 0) add("pricing", "Override prices cannot be negative.");
      if (form.costPrice < 0 || form.usdCostPrice < 0 || form.eurCostPrice < 0) add("pricing", "Cost prices cannot be negative.");
      if (form.wholesalePrice < 0) add("pricing", "The wholesale price cannot be negative.");
      if (form.isOnSale && (form.usdSalePrice < 0 || form.eurSalePrice < 0)) add("pricing", "Sale prices cannot be negative.");
    }
    setValidationErrors(found);
    if (found.length) setAllParts(true);
    const problems = found.map((p) => w(p.text));
    if (problems.length) {
      tellFrom.current = null;
      toast.error(problems.length === 1 ? problems[0] : `${problems.length} problems need fixing before this can be saved.`);
      return;
    }

    // Review when the book goes live, or when a live book gains a problem it didn't have when opened.
    if (!reviewed && needsPublishReview(form, book ? initialData : null)) { setPublishReview(true); return; }
    // Gift cards are digital and untracked; box sets take stock from the books inside (productExtras).
    const toSave = withMetricWeights(productForSave(wallToSave(withKindFacets(withStandardKind(form), giftCard), SIZE_UNIT)));
    // Edits typed while the save is in flight are kept (and stay unsaved), never replaced by the saved copy.
    const snapshot = formData;
    setLoading(true);
    try {
      if (book) {
        // Pass what the editor loaded so untouched stock keeps its live value.
        const saved: any = await adminApi.updateBook(book.id, toSave, initialData, { removeMissing: true });
        if (tellFrom.current !== null) {
          const was = tellFrom.current;
          tellFrom.current = null;
          // The price is saved either way; the emails follow on their own.
          void adminApi.tellPriceDrop(book.id, was).then(
            (people) => toast.success(people ? `Telling ${people} ${people === 1 ? "person" : "people"}` : "Saved. Nobody was left to tell."),
            (err) => toast.error(plainError(err, "Saved, but the emails didn't go")));
        }
        // A new product the draft autosave already created still gets its "Saved. Add another" moment.
        if (!bookProp && onAddAnother) setJustCreated({ ...toSave, id: book.id });
        else toast.success(w("Book updated successfully"));
        // Pre-order switch or release date changed: updateBook carried the new date onto paid, unsent pre-orders.
        const sync = saved?.preorderSync;
        if (sync?.failed) toast.error(w("Book saved, but its paid pre-orders couldn't be updated. Save again to retry."));
        else if (sync?.updated) toast.success(`Release date updated on ${sync.updated} paid pre-order${sync.updated === 1 ? "" : "s"}.`);
        setSlugUnlocked(false);
        setBook({ ...(book as any), ...toSave, id: book.id });
        // A live product's new address (plan step 14): the old link sends people to the new one, automatically.
        const oldSlug = String(initialData?.slug || ""), newSlug = String(toSave.slug || "");
        if (initialData?.status === "published" && oldSlug && newSlug && oldSlug !== newSlug) {
          try {
            await adminApi.saveRedirects(withProductMove(await adminApi.getRedirects(), productHref(oldSlug), productHref(newSlug)));
            toast.success(w("The old link now sends people to the new address."));
          } catch {
            toast.error(w("Saved, but the old link couldn't be pointed at the new address. Add it under Settings › General › URL redirects."));
          }
        }
      } else {
        const created = await adminApi.createBook(toSave);
        if (!onAddAnother) toast.success("New title added to library");
        onCreated?.(created.id);
        setJustCreated({ ...toSave, id: created.id });
        // Further saves update this record instead of creating another copy.
        setBook({ ...toSave, id: created.id } as any);
      }
      setFormData((prev: any) => (prev === snapshot ? toSave : prev));
      setInitialData(toSave);
      if (toSave.status === "published" && book?.id) forgetLastDraft(book.id);
      onSave({ stayOpen: !close });
    } catch (err: any) {
      console.error("Save error details:", err);
      // Plain words (never the raw error): the edits stay in the editor, so a retry loses nothing.
      toast.error(w("Couldn't save the book. Check your internet connection and press Save again — your edits are still here."));
    } finally {
      tellFrom.current = null;
      setLoading(false);
    }
  };

  // Round 3, change 8: a new product saves itself as a draft a few seconds after each change, once it has a name, so a
  // closed tab or a dropped connection never loses it. Only while it's a draft made in this editor; quiet (no toasts).
  const [autoState, setAutoState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const autoBusy = useRef(false);
  const autosaveDraft = async () => {
    if (autoBusy.current || loading) return;
    if (num(formData.retailPrice) < 0 || num(formData.costPrice) < 0) return;
    autoBusy.current = true;
    setAutoState("saving");
    const snapshot = formData;
    const toSave = withMetricWeights(productForSave(wallToSave(withKindFacets(withStandardKind({ ...formData, status: "draft" }), giftCard), SIZE_UNIT)));
    // The first save creates the product: hold the buttons so Publish can't create a second copy meanwhile.
    const creating = !book;
    if (creating) setLoading(true);
    try {
      if (book) { await adminApi.updateBook(book.id, toSave, initialData, { removeMissing: true }); rememberLastDraft(book.id, toSave.title); }
      else {
        const created = await adminApi.createBook(toSave);
        setBook({ ...toSave, id: created.id } as any);
        rememberLastDraft(created.id, toSave.title);
        onSave({ stayOpen: true });
      }
      setFormData((prev: any) => (prev === snapshot ? toSave : prev));
      setInitialData(toSave);
      setAutoState("saved");
    } catch (err) {
      console.error("Draft autosave failed", err);
      setAutoState("failed");
    } finally {
      autoBusy.current = false;
      if (creating) setLoading(false);
    }
  };

  // Ctrl/⌘+S = Save (stay open).
  saveRef.current = () => { handleSave(undefined, false, false); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); saveRef.current(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const addPhoto = () => {
    if (!photoInput) return;
    if (formData.photos.length >= MAX_BOOK_PHOTOS) {
      toast.error(`Maximum ${MAX_BOOK_PHOTOS} photos allowed`);
      return;
    }
    setFormData((prev: any) => ({
      ...prev,
      photos: [...prev.photos, { url: photoInput, id: Math.random().toString(36).substr(2, 9) }]
    }));
    setPhotoInput("");
  };

  const uploadFiles = async (files: FileList | null) => {
    if (uploadingRef.current) { toast("Wait for the current upload to finish."); return; }
    const all = Array.from(files || []);
    const videos = all.filter((f) => isVideoFile(f));
    if (videos.length) { await uploadVideos(videos); if (videos.length === all.length) return; }
    const list = all.filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    const room = MAX_BOOK_PHOTOS - (formData.photos?.length || 0);
    if (room <= 0) { toast.error(`Maximum ${MAX_BOOK_PHOTOS} photos allowed`); return; }
    if (list.length > room) toast(`Only ${room} more image${room === 1 ? "" : "s"} fit — extra files skipped.`);
    uploadingRef.current = true;
    setUploading(true);
    // One bad file no longer stops the rest; the ones that failed are named afterwards.
    const failedNames: string[] = [];
    for (const file of list.slice(0, room)) {
      try {
        const uploaded = await uploadBookPhoto(file);
        // A new photo starts described from the product's name (plan step 13); the file name only while there is none.
        setFormData((prev: any) => ({ ...prev, photos: [...prev.photos, { ...uploaded, id: Math.random().toString(36).substr(2, 9), altText: startingAlt(prev.title) || file.name.replace(/\.[^.]+$/, "") }] }));
      } catch (err: any) {
        console.error("Upload error:", err);
        failedNames.push(file.name);
      }
    }
    uploadingRef.current = false;
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (failedNames.length) toast.error(`Couldn't upload: ${failedNames.join(", ")}. The other images were added — try these again.`);
  };

  // Videos go into the same list as the photos (so they are ordered with them); each one is stored with a
  // still frame that cards, search and emails show instead (admin/bookVideoUpload.ts).
  const uploadVideos = async (files: File[]) => {
    if (uploadingRef.current) { toast("Wait for the current upload to finish."); return; }
    const have = (formData.photos || []).filter(isVideoItem).length;
    const room = Math.min(MAX_BOOK_VIDEOS - have, MAX_BOOK_PHOTOS - (formData.photos?.length || 0));
    if (room <= 0) { toast.error(w(`A book can have up to ${MAX_BOOK_VIDEOS} videos and ${MAX_BOOK_PHOTOS} images and videos in all.`)); return; }
    const refused = files.map((f) => videoProblem(f)).filter(Boolean);
    const ok = files.filter((f) => !videoProblem(f));
    if (ok.length > room) toast(`Only ${room} more video${room === 1 ? "" : "s"} fit — extra files skipped.`);
    const todo = ok.slice(0, room);
    uploadingRef.current = true;
    setUploading(true);
    const failed: string[] = [...refused];
    for (const [i, file] of todo.entries()) {
      const label = todo.length > 1 ? `Uploading video ${i + 1} of ${todo.length}` : "Uploading video";
      setVideoStatus(`${label}…`);
      try {
        const uploaded = await uploadBookVideo(file, (share) => setVideoStatus(`${label} · ${Math.round(share * 100)}%`));
        setFormData((prev: any) => ({ ...prev, photos: [...prev.photos, { ...uploaded, id: Math.random().toString(36).substr(2, 9), altText: file.name.replace(/\.[^.]+$/, "") }] }));
      } catch (err: any) {
        console.error("Video upload error:", err);
        failed.push(err?.message && /video|MP4|browser/i.test(err.message) ? err.message : `Couldn't upload ${file.name}. Check the connection and try again.`);
      }
    }
    uploadingRef.current = false;
    setUploading(false);
    setVideoStatus("");
    if (videoInputRef.current) videoInputRef.current.value = "";
    if (failed.length) toast.error(failed.join(" "));
    else if (todo.length) toast.success(todo.length === 1 ? w("Video added. Save the book to show it in the shop.") : w(`${todo.length} videos added. Save the book to show them in the shop.`));
  };

  const fillFromIsbn = async (isbn: string = formData.isbn) => {
    setIsbnBusy(true); setIsbnResult(null);
    try {
      const facts = await lookupIsbn(isbn);
      if (!facts) { setIsbnResult({ text: "No public record found for this ISBN (Open Library, Google Books). Fill the details in yourself." }); return; }
      const { filled } = fillEmpty(formData, facts);
      // Fill from the latest form, so anything typed during the lookup is kept.
      if (filled.length) setFormData((prev: any) => ({ ...prev, ...fillEmpty(prev, facts).patch }));
      setIsbnResult({
        text: filled.length ? `Filled ${filled.join(", ")}. Check them before saving — public records can be wrong.` : "Found a record, but every field it has is already filled in. Nothing was changed.",
        cover: facts.coverUrl,
      });
    } finally { setIsbnBusy(false); }
  };

  // Launch day (step 13): the launch time is picked in the shop's own time and saved as an exact moment.
  const launchMs = formData.launchAt ? Date.parse(formData.launchAt) : NaN;
  const launchProblem = formData.comingSoon && formData.launchAt && !(launchMs > Date.now()) ? "Pick a time still ahead, or clear it." : "";
  const launchHint = Number.isFinite(launchMs) && !launchProblem
    ? `Goes on sale ${new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeStyle: "short", timeZone: SHOP_TZ }).format(launchMs)} (your shop's time).`
    : "Your shop's time. Leave it empty to launch by hand.";
  // The tags other products already use, so "Summer" isn't typed as a second, different tag.
  const tagSuggestions = useMemo(() => {
    const mine = new Set((formData.tags || []).map(tagKey));
    return shopTags(recommendationCatalog || []).map((t) => t.tag).filter((t) => !mine.has(tagKey(t)));
  }, [recommendationCatalog, formData.tags]);
  const commitTags = () => {
    const newTags = tagInput.split(",").map((t) => t.trim()).filter(Boolean);
    if (!newTags.length) { setTagInput(""); return; }
    setFormData((prev: any) => ({ ...prev, tags: cleanTags([...(prev.tags || []), ...newTags]) }));
    setTagInput("");
  };

  const duplicateVariant = (id: string) => {
    setFormData((prev: any) => {
      const src = (prev.variants || []).find((v: any) => v.id === id);
      if (!src) return prev;
      // The copy starts with no stock and no download file: stock and files belong to the original edition.
      return { ...prev, variants: [...prev.variants, { ...src, id: crypto.randomUUID(), name: src.name ? `${src.name} (copy)` : "", sku: src.sku ? `${src.sku}-2` : "", stock: 0, stockLevel: 0, digitalFileName: "", digitalFiles: [], digitalFilePath: "" }] };
    });
  };

  const removePhoto = (id: string) => {
    setFormData((prev: any) => ({
      ...prev,
      photos: (prev.photos || []).filter((p: any) => p.id !== id)
    }));
  };

  const addVariant = () => {
    const variantPrice = formData.retailPrice || 0;

    setFormData((prev: any) => ({
      ...prev,
      variants: [...(prev.variants || []), { 
        name: "", 
        price: variantPrice, 
        usdPrice: Number((variantPrice * usdRate).toFixed(2)),
        eurPrice: Number((variantPrice * eurRate).toFixed(2)),
        stock: 0, 
        stockLevel: 0,
        photoUrl: "",
        sku: `${prev.sku || 'ITEM'}-${(prev.variants || []).length + 1}`,
        weight: prev.weight || "",
        id: crypto.randomUUID() 
      }]
    }));
  };

  // Options (plan 10.2; sizes and colours plan step 1): one edition per combination, keeping the price and stock of
  // editions that already had one (a renamed option carries its picks). It runs as the owner types, so it asks only
  // when the change would drop stock or a plain edition, and answers false when they say no.
  const applyOptions = async (options: ProductOption[]): Promise<boolean> => {
    let n = (formData.variants || []).length;
    const fresh = () => {
      const price = Number(formData.retailPrice) || 0;
      n += 1;
      return { id: crypto.randomUUID(), price, usdPrice: Number((price * usdRate).toFixed(2)), eurPrice: Number((price * eurRate).toFixed(2)),
        stock: 0, stockLevel: 0, photoUrl: "", sku: `${formData.sku || "ITEM"}-${n}`, weight: formData.weight || "" };
    };
    const carried = carryRenamedPicks(productOptions(formData), options, formData.variants || []);
    const { variants, removed } = variantsForOptions(options, adoptEditions(options, carried), fresh);
    const units = removed.reduce((sum: number, v: any) => sum + gridStock(v), 0);
    const plain = removed.filter((v: any) => !v?.options || !Object.keys(v.options).length);
    if (units > 0 || plain.length) {
      const names = removed.map((v: any) => v.name ? `“${v.name}”` : w("an unnamed edition")).join(", ");
      const stockLine = units > 0 ? ` ${units} ${units === 1 ? "is" : "are"} in stock and will leave the product.` : "";
      const ok = await askConfirm({ title: w(removed.length === 1 ? "Remove 1 edition?" : `Remove ${removed.length} editions?`), confirmLabel: w("Remove them"),
        message: `${names} ${removed.length === 1 ? "doesn't match" : "don't match"} the sizes and colours now, so ${removed.length === 1 ? "it" : "they"} will be removed when you save.${stockLine} Shoppers will no longer be able to buy ${removed.length === 1 ? "it" : "them"}.` });
      if (!ok) return false;
    }
    setFormData((prev: any) => ({ ...prev, options, variants }));
    return true;
  };
  const clearOptions = () => setFormData((prev: any) => ({ ...prev, options: [] }));
  const optionsOn = usesOptionPicker(formData);
  const replaceVariants = (variants: any[]) => setFormData((prev: any) => ({ ...prev, variants }));

  const updateVariant = (id: string, field: string, value: any) => {
    setFormData((prev: any) => ({
      ...prev,
      variants: (prev.variants || []).map((v: any) => {
        if (v.id === id) {
          const updated = { ...v, [field]: value };
          if (field === "stock") {
            updated.stockLevel = Number(value) || 0;
          } else if (field === "stockLevel") {
            updated.stock = Number(value) || 0;
          }
          return updated;
        }
        return v;
      })
    }));
  };

  const removeVariant = async (id: string) => {
    const v = (formData.variants || []).find((x: any) => x.id === id);
    const what = isGiftCardProduct(formData) ? "amount" : "edition";
    const ok = await askConfirm({ title: `Remove this ${what}?`, confirmLabel: `Remove ${what}`,
      message: `${v?.name ? `“${v.name}”` : `This ${what}`} ${w("will be removed when you save the book. Shoppers will no longer be able to buy it.")}` });
    if (!ok) return;
    setFormData((prev: any) => ({
      ...prev,
      variants: (prev.variants || []).filter((v: any) => v.id !== id)
    }));
  };

  const toggleCategory = (cat: string) => {
    setFormData((prev: any) => {
      const currentCats = Array.isArray(prev.categories) ? prev.categories : [];
      return {
        ...prev,
        categories: currentCats.includes(cat) 
          ? currentCats.filter((c: string) => c !== cat)
          : [...currentCats, cat]
      };
    });
  };

  const createCategory = async () => {
    const name = newCategory.trim();
    if (!name || savingCategoryRef.current) return;
    if (categoryDefinitions.some((category) => category.name?.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      toast.error("That category already exists.");
      return;
    }
    const category = {
      id: `cat-${crypto.randomUUID()}`,
      name,
      description: "",
      showInNav: true,
      ...(newCategoryParent ? { parentId: newCategoryParent } : {}),
    };
    const next = [...categoryDefinitions, category];
    savingCategoryRef.current = true;
    setSavingCategory(true);
    try {
      await adminApi.addShopCategory(category);
      setCategoryDefinitions(next);
      setCategories((current) => [...current, name]);
      setCategoryParents((current) => ({
        ...current,
        [name]: newCategoryParent ? categoryDefinitions.find((item) => item.id === newCategoryParent)?.name || "" : "",
      }));
      setFormData((current: any) => ({ ...current, categories: [...new Set([...(current.categories || []), name])] }));
      setNewCategory("");
      setNewCategoryParent("");
      toast.success(`Created ${name} ${w("and assigned it to this book.")}`);
    } catch (error) {
      console.error("Failed to create category", error);
      toast.error("Could not create the category. Try again.");
    } finally {
      savingCategoryRef.current = false;
      setSavingCategory(false);
    }
  };

  // Search and sharing follows the name and description while the owner hasn't written their own (plan step 12).
  const set = (name: string, value: any) => setFormData((prev: any) => followPhotoAlts(prev, followAutoSeo(prev, { ...prev, [name]: value }, name, getCopy(liveDesign, "siteName"))));
  // Description links: remember the caret so Add link inserts where the owner was typing.
  // The Artist bio box shares the Description's tools: `field` says which box a tool acts on.
  type RichField = "description" | "artistBio";
  const descSelection = useRef<{ start: number; end: number } | null>(null);
  const bioSelection = useRef<{ start: number; end: number } | null>(null);
  const selectionOf = (field: RichField) => (field === "artistBio" ? bioSelection : descSelection);
  const [descLink, setDescLink] = useState<{ text: string; field: RichField } | null>(null);
  const openDescLink = (field: RichField = "description") => {
    const text = String(formData[field] || "");
    const sel = selectionOf(field).current;
    setDescLink({ text: sel ? text.slice(sel.start, sel.end).trim() : "", field });
  };
  const descWrap = useRef<HTMLDivElement>(null);
  const bioWrap = useRef<HTMLDivElement>(null);
  const wrapOf = (field: RichField) => (field === "artistBio" ? bioWrap : descWrap);
  const [descPreview, setDescPreview] = useState(false);
  const [bioPreview, setBioPreview] = useState(false);
  const formatDescription = (action: FormatAction, field: RichField = "description") => {
    const area = wrapOf(field).current?.querySelector("textarea");
    const text = String(formData[field] || "");
    const start = area ? area.selectionStart : text.length;
    const end = area ? area.selectionEnd : text.length;
    const next = applyFormat(text, start, end, action);
    set(field, next.text);
    selectionOf(field).current = { start: next.start, end: next.end };
    requestAnimationFrame(() => { if (area) { area.focus(); area.setSelectionRange(next.start, next.end); } });
  };
  // Write with AI (Gemini, Settings › General › AI writing assistant): drafts or improves the description in
  // the box; the text before it stays one click away (Undo AI draft).
  const [review, setReview] = useState(photoReview);
  const aiOn = useAiWriter();
  const [descAiBusy, setDescAiBusy] = useState(false);
  const [descBeforeAi, setDescBeforeAi] = useState<string | null>(null);
  const inChat = useHelperChat();
  const stillHere = useSamePage({ ...formData, id: book?.id });
  const writeDescriptionInChat = () => writeInChat({ ask: w("Write the description for “{t}”").replace("{t}", String(formData.title)), draft: async () => {
    const { description } = await askAi("bookDescription", bookAiInput(formData));
    return { lines: [{ label: "Description", text: String(description) }], use: () => {
      const now = stillHere();
      if (!now) return null;
      const before = String(now.description || "");
      setDescBeforeAi(before);
      set("description", description);
      set("aiWords", withAiWords(now.aiWords, { description }));
      return () => { if (stillHere()) { set("description", before); setDescBeforeAi(null); } };
    } };
  } });
  const writeDescriptionWithAi = async () => {
    const current = String(formData.description || "");
    if (!String(formData.title || "").trim()) { toast.error(w("Give the book a title first.")); return; }
    if (inChat) { void writeDescriptionInChat(); return; }
    if (current.trim() && !(await askConfirm({
      title: "Improve the description with AI?",
      message: w("The AI rewrites the description from what is written now and the book's details. You can undo it, and nothing is saved until you save the book. Check every fact before saving."),
      confirmLabel: "Improve it",
    }))) return;
    setDescAiBusy(true);
    try {
      const { description } = await askAi("bookDescription", bookAiInput(formData));
      setDescBeforeAi(current);
      set("description", description);
      set("aiWords", withAiWords(formData.aiWords, { description }));
      toast.success(w("Description drafted with AI. Check every fact, then save the book."));
    } catch (err: any) {
      toast.error(err?.message || "The AI assistant couldn't answer.");
    } finally {
      setDescAiBusy(false);
    }
  };
  // Describe with AI (Books › edit › Images): the AI looks at the photo and writes its alt text, which screen
  // readers and Google Images read. One photo, or every photo without a real description, a few at a time.
  const [describingIds, setDescribingIds] = useState<Set<string>>(() => new Set());
  const [describeAll, setDescribeAll] = useState<{ done: number; total: number } | null>(null);
  const markDescribing = (id: string, on: boolean) => setDescribingIds((prev) => {
    const next = new Set(prev);
    if (on) next.add(id); else next.delete(id);
    return next;
  });
  const describePhoto = async (photo: any, index: number) => {
    const out = await askAi("photoAlt", { ...bookAiInput(formData), imageUrl: photoAiUrl(photo), photoNumber: index + 1 });
    setFormData((prev: any) => ({ ...prev, photos: prev.photos.map((p: any) => (p.id === photo.id ? { ...p, altText: out.alt } : p)) }));
    return out;
  };
  const putAlts = (alts: Map<string, string>) => setFormData((prev: any) => ({ ...prev, photos: prev.photos.map((p: any) => (alts.has(p.id) ? { ...p, altText: alts.get(p.id) } : p)) }));
  // One photo or several, shown in the chat first and put on the page together.
  const describeInChat = (todo: { photo: any; index: number }[]) => writeInChat({ ask: todo.length === 1 ? `Describe ${todo[0].index === 0 ? "the cover" : `image ${todo[0].index + 1}`}` : `Describe ${todo.length} photos`, draft: async () => {
    const made: { id: string; index: number; alt: string }[] = [];
    const { firstError } = await runPool(todo, DESCRIBE_AT_ONCE, async ({ photo, index }) => {
      const out = await askAi("photoAlt", { ...bookAiInput(formData), imageUrl: photoAiUrl(photo), photoNumber: index + 1 });
      made.push({ id: photo.id, index, alt: String(out.alt) });
    }, (err: any) => [412, 429].includes(err?.status));
    if (!made.length) throw firstError;
    made.sort((a, b) => a.index - b.index);
    const missed = todo.length - made.length;
    return {
      lines: [...made.map((m) => ({ label: m.index === 0 ? "Cover" : `Image ${m.index + 1}`, text: m.alt })), ...(missed ? [{ label: "Not described", text: `${missed} ${missed === 1 ? "photo" : "photos"}. Try again in a minute.` }] : [])],
      use: () => {
        const now = stillHere();
        if (!now) return null;
        const before = new Map<string, string>(made.map((m) => [m.id, String(now.photos?.find((p: any) => p.id === m.id)?.altText || "")]));
        putAlts(new Map(made.map((m) => [m.id, m.alt])));
        return () => { if (stillHere()) putAlts(before); };
      },
    };
  } });
  const backupNote = "Google's free AI allowance had run out, so OpenRouter wrote";
  const describeOne = async (id: string) => {
    if (!String(formData.title || "").trim()) { toast.error(w("Give the book a title first.")); return; }
    const index = formData.photos.findIndex((p: any) => p.id === id);
    if (index < 0) return;
    if (inChat) { void describeInChat([{ photo: formData.photos[index], index }]); return; }
    const current = needsDescribing(formData.photos[index], formData.title) ? "" : describedAlt(formData.photos[index].altText);
    if (current && !(await askConfirm({ title: "Replace this description?", message: `The AI writes a new description for this photo in place of “${current}”. ${w("Nothing is saved until you save the book.")}`, confirmLabel: "Replace it" }))) return;
    markDescribing(id, true);
    try {
      const out = await describePhoto(formData.photos[index], index);
      toast.success(`Photo described.${out.fellBack ? ` ${backupNote} it.` : ""} ${w("Check it, then save the book.")}`);
    } catch (err: any) {
      toast.error(err?.message || "The AI assistant couldn't answer.");
    } finally {
      markDescribing(id, false);
    }
  };
  // Photos per colour (sizes and colours plan step 3): each photo can be tied to one colour once there are two or more.
  const choiceOption = (() => { const o = usesOptionPicker(formData) ? photoOption(formData) : null; return o && o.values.length > 1 ? o : null; })();
  const photosToDescribe = (formData.photos || []).filter((p: any) => needsDescribing(p, formData.title));
  const describeAllPhotos = async () => {
    if (!String(formData.title || "").trim()) { toast.error(w("Give the book a title first.")); return; }
    const todo: { photo: any; index: number }[] = photosToDescribe.map((p: any) => ({ photo: p, index: formData.photos.findIndex((x: any) => x.id === p.id) }));
    if (!todo.length) return;
    if (inChat) { void describeInChat(todo); return; }
    setDescribeAll({ done: 0, total: todo.length });
    let finished = 0;
    let byBackup = 0;
    // 429 = the AI ran out (or the month's limit is used up), 412 = it is switched off: more would fail the same way.
    const { done, failed, firstError } = await runPool(todo, DESCRIBE_AT_ONCE, async ({ photo, index }) => {
      markDescribing(photo.id, true);
      try {
        const out = await describePhoto(photo, index);
        if (out.fellBack) byBackup += 1;
      } finally {
        markDescribing(photo.id, false);
        finished += 1;
        setDescribeAll({ done: finished, total: todo.length });
      }
    }, (err: any) => [412, 429].includes(err?.status));
    setDescribeAll(null);
    const backup = byBackup ? ` ${backupNote} ${byBackup === done ? "them" : `${byBackup} of them`}.` : "";
    if (!failed) {
      toast.success(`${done} ${done === 1 ? "photo" : "photos"} described.${backup} ${w("Check them, then save the book.")}`);
    } else {
      const reason = (firstError as any)?.message || "The AI assistant couldn't answer.";
      toast.error(`${done} of ${todo.length} described.${backup} The rest didn't work: ${reason}`);
    }
  };
  const insertDescLink = (label: string, href: string) => {
    const markup = linkMarkup(label, href);
    const field: RichField = descLink?.field || "description";
    const selRef = selectionOf(field);
    setFormData((prev: any) => {
      const text = String(prev[field] || "");
      const sel = selRef.current;
      const start = sel ? Math.min(sel.start, text.length) : text.length;
      const end = sel ? Math.min(sel.end, text.length) : text.length;
      const before = text.slice(0, start);
      const gap = before && !/\s$/.test(before) ? " " : "";
      selRef.current = { start: start + gap.length + markup.length, end: start + gap.length + markup.length };
      return { ...prev, [field]: before + gap + markup + text.slice(end) };
    });
    setDescLink(null);
    requestAnimationFrame(() => {
      const area = wrapOf(field).current?.querySelector("textarea");
      const at = selRef.current;
      if (area && at) { area.focus(); area.setSelectionRange(at.start, at.end); }
    });
  };
  const giftCard = isGiftCardProduct(formData);
  const giftAmount = (n: number) => ({
    id: crypto.randomUUID(), name: `${MONEY_SIGN}${n}`, price: n,
    usdPrice: Number((n * usdRate).toFixed(2)), eurPrice: Number((n * eurRate).toFixed(2)),
    stock: 0, stockLevel: 0, photoUrl: "", sku: "", weight: "", digital: true,
  });
  // Switching type only changes what the editor shows; nothing is discarded until the book is saved.
  // Switching back to Book restores the inventory setting and editions it had (the CA$ amounts added here go away).
  const setProductType = (type: "book" | "giftCard") => {
    if (type === "giftCard") {
      if (!isGiftCardProduct(formData)) preGiftRef.current = { trackInventory: formData.trackInventory, variants: formData.variants || [] };
      setFormData((prev: any) => ({ ...prev, productType: "giftCard", trackInventory: false, variants: (prev.variants || []).length ? prev.variants : [25, 50, 100].map(giftAmount) }));
      return;
    }
    const before = preGiftRef.current;
    preGiftRef.current = null;
    setFormData((prev: any) => {
      const next = { ...prev };
      delete next.productType;
      if (before) { next.trackInventory = before.trackInventory; next.variants = before.variants; }
      return next;
    });
  };
  // Plan 10.3: a book keeps no `kind` (so a books shop's data is unchanged); anything else stores its kind, drops the
  // book format so shop cards don't say "Paperback" under a shirt, and gets it back on returning to Book.
  const setKind = (kind: ProductKind) => setFormData((prev: any) => withKind(prev, kind));
  const toggleBoxSet = async (on: boolean) => {
    const parts = (formData.bundleItems || []).length;
    if (!on && parts) {
      const ok = await askConfirm({ title: "Stop selling this as a box set?", confirmLabel: w("Remove the books"),
        message: w(`This removes the ${parts} book${parts === 1 ? "" : "s"} chosen for this box set. They are gone for good once you save.`) });
      if (!ok) return;
    }
    setBoxSetOn(on);
    if (!on) set("bundleItems", []);
  };
  const copyBookLink = async () => {
    const slug = book?.slug;
    if (!slug) return;
    try {
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(`${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}${productHref(slug)}`);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link. Your browser blocked the clipboard.");
    }
  };
  const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const num = (n: any) => Number(n) || 0;
  const fmt = (n: any) => num(n).toFixed(2);
  const overrides = !!formData.manualCurrencyOverrides;
  // Round 3, change 3: the folded Other prices row says what is in it.
  const otherPricesSummary = otherPricesLine(formData);
  const [otherPricesOpen, setOtherPricesOpen] = useState(false);
  const [morePhotoWays, setMorePhotoWays] = useState(false);
  const hasVariants = (formData.variants || []).length > 0;
  // Product types plan, change 3: a picked type sets its kind (so tax, customs and book fields follow) and, for Gift
  // cards, the gift card product; switching away from a gift card puts the editions back as they were.
  // Change 4: the shop's own type keeps its name (`typeName`) on top of the base type's questions.
  const setType = (type: ProductType, own: OwnType | null = null) => {
    if (type.id === "gift-cards") setProductType("giftCard");
    else { if (isGiftCardProduct(formData)) setProductType("book"); setKind(type.kind); }
    setFormData((prev: any) => ({ ...prev, typeId: type.id, ...(type.kind !== "book" ? { googleCategory: type.google || "" } : {}), ...(own ? { typeName: own.name } : prev.typeName ? { typeName: "" } : {}), ...safetyForType(prev, type) }));
  };
  // Products round two, step 1: the owner's own pick of kind (null goes back to the suggestion).
  const setStandardKind = (kind: StandardKind | null) => setFormData((prev: any) => ({ ...prev, standardKind: kind }));
  // Digital D1: a book format that is a download, or the "Digital product" switch any kind of shop has.
  const digitalFormat = ["E-book (PDF)", "E-book (EPUB)", "Audiobook"].includes(formData.format);
  const isDigital = digitalFormat || formData.digital === true;
  const membershipsOn = useWaysOn().includes("memberships");
  const wallOn = useWallView();
  const repeatsOn = useExtrasShown().includes("repeats");
  const digitalNotify = { ok: (m: string) => toast.success(m), err: (m: string) => toast.error(m) };
  // Plan 10.4: what a blank customs box means follows the product's kind (a printed book when it has none).
  const customsDefaults = customsDefaultsFor(formData);
  // The price shoppers pay today: a scheduled sale that hasn't started (or has ended) doesn't count.
  const saleNow = saleStatus(formData) === "on";
  const activePrice = saleNow ? num(formData.salePrice) : num(formData.retailPrice);
  const marginPct = activePrice > 0 ? ((activePrice - num(formData.costPrice)) / activePrice) * 100 : 0;
  const salePct = formData.isOnSale && num(formData.retailPrice) > 0 ? Math.round((1 - num(formData.salePrice) / num(formData.retailPrice)) * 100) : 0;
  const isbnWarn = isbnWarning(formData.isbn) || undefined;
  const addressLocked = slugLocked(initialData, slugUnlocked);
  const slugWarn =slugClash(formData.slug, book?.id, recommendationCatalog);
  // Not on a new product: it has no stock yet because it hasn't been saved, not because it sold out.
  // Products round two, step 16: the product's own low point, else the shop's line.
  const lowAt = lowLineFor(formData, lowLine);
  const lowStock = !!book && formData.trackInventory && !hasVariants && num(formData.stockLevel) <= lowAt;

  // Product types plan, change 9: four must-haves, plus any fact the law asks for this type; the rest is good to add.
  const typeFactKeys = new Set(giftCard || isBookKind(productKind(formData)) ? [] : (typeOfProduct(formData)?.facts ?? []).map((f) => f.key));
  const lawGaps = giftCard ? [] : missingLawFacts(formData, typeOfProduct(formData));
  const lawFacts = giftCard ? [] : (typeOfProduct(formData)?.facts ?? []).filter((f) => f.law);
  const checklist = [
    { label: "Title", ok: !!formData.title?.trim(), tab: "details" as BookTab, field: "title" },
    { label: "Photo", ok: (formData.photos || []).length > 0, tab: "media" as BookTab },
    { label: "Price above $0", ok: num(formData.retailPrice) > 0 || (formData.variants || []).some((v: any) => num(v.price) > 0), tab: "pricing" as BookTab },
    { label: "Description", ok: (formData.description || "").trim().length >= 40, tab: "details" as BookTab, field: "description" },
    ...lawFacts.map((f) => ({ label: f.label, ok: !lawGaps.includes(f), tab: "details" as BookTab, field: `fact-${f.key}` })),
  ];
  const goodToAdd = [
    { label: isBookKind(productKind(formData)) ? "ISBN or item code" : "Item code", ok: !!(formData.isbn || formData.sku), tab: "details" as BookTab, field: isBookKind(productKind(formData)) ? "isbn" : "sku" },
    { label: "Category", ok: (formData.categories || []).length > 0, tab: "organize" as BookTab },
    { label: "Search summary", ok: !!formData.metaDescription, tab: "seo" as BookTab },
  ];
  const doneCount = checklist.filter((c) => c.ok).length;
  const named = !!formData.title?.trim();
  const savedStatus = book ? String(initialData?.status || "draft") : "draft";
  const draftMode = savedStatus !== "published" && savedStatus !== "archived";
  const missingToPublish = checklist.filter((c) => !c.ok);
  // The first autosave comes seconds after the name is typed, so a new draft keeps the page it started with until it is
  // published or opened again: parts stay folded, its type stays first and no tab row pushes the box being typed in.
  const stillNew = !bookProp && draftMode;
  const barWords = saveBarWords({ named, missing: missingToPublish.map((c) => c.label), live: !draftMode, dirty: isDirty, isNew: !book });
  const jumpToMissing = () => { const c = missingToPublish[0]; if (c) goTo(c.tab, "field" in c ? c.field : undefined); };
  // A name carried over from "What is it?" isn't work to keep yet: the draft saves itself once the owner adds to it.
  const onlyStartName = !book && !!(prefill as any)?.title && formData.title === (prefill as any).title
    && !(formData.photos || []).length && !(formData.description || "").trim() && !num(formData.retailPrice);
  const autosaves = !bookProp && draftMode && named && !onlyStartName;
  useEffect(() => {
    if (!autosaves || !isDirty || loading) return;
    const timer = window.setTimeout(() => void autosaveDraft(), 4000);
    return () => window.clearTimeout(timer);
  }, [formData, autosaves, isDirty, loading]);
  const barShown = !autosaves ? barWords
    : autoState === "saving" ? { tone: "good" as const, text: "Saving your draft…" }
    : autoState === "failed" && isDirty ? { tone: "warn" as const, text: "Couldn't save the draft just now. It tries again as you type.", short: "Not saved yet, retrying" }
    : isDirty ? barWords
    : { tone: barWords.tone, text: missingToPublish.length ? `Draft saved · ${barWords.text.replace(/^To publish/, "to publish")}` : "Draft saved · ready to publish",
      short: missingToPublish.length ? `Draft saved · ${missingToPublish.length} to add` : "Draft saved" };
  const tabIssues: Record<BookTab, number> = { details: 0, media: 0, pricing: 0, inventory: 0, stock: 0, editions: 0, addons: 0, boxset: 0, organize: 0, more: 0, seo: 0 };
  [...checklist, ...goodToAdd].filter((c) => !c.ok).forEach((c) => { tabIssues[c.tab] += 1; });
  const bookKind = isBookKind(productKind(formData));
  // Where a product's own facts are filled in, by the name that part has on this page.
  const detailsPart = bookKind ? "Publishing details" : "Codes and measurements";
  const tabs: Array<{ id: BookTab; label: string; count?: number }> = [
    { id: "details", label: "Details", count: tabIssues.details || undefined },
    { id: "media", label: "Images", count: (formData.photos || []).length },
    { id: "pricing", label: "Pricing", count: tabIssues.pricing || undefined },
    { id: "inventory", label: "Inventory & shipping" },
    // The combined admin (shop + stockroom): the book's stock and sales on every channel, from the stockroom.
    ...(COMBINED_ADMIN && book?.id && !giftCard && !boxSetOn ? [{ id: "stock" as BookTab, label: "Stock and sales" }] : []),
    { id: "editions", label: giftCard ? "Amounts" : w("Editions"), count: (formData.variants || []).length },
    // Add-ons and the box-set builder share one tab; gift cards have neither.
    ...(!giftCard ? [{ id: "boxset" as BookTab, label: "Add-ons & box set", count: (boxSetOn ? (formData.bundleItems || []).length : (formData.addOns || []).length) || undefined }] : []),
    { id: "organize", label: "Categories & tags", count: tabIssues.organize || undefined },
    { id: "more", label: "More details", count: Object.keys(formData.custom || {}).length || undefined },
    { id: "seo", label: "Search (SEO)", count: tabIssues.seo || undefined },
  ];
  // v4 (mockup 1a): two tabs, Details (every part as a section on one page) and Stock and sales (combined admin only).
  const shownTab: BookTab = tab === "stock" && tabs.some((t) => t.id === "stock") ? "stock" : "details";
  const onDetails = shownTab === "details";
  const pageTabs = [
    { id: "details" as BookTab, label: "Details", count: checklist.filter((c) => !c.ok).length || undefined },
    ...(!stillNew && tabs.some((t) => t.id === "stock") ? [{ id: "stock" as BookTab, label: "Stock and sales" }] : []),
  ];
  // Round 3, Make a copy: a saved draft with everything but the photos, stock and codes, opened ready to rename.
  const [copying, setCopying] = useState(false);
  const makeCopy = async () => {
    if (!book?.id || !onOpenCopy || copying) return;
    if (isDirty) { toast.error(w("Save your changes first, so the copy has them too.")); return; }
    setCopying(true);
    try {
      const copy = await adminApi.duplicateBook(book.id);
      toast.success(bookKind ? "Copy made as a draft. Give it its own name, ISBN, photos and stock." : "Copy made as a draft. Give it its own name, photos and stock.");
      onOpenCopy(copy);
    } catch {
      toast.error("Couldn't make the copy. Check your connection and try again.");
    } finally { setCopying(false); }
  };
  useEffect(() => {
    if (!renameOnOpen) return;
    // After the page's own first focus and layout, so nothing moves the caret off the selected name.
    const timer = window.setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>('.book-editor-riso input[name="title"]');
      if (input) { input.focus(); input.select(); }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [renameOnOpen]);
  useEffect(() => {
    if (!openAt) return;
    // After the page's own first layout, so the part is there to go to.
    const timer = window.setTimeout(() => goTo(openAt, "metaTitle"), 200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when this product opens
  }, [openAt]);
  const STATUS_WORDS: Record<string, string> = { published: "Published", draft: "Draft", archived: "Archived" };

  // Product types plan, change 10: on a new product every part but the essentials is a row with a plain summary.
  const pickedType = typeOfProduct(formData);
  const sellAmount = soldAmount(formData);
  const listOf = (items: string[], none: string, most = 3) => items.length ? items.slice(0, most).join(", ") + (items.length > most ? ` and ${items.length - most} more` : "") : none;
  const filled = (...values: unknown[]) => values.filter((v) => String(v ?? "").trim() !== "" && Number(v) !== 0).length;
  // Repeat deliveries: only things that are sent, out now, at the shop's own price.
  // Things that hang on a wall have it with their photos; anything else keeps it with the extras.
  const hangs = pickedType?.group === "art" || ["wall-hangings", "decor"].includes(pickedType?.id || "");
  const canRepeat = !!repeatOfferOf({ ...formData, repeat: { enabled: true, every: ["1m"] } }, isDigital);
  const parts = {
    parcel: !isDigital && !pickedType?.traits.noParcel,
    optionsEssential: !!(pickedType?.sizes.length || pickedType?.choices.length) || optionsOn,
    publishing: bookKind
      ? (formData.isbn ? `ISBN ${formData.isbn}` : filled(formData.publisher, formData.pageCount, formData.weight) ? "Some filled in" : "ISBN, publisher, pages and size")
      : (formData.sku ? `Item code ${formData.sku}` : filled(formData.weight, formData.barcode) ? "Some filled in" : "Item code, weight and size"),
    customs: formData.hsTariffNumber || formData.customsDescription ? [formData.customsDescription, formData.hsTariffNumber].filter(Boolean).join(" · ") : "The usual customs form",
    rows: (formData.detailRows || []).length ? `${(formData.detailRows || []).length} rows` : "The usual rows",
    sale: formData.isOnSale ? `On sale${num(formData.salePrice) > 0 ? ` at ${MONEY_SIGN}${num(formData.salePrice).toFixed(2)}` : ""}` : "Not on sale",
    wall: formData.wallView?.on ? "On" : "Off",
    repeat: repeatSummary(formData.repeat),
    coming: formData.comingSoon ? (formData.launchAt && Number.isFinite(Date.parse(formData.launchAt)) ? `On: launches ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: SHOP_TZ }).format(Date.parse(formData.launchAt))}` : "On: shown before it can be bought") : "Off",
    preorder: formData.preorder ? "On: taking pre-orders" : "Off",
    shipping: [shippingProfiles.find((p) => p.id === formData.shippingProfileId)?.name || "Your usual rates", formData.madeToOrderTime ? `made to order, ships in ${formData.madeToOrderTime}` : ""].filter(Boolean).join(" · "),
    digital: isDigital ? "On: buyers download it" : "Off",
    options: (formData.options || []).length ? listOf((formData.options || []).map((o: any) => o?.name).filter(Boolean), "None") : "Sizes, colours or other choices",
    editions: (formData.variants || []).length ? `${(formData.variants || []).length} ${giftCard ? "amounts" : "editions"}` : giftCard ? "No amounts yet" : "One edition",
    boxset: boxSetOn ? `Box set of ${(formData.bundleItems || []).length}` : (formData.addOns || []).length ? `${(formData.addOns || []).length} add-ons` : "None",
    organize: listOf([...(formData.categories || []), ...(formData.tags || []).map((t: string) => `#${t}`)], "No categories yet"),
    more: Object.keys(formData.custom || {}).length ? `${Object.keys(formData.custom || {}).length} filled in` : "Your own fields",
    seo: [productHref(formData.slug || addressExample), formData.metaDescription ? "your own search description" : "search words made from your description"].join(" · "),
    about: String(formData.artistBio || "").trim() ? "Written" : "Not written yet",
  };
  const [openedParts, setOpenedParts] = useState<Set<string>>(() => new Set());
  const partsFold = useMemo(() => ({
    folded: stillNew ? !allParts : focusEssentials,
    opened: openedParts,
    open: (id: string) => { setOpenedParts((prev) => new Set(prev).add(id)); revealPart(id); },
  }), [stillNew, allParts, focusEssentials, openedParts]);

  const money = (label: string, name: string, _symbol: string, opts: { disabled?: boolean; hint?: string } = {}) => (
    <div className="be-money">
      {/* The label names the currency; a sign inside the box sat on top of the hint under it. */}
      <TextField label={label} type="number" min={0} step="0.01" name={name} value={formData[name] ?? 0}
        onChange={handleChange} disabled={opts.disabled} hint={opts.hint} />
    </div>
  );

  const stockBadge = (n: number) => (n <= 0 ? <StatusBadge tone="danger">Out of stock</StatusBadge> : n <= lowAt ? <StatusBadge tone="warning">Low: {n}</StatusBadge> : <StatusBadge tone="success">{n} in stock</StatusBadge>);

  return (
    <div className="book-editor-riso be-page">
      {/* v4: the editor is its own page (mockup 1a); the shell's header carries the title, the way back and the ⋯ menu. */}
      <PageHead title={formData.title?.trim() || w(book ? "Edit book" : "New book")}
        description={[STATUS_WORDS[formData.status] || formData.status, formData.sku || formData.isbn].filter(Boolean).join(" · ")}
        back={{ label: backLabel ?? w("Books"), onClick: handleClose }} />
      <PageActions>
          {!stillNew && onDetails && (
            <SecondaryButton size="sm" onClick={() => setFocusEssentials((v) => { const next = !v; writeFocusPref(next); return next; })}>
              {focusEssentials ? "Show all details" : "Essentials only"}
            </SecondaryButton>
          )}
          {book && (
            <ActionMenu label={w("More for this book")} actions={[
              ...((book.slug || formData.slug) ? [{ label: "Preview page (new tab)", icon: <ExternalLink size={14} aria-hidden />, onSelect: () => { window.open(`${import.meta.env.BASE_URL.replace(/\/$/, "")}${productHref(encodeURIComponent(book.id))}?preview=true`, "_blank", "noreferrer"); } }] : []),
              ...(book.slug ? [{ label: w("Copy link to this book"), icon: <Copy size={14} aria-hidden />, onSelect: () => void copyBookLink() }] : []),
              ...(onOpenCopy ? [{ label: "Make a copy", icon: <CopyPlus size={14} aria-hidden />, onSelect: () => void makeCopy() }] : []),
            ]} />
          )}
      </PageActions>

      {metadataError && (
        <div role="alert" className="be-alert">
          <strong>Couldn't load authors, shipping profiles and categories.</strong> Those lists stay empty until they load.{" "}
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => void loadMetadata()}><RefreshCw size={13} aria-hidden /> Try again</button>
        </div>
      )}
      {confirmNode}
      {justCreated && onAddAnother && (() => {
        const type = typeOfProduct(justCreated);
        const kindName = (justCreated.typeName || type?.name || "").trim();
        const live = justCreated.status === "published";
        return (
          <div role="status" className="be-created">
            <p><strong>Saved.</strong> {justCreated.title || w("Your product")} {live ? "is live in your shop." : "is saved as a draft."}</p>
            {live && justCreated.seoNoindex !== true && (() => {
              // Sizes and colours plan step 16: the done moment says it's ready for Google and what would help.
              const todo = seoChecks(justCreated).filter((c) => !c.ok && c.id !== "published");
              return (
                <div className="be-created-google">
                  <p><strong>{w("Ready for Google.")}</strong> {w("It's listed for search engines with its price, stock and photos.")}</p>
                  {todo.length > 0
                    ? <><p className="be-created-help">{w("What would help it show well:")}</p>
                        <ul>{todo.slice(0, 3).map((c) => <li key={c.id}>{c.label}</li>)}</ul></>
                    : <p className="be-created-help">{w("Nothing left to do: it has everything Google looks for.")}</p>}
                </div>
              );
            })()}
            <div className="be-created-actions">
              <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" title={kindName ? `Starts a new ${kindName} with the same maker, price and sizes` : undefined}
                onClick={() => { onAddAnother(nextProductStart(justCreated, "another")); toast.success("Started the next one with the same maker, price and sizes."); }}>
                <Plus size={14} aria-hidden /> {w("Add another")}
              </button>
              {hasColourChoice(justCreated) && (
                <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => { onAddAnother(nextProductStart(justCreated, "colour")); toast.success("Copied without its colour, photos or web address. Add the new colour under Options."); }}>Add it in a new colour</button>
              )}
              {live && justCreated.slug && (
                <a className="rp-btn rp-btn-ghost rp-btn-sm" href={`${import.meta.env.BASE_URL.replace(/\/$/, "")}${productHref(justCreated.slug)}`} target="_blank" rel="noreferrer">
                  See it in the shop <ExternalLink size={13} aria-hidden />
                </a>
              )}
              {/* Round 3, the done moment: the next steps after a save, in one row. */}
              {onOpenCopy && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={copying} onClick={() => void makeCopy()}><CopyPlus size={14} aria-hidden /> Make a copy</button>}
              <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={onClose}>{backLabel ?? w("Back to books")}</button>
              <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => setJustCreated(null)}>Keep editing this one</button>
            </div>
          </div>
        );
      })()}
      {validationErrors.length > 0 && (
        <div role="alert" className="be-alert">
          <strong>Fix {validationErrors.length === 1 ? "this" : `these ${validationErrors.length} things`} before saving:</strong>
          <ul className="be-problems">
            {validationErrors.map((m) => (
              <li key={m.text}>
                <span>{w(m.text)}</span>
                {tabs.some((t) => t.id === m.tab) && (
                  <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => goTo(m.tab, m.field)}>
                    Go to {tabs.find((t) => t.id === m.tab)?.label} <ChevronRight size={13} aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <ConfirmDialog open={confirmSlug} appearance="light" tone="plain" title={w("Change this book's web address?")} confirmLabel="Change web address"
        message={w("When you save, people who use the old address (search results, emails, bookmarks) are sent to the new one automatically.")}
        onConfirm={() => { setConfirmSlug(false); setSlugUnlocked(true); }} onCancel={() => setConfirmSlug(false)} />
      <ConfirmDialog open={confirmDiscard} appearance="light" title="Discard unsaved changes?" confirmLabel="Discard changes"
        message="You have edits that haven't been saved. Closing now will lose them."
        onConfirm={() => { setConfirmDiscard(false); onClose(); }} onCancel={() => setConfirmDiscard(false)} />

      {review && <PhotoReviewCard review={review} onDone={() => setReview(null)} onGo={(field) => goTo(field === "retailPrice" ? "pricing" as BookTab : field === "stockLevel" ? "inventory" as BookTab : "details" as BookTab, field)} />}
      {pageTabs.length > 1 && (
        <div className="be-tabbar shrink-0">
          <Tabs variant="page" label={w("Book editor sections")} tabs={pageTabs} value={shownTab} onChange={setTab} />
        </div>
      )}
      {onDetails && (() => {
        const subTabCounts: Partial<Record<DetailsSubTab, number>> = {};
        for (const c of checklist) {
          if (!c.ok) {
            const st = subTabForBookTab(c.tab, "field" in c ? c.field : undefined);
            subTabCounts[st] = (subTabCounts[st] || 0) + 1;
          }
        }
        return (
          <div className="be-subtabs">
            <Tabs
              label={w("Book details sections")}
              value={detailsSubTab}
              onChange={setDetailsSubTab}
              tabs={DETAILS_SUBTABS.map((t) => ({
                id: t.id,
                label: t.label,
                count: t.id === "all" ? undefined : subTabCounts[t.id] || undefined,
              }))}
            />
          </div>
        );
      })()}

      <div className="be-body custom-scrollbar flex-1">
        <form className="be-main rp-fk-sections" noValidate onSubmit={(e) => { e.preventDefault(); handleSave(undefined, false, false); }}>
          <CardsAsSections.Provider value={true}>
          <PartsFold.Provider value={partsFold}>
          {onDetails && (
            <>
              <div role="tabpanel" id="bd-panel-basics" aria-labelledby="rp-tab-bd-basics" className="be-subpanel">
              {/* A new product chooses its type first; an existing one rarely changes it, so it moves to the end. */}
              {stillNew && <div className="be-sec" hidden={!showSubTab("basics")}><ProductTypeCard form={formData} onType={setType} onKind={setStandardKind} /></div>}
              {/* Round 3, change 2: photos, then name and story, then price — what a shopper sees first, together. */}
          {onDetails && (
          <div className="be-sec" data-be-section="media" hidden={!showSubTab("basics")}>
            <SectionCard title={w("Book images")} description={photosHint(bookKind)}
              actions={<>
                <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => fileInputRef.current?.click()} disabled={uploading || formData.photos.length >= MAX_BOOK_PHOTOS}><Upload size={14} aria-hidden /> Upload images</button>
                {/* On a phone or tablet one tap opens the camera itself; the photo goes in like any upload. */}
                <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm be-camera" onClick={() => cameraInputRef.current?.click()} disabled={uploading || formData.photos.length >= MAX_BOOK_PHOTOS}><Camera size={14} aria-hidden /> Take a photo</button>
                {photosToDescribe.length > 0 && aiOn && (
                  <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={describeAllPhotos} disabled={describingIds.size > 0 || uploading}>
                    {describeAll ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Sparkles size={14} aria-hidden />}{" "}
                    {describeAll ? `Described ${describeAll.done} of ${describeAll.total}…` : `Describe ${photosToDescribe.length} ${photosToDescribe.length === 1 ? "photo" : "photos"} with AI`}
                  </button>
                )}
                <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => videoInputRef.current?.click()} disabled={uploading || formData.photos.length >= MAX_BOOK_PHOTOS || formData.photos.filter(isVideoItem).length >= MAX_BOOK_VIDEOS}><Film size={14} aria-hidden /> Add video</button>
              </>}>
              <div className={`be-drop ${dragOver ? "is-over" : ""}`}
                onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragOver(true); } }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); uploadFiles(e.dataTransfer.files); }}>
                {choiceOption && formData.photos.length > 0 && (
                  <p className="rp-hint be-photo-choice-hint">Set what each photo shows. A shopper who picks {choiceOption.values[0]} sees its photos first; photos set to every {choiceOption.name.toLowerCase()} show for all.</p>
                )}
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <div className="be-photos">
                    <SortableContext items={formData.photos.map((p: any) => p.id)} strategy={rectSortingStrategy}>
                      {formData.photos.map((photo: any, i: number) => (
                        <SortablePhoto key={photo.id} photo={photo} index={i} onRemove={removePhoto}
                          onAlt={(id, alt) => setFormData((prev: any) => ({ ...prev, photos: prev.photos.map((p: any) => (p.id === id ? { ...p, altText: alt } : p)) }))}
                          onCrop={setCropId}
                          onDescribe={describeOne} describing={describingIds.has(photo.id)} aiLocked={describingIds.size > 0}
                          onMakeCover={(id) => setFormData((prev: any) => { const p = prev.photos.find((x: any) => x.id === id); return { ...prev, photos: [p, ...prev.photos.filter((x: any) => x.id !== id)] }; })}
                          choiceOption={choiceOption}
                          onChoice={(id, value) => setFormData((prev: any) => followPhotoAlts(prev, { ...prev, photos: prev.photos.map((p: any) => { if (p.id !== id) return p; const { choice: _old, ...rest } = p; return value ? { ...rest, choice: value } : rest; }) }))}
                          productTitle={formData.title}
                          onView={(id, view) => setFormData((prev: any) => ({ ...prev, photos: prev.photos.map((p: any) => (p.id === id ? { ...p, altText: startingAlt(prev.title, photoChoice(p), view) } : p)) }))} />
                      ))}
                    </SortableContext>
                    {formData.photos.length < MAX_BOOK_PHOTOS && (
                      <button type="button" className={`be-photo-add${formData.photos.length ? "" : " be-wide"}`} onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                        {uploading ? <Loader2 size={22} className="animate-spin" aria-hidden /> : <Upload size={22} aria-hidden />}
                        <span>{uploading ? (videoStatus || "Uploading…") : "Add or drop images or videos"}</span>
                      </button>
                    )}
                  </div>
                </DndContext>
              </div>
              {cropId && (() => {
                const i = (formData.photos || []).findIndex((p: any) => p.id === cropId);
                const photo = i >= 0 ? formData.photos[i] : null;
                return photo ? (
                  <PhotoCropDialog photo={photo} label={i === 0 ? "Cover" : `Image ${i + 1}`} design={liveDesign}
                    onClose={() => setCropId(null)}
                    onSave={({ framing, adjust }) => setFormData((prev: any) => ({
                      ...prev,
                      photos: prev.photos.map((p: any) => {
                        if (p.id !== cropId) return p;
                        const { framing: _old, adjust: _oldAdjust, ...rest } = p;
                        return { ...rest, ...(framing ? { framing } : {}), ...(adjust ? { adjust } : {}) };
                      }),
                    }))} />
                ) : null;
              })()}
              <input type="file" ref={fileInputRef} multiple onChange={(e) => uploadFiles(e.target.files)} accept="image/*" className="hidden" />
              <input type="file" ref={cameraInputRef} onChange={(e) => uploadFiles(e.target.files)} accept="image/*" capture="environment" aria-label="Take a photo" className="hidden" />
              <input type="file" ref={videoInputRef} multiple onChange={(e) => uploadVideos(Array.from(e.target.files || []))} accept={BOOK_VIDEO_ACCEPT} className="hidden" />
              {videoStatus && <p className="be-note" role="status">{videoStatus}</p>}
              {/* Round 3, change 2: an empty card is one wide drop tile; the other ways to add sit in one fold, so the price stays on the first screen. */}
              {formData.photos.length > 0 && <p className="be-note">{formData.photos.length} of {MAX_BOOK_PHOTOS} images and videos. Describe each photo in the box under it, so screen readers and search engines know what it shows.</p>}
              <details className="be-more-info" open={morePhotoWays} onToggle={(e) => setMorePhotoWays((e.currentTarget as HTMLDetailsElement).open)}>
                <summary>More ways to add: a web address, your library, videos</summary>
              <div className="be-url-row">
                <TextField label="Add image from URL" value={photoInput} onChange={(e) => setPhotoInput(e.target.value)} placeholder={bookKind ? "https://…/cover.jpg" : "https://…/photo.jpg"}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addPhoto(); } }} />
                <button type="button" onClick={addPhoto} className="rp-btn rp-btn-secondary"><Plus size={16} aria-hidden /> Add</button>
                <button type="button" onClick={() => setLibraryOpen(true)} className="rp-btn rp-btn-secondary" disabled={formData.photos.length >= MAX_BOOK_PHOTOS}>Choose from library</button>
              </div>
                <p className="be-note">Videos: up to {MAX_BOOK_VIDEOS} {w("per book")}, {formatMegabytes(MAX_BOOK_VIDEO_BYTES)} each, MP4 works everywhere (WebM and MOV in most browsers). {w("They play on the book page; shop cards show a still from the video.")} Short clips, under a minute, load fastest.</p>
              </details>
              {libraryOpen && <MediaLibraryDialog onClose={() => setLibraryOpen(false)} onChoose={(url, alt, sizes) => {
                setLibraryOpen(false);
                setFormData((prev: any) => prev.photos.length >= MAX_BOOK_PHOTOS ? prev : ({ ...prev, photos: [...prev.photos, { url, ...sizes, id: Math.random().toString(36).substr(2, 9), altText: alt || startingAlt(prev.title) }] }));
              }} />}
            </SectionCard>
          </div>
          )}
              {wallOn && !giftCard && !isDigital && <div className="be-sec" data-be-section="wall" hidden={!showSubTab(hangs ? "basics" : "more")}><Part id="wall" title="See it on your wall" summary={parts.wall} needed={hangs}>
                <Suspense fallback={null}><WallSetting form={formData} onChange={(v) => set("wallView", v)} /></Suspense></Part></div>}
              <div className="be-sec" data-be-section="details" hidden={!showSubTab("basics")}>
              <SectionCard title={bookKind ? "Book details" : "Product details"} description="The essentials shoppers see first.">
                <div className="be-grid">
                  <div className="be-span-2"><TextField label={bookKind ? "Book title" : "Product title"} name="title" value={formData.title} onChange={handleChange} placeholder={bookKind ? "e.g. Find Still Catches Me Shifted" : typeOfProduct(formData) ? "What shoppers will call it" : "e.g. Logo tee"} required /></div>
                  {bookKind ? <>
                  <SelectField label="Author (linked profile)" name="authorId" value={formData.authorId || ""} onChange={handleChange} hint="Optional. Links this book to an author page.">
                    <option value="">None</option>
                    {authors.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </SelectField>
                  <TextField label="Author / contributors (display)" name="subtitle" value={formData.subtitle} onChange={handleChange} placeholder="e.g. Zoe Moss, Lucia Bellemare" />
                  </> : <div className="be-span-2"><TextField label="Brand or maker" name="subtitle" value={formData.subtitle} onChange={handleChange} placeholder="e.g. your label's name" hint="Shown under the title, and as the Brand row in the product's details." /></div>}
                </div>
              </SectionCard>
              </div>
          {onDetails && giftCard && (
          <div className="be-sec" data-be-section="pricing" hidden={!showSubTab("pricing")}>
            <SectionCard title="Price" description="A gift card's prices are its amounts. Set them on the Amounts tab — each one is both what the shopper pays and what the card is worth. Gift cards are never taxed, discounted or put on sale.">
              <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => goTo("editions")}>Go to Amounts</button>
            </SectionCard>
          </div>
          )}
          {onDetails && !giftCard && (
          <div className="be-sec" data-be-section="pricing" hidden={!showSubTab("pricing")}>
            <>
              <SectionCard title="Price" description={`What shoppers pay, in ${SHOP_CURRENCY}. Checkout turns it into other currencies by itself.`}>
                {/* Round 3, change 3: one price box; cost, wholesale and the reference USD/EUR prices fold under Other prices. */}
                <div className="be-grid">
                  {money(sellAmount ? `Price for each ${stepText(sellAmount)} (${SHOP_CURRENCY})` : `Price (${SHOP_CURRENCY})`, "retailPrice", MONEY_SIGN)}
                </div>
                <details className="be-other-prices" open={otherPricesOpen} onToggle={(e) => setOtherPricesOpen((e.currentTarget as HTMLDetailsElement).open)}>
                  <summary><span className="be-other-title">Other prices</span><span className="be-other-sum">{otherPricesSummary}</span></summary>
                  <div className="be-grid be-grid-3">
                    {money(`Cost (${SHOP_CURRENCY})`, "costPrice", MONEY_SIGN, { hint: "What each one costs you to make or buy." })}
                    {money(`Wholesale (${SHOP_CURRENCY})`, "wholesalePrice", MONEY_SIGN, { hint: "What a shop that resells it pays you. Used on the line sheet; shoppers never see it. Leave at 0 to leave it off." })}
                  </div>
                  <div className="be-toggles"><Toggle label={US_SHOP ? "Edit reference EUR prices" : "Edit reference USD & EUR prices"} checked={overrides} onChange={(v) => set("manualCurrencyOverrides", v)} /></div>
                  {overrides && (
                    <div className="be-grid be-grid-3">
                      {!US_SHOP && money("Price (USD)", "usdPrice", "$")}
                      {money("Price (EUR)", "eurPrice", "€")}
                      <span aria-hidden />
                      {!US_SHOP && money("Cost (USD)", "usdCostPrice", "$")}
                      {money("Cost (EUR)", "eurCostPrice", "€")}
                    </div>
                  )}
                </details>
                <div className="be-stats">
                  <div><span>Profit each</span><strong>{MONEY_SIGN}{fmt(activePrice - num(formData.costPrice))}</strong></div>
                  <div><span>Margin</span><strong>{activePrice > 0 ? `${marginPct.toFixed(0)}%` : "—"}</strong></div>
                  <div><span>Charge tax</span><Toggle label="Charge sales tax" checked={!!formData.chargeTax} onChange={(v) => set("chargeTax", v)} /></div>
                </div>
                {formData.chargeTax && !isGiftCardProduct(formData) && <TaxGroupField form={formData} set={set} />}
                {activePrice > 0 && num(formData.costPrice) > activePrice && <p className="be-warn" role="status">Cost is higher than the selling price — you'd lose money on each copy.</p>}
                {(pickedType?.traits.personalised || formData.addOns?.some((a: any) => a?.personal)) && !isBoxSet(formData) && (
                  <div className="mt-4"><PersonalTextFields form={formData} type={pickedType} set={set} /></div>
                )}
                {(sellAmount || pickedType?.traits.soldBy === "metre" || pickedType?.traits.soldBy === "gram") && !isBoxSet(formData) && (
                  <div className="mt-4"><SoldByAmountFields form={formData} soldBy={pickedType?.traits.soldBy} set={set} /></div>
                )}
                {!isGiftCardProduct(formData) && !isBoxSet(formData) && !(formData.variants || []).length && !sellAmount && (
                  <div className="mt-4">
                    <Toggle label={w("Buyers pay what they want (Beta)")} checked={formData.payWhatYouWant === true} onChange={(v) => set("payWhatYouWant", v)} />
                    {formData.payWhatYouWant === true && <p className="rp-hint mt-2">{w("The price above is the lowest amount a buyer can pay. Set it to 0 to give it away and let buyers pay if they like.")}</p>}
                  </div>
                )}
              </SectionCard>
              <Part id="sale" title={"Sale pricing"} summary={parts.sale}><SectionCard title="Sale pricing" description="The old price shows crossed out beside the new one, now or between the dates you choose.">
                <Toggle label={w("This book is on sale")} checked={!!formData.isOnSale} onChange={(v) => set("isOnSale", v)} />
                {formData.isOnSale && (
                  <>
                    <div className="be-grid be-grid-3 mt-4">
                      {money(`Sale (${SHOP_CURRENCY})`, "salePrice", MONEY_SIGN)}
                      {!US_SHOP && money("Sale (USD)", "usdSalePrice", "$", { disabled: !overrides })}
                      {money("Sale (EUR)", "eurSalePrice", "€", { disabled: !overrides })}
                    </div>
                    <div className="be-inline-actions">
                      {[10, 20, 30, 50].map((p) => (
                        <button key={p} type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => set("salePrice", Number((num(formData.retailPrice) * (1 - p / 100)).toFixed(2)))}>{p}% off</button>
                      ))}
                      {salePct > 0 && <StatusBadge tone="success">{salePct}% off</StatusBadge>}
                    </div>
                    {num(formData.salePrice) >= num(formData.retailPrice) && <p className="be-warn" role="status">The sale price isn't lower than the regular price.</p>}
                    <SaleWindowFields form={formData} set={set} />
                  </>
                )}
              </SectionCard></Part>
              {canRepeat && repeatsOn && <Part id="repeat" title="Repeat deliveries" summary={parts.repeat}><SectionCard title="Repeat deliveries" description="Sent again by itself, paid with the same card.">
                <Suspense fallback={null}><RepeatOfferEditor form={formData} price={activePrice} photo={productPhoto(formData)} onChange={(v) => set("repeat", v)} /></Suspense>
              </SectionCard></Part>}
              {book?.id && <div className="pd-host"><Suspense fallback={null}><PriceDropOffer bookId={book.id} live={initialData} form={formData} busy={loading}
                onSave={(was) => { tellFrom.current = was; void handleSave(undefined, false, false); }} /></Suspense></div>}
            </>
          </div>
          )}
          {/* Product types plan, change 5: sizes and choices sit on a new product's short page when its type has them; sizes and colours plan step 11: right after the price. */}
          {onDetails && !giftCard && (
          <div className="be-sec" data-be-section="options" hidden={!showSubTab("pricing")} data-essential={typeOfProduct(formData)?.sizes.length || typeOfProduct(formData)?.choices.length ? "" : undefined}><Part id="options" title={"Options"} summary={parts.options} essential={parts.optionsEssential}>
          <ShopWordsContext.Provider value={w}>
            <ProductOptionsEditor form={formData} onApply={applyOptions} onClear={clearOptions}>
              <ChoiceDots form={formData} onChange={(swatches) => setFormData((prev: any) => ({ ...prev, swatches }))} />
            </ProductOptionsEditor>
          </ShopWordsContext.Provider>
          </Part></div>
          )}
          {onDetails && (
          <div className="be-sec" data-be-section="editions" hidden={!showSubTab("pricing")}><Part id="editions" title={giftCard ? "Gift card amounts" : w("Editions")} summary={parts.editions} essential={giftCard || optionsOn} needed={bookKind}>
          <ShopWordsContext.Provider value={w}>
          {!giftCard && optionsOn && (
            <VariantGrid form={formData} lowLine={lowAt} onChange={updateVariant} onReplace={replaceVariants}
              stockLocked={(id) => stockLocked(id)} stockLockHint={(id) => stockLockHint(id)} />
          )}
          {!giftCard && optionsOn && !showEachVariant ? (
            <div className="be-inline-actions">
              <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" aria-expanded={false} onClick={() => setShowEachVariant(true)}>{w("Weight, shelf and photo for each edition")}</button>
            </div>
          ) : (
            <SectionCard title={giftCard ? "Gift card amounts" : optionsOn ? w("Each edition in full") : w("Editions & pricing")}
              description={giftCard ? `Each edition is an amount, e.g. ${MONEY_SIGN}25. Shoppers pick one; the card is worth what they pay. Every amount must be more than $0.` : w("For a book sold in more than one version. Each edition has its own price and stock, in place of the ones on this page.")}
              actions={optionsOn && !giftCard ? <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" aria-expanded onClick={() => setShowEachVariant(false)}>Hide</button> : <button type="button" onClick={giftCard ? () => set("variants", [...(formData.variants || []), { ...giftAmount(0), name: "", price: "" }]) : addVariant} className="rp-btn rp-btn-primary rp-btn-sm"><Plus size={14} aria-hidden /> {giftCard ? "Add amount" : w("Add edition")}</button>}>
              {giftCard && (
                <div className="be-inline-actions" role="group" aria-label="Quick add amounts">
                  <span className="be-label-xs">Quick add:</span>
                  {[10, 25, 50, 100].map((n) => (
                    <button key={n} type="button" className="rp-btn rp-btn-secondary rp-btn-sm"
                      disabled={(formData.variants || []).some((v: any) => num(v.price) === n)}
                      onClick={() => set("variants", [...(formData.variants || []), giftAmount(n)])}><Plus size={13} aria-hidden /> {MONEY_SIGN}{n}</button>
                  ))}
                </div>
              )}
              {!hasVariants && <p className="be-note">{giftCard ? "No amounts yet. Add at least one." : w("No editions. It sells at one price, with the stock below.")}</p>}
              <div className="be-variants">
                {(formData.variants || []).map((v: Variant, i: number) => (
                  <fieldset key={v.id} className="be-variant">
                    <legend>{giftCard ? "Amount" : w("Edition")} {i + 1}{v.name ? ` — ${v.name}` : ""}</legend>
                    <div className="be-variant-tools">
                      {!giftCard && stockBadge(num((v as any).stockLevel ?? v.stock))}
                      {!optionsOn && <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => duplicateVariant(v.id)}><Copy size={13} aria-hidden /> Duplicate</button>}
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => void removeVariant(v.id)} aria-label={`Remove ${giftCard ? "amount" : "edition"} ${v.name || i + 1}`}><Trash2 size={13} aria-hidden /> Remove</button>
                    </div>
                    {giftCard ? (
                    <div className="be-grid be-grid-3">
                      <TextField label="Amount name" placeholder={`e.g. ${MONEY_SIGN}25`} value={v.name} onChange={(e) => updateVariant(v.id, "name", e.target.value)} hint="What shoppers see in the amount picker." />
                      <TextField label={`Amount (${MONEY_SIGN})`} type="number" min={1} step="0.01" value={v.price} onChange={(e) => updateVariant(v.id, "price", e.target.value === "" ? "" : Number(e.target.value))} />
                      <TextField label="Item code" value={v.sku || ""} onChange={(e) => updateVariant(v.id, "sku", e.target.value)} />
                    </div>
                    ) : (
                    <div className="be-grid be-grid-4">
                      <div className="be-span-2"><TextField label={w("Edition name")} placeholder="e.g. Signed Collector's Copy" value={v.name} onChange={(e) => updateVariant(v.id, "name", e.target.value)}
                        readOnly={optionsOn} hint={optionsOn ? "Made from the options above." : undefined} /></div>
                      <TextField label="Item code" value={v.sku || ""} onChange={(e) => updateVariant(v.id, "sku", e.target.value)} />
                      <WeightField label="Weight" value={v.weight || ""} onChange={(w) => updateVariant(v.id, "weight", w)} />
                      <TextField label={`Price (${SHOP_CURRENCY})`} type="number" min={0} step="0.01" value={v.price} onChange={(e) => updateVariant(v.id, "price", e.target.value === "" ? "" : Number(e.target.value))} />
                      {!US_SHOP && <TextField label="Price (USD)" type="number" min={0} step="0.01" disabled={!overrides} value={(v as any).usdPrice ?? 0} onChange={(e) => updateVariant(v.id, "usdPrice", Number(e.target.value))} />}
                      <TextField label="Price (EUR)" type="number" min={0} step="0.01" disabled={!overrides} value={(v as any).eurPrice ?? 0} onChange={(e) => updateVariant(v.id, "eurPrice", Number(e.target.value))} />
                      <TextField label="Stock" type="number" min={0} value={(v as any).stockLevel ?? v.stock ?? 0} onChange={(e) => updateVariant(v.id, "stock", Number(e.target.value))}
                        disabled={stockLocked(v.id)} hint={stockLockHint(v.id)} />
                      <TextField label="Shelf location" placeholder="e.g. B2" value={(v as any).shelfLocation || ""} onChange={(e) => updateVariant(v.id, "shelfLocation", e.target.value)} hint={w("Packing checklist; blank = the book's.")} />
                      <TextField label="Limit per order" type="number" min={1} step={1} placeholder="No limit" value={(v as any).maxPerOrder ?? ""}
                        onChange={(e) => updateVariant(v.id, "maxPerOrder", e.target.value === "" ? "" : Math.max(1, Math.floor(Number(e.target.value)) || 1))}
                        hint="Most of this one in one order." />
                      <div style={{ gridColumn: "1 / -1" }}>
                        <Toggle label="Digital edition (buyers download a file)" checked={(v as any).digital === true} onChange={(on) => updateVariant(v.id, "digital", on)} />
                        {(v as any).digital === true && (
                          <DigitalFilesEditor holder={v} label={`Download files for ${v.name || "this edition"}`} notify={digitalNotify}
                            emptyNote={w("No files yet: buyers of this edition get the book's main digital files, if it has any.")}
                            onChange={(files) => setFormData((prev: any) => ({ ...prev, variants: (prev.variants || []).map((x: any) => x.id === v.id ? { ...x, ...filesPatch(files), ...(files.length ? {} : { digitalFilePath: "" }) } : x) }))} />
                        )}
                      </div>
                    </div>
                    )}
                    <div className="be-variant-img">
                      {v.photoUrl && <img src={v.photoUrl} alt="" />}
                      <SelectField label={w("Edition image")} value={v.photoUrl || ""} onChange={(e) => updateVariant(v.id, "photoUrl", e.target.value)}>
                        <option value="">— Use the main image —</option>
                        {(formData.photos || []).map((p: any, idx: number) => isVideoItem(p) ? null : <option key={p.id || idx} value={p.url}>Image {idx + 1}{p.altText ? ` (${p.altText})` : ""}</option>)}
                      </SelectField>
                    </div>
                  </fieldset>
                ))}
              </div>
            </SectionCard>
          )}
          </ShopWordsContext.Provider>
          </Part></div>
          )}
          {/* Round 3, change 2: stock sits right under the price, the fourth essential. */}
          {onDetails && (
          <div className="be-sec" data-be-section="stock-level" hidden={!showSubTab("pricing")}>
            {giftCard ? (
                <SectionCard title="Inventory" description="Gift cards have no stock limit. Each one bought creates a new code that is emailed straight away, so there is nothing to ship or count." >
                  <p className="be-note">Inventory tracking is off for gift cards.</p>
                </SectionCard>
              ) : boxSetOn ? (
                <SectionCard title="Inventory" description={w("A box set has no stock of its own. Each set sold takes copies from the books inside it (Box set tab), so it sells out when any of them does.")}>
                  <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => goTo("boxset")}>Go to Box set</button>
                </SectionCard>
              ) : (
              <SectionCard title="Stock" description={w(hasVariants ? "Stock is totalled from your editions." : "How many copies you have.")}>
                <div className="be-toggles">
                  <Toggle label="Track stock (one less with each sale)" checked={!!formData.trackInventory} onChange={(v) => set("trackInventory", v)} />
                  {formData.trackInventory && <Toggle label="Allow backorders when out of stock" checked={!!formData.allowBackorder} onChange={(v) => set("allowBackorder", v)} />}
                </div>
                <div className="be-grid be-grid-3">
                  <TextField label={sellAmount ? `Stock, in ${stepText(sellAmount)} steps${hasVariants ? " (from editions)" : ""}` : `Stock level${hasVariants ? " (from editions)" : ""}`} type="number" name="stockLevel" value={formData.stockLevel} onChange={handleChange}
                    disabled={hasVariants || stockLocked(null)}
                    hint={!hasVariants ? (stockLockHint(null) || (sellAmount ? `That's ${stockText(formData, num(formData.stockLevel))} in stock.` : undefined)) : undefined} />
                  <div className="be-stock-status">{formData.trackInventory && !!book && stockBadge(num(formData.stockLevel))}</div>
                  <TextField label="Shelf location" name="shelfLocation" value={formData.shelfLocation || ""} onChange={handleChange} placeholder="e.g. B2 or Box 4" hint={w(hasVariants ? "Shown on the packing checklist for editions without their own shelf location." : "Shown next to this book on the packing checklist.")} />
                  <TextField label="Limit per order" type="number" min={1} step={1} placeholder="No limit" value={formData.maxPerOrder ?? ""}
                    onChange={(e) => set("maxPerOrder", e.target.value === "" ? "" : Math.max(1, Math.floor(Number(e.target.value)) || 1))}
                    hint={hasVariants ? "Most a shopper can buy in one order, all sizes together. Leave it empty for no limit." : "Most a shopper can buy in one order. Leave it empty for no limit."} />
                  {formData.trackInventory && (
                    <TextField label="Running low at" type="number" min={0} step={1} placeholder={`Shop's: ${lowLine}`} value={formData.lowStockAt ?? ""}
                      onChange={(e) => set("lowStockAt", e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value)) || 0))}
                      hint={hasVariants ? `Each size or colour at this many or fewer shows as running low. Empty uses your shop's ${lowLine}.` : `At this many or fewer it shows as running low. Empty uses your shop's ${lowLine}.`} />
                  )}
                </div>
                {lowStock && <p className="be-warn" role="status">{num(formData.stockLevel) <= 0 ? (formData.allowBackorder ? "Out of stock. Orders are still taken as backorders." : "Out of stock. Shoppers can't buy it until you add stock or turn on backorders.") : "Low stock. Make or order more, or turn on backorders."}</p>}
              </SectionCard>
              )}
          </div>
          )}
              {/* Round 3, change 2: the description comes after the price, so the four essentials sit on the first screen. */}
              <div className="be-sec" data-be-section="description" hidden={!showSubTab("basics")}><SectionCard title="Description" description={w("What shoppers read on the book page. A few short paragraphs work best.")}>
                  <div>
                    {/* Round 3, change 6: the card's title, then its tools, then the box, so the tools read as this box's. */}
                    <div className="be-desc-toolbar" role="toolbar" aria-label="Description formatting">
                      {DESC_TOOLS.map(({ action, label, Icon }) => (
                        <button key={action} type="button" className="rp-btn rp-btn-ghost rp-btn-sm" title={label} aria-label={label}
                          onMouseDown={(e) => e.preventDefault()} onClick={() => formatDescription(action)}><Icon size={14} aria-hidden /></button>
                      ))}
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" title="Add link" onMouseDown={(e) => e.preventDefault()} onClick={() => openDescLink("description")}><Link2 size={14} aria-hidden /> Add link</button>
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" aria-pressed={descPreview} onClick={() => setDescPreview((v) => !v)}><Eye size={14} aria-hidden /> {descPreview ? "Hide preview" : "Preview"}</button>
                      {aiOn && <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" disabled={descAiBusy} onClick={() => void writeDescriptionWithAi()}
                        title={`Draft this description with AI (${aiWriterPlace()})`}>
                        {descAiBusy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Sparkles size={14} aria-hidden />} {descAiBusy ? "Writing…" : (formData.description || "").trim() ? "Improve with AI" : "Write with AI"}
                      </button>}
                      {descBeforeAi !== null && (
                        <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => { set("description", descBeforeAi); setDescBeforeAi(null); }}>
                          <Undo2 size={14} aria-hidden /> Undo AI draft
                        </button>
                      )}
                    </div>
                    <div ref={descWrap}>
                      <TextArea label="Description" hideLabel name="description" value={formData.description} onChange={handleChange} rows={9}
                        onSelect={(e) => { const t = e.currentTarget; descSelection.current = { start: t.selectionStart, end: t.selectionEnd }; }}
                        placeholder={descriptionHint(pickedType, bookKind)}
                        hint={`${(formData.description || "").trim().split(/\s+/).filter(Boolean).length} words. Select some, then use the buttons above. Its font, size and colour are set in the designer.`} />
                    </div>
                    {descPreview && (
                      <div className="be-desc-preview" aria-label="Description preview">
                        <p className="rp-hint">Preview — the shop uses its own fonts and colours.</p>
                        <div className="fm-pdp-desc-text" style={{ whiteSpace: "pre-line" }}>{formData.description ? <DescriptionText text={formData.description} /> : <span className="rp-hint">Nothing written yet.</span>}</div>
                      </div>
                    )}
                    <DescriptionLinkDialog open={!!descLink} initialText={descLink?.text || ""} onClose={() => setDescLink(null)} onInsert={insertDescLink} />
                  </div>
              </SectionCard></div>
              {/* Round 3, change 5: About the maker is its own folded row, no longer open under every description. */}
              <div className="be-sec" data-be-section="about" hidden={!showSubTab("basics")}><Part id="about" title="About the maker" summary={parts.about}>
              <SectionCard title="About the maker" description={w("A few lines about who made it, shown on its own tab of the book page.")}>
                    <p className="be-field-label" aria-hidden>About the maker</p>
                    <div className="be-desc-toolbar" role="toolbar" aria-label="About the maker formatting">
                      {DESC_TOOLS.map(({ action, label, Icon }) => (
                        <button key={action} type="button" className="rp-btn rp-btn-ghost rp-btn-sm" title={label} aria-label={`${label} (About the maker)`}
                          onMouseDown={(e) => e.preventDefault()} onClick={() => formatDescription(action, "artistBio")}><Icon size={14} aria-hidden /></button>
                      ))}
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" title="Add link" onMouseDown={(e) => e.preventDefault()} onClick={() => openDescLink("artistBio")}><Link2 size={14} aria-hidden /> Add link</button>
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" aria-pressed={bioPreview} onClick={() => setBioPreview((v) => !v)}><Eye size={14} aria-hidden /> {bioPreview ? "Hide preview" : "Preview"}</button>
                    </div>
                    <div ref={bioWrap}>
                      <TextArea label="About the maker" hideLabel name="artistBio" value={formData.artistBio || ""} onChange={handleChange} rows={5}
                        onSelect={(e) => { const t = e.currentTarget; bioSelection.current = { start: t.selectionStart, end: t.selectionEnd }; }}
                        placeholder={bookKind ? "Who made this book: a short bio of the artist or artists." : "Who made it: a few lines about the maker or makers."}
                        hint={w("Optional. Fill it in and the book page gets its own tab (Artist bio, unless you renamed it in the designer). Leave it empty for no tab.")} />
                    </div>
                    {bioPreview && (
                      <div className="be-desc-preview" aria-label="About the maker preview">
                        <p className="rp-hint">Preview — the shop uses its own fonts and colours.</p>
                        <div className="fm-pdp-desc-text" style={{ whiteSpace: "pre-line" }}>{formData.artistBio ? <DescriptionText text={formData.artistBio} /> : <span className="rp-hint">Nothing written yet.</span>}</div>
                      </div>
                    )}
              </SectionCard></Part></div>
              {!bookKind && !giftCard && typeOfProduct(formData) && (
                <div className="be-sec" hidden={!showSubTab("basics")}><TypeFactsCard form={formData} type={typeOfProduct(formData)!} check={review?.check.map((c) => c.field)} onPatch={(patch) => setFormData((prev: any) => ({ ...prev, ...patch }))} /></div>
              )}
              {!bookKind && !giftCard && (
                <div className="be-sec" hidden={!showSubTab("basics")}><KindDetailsCard form={formData} onDetails={(kindDetails) => setFormData((prev: any) => ({ ...prev, kindDetails }))} onFacets={(kindFacets) => setFormData((prev: any) => ({ ...prev, kindFacets }))} /></div>
              )}
              {!stillNew && <div className="be-sec" hidden={!showSubTab("basics")}><ProductTypeCard form={formData} onType={setType} onKind={setStandardKind} /></div>}
              </div>
              <div role="tabpanel" id="bd-panel-publishing" aria-labelledby="rp-tab-bd-publishing" className="be-subpanel" hidden={!showSubTab("shipping")}>
              <Part id="publishing" title={bookKind ? "Publishing details" : "Codes and measurements"} summary={parts.publishing}><SectionCard title={bookKind ? "Publishing details" : "Codes and measurements"} description={bookKind ? "Bibliographic data used on the product page and in search." : "Codes and facts used on the product page, for shipping and in search. Empty boxes don't show to shoppers."}>
                <div className="be-grid be-grid-3">
                  {bookKind && <div>
                    <TextField label="ISBN" name="isbn" value={formData.isbn} onChange={handleChange} placeholder="978-0-…" error={isbnWarn} />
                    <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" disabled={!String(formData.isbn || "").trim() || isbnBusy} onClick={() => void fillFromIsbn()}
                      title="Looks the ISBN up on Open Library (then Google Books) and fills only empty fields">
                      {isbnBusy ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <RefreshCw size={13} aria-hidden />} Fill from ISBN
                    </button>
                    <ScanBarcodeButton label="Scan the ISBN" onCode={code => { setFormData((prev: any) => ({ ...prev, isbn: code })); void fillFromIsbn(code); }} />
                  </div>}
                  <TextField label="Item code" name="sku" value={formData.sku} onChange={handleChange} placeholder="e.g. MUG-BLUE-01" />
                  <div>
                    <TextField label="Barcode / UPC" name="barcode" value={formData.barcode || ""} onChange={handleChange} placeholder="0-00000-00000-0" />
                    <ScanBarcodeButton label="Scan the barcode" onCode={code => setFormData((prev: any) => ({ ...prev, barcode: code }))} />
                  </div>
                  {bookKind ? <>
                  <SelectField label="Format" name="format" value={formData.format} onChange={handleChange}>
                    {["Paperback", "Hardcover", "Special Edition", "Box Set", "Zine", "E-book (PDF)", "E-book (EPUB)", "Audiobook"].map((f) => <option key={f}>{f}</option>)}
                  </SelectField>
                  <TextField label="Publisher" name="publisher" value={formData.publisher || ""} onChange={handleChange} placeholder="Publisher name" />
                  <TextField label="Edition" name="edition" value={formData.edition || ""} onChange={handleChange} placeholder="First Edition" />
                  <TextField label="Publication date" type="date" name="publishDate" value={formData.publishDate || ""} onChange={handleChange} />
                  <TextField label="Page count" type="number" min={0} name="pageCount" value={formData.pageCount ?? 0} onChange={handleChange} />
                  <TextField label="Language" name="language" value={formData.language || ""} onChange={handleChange} placeholder="English" />
                  </> : <>
                  {/* Material and care move to the type's facts when it asks for them (product types plan, change 7). */}
                  {!typeFactKeys.has("material") && <TextField label={kindHint(productKind(formData)).materialLabel} name="material" value={formData.material || ""} onChange={handleChange} placeholder={kindHint(productKind(formData)).materialExample} />}
                  {!typeFactKeys.has("care") && <div>
                    <TextField label="Care" name="care" value={formData.care || ""} onChange={handleChange} placeholder={kindHint(productKind(formData)).careExample} />
                    {!String(formData.care || "").trim() && kindHint(productKind(formData)).careStarters.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "6px 0 10px" }}>
                        {kindHint(productKind(formData)).careStarters.map((s, i) => (
                          <SecondaryButton key={i} size="sm" onClick={() => setFormData((prev: any) => ({ ...prev, care: s }))}>
                            Use: {s.length > 34 ? s.slice(0, 33).trimEnd() + "…" : s}
                          </SecondaryButton>
                        ))}
                      </div>
                    )}
                  </div>}
                  {["clothing", "shoes"].includes(productKind(formData)) && <>
                    <SelectField label="Google Shopping: for" name="googleGender" value={formData.googleGender || ""} onChange={handleChange} hint="Google asks clothing and shoes who they are for. Empty means unisex.">
                      <option value="">Unisex (default)</option>
                      <option value="female">Women</option>
                      <option value="male">Men</option>
                    </SelectField>
                    <SelectField label="Google Shopping: age group" name="googleAgeGroup" value={formData.googleAgeGroup || ""} onChange={handleChange} hint="Empty means adult.">
                      <option value="">Adult (default)</option>
                      <option value="kids">Kids</option>
                      <option value="toddler">Toddler</option>
                      <option value="infant">Infant</option>
                      <option value="newborn">Newborn</option>
                    </SelectField>
                  </>}
                  <div className="be-size-guide">
                    <TextArea label="Size guide" name="sizeChart" value={formData.sizeChart || ""} onChange={handleChange} rows={5}
                      placeholder={"e.g.\nS: chest 36 in, length 27 in\nM: chest 40 in, length 28 in"}
                      hint="Optional. Fill it in (or choose a picture below) and the product page gets a Size guide tab." />
                    {!String(formData.sizeChart || "").trim() && sizeGuideStarter(productKind(formData)) && (
                      <SecondaryButton size="sm" style={{ margin: "6px 0 10px" }}
                        onClick={() => setFormData((prev: any) => ({ ...prev, sizeChart: sizeGuideStarter(productKind(prev)) }))}>
                        Start from a typical size guide
                      </SecondaryButton>
                    )}
                    <SelectField label="Size guide picture" name="sizeChartPhoto" value={formData.sizeChartPhoto || ""} onChange={handleChange}>
                      <option value="">None</option>
                      {(formData.photos || []).map((p: any, idx: number) => isVideoItem(p) ? null : <option key={p.id || idx} value={p.url}>Image {idx + 1}{p.altText ? ` (${p.altText})` : ""}</option>)}
                    </SelectField>
                  </div>
                  </>}
                  {!giftCard && <TextField label="Dimensions" name="dimensions" value={formData.dimensions || ""} onChange={handleChange} placeholder={US_SHOP ? "6 × 9 in" : "15 × 23 cm"} />}
                  {!giftCard && <WeightField label="Weight" value={formData.weight || ""} onChange={(w) => set("weight", w)} hint={boxSetOn ? w("For shipping prices. Leave it empty to add up the books inside.") : undefined} />}
                </div>
                {isbnResult && (
                  <div role="status" className="be-note">
                    {isbnResult.text}
                    {isbnResult.cover && <> Suggested cover (not added): <a href={isbnResult.cover} target="_blank" rel="noopener noreferrer">view</a>{" "}
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => { setPhotoInput(isbnResult.cover!); setMorePhotoWays(true); goTo("media"); }}>Put in “Add image from URL”</button>
                      {" "}Only use it if you have the right to.</>}
                  </div>
                )}
              </SectionCard></Part>
              </div>
              {!giftCard && !isDigital && (
                <div role="tabpanel" id="bd-panel-customs" aria-labelledby="rp-tab-bd-customs" className="be-subpanel" hidden={!showSubTab("shipping")}>
                <Part id="customs" title={"International parcels (customs)"} summary={parts.customs} needed={parts.parcel}><SectionCard title="International parcels (customs)" foldKey="book-editor-customs"
                  description="Only used on customs forms for parcels leaving the country. Blank boxes use the defaults shown.">
                  <div className="be-grid">
                    <TextField label="Customs description" name="customsDescription" value={formData.customsDescription || ""} onChange={handleChange} placeholder={customsDefaults.description} hint={`Printed on labels going abroad. Empty prints “${customsDefaults.description}”.`} />
                    <TextField label="Tariff (HS) code" name="hsTariffNumber" value={formData.hsTariffNumber || ""} onChange={handleChange} placeholder={customsDefaults.hsCode}
                      error={formData.hsTariffNumber && !validHsCode(formData.hsTariffNumber) ? "Use 4 to 10 digits, like 4901.99." : undefined}
                      hint={customsDefaults.hsCode ? `The code customs uses for this kind of thing. Empty uses ${customsDefaults.hsCode} (${customsDefaults.description.toLowerCase()}); check it matches what you ship.` : "The code customs uses for this kind of thing. Empty leaves it off the form."} />
                    <CountrySelect label="Country of origin" value={formData.customsOriginCountry || ""} onChange={(code) => set("customsOriginCountry", code)} empty="Where you ship from"
                      hint={isBookKind(productKind(formData)) ? "Where the book was printed." : "Where it was made."} />
                  </div>
                </SectionCard></Part>
                </div>
              )}
              <div role="tabpanel" id="bd-panel-rows" aria-labelledby="rp-tab-bd-rows" className="be-subpanel" hidden={!showSubTab("more")}>
              <Part id="rows" title={w("Rows on the book page's Details tab")} summary={parts.rows}><SectionCard title={w("Rows on the book page's Details tab")} foldKey="book-editor-detail-rows"
                description={`${w("Every row of the book page's Details tab, in order.")} Change a name or its words, hide a row, move it, or add your own. An empty box uses what you filled in under ${detailsPart}.`}>
                <div>
                  {(() => {
                    const rows = editorDetailRows(formData);
                    const facts = productFacts(formData);
                    const put = (next: DetailRow[]) => setFormData((prev: any) => ({ ...prev, detailRows: next, extraDetails: [] }));
                    return (
                      <>
                        {rows.map((row, i) => {
                          const fact = facts.find((f) => f.key === row.key);
                          const builtin = fact ?? BUILTIN_DETAILS.find((b) => b.key === row.key);
                          const fieldValue = fact ? fact.value : builtin ? builtinDetailValue(formData, row.key) : "";
                          const name = builtin ? builtin.name : `Row ${i + 1}`;
                          return (
                            <div key={row.key} className="be-detail-row" data-hidden={row.hidden || undefined}>
                              <TextField label={`${name}: name`} value={row.label || ""} maxLength={60}
                                placeholder={builtin ? name : "Paper"}
                                onChange={(e) => put(rows.map((r, j) => (j === i ? { ...r, label: e.target.value } : r)))} />
                              <TextArea label={`${name}: words`} value={row.value || ""} rows={2} maxLength={500}
                                placeholder={builtin ? (fieldValue || "Not filled in") : "Mohawk Digital 80lb"}
                                hint={builtin && !row.value ? (fieldValue ? `From ${fact ? "this product's details" : detailsPart}. Type to change it.` : "Empty rows don't show.") : undefined}
                                onChange={(e) => put(rows.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)))} />
                              <div className="be-detail-row-tools">
                                <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" disabled={i === 0} aria-label={`Move ${name} up`}
                                  onClick={() => { const n = [...rows]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; put(n); }}>↑</button>
                                <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" disabled={i === rows.length - 1} aria-label={`Move ${name} down`}
                                  onClick={() => { const n = [...rows]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; put(n); }}>↓</button>
                                <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" aria-pressed={!!row.hidden}
                                  onClick={() => put(rows.map((r, j) => (j === i ? { ...r, hidden: !r.hidden } : r)))}>{row.hidden ? "Show" : "Hide"}</button>
                                {!builtin && <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => put(rows.filter((_, j) => j !== i))}>Remove</button>}
                              </div>
                            </div>
                          );
                        })}
                        {rows.length < 40 && (
                          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm"
                            onClick={() => put([...rows, { key: `custom:${Date.now().toString(36)}`, label: "", value: "", hidden: false }])}>+ Add a detail row</button>
                        )}
                      </>
                    );
                  })()}
                </div>
              </SectionCard></Part>
              </div>
            </>
          )}


          {shownTab === "stock" && book?.id && (
            <StockroomBookPanel book={{ id: book.id, title: formData.title, isbn: formData.isbn, format: formData.format, digital: formData.digital, variants: formData.variants || [] }}
              links={stockLinks} linksFailed={stockLinksFailed} onLinks={setStockLinks} words={w} onOpen={openInStockroom} />
          )}

          {onDetails && (
          <div className="be-sec" data-be-section="inventory" hidden={!showSubTab("shipping")}>
            <>
              {!giftCard && <Part id="coming" title={"Coming soon"} summary={parts.coming}><SectionCard title="Coming soon" description={w("Show this book in the shop before it can be bought. Shoppers get a Coming soon button that signs them up for an email when it's out.")}>
                <div className="be-toggles">
                  <Toggle label="Show as Coming soon (not for sale yet)" checked={!!formData.comingSoon} onChange={(v) => setFormData((prev: any) => ({ ...prev, comingSoon: v, ...(v ? { preorder: false } : {}) }))} />
                </div>
                {formData.comingSoon && (
                  <>
                    <div className="be-grid">
                      <div>
                        <p className="be-note">Shown date = <strong>{formData.publishDate || "none (just “Coming soon”)"}</strong>. Set it in Details › Publication date to show “Coming {formData.publishDate ? formatReleaseDate(releaseDateOf(formData), "en-CA") : "<date>"}”.</p>
                        <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => goTo("details", "publishDate")}>Go to Publication date</button>
                      </div>
                      <div className="be-stock-status"><StatusBadge tone="info">Coming soon · not for sale</StatusBadge></div>
                    </div>
                    <div className="be-launch">
                      <TextField label="Launch time (optional)" type="datetime-local" value={formData.launchAt ? isoToTorontoLocal(formData.launchAt) : ""}
                        min={isoToTorontoLocal(new Date().toISOString())}
                        hint={launchHint}
                        error={launchProblem || undefined}
                        onChange={(e) => { const local = e.target.value; setFormData((prev: any) => ({ ...prev, launchAt: local ? torontoLocalToIso(local) || "" : "" })); }} />
                      {formData.launchAt && <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => setFormData((prev: any) => ({ ...prev, launchAt: "" }))}>No launch time</button>}
                    </div>
                    <p className="rp-hint">
                      {w("Shoppers see a Coming soon badge and a Notify me button that takes their email.")}
                      {" "}{formData.launchAt
                        ? w("At the launch time it goes on sale by itself, the page counts down to it, and everyone who signed up hears by email a few minutes later. See who is waiting in Books › Launches.")
                        : w("Without a launch time it stays Coming soon until you turn this off; then it goes on sale and everyone who signed up hears by email. See who is waiting in Books › Launches.")}
                      {" "}Want orders before release instead? Use Pre-order below.
                    </p>
                    {formData.status !== "published" && <p className="be-warn" role="status">{w("Coming soon books only show in the shop once the book's Status is Published.")}</p>}
                  </>
                )}
              </SectionCard></Part>}
              {!giftCard && <Part id="preorder" title={"Pre-order"} summary={parts.preorder}><SectionCard title="Pre-order" description={w("Sell this book before it comes out. On its publication date it becomes a normal book by itself.")}>
                <div className="be-toggles">
                  <Toggle label="Take pre-orders until the publication date" checked={!!formData.preorder} onChange={(v) => setFormData((prev: any) => ({ ...prev, preorder: v, ...(v ? { comingSoon: false } : {}) }))} />
                </div>
                {formData.preorder && (
                  <>
                    <div className="be-grid">
                      <div>
                        <p className="be-note">Release day = <strong>{formData.publishDate || "to be announced"}</strong>. Set it in Details › Publication date (leave it empty for “date to be announced”).</p>
                        <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => goTo("details", "publishDate")}>Go to Publication date</button>
                      </div>
                      <div className="be-stock-status">
                        {preorderActive(formData)
                          ? <StatusBadge tone="info">{releaseDateOf(formData) ? `On pre-order · releases ${formatReleaseDate(releaseDateOf(formData), "en-CA")}` : "On pre-order · date to be announced"}</StatusBadge>
                          : <StatusBadge tone="neutral">Released — selling normally</StatusBadge>}
                      </div>
                    </div>
                    <p className="rp-hint">
                      {w("Shoppers see “Pre-order” on the button and the release date on the book page, bag and checkout. Paid pre-orders wait in Orders › Pre-orders until release day (or press “Ready to ship now”); e-books unlock on release day.")}
                      {" "}Pre-orders use the stock above: {formData.trackInventory ? (formData.allowBackorder ? "backorders are on, so pre-orders never run out." : "they stop when stock reaches 0 — enter how many copies you'll accept (e.g. your print run), or turn on backorders.") : "inventory isn't tracked, so pre-orders are unlimited."}
                    </p>
                    {formData.status !== "published" && <p className="be-warn" role="status">{w("Pre-orders only show in the shop once the book's Status is Published.")}</p>}
                    {formData.scheduleDate && !releaseArrived(formData.scheduleDate) && <p className="be-warn" role="status">{w("This book is scheduled to appear later, so shoppers can't pre-order it until then. Clear the schedule to open pre-orders now.")}</p>}
                  </>
                )}
              </SectionCard></Part>}
              {!giftCard && <Part id="shipping" title={"Shipping"} summary={parts.shipping} needed={parts.parcel}><SectionCard title="Shipping" description={w("Which shipping rates apply to this book. Status, schedule and Featured are in the Summary panel (beside the form, or below it on a phone).")}>
                <div className="be-grid">
                  <SelectField label="Shipping profile" name="shippingProfileId" value={formData.shippingProfileId} onChange={handleChange}>
                    {shippingProfiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </SelectField>
                  <TextField label="Made to order: ships in" name="madeToOrderTime" value={formData.madeToOrderTime || ""} onChange={handleChange} placeholder="2 to 3 weeks" maxLength={40} hint="Leave empty if you ship it from stock. Shoppers see “Made to order · ships in …” on the product page." />
                </div>
              </SectionCard></Part>}
              {!giftCard && (
                <Part id="digital" title={"Digital product (Beta)"} summary={parts.digital}><SectionCard title="Digital product (Beta)" description="Buyers download files instead of getting a parcel. Files are stored privately and only paying buyers can download them.">
                  <Toggle label="Buyers download files (nothing to ship)" checked={isDigital} disabled={digitalFormat}
                    onChange={(on) => setFormData((prev: any) => ({ ...prev, digital: on }))} />
                  {digitalFormat && <p className="rp-hint">On because the format is {formData.format}.</p>}
                  {isDigital && (
                    <DigitalFilesEditor holder={formData} label="Download files" notify={digitalNotify}
                      emptyNote={hasVariants ? w("No files yet. Editions without their own files use these.") : "No files yet. Upload what buyers get, such as a PDF, a ZIP or an audio file."}
                      onChange={(files) => setFormData((prev: any) => ({ ...prev, ...filesPatch(files), ...(files.length ? {} : { digitalFileUrl: "", digitalFilePath: "" }) }))} />
                  )}
                  {isDigital && (
                    <div className="mt-4">
                      <Toggle label="Print the buyer's name and email on each PDF page" checked={formData.stampPdf === true} onChange={(v) => set("stampPdf", v)} />
                      <p className="rp-hint mt-2">Added small at the foot of each page when they download it, so a shared copy shows whose it was. Works for PDFs up to 50 MB; bigger files and other kinds of file go out as they are.</p>
                    </div>
                  )}
                  {/* Free for members (Memberships M2b): shown while Memberships is on, or to turn it back off. */}
                  {isDigital && (membershipsOn || formData.memberFree === true) && (
                    <div className="mt-4">
                      <Toggle label="Free for members (Beta)" checked={formData.memberFree === true} onChange={(v) => set("memberFree", v)} />
                      <p className="rp-hint mt-2">Signed-in members get it at no cost at checkout, on any plan. Everyone else pays the price above.</p>
                    </div>
                  )}
                  {/* A free sample anyone can try on the product page (Digital D3b); printed books can have one too. */}
                  <div className="mt-4">
                    <SampleFileField book={formData} notify={digitalNotify}
                      onChange={(sample) => setFormData((prev: any) => ({ ...prev, sample: sample || null }))} />
                  </div>
                </SectionCard></Part>
              )}
              {(isDigital || (formData.variants || []).some((v: any) => v && v.digital)) && !giftCard && <LicenceKeysCard bookId={book?.id} />}
              {(isDigital || (formData.variants || []).some((v: any) => v && v.digital)) && !giftCard && <DigitalUpdateCard bookId={book?.id} form={formData} unsaved={isDirty} />}
            </>
          </div>
          )}


          {onDetails && (
          <div className="be-sec" data-be-section="boxset" hidden={!showSubTab("pricing")}><Part id="boxset" title={"Add-ons & box set"} summary={parts.boxset}>
            <>
              <BoxSetEditor form={formData} set={set} bookId={book?.id} catalog={recommendationCatalog} catalogError={recommendationError} on={boxSetOn} onToggle={toggleBoxSet} />
              {/* Box sets don't offer add-ons. */}
              {!boxSetOn && <AddOnsEditor form={formData} set={set} />}
            </>
          </Part></div>
          )}

          {onDetails && (
          <div className="be-sec" data-be-section="recommendations" hidden={!showSubTab("more")}>
            <>
            <BookTemplatePicker value={formData.templateId} onChange={id => set("templateId", id ?? null)} />
            <SectionCard title="Goes well with" description={w("Up to four books shown under this one and suggested in the bag. Only published books show.")}>
              <SelectField label="Which ones" value={Array.isArray(formData.relatedBookIds) ? "curated" : "automatic"} onChange={(event) => setFormData((prev: any) => {
                const next = { ...prev };
                if (event.target.value === "automatic") delete next.relatedBookIds;
                else next.relatedBookIds = [];
                return next;
              })}>
                <option value="automatic">{w("Choose for me: same collection, then same category")}</option>
                <option value="curated">{w("I'll pick them (none picked shows none)")}</option>
              </SelectField>
              {Array.isArray(formData.relatedBookIds) && <>
                <ol className="be-chips">
                  {formData.relatedBookIds.map((id: string, index: number) => {
                    const candidate = recommendationCatalog.find(item => item.id === id);
                    return <li key={id} className="be-tag">
                      <span>{index + 1}. {candidate?.title || w("Unavailable book")}{candidate && candidate.status !== "published" ? " (not published)" : ""}</span>
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" aria-label={`Move ${candidate?.title || "book"} up`} disabled={index === 0} onClick={() => setFormData((prev: any) => {
                        const ids = [...prev.relatedBookIds];
                        [ids[index - 1], ids[index]] = [ids[index], ids[index - 1]];
                        return { ...prev, relatedBookIds: ids };
                      })}>Move up</button>
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" aria-label={`Remove ${candidate?.title || "it"} from goes well with`} onClick={() => setFormData((prev: any) => ({ ...prev, relatedBookIds: prev.relatedBookIds.filter((value: string) => value !== id) }))}>Remove</button>
                    </li>;
                  })}
                </ol>
                {recommendationError ? <p role="alert">The catalog could not be loaded. Your saved selection is preserved; reopen this editor to retry.</p> : <>
                  <TextField label={w("Find a companion book")} value={recommendationSearch} onChange={(event) => setRecommendationSearch(event.target.value)} />
                  <SelectField label={w("Add a book")} value="" disabled={formData.relatedBookIds.length >= 4} onChange={(event) => {
                    const id = event.target.value;
                    if (id) setFormData((prev: any) => ({ ...prev, relatedBookIds: [...prev.relatedBookIds, id] }));
                  }}>
                    <option value="">{w("Choose a book")}</option>
                    {recommendationCatalog.filter(item => item.id !== book?.id && !formData.relatedBookIds.includes(item.id) && String(item.title || "").toLowerCase().includes(recommendationSearch.toLowerCase())).map(item => <option key={item.id} value={item.id}>{item.title}{item.status !== "published" ? " (not published)" : ""}</option>)}
                  </SelectField>
                </>}
              </>}
            </SectionCard>
            </>
          </div>
          )}

          {onDetails && partsFold.folded && (
            <div className="be-more-parts">
              <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => setAllParts(true)}>Open every part</button>
            </div>
          )}

          {onDetails && <div className="be-sec" data-be-section="more" hidden={!showSubTab("more")}><Part id="more" title="More details" summary={parts.more}><BookCustomFields form={formData} set={set} onDefinitionsDirty={setFieldsDirty} /></Part></div>}

          {onDetails && <div className="be-sec" data-be-section="seo" hidden={!showSubTab("more")}><Part id="seo" title="Search and sharing" summary={parts.seo}>
            {/* Round 3, change 4: the web address fills itself from the name, so it waits here with the search words. */}
            <SectionCard title="Web address" description={w("Made from the name. Change it only if you need to.")}>
              <div className="be-grid">
                  <div className="be-span-2">
                    <TextField label="Web address (URL slug)" name="slug" value={formData.slug} onChange={handleChange} placeholder={bookKind ? "the-book-slug" : "made-from-the-title"}
                      readOnly={addressLocked}
                      hint={addressLocked ? `${productHref(formData.slug || addressExample)}. ${w("Locked while it's live, so links people have keep working.")}`
                        : initialData?.status === "published" && initialData?.slug && formData.slug && formData.slug !== initialData.slug
                          ? `${productHref(formData.slug)}. ${w("Once you save, the old address")} ${productHref(initialData.slug)} ${w("sends people here.")}`
                          : productHref(formData.slug || addressExample)} error={slugWarn ? w(slugWarn) : undefined} />
                    <div className="be-inline-actions">
                      {addressLocked
                        ? <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => setConfirmSlug(true)}><RefreshCw size={13} aria-hidden /> Change web address</button>
                        : <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => set("slug", slugify(formData.title || ""))}><RefreshCw size={13} aria-hidden /> Regenerate from title</button>}
                      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => void copyBookLink()} disabled={!book?.slug}
                        title={!book?.slug ? "Save the book first to get its link." : book.slug !== formData.slug ? "Copies the saved web address. Save to use the new one." : undefined}><Copy size={13} aria-hidden /> Copy link</button>
                    </div>
                  </div>
              </div>
            </SectionCard>
            <BookSeoPane book={{ ...formData, id: book?.id }} onChange={set} /></Part></div>}

          {/* Products round two, step 15: a saved product's own report (views, adds, sold, money in, sizes). */}
          {onDetails && book?.id && <div className="be-sec" data-be-section="report" hidden={!showSubTab("more")}><Part id="report" title="How it's doing" summary="Views, sales and sizes, last 90 days">
            <ProductReportCard book={book} /></Part></div>}

          {/* Round 3, change 7: a draft gets Save draft (needs a name) and Publish (needs the Ready to publish list, and
              jumps to the first thing missing); a live or archived product gets one Save. */}
          {draftMode ? (
            <StatusBar status={barShown} primaryLabel="Publish" busy={loading} blocked={!named || missingToPublish.length > 0}
              onBlocked={jumpToMissing} onPrimary={() => void handleSave(undefined, false, false, "published")}
              secondary={{ label: "Save draft", blocked: !named || (!!book && !isDirty), onBlocked: () => { if (!named) goTo("details", "title"); },
                onClick: () => void handleSave(undefined, false, false, "draft") }}
              cancelLabel="Close" onCancel={handleClose} />
          ) : (
            <StatusBar status={barWords} primaryLabel="Save" busy={loading} blocked={!named || !isDirty}
              onBlocked={() => { if (!named) goTo("details", "title"); }} onPrimary={() => void handleSave(undefined, false, false)}
              cancelLabel="Close" onCancel={handleClose} />
          )}
          </PartsFold.Provider>
          </CardsAsSections.Provider>
        </form>

        {publishReview && <CatalogReviewDialog books={[{ ...formData, ...(pendingStatus.current ? { status: pendingStatus.current } : {}), id: book?.id || "new" }]} action="publish" onClose={() => { tellFrom.current = null; setPublishReview(false); }} onConfirm={async () => { setPublishReview(false); await handleSave(undefined, true, undefined, pendingStatus.current); }} />}
        <aside className="be-rail" aria-label={w("Book summary")}>
          {onDetails && <EditorJumpList items={editorJumpList(formData, { giftCard, parcel: parts.parcel, words: w })} onJump={(item) => {
            if (item.field) { goTo("details", item.field); return; }
            if (item.section !== "visibility" && item.part !== "organize") {
              const targetSub = subTabForSection(item.section || item.part || "");
              if (detailsSubTab !== "all" && targetSub !== detailsSubTab) setDetailsSubTab(targetSub);
            }
            if (item.part && partsFold.folded && !partsFold.opened.has(item.part)) { partsFold.open(item.part); return; }
            requestAnimationFrame(() => {
              const root = document.querySelector(".book-editor-riso");
              const target = root?.querySelector<HTMLElement>(item.section ? `[data-be-section="${item.section}"] > *` : `[data-part="${item.part}"] > *`);
              target?.scrollIntoView({ block: "start", behavior: "smooth" });
            });
          }} />}
          <SummaryRail art="coins" tone="mint" title="You keep"
            value={giftCard || activePrice <= 0 ? "—" : `${marginPct.toFixed(0)}%`}
            sub={giftCard ? "Gift cards have no cost" : activePrice > 0 ? `${MONEY_SIGN}${fmt(activePrice - num(formData.costPrice))} on each sale${num(formData.costPrice) > 0 ? "" : ". No cost added yet"}` : "Set a price to see it"}
            rows={[
              { label: "Status", value: STATUS_WORDS[formData.status] || formData.status },
              { label: "Price", value: giftCard ? "Its amounts" : `${MONEY_SIGN}${fmt(activePrice)}` },
              { label: giftCard ? "Type" : "Stock", value: giftCard ? "Gift card" : boxSetOn ? w("From the books inside") : formData.trackInventory ? String(num(formData.stockLevel)) : "Not tracked" },
            ]} />
          {onDetails && (
            <div className="be-rail-section" data-be-section="visibility">
              <SectionCard title="Visibility" description="Where it can be bought.">
                {takenDown && <TakenDownCard item={takenDown} />}
                {approval && <TypeApprovalCard status={approval} typeName={typeOfProduct(formData)?.name || "This kind of product"} />}
                <FormChoice label="Status" value={String(formData.status || "draft")}
                  options={[{ value: "published", label: "Published", disabled: !!takenDown || (!!approval && approval.state !== "approved") }, { value: "draft", label: "Draft" }, { value: "archived", label: "Archived" }]}
                  onChange={(v) => set("status", v)} />
                <p className="rp-fk-hint" style={{ margin: 0 }}>{w("Only Published books appear in the shop.")}</p>
                <TextField label="Schedule publish date" type="date" name="scheduleDate" value={formData.scheduleDate || ""} onChange={handleChange} hint="Leave it empty to go live when you publish." />
                <Toggle label="Featured on the homepage" checked={!!formData.isFeatured} onChange={(v) => set("isFeatured", v)} />
              </SectionCard>
            </div>
          )}
          {onDetails && (
            <div className="be-rail-section" data-be-section="organize">
              <SectionCard title="Categories & tags" description={w("Pick every category this book belongs in.")}>
                <div className="be-chips" role="group" aria-label="Categories">
                  {categories.map((cat) => {
                    const on = (formData.categories || []).includes(cat);
                    const parent = categoryParents[cat];
                    return <button key={cat} type="button" aria-pressed={on} className={`be-chip ${on ? "is-on" : ""}`} onClick={() => toggleCategory(cat)}>{on ? "✓ " : ""}{parent ? `${parent} › ` : ""}{cat}</button>;
                  })}
                </div>
                {categories.length === 0 && <p className="be-category-empty">No assignable categories yet. Create one below.</p>}
                <div className="be-category-create" aria-label="Create a shop category">
                  <TextField label="New category" placeholder="e.g. Zines" value={newCategory} onChange={(event) => setNewCategory(event.target.value)}
                    onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void createCategory(); } }} />
                  <SelectField label="Sits under (optional)" value={newCategoryParent} onChange={(event) => setNewCategoryParent(event.target.value)}>
                    <option value="">Top-level category</option>
                    {categoryDefinitions.filter((category) => !parentOf(category, categoryDefinitions)).map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </SelectField>
                  <button type="button" className="rp-btn rp-btn-secondary" disabled={!newCategory.trim() || savingCategory} onClick={() => void createCategory()}>
                    {savingCategory ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Plus size={14} aria-hidden />}
                    Create & assign
                  </button>
                </div>
                <div className="be-tags">
                  <span className="be-label-xs">Tags</span>
                  <div className="be-chips">
                    {(formData.tags || []).map((tag: string) => (
                      <span key={tag} className="be-tag">{tag}
                        <button type="button" aria-label={`Remove tag ${tag}`} onClick={() => setFormData((prev: any) => ({ ...prev, tags: (prev.tags || []).filter((t: string) => t !== tag) }))}><X size={12} aria-hidden /></button>
                      </span>
                    ))}
                  </div>
                  <TextField label="Add tags" hideLabel placeholder="Type a tag, press Enter or comma" value={tagInput} list="be-tag-list" onChange={(e) => setTagInput(e.target.value)}
                    onBlur={commitTags}
                    onKeyDown={(e) => { if ((e.key === "Enter" || e.key === ",") && tagInput.trim()) { e.preventDefault(); commitTags(); } }} />
                  <datalist id="be-tag-list">{tagSuggestions.map((t) => <option key={t} value={t} />)}</datalist>
                </div>
                <ProductCollections productId={book?.id} />
              </SectionCard>
            </div>
          )}
          <WebsiteLinks compact name="product" says="Change how this book looks in the designer." links={[...productOnWebsite(book), ...menuLinks]} onOpen={(to) => {
            if (isDirty) { toast.error(w("Save the book first, so the designer shows what you changed.")); return; }
            openInDesigner(to);
          }} />
          <div className="be-rail-card be-ready" data-done={doneCount === checklist.length ? "" : undefined}>
            <p className="be-rail-head">{doneCount === checklist.length ? "Everything is filled in" : formData.status === "published" ? "Still to fill in" : "Ready to publish"} <span className="be-rail-count">{doneCount} of {checklist.length}</span></p>
            <div className="be-progress" role="progressbar" aria-valuemin={0} aria-valuemax={checklist.length} aria-valuenow={doneCount}><span style={{ width: `${(doneCount / checklist.length) * 100}%` }} /></div>
            <ul className="be-check">
              {checklist.map((c) => (
                <li key={c.label} className={c.ok ? "is-ok" : ""}>
                  <button type="button" onClick={() => goTo(c.tab, "field" in c ? c.field : undefined)}><span aria-hidden>{c.ok ? "✓" : "○"}</span> {c.label}{!c.ok && <em className="rp-sr-only"> (missing)</em>}</button>
                </li>
              ))}
            </ul>
            {goodToAdd.some((c) => !c.ok) && <>
              <p className="be-rail-sub">Good to add</p>
              <ul className="be-check">
                {goodToAdd.filter((c) => !c.ok).map((c) => (
                  <li key={c.label}>
                    <button type="button" onClick={() => goTo(c.tab, c.field)}><span aria-hidden>+</span> {c.label}</button>
                  </li>
                ))}
              </ul>
            </>}
          </div>
        </aside>
      </div>
    </div>
  );
}
