import { FieldStateContext, WholeNameContext } from "./fieldName";
import { StudioPublish } from "./StudioPublish";
import { StudioYoursPrompt } from "./StudioYoursPrompt";
import { stillTheSample, yoursItems, type YoursItem, type YoursSpot } from "./yoursPrompt";
import { scheduledPreview } from "./studioWorkflow";
import { cleanAppBlocks } from "../../features/site/appBlocks";
import { DESKTOP_WIDTHS, DESKTOP_WIDTH_LABELS, WIDTH_KEYS, fillsScreen, isDesktopWidth, screenForWidth, type DesktopWidth } from "./previewWidth";
import { StudioCopyField, CopyTargetContext, shownCopy } from "./StudioCopyField";
import { REGION_BANDS } from "./regionBands";
import { StudioRegionBrowser } from "./StudioRegionBrowser";
import { REGION_GROUPS, REGION_SUFFIXES, REGION_DEVICE_LABELS, regionFieldDevice, regionKey, regionValue, type RegionDevice } from "../../features/site/storefrontRegions";
import { canInlineFormat } from "./richText";
import { applyContextAction, applySpacing, contextCapabilities, GAP_KEYS, PADDING_KEYS } from "./canvasTools";
import { createContext, lazy, Suspense, useCallback, useContext, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { sampleSectionList } from "./presetContent";
import { BeforeAfter } from "./BeforeAfter";
import type { HelperHost } from "./StudioHelper";
import type { SiteCtx } from "./siteFacts";
import "../helper/helperChat.css";
import "./studioHelper.css";
import { Sparkles, ChevronDown, CircleHelp, CalendarDays, ChevronRight, ChevronUp, Clipboard, Copy, Eye, History, Monitor, Redo2, Search, ShieldCheck, SlidersHorizontal, Smartphone, ListChecks, MousePointer2, Package, Tablet, Link2, X, ArrowDown, ArrowRightLeft, ArrowUp, ArrowUpDown, Bookmark, CopyPlus, EyeOff, Image as ImageIcon, LayoutTemplate, MoveVertical, Paintbrush, Palette, Plus, Trash2, Type } from "lucide-react";
import { adminApi } from "../api";
import { uploadStudioImage } from "./mediaUpload";
import {
  SECTION_REGISTRY, SectionFieldEditor, buildPageTemplates, type PageTemplateMeta,
  getBlockFields, getBlocksKey, getSectionFields, fieldBounds, getSectionMeta, DEFAULT_COLOR_SCHEMES,
} from "../ThemeEditorExtensions";
import { CATEGORIES } from "../../features/site/constants";
import { designEqual } from "../../features/site/designEqual";
import { buildNavItems, intoWholeOrder, normalizeCategories, parentOf, reslotPages } from "../../features/site/navItems";
import { shopCollections } from "../../features/site/categoryMembership.mjs";
import { COPY_SCHEMA as BOOK_COPY_SCHEMA, DEFAULT_COPY, getCopy } from "../../features/site/storeCopy";
import { slugify } from "../../features/site/storeMenu";
import { catName } from "../../features/site/navItems";
import { leadsTo, linksTo, menuPlaces, type MenuAt } from "./menuPlaces";
import {
  commit, duplicateSection, findBlock, getSections, initHistory, insertBlockAfter, insertSection, makeSection, mapBlock, newId, normalizeDesign,
  HISTORY_LIMIT, jumpBy, patchSectionSettings, redo, removeSection, sameDesign, setSections, toggleSection, undo, undoLabel, redoLabel, moveSection,
  resolveSharedBlocks, withPageText, type Section, type SectionTarget, type SharedBlock,
  isPageTemplateId,
} from "./studioModel";
import { resolveSectionSharedBlocks } from "../../features/site/sharedBlocks";
import { clearOldHides } from "../../features/site/pageParts";
import { menuLinksTo, redirectsAfterRename, renamePageInMenus } from "./pageRename";
import { STATIC_SURFACES, STYLE_GROUPS as BOOK_STYLE_GROUPS, STYLE_TARGET_FIELDS, applyGlobalStyle, readStyle, regionStyleFields, schemeFieldOptions, unmetNeed, type StyleField, type StyleGroup } from "./styleSchema";
import { StudioColorSchemes } from "./StudioColorSchemes";
import { StudioScalePreview } from "./StudioScalePreview";
import { applyGridMessage } from "./gridPlacement";
import { StudioAnnouncements } from "./StudioAnnouncements";
import { StudioPages } from "./StudioPages";
import { StudioJournal } from "./StudioJournal";
import { StudioCategories } from "./StudioCategories";
import { categoryNavOrder } from "./categoryManager";
import { PREVIEW_BRIDGE_SOURCE } from "./previewBridge";
import { type SavedTheme } from "./savedThemes";
import { PAYMENT_BADGE_OPTIONS, resolveFooterBadges } from "../../features/site/paymentBadges";
import { ideaFor, starterIdeas } from "./starterIdeas";
import { styledName } from "./starterStyles";
import { useCatalogWords, useShopSells, useShopWords } from "../shopWords";
import { starterPhotos } from "./starterPhotos";
import { bookingsAdmin } from "../bookingsApi";
import { publishServices, useDesignerBookings } from "./designerBookings";
import { ownEdits, resetToLook, starterName as starterNameOf, starterUpdate, styleDefaults, updateLookKeepingEdits, type SwitchItem } from "./themeSwitch";
import { ESSENTIALS, essentialCopyField, essentialStyleField } from "./essentials";
import { StudioMakeItYours } from "./StudioMakeItYours";
import { changeLookColour } from "./siteStyles";
import { StudioLook } from "./StudioLook";
import { nextFour, starterOf, stillSample } from "./makeItYours";
import { StudioOutline, blockLabel } from "./StudioOutline";
import { StudioStructure } from "./StudioStructure";
import { StudioElementInspector } from "./StudioElementInspector";
import { elementTabs, type ElementRef } from "./elementCatalog";
import { headerLook, headerViewOf, LABELS_OF, type HeaderView } from "./headerPanel";
import { FOOTER_LABELS_OF, footerViewOf, type FooterView } from "./footerPanel";
import { StudioFooterPart } from "./StudioFooterPart";
import { BagLead, PageLead, pageShowsGroup } from "./StudioPagePart";
import { BAG_LABELS, PAGE_PARTS, PAGE_PHOTO, pageAround, pagePartOf, WHOLE_PAGE, writePlaceColours, writePage } from "./pagePart";
import { StudioHeaderPart } from "./StudioHeaderPart";
import { ShowPhoneBeside, StudioPhoneBeside, useRoomBeside, type PhoneBesideHandle } from "./StudioPhoneBeside";
import { buildPageStructure, primaryTarget, readStructure, structurePath, type PageStructure, type StructureItem } from "./pageStructure";
import { partTopics, StudioInspector } from "./StudioInspector";
import { editableSchemes, newSchemeId, writeSchemes } from "./colorSchemeOps";
import { ownScheme, type OwnColours } from "../../features/site/colorSchemes";
import type { Piece } from "./StudioPiecePanel";
import { WebsiteColoursProvider } from "./StudioColour";
import { inSiteStyle, matchTheRest } from "./siteStyle";
import { ownFonts, ownFontsCss } from "../../features/site/ownFonts";
import { websiteColours } from "./colourMath";
import { StudioSearch, type Elsewhere } from "./StudioSearch.tsx";
import { forProduct, type Connection } from "../connections";
import { HOW_TO_NEXT, buildStudioIndex, contextCommands, searchedDevice, searchStudio, suggestSearches, type SearchEntry, type StudioActionId } from "./studioSearch";
import { SHOP_ONLY_ACTIONS } from "./studioPlaces";
import { resolveProductRoutes } from "../../features/site/productRoutes";
import { groupLabel, isGroupSurface, SECTION_GROUP_KEYS, type SectionGroupKey } from "../../features/site/sectionGroups";
import { autoFitSections, autoFitRegions } from "./autoMobile";
import { applyCanvasAction, applyPageStyle, buildPreviewState, deliverPreviewState, findSectionOwner, openInFrame, moveBlockTo, moveSectionTo, PAGE_STYLE_GROUPS, PREVIEW_CHANNEL, previewRoute, samePreviewPage, sectionEntries, updateSectionsById, withDraftPage, writeSections } from "./studioWorkflow";
import { sectionStyleFields, SPACING_CARD_KEYS } from "./sectionStyleSchema";
import type { OutlineActions } from "./StudioOutline";
import { useStudioPersistence } from "./useStudioPersistence";
import { toastDuration } from "./toastTiming";
import { ActionMenu, Dialog, PrimaryButton, SecondaryButton, useConfirm, usePrompt, type MenuAction } from "../riso/components";
import { applyInlineText, applyWordStyle, patchPart, INLINE_STYLE_KEYS } from "./inlineText";
import { linkKeyFor, wordStyleCss } from "../../features/site/wordStyles";
import { filterSettingGroups } from "./studioNavigation";
import { designChecks as buildDesignChecks, designSize } from "./studioChecks";
import { CATEGORY_ICONS, CATEGORY_PAGES, EXTRA_STYLE_CATEGORIES, SHOP_MAP, TEXT_BLURBS, TEXT_HEADINGS, THEME_HEADINGS, blurbFor, categoryHint, categoryTitle, changedCopyCount, changedCounts, changedFields, defaultFor, isChanged } from "./settingsMap";
import { CategoryHeader, ScopePill, SettingsHome, type HomeHeading } from "./StudioSettingsHome";
import { WordTopics } from "./StudioWordTopics";
import { textSubsectionsFor, topicOfWord } from "./wordTopics";
import { StudioTour } from "./StudioTour";
import { StudioWelcome } from "./StudioWelcome";
import { shopName } from "../../../shared/shopIdentity";
import { withFeaturesOff } from "../../../shared/featureSwitches";

import { type Workspace } from "../themeStore";
import { writeDesignValue } from "../../features/site/designModel";
import { lastPickShows } from "./lastPick";
import { QUIET_ONCE_CSS, quietSetting } from "./quietSettings";
import { StudioPageOverrides, fieldPageOverride, shown as shownValue } from "./StudioPageOverrides";
import { fineTuneConflict } from "./fineTuneConflicts";
import { KeptInAdmin, OpenSettingsContext } from "./SettingsLink";
import { ClickedProductContext, clickedProduct } from "./StudioProductRow";
import { WORKSPACES, WorkspaceSwitch, railHome, workspaceLabel } from "./StudioRail";
import { MediaPickerDialog, StudioMediaPanel, StudioPhotoPanel, useMediaLibrary } from "./StudioMedia";
import { StudioTopBar } from "./StudioTopBar";
import { layoutName, partName, partPhoto, partSays } from "./partNames";
import { readyPart, websitePhotos } from "./readyPart";
import { BackPill, SettingValues } from "./StudioMoreChoices";
import { openTopic, StyleTopics } from "./StudioStyleTopics";
import { styleTopicsFor, topicsFor, type DrawnTopic } from "./settingTopics";
import { SampleOnPage } from "./settingSamples";
import { bookAddOns, isBundle, isGiftCardProduct } from "../../features/site/promotions";
import type { ProductSample } from "../../features/site/productSamples";
import { StudioShareLink } from "./StudioShareLink";
import { offeredStyles } from "../lookGallery";
import { usePlatformStarters } from "../platformStarters";
import { OwnEditsPanel } from "./StarterChanges";
import { StudioHistory, versionName, type ThemeVersion } from "./StudioHistory";
import { HealthFindings, StudioHealth } from "./StudioHealth";
import { SiteHealthPanel, useSiteHealth } from "./StudioSiteHealth";
import { healthRoutes, loadSiteHistory, saveSiteHistory, siteHistoryKey, type HealthRoute, type SiteFinding } from "./siteHealth";
import { StudioWorkbench, type ChangeRow, type WorkbenchTab } from "./StudioWorkbench";
import { setupChecklist, type SetupItem } from "./setupChecklist";
import { StudioBreadcrumb } from "./StudioBreadcrumb";
import { describePlace, EMPTY_PLACES, goBack, normalizePlace, peekBack, placeCrumbs, placeKey, settlePlace, visitPlace, type Place, type PlaceHistory, type PlaceLabels } from "./placeHistory";
import { StudioPlan, type PlanTab, type ScheduleApi } from "./StudioPlan";
import { contactPageFrom, POLICY_KEYS, policySlug } from "../../features/site/policyPages";
import { offeredLanguages, shopLanguageOf } from "../../features/site/shopLanguage";
import { auditDocument, collectionSlugs, type HealthFinding } from "./healthAudit";
import { newProblems, pagesToCheck, publishFindings, type NewProblem, type PageCheck } from "./publishCheck";
import { diffDesigns, restoreItem, summariseDiff, type DiffContext, type DiffItem } from "./designDiff";
import { MediaPickerContext } from "./mediaPicker";
import { collectStrings, pickPatch, type UsagePlace } from "./mediaLibrary";
import { altKeyOf, applyPhotoAlt, applyDotMove, applyPhotoFocus, applyPhotoPatch, photosOf, photoTarget, type PhotoItem, photoRecord } from "./canvasPhoto";
import { phoneKey } from "../../features/site/mediaRef";
import { friendlyError } from "./friendlyError";
import { GO_SEQUENCE_MS, MOUSE, resolveGoKey, resolveShortcut, SHORTCUTS, type ShortcutAction } from "./shortcuts";
import { StudioPreviewFrame } from "./StudioPreviewFrame";
import { currentOption, pickerOptions, type PickerOption } from "./templatePicker";
import { loadUiState, saveUiState, uiStateKey, type Zoom } from "./studioUiState";
import { auth } from "../../../lib/firebase";
import { runsOnColophon } from "../../../lib/shopProfile";
import { locationForPath, type StudioLocation } from "../../lib/studioLocation";
import { StudioPickerProvider } from "./StudioPickers";
import { StudioSectionLibrary } from "./StudioSectionLibrary";
import { currentDesignId, designsToTry, keptWords, kindOf, withDesign } from "./sectionDesigns";
import { StudioAiContext, type StudioAiValue } from "./StudioAiRewrite";
import { useAiWriter } from "../shopHelper";
import { StudioBlockPicker } from "./StudioBlockPicker";
import { StudioBrandKit } from "./StudioBrandKit";
import { brandKitDesign, type BrandKitChoice } from "./brandKit";
import { BLOCK_CANDIDATE_ID, blockChoices, canPasteBlock, copyBlock, fitsAfter, pasteBlock, withBlockCandidate, type BlockChoice, type BlockClip } from "./blockLibrary";
import { StudioTemplateCard } from "./StudioTemplateCard";
import { googleFontHref } from "../../features/site/fonts";
import { ColourPicture, colourNow, colourPatch, colourTiles, spaceNow, spacePatch, SPACES } from "./StudioPartChoices";
import { SectionThumb } from "./sectionThumbs";
import { TopicMark } from "./StudioMoreChoices";
import type { TopicIcon } from "./settingTopics";
import { StudioPageMenu, tidyMenu, type PageMenuItem } from "./StudioPageMenu";
import { StudioProductPart } from "./StudioProductPart";
import { StudioShopPart } from "./StudioShopPart";
import { partPieces } from "./partPieces";
import { detailsApart } from "./productPieces";
import { resolveProductDesign } from "../../features/site/surfaceDesign";
import { isPagePart, isProductSurface, isRequiredPart, isShopSurface, productPageSections, SHOP_PART, showOnOf, shopPageSections, sectionHome } from "../../features/site/pageParts";
import { ALT_BASE_LABELS, ALT_BASES, alternatesFor, altSurface, bookTemplateSurface, categoryTemplateSurface, createAlternate, deleteAlternate, isAltSurface, parseAltSurface, renameAlternate, type AltBase } from "../../features/site/templateAlternates";
import { DynamicSourcesContext } from "./StudioConnect";
import type { BookFieldDef } from "../../features/site/bookFields";
import { hasTokens, isDynamic } from "../../features/site/dynamicSources";
// Connected text (a $dyn value or {{tokens}}) opens the inspector instead of being typed over in the preview.
const isConnectedValue = (v: any) => isDynamic(v) || hasTokens(v);
import { allPages, type PageCard } from "./allPages";
import { createPageCamera, PART_WIDTH, PICTURE_WIDTH, type PageCamera, type Snap } from "./pageCamera";
import { troubleOf } from "../../features/site/previewCheckoutTrouble";
import { pageToTurnTo, styleShowsOn, wordShowsOn, type ShowsOn } from "./settingPages";
import { afterPayingAs, previewPath, showsAfterPaying } from "./previewPaths";
import { StudioCheckoutSide } from "./StudioCheckoutSide";
import type { AfterPaying } from "../../features/site/previewSampleCart";
import { createPreviewPace } from "./previewPace";
import { AllPagesButton, StudioAllPages } from "./StudioAllPages";
import { StudioAddPage } from "./StudioAddPage";
import { finishedPage, finishedPagesFor, type FinishedPage } from "./finishedPages";
import { sellsBooks, shopKind, unusedBookMenu } from "../../../shared/shopSells";
import type { WholePart } from "./StudioWholeSite";
import { indexFor } from "./wholeSite";
import { StudioAddHere, type AddHereSpot } from "./StudioAddHere";
import { StudioAddService } from "./StudioAddService";
import { ownProducts, rowCategory, shownProduct, standInProducts } from "./standInProducts";
import { deletePreset, deleteSharedBlock, renamePreset, renameSharedBlock } from "./sectionLibrary";
import { deleteList, linkList, listKindOf, listUsage, renameList, saveAsList, stopUsingList, syncSharedLists, type SharedList } from "./sharedLists";
import { templateDetailsLine, templateDetailsSet, templateOnlyNote } from "./templateNote";
import "./studio.css";
import "./settingRows.css";
import "./settingTopics.css";
import { productHref } from "../../lib/productHref";
import { followsPageLook, showsPageWords } from "../../features/site/pageWords";
import {
  featurePageLink,
  isCopyFieldAvailable,
  isCopyGroupAvailable,
  isRegionAvailable,
  isSectionDesignAvailable,
  isStyleFieldAvailable,
  isStyleGroupAvailable,
  isTemplateAvailable,
  pageTemplateForFeature,
  previewDesignWithFeatures,
  previewSettingsWithFeatures,
  sectionAdminLink,
  sectionFeatureInfo,
  turnOnShortcuts,
  useStudioFeatures,
  type StudioFeatureKey,
} from "./studioFeatures";
import { useDesignerFeatureData } from "./designerFeatureData";
import { WAY_IDS } from "../../../shared/waysToSell";
import { WAYS_CHANGED_EVENT } from "../WaysToSellCard";
import type { StudioReturn } from "../studioBridge";

type LeftTab = "essentials" | "sections" | "style" | "text" | "menus" | "pages" | "media";
/** `expect`: the design the toast's Undo belongs to (filled in once the change lands); see `undoAction`. */
type ToastAction = { label: string; run: () => void; expect?: { present?: any; past?: any[] } };
/** "ok" fades by itself (and waits while hovered or focused); "warn" and "err" stay until dismissed. */
type Toast = { kind: "ok" | "warn" | "err"; text: string; action?: ToastAction; id: number } | null;

/** The field names of a section's cards, so a design change can carry cards into another kind of card. */
const blockFieldKeys = (type: string) => getBlockFields(type).map((f) => f.key);

function designChecks(design: any) {
  return buildDesignChecks(design, { sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey, label: type => sectionTitle({ type, settings: {} } as any).label });
}

/** React 19 renders `inert` from a boolean (an empty string now counts as off). */
const inertWhen = (on: boolean) => (on ? { inert: true } : {});

const DEVICE_W = { desktop: "1200px", tablet: "820px", mobile: "390px" } as const;
/** The canvas preview of a newer version of the press's starter (Themes › Preview it). */
const LOOK_UPDATE_PREVIEW = "look-update", PLAN_PREVIEW = "plan";

const SETTING_LABELS = new Map<string, string>([
  ...BOOK_STYLE_GROUPS.flatMap(g => g.fields.map(f => [f.key, f.label] as [string, string])),
  ...BOOK_COPY_SCHEMA.flatMap(g => g.fields.map(f => [`copy.${f.key}`, `“${f.label}” text`] as [string, string])),
]);
/** Plain name of a setting for undo labels: "Change Accent colour". */
const settingLabel = (path: string) => SETTING_LABELS.get(path) || SETTING_LABELS.get(path.split(".").pop() || "") || path.replace(/^copy\./, "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

/** "heroPage.sections" → "Home › sections" for the save-conflict dialog. */
function conflictLabel(path: string, templates: { id: string; label: string }[]) {
  const [top, ...rest] = path.split(".");
  if (top === "copy" && rest[0]) return `Text & labels › ${BOOK_COPY_SCHEMA.flatMap(g => g.fields).find(f => f.key === rest[0])?.label || rest[0]}`;
  const page = templates.find(t => t.id === top)?.label;
  const name = (key: string) => key === "copy" ? "Text & labels" : key === "sections" ? "sections" : SETTING_LABELS.get(key) || key.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return page ? [page, ...rest.map(name)].join(" › ") : [name(top), ...rest].join(" › ");
}
/** Pseudo-category id for the "What I've changed" list (Style and Text & labels). */
const CHANGED_CATEGORY = "__changed";

// ── tiny shared UI bits ────────────────────────────────────────────────────
const btn = "rp-btn rp-btn-secondary rp-btn-sm";
const btnPrimary = "rp-btn rp-btn-primary rp-btn-sm";

// Clicking a region in the preview (data-studio-target) focuses the matching panel here.
type StudioFocus = { id: string | null; nonce: number };
/** What a setting starts as where neither the design nor its defaults say. */
/** What is in each category, said under its name on the two homes. */
const hintOf = (titles: string[]) => titles.length > 1 ? categoryHint(titles) : "";
const STYLE_HINTS: Record<string, string> = Object.fromEntries(BOOK_STYLE_GROUPS.map(g => {
  const parts = REGION_GROUPS.find(r => r.id === g.id);
  if (parts) return [g.id, hintOf(REGION_BANDS[g.id]?.map(b => b[0]) ?? parts.regions.map(r => r.label.replace(/ \(.*\)$/, "")))];
  const topics = styleTopicsFor(g);
  return [g.id, hintOf(topics.length > 1 ? topics.map(t => t.title) : topics.flatMap(t => t.sets.map(x => x.title || "").filter(Boolean)))];
}));
const TEXT_HINTS: Record<string, string> = Object.fromEntries(BOOK_COPY_SCHEMA.map(g => [g.group, hintOf(textSubsectionsFor(g).map(l => l.title).filter(Boolean))]));
const FIELD_DEFAULTS = new Map(BOOK_STYLE_GROUPS.flatMap(g => g.fields.map(f => [f.key, f.defaultValue] as const)));
const FocusContext = createContext<StudioFocus>({ id: null, nonce: 0 });

function Group({ id, title, hint, children, open: initial = false }: { id?: string; title: string; hint?: string; children: any; open?: boolean }) {
  const [open, setOpen] = useState(initial);
  const focus = useContext(FocusContext);
  useEffect(() => { setOpen(initial); }, [initial]);
  useEffect(() => { if (id && focus.id === id) setOpen(true); }, [id, focus]);
  return (
    <section className="studio-group" data-studio-panel={id}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="studio-group-toggle">
        {title}
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-4">
          {hint && <p className="text-xs text-neutral-500">{hint}</p>}
          {children}
        </div>
      )}
    </section>
  );
}

/** The selected block's name for the breadcrumb (same wording as the outline). */
function selectedBlockCrumb(section: Section, blockId: string, design: any, surface: string) {
  if (isPagePart(section.type)) return { label: partPieces(design, section.type, surface).name(blockId) };
  const key = getBlocksKey(section.type);
  const blocks = (section.settings?.[key] || section.settings?.blocks || []) as any[];
  const block = findBlock(blocks, blockId);
  return { label: block ? blockLabel(block, blocks.indexOf(block), getSectionMeta(section.type)?.blockLabel) : "Block" };
}

function sectionTitle(s: Section) {
  const meta = getSectionMeta(s.type);
  const st = s.settings || {};
  const snippet = [st.title, st.heading, st.headline, st.text].find((v) => typeof v === "string" && v.trim());
  return { label: partName(s.type, meta?.label), snippet: snippet ? String(snippet).slice(0, 40) : "" };
}

// ── Main editor ────────────────────────────────────────────────────────────
/** A Studio button that opens a settings panel must land on one. One whose panel never appears is a dead
 * button (the owner clicks and nothing happens): it is logged and recorded on `window.__studioDeadLinks`,
 * which the browser checks (scripts/studio-e2e.mjs) fail on. */
export function reportDeadStudioLink(target: string, panel: string) {
  console.error(`[studio] the button for "${target}" opened nothing (no panel "${panel}")`);
  const w = window as any;
  w.__studioDeadLinks = [...(w.__studioDeadLinks || []), target];
}


// The chat, the AI's list of what is on the page and its edits load when the Helper is first opened.
const StudioHelper = lazy(() => import("./StudioHelper").then(m => ({ default: m.StudioHelper })));

/** Where a right click landed on the page, and what the page says can be done there. */
type PageMenuSpot = { at: { x: number; y: number }; sectionId: string | null; blockId: string | null; name: string;
  actions: { up?: boolean; down?: boolean; locked?: string[] } | null; words: boolean; product?: string; photo: { sectionId: string; blockId: string | null; key: string } | null };

/** What the header and footer can be opened at from the right click menu. */
const HEADER_LISTS: { id: string; label: string; icon: TopicIcon }[] = [{ id: "main", label: "Layout and colours", icon: "layout" }, { id: "logo", label: "Logo", icon: "photo" }, { id: "links", label: "Menu links", icon: "menu" }, { id: "announcement", label: "Announcement bar", icon: "lines" }, { id: "add", label: "Add a piece", icon: "inside" }];
const FOOTER_LISTS: typeof HEADER_LISTS = [{ id: "main", label: "Layout and colours", icon: "layout" }, { id: "links", label: "Links", icon: "menu" }, { id: "signup", label: "Newsletter sign-up", icon: "mail" }, { id: "contact", label: "Contact", icon: "words" }, { id: "social", label: "Social icons", icon: "star" }, { id: "add", label: "Add a piece", icon: "inside" }];

/** "Show announcement bar" for "announcement": the switch that turns on what was searched for. */
const switchFor = (field: { kind?: string; label?: string }, query: string) => field.kind === "toggle" && String(field.label).toLowerCase().replace(/^(show|turn on|use) (the )?/, "").startsWith(query.trim().toLowerCase());

/** The place for the first product has the shape of the starter's own tiles, where the drawing (not the page) gives them one. */
const FIRST_SHAPE: Record<string, string> = { "starter-homeware": "999px 999px 0 0", "starter-larder": "50%", "starter-toolroom": "50%" };
const NO_SAMPLES: any[] = [];

export function StudioEditor({ settings, onExit, onPersisted, appearance = "light", workspace: openedWorkspace, initialLocation, beforeShop = false, helper, onOpenAdmin, findElsewhere, keptIn }: {
  /** The shop helper's chat, where the shop has it switched on: "Ask the Helper" beside the page. */
  helper?: HelperHost;
  appearance?: "light" | "dark";
  /**
   * The designer a press uses before its store exists (/design/studio, src/designFirst): there is no live shop, so there
   * is one design, saved by itself as the press edits; Publish and scheduling go away and Exit saves, then leaves.
   */
  beforeShop?: boolean;
  /** Opened from a Studio link (#designer?…): start on that page/tool instead of where you left off. */
  initialLocation?: StudioLocation;
  settings: any;
  /** Private working copy opened by StudioWorkspace; without it Studio uses the legacy settings fields. */
  workspace?: Workspace;
  onExit: () => void;
  /** Opens another admin page ("products/<id>", "settings/details", "catalog"). The address bar can't: the dashboard holds it while the designer is open. */
  onOpenAdmin?: (place: string, from?: StudioReturn) => void;
  /** What the shop keeps outside the designer, for Find. */
  findElsewhere?: (words: string) => Elsewhere[];
  /** Where the shop keeps what a page of settings is about (connections.ts), for the button at its foot. */
  keptIn?: (topics: (string | undefined)[]) => Connection | null;
  /** Called after a successful save so the dashboard's copy of settings stays fresh. */
  onPersisted?: (design: any, published: boolean) => void;
}) {
  const defaults = useMemo(() => adminApi.getDefaultSettings().design, []);
  // The shop's words (code plan 12.18): layouts and the brand kit's starter Home come in this shop's words.
  const shopWords = useShopWords();
  const shopSells = useShopSells();
  // The lists of settings in this shop's words ("Book cards" is "Product cards" in a shop that doesn't sell books).
  const cw = useCatalogWords();
  const [workspace] = useState<Workspace>(() => openedWorkspace ?? { draft: settings?.draftDesign ?? settings?.design, rev: 0, savedThemes: settings?.savedThemes || [] });
  const [hist, setHist] = useState(() => initHistory(normalizeDesign(settings?.draftDesign ?? settings?.design, defaults)));
  const design = hist.present;
  // Live feature state shared across every designer surface (Bookings, Ways to sell, Extra features, control-room switches).
  const features = useStudioFeatures({ settings, design, enabled: true, beforeShop });
  const featuresRef = useRef(features); featuresRef.current = features;
  const effectiveSettings = features.settings;
  const catalogStyleGroups = useMemo(() => cw(BOOK_STYLE_GROUPS), [cw]);
  const catalogCopySchema = useMemo(() => cw(BOOK_COPY_SCHEMA), [cw]);
  const STYLE_GROUPS = useMemo(
    () => catalogStyleGroups
      .filter(g => isStyleGroupAvailable(features, g.id))
      .map(g => ({ ...g, fields: g.fields.filter(f => isStyleFieldAvailable(features, f.key)) }))
      .filter(g => g.fields.length > 0 || !BOOK_STYLE_GROUPS.find(raw => raw.id === g.id)?.fields.length),
    [catalogStyleGroups, features],
  );
  const COPY_SCHEMA = useMemo(
    () => catalogCopySchema
      .filter(g => isCopyGroupAvailable(features, g.group))
      .map(g => ({ ...g, fields: g.fields.filter(f => isCopyFieldAvailable(features, f.key)) }))
      .filter(g => g.fields.length > 0),
    [catalogCopySchema, features],
  );
  // Style controls measure "changed" against the starter the shop was made from (themeSwitch.styleDefaults).
  const starterBase = useMemo(() => styleDefaults(design, defaults), [design?.themeBase, design?.themeLibraryPreset, defaults]);
  const starter = starterNameOf(design);
  // The starter's own lines, offered beside their fields on a real shop ("Idea from Larder", starterIdeas.ts).
  const ideas = useMemo(() => starterIdeas(design), [design]);
  // Search titles in Pages are measured in the draft's tab-title format (Text & labels › Site & sharing).
  const pageTitleFormat = useCallback((title: string) => getCopy(design, "siteTitleFormat", { title }), [design]);
  const [savedDraft, setSavedDraft] = useState<any>(design);
  const [published, setPublished] = useState<any>(() => normalizeDesign(settings?.design, defaults));
  /** The design that is live right now (settings/website). Fresh from the server, normalised like the rest. */
  const readPublished = useCallback(async () => normalizeDesign(await adminApi.getLiveDesign(), defaults), [defaults]);
  const [pages, setPages] = useState<any[]>([]);
  const [pageLoadError, setPageLoadError] = useState(false);
  const [pagesRead, setPagesRead] = useState(false);
  const [pageBusy, setPageBusy] = useState(false);
  const [books, setBooks] = useState<any[]>([]);
  const booksRef = useRef(books); booksRef.current = books;
  // Link / book / category / page pickers search what Studio already loaded (StudioPickers.tsx).
  // Blocks from apps added in Settings › Apps (plan phase 4.5), kept by the platform in settings/website.appBlocks.
  const appBlocks = useMemo(() => cleanAppBlocks(settings?.appBlocks), [settings?.appBlocks]);
  const pickerData = useMemo(() => ({ books, pages, categories: design?.categories || [], collections: shopCollections(settings?.collections), appBlocks, ownFonts: ownFonts(design) }), [books, pages, design?.categories, settings?.collections, appBlocks, design?.ownFonts]); // eslint-disable-line react-hooks/exhaustive-deps
  // The page open in Studio › Pages with unsaved edits — shown in the preview only, never saved from here.
  const [draftPage, setDraftPage] = useState<any | null>(null);
  // Where you were last time (this browser): page, workspace, device. Never the zoom: a page left at 50% looked broken the next day.
  const uiKey = uiStateKey(import.meta.env.BASE_URL, auth.currentUser?.uid || "local-preview");
  const [remembered] = useState(() => ({ ...loadUiState(uiKey), ...(initialLocation || {}), ...(initialLocation?.templateId && !initialLocation.showGlobal ? { showGlobal: false } : {}) }));
  const [leftTab, setLeftTab] = useState<LeftTab>((initialLocation?.leftTab as LeftTab) || "sections");
  const [templateId, setTemplateId] = useState(remembered.templateId || "heroPage");
  // Read by the preview message handler, which is not re-created on every page switch.
  const templateIdRef = useRef(templateId); templateIdRef.current = templateId;
  const [showGlobal, setShowGlobal] = useState(remembered.showGlobal === true);
  // Which shared section group Page edits while `showGlobal` (under the header, above the footer, pop-up).
  const [globalGroup, setGlobalGroup] = useState<SectionGroupKey>(isGroupSurface(remembered.globalGroup || "") ? remembered.globalGroup as SectionGroupKey : "globalSections");
  // A phone opens on the phone preview: a 1200px page drawn 390px wide can't be read or tapped. A remembered or linked
  // device still wins.
  const [device, setDevice] = useState<keyof typeof DEVICE_W>(() => remembered.device || (typeof window !== "undefined" && window.matchMedia?.("(max-width: 767px)").matches ? "mobile" : "desktop"));
  const [zoom, setZoom] = useState<Zoom>("fit");
  // Desktop preview screen (Laptop 1200 / Large laptop 1440 / Big monitor 1920). Widens by itself when
  // Content width or the shop header width wouldn't fit, so a wider column actually shows (previewWidth.ts).
  const [desktopWidth, setDesktopWidth] = useState<DesktopWidth>(isDesktopWidth(remembered.desktopWidth) ? remembered.desktopWidth : 1200);
  /** Said above the page while it is shown smaller, bigger or wider than usual, with the way back. */
  const otherSize = zoom !== "fit" ? `You're seeing the page at ${zoom}% of its size.` : device === "desktop" && desktopWidth !== 1200 ? `You're seeing the page on a screen ${desktopWidth} wide.` : "";
  const canvasWidth = device === "desktop" ? desktopWidth : parseInt(DEVICE_W[device], 10);
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 767px)").matches);
  const narrowRef = useRef(narrow); narrowRef.current = narrow;
  const deviceRef = useRef(device); deviceRef.current = device;
  useEffect(() => {
    const media = window.matchMedia?.("(max-width: 767px)");
    if (!media) return;
    const update = () => setNarrow(media.matches);
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [turningOn, setTurningOn] = useState<string | null>(null);
  const restoredSectionRef = useRef(false);
  useEffect(() => {
    if (restoredSectionRef.current || !initialLocation?.sectionId || showGlobal) return;
    const found = getSections(design, { kind: "template", id: sectionHome(templateId) }).find(s => s.id === initialLocation.sectionId);
    restoredSectionRef.current = true;
    if (found) {
      setSelectedId(found.id);
      setMobilePanel("settings");
    }
  }, [initialLocation?.sectionId, showGlobal, design, templateId]);
  const [adding, setAdding] = useState<number | null>(null);
  /** Add opened from Find anything › Draft with AI: it starts there. */
  const [addWithAi, setAddWithAi] = useState(false), [addFind, setAddFind] = useState("");
  useEffect(() => { if (adding === null) { setAddWithAi(false); setAddFind(""); } }, [adding]);
  const [blockId, setBlockId] = useState<string | null>(null);
  const [mode, setMode] = useState<"edit" | "browse">("edit");
  // Which panel shows: the list or a workspace ("outline"), what is picked ("settings"), or only the page ("preview").
  // A phone lays them over the page; on a computer the panel sits beside it, and is there only when it is one of the first two.
  const [mobilePanel, setMobilePanel] = useState(initialLocation?.leftTab ? "outline" : "preview");
  const [sheetSize, setSheetSize] = useState<"half" | "tall">("half");
  const sheetDragRef = useRef<{ y: number; moved: boolean } | null>(null);
  /** A photo clicked on the page (computers): the panel shows Choose a photo for it. */
  /** One piece of words clicked on the page, whose own short panel is open. */
  const [piece, setPiece] = useState<Piece | null>(null);
  /** Choosing a built-in page's photo (StudioPagePart.tsx). */
  const [pagePhoto, setPagePhoto] = useState(false);
  const [photoPick, setPhotoPick] = useState<{ sectionId: string; blockId: string | null; key: string; /** Choosing the photo phones get. */ phone?: boolean; /** The page can show this photo closer. */ crop?: boolean } | null>(null);
  // First link click swallowed in Edit mode: tell the owner once per browser how to follow links (Browse mode).
  const [linkHint, setLinkHint] = useState(false);
  // The section list's search and filters, and the preview's screen width and zoom: both wait in a ⋯ menu until asked for.
  const [outlineTools, setOutlineTools] = useState(false);
  const [viewTools, setViewTools] = useState(false);
  const linkHintShown = useRef(false);
  useEffect(() => { if (mode !== "edit") setLinkHint(false); }, [mode]);
  useEffect(() => { if (!linkHint) return; const t = setTimeout(() => setLinkHint(false), 12000); return () => clearTimeout(t); }, [linkHint]);
  // A category of Style and the thing open inside it (its topic's id, styleTopics.ts); opening a category starts at its list.
  const [{ styleCategory, styleList }, setStylePlace] = useState<{ styleCategory: string | null; styleList: string | null }>({ styleCategory: null, styleList: null });
  const setStyleCategory = (id: string | null, list: string | null = null) => setStylePlace({ styleCategory: id, styleList: list });
  // Text & labels: the group, and the thing in it whose words are open. Opening a group always starts at its list of things.
  const [{ textCategory, textList }, setTextPlace] = useState<{ textCategory: string | null; textList: string | null }>({ textCategory: null, textList: null });
  const setTextCategory = (group: string | null, list: string | null = null) => setTextPlace({ textCategory: group, textList: list });
  // Field Find anything is jumping to, so its collapsed sub-section opens first.
  const [fieldFocus, setFieldFocus] = useState<{ key: string; nonce: number } | null>(null);
  /** The words just clicked on the page: the open section shows that box. */
  const [sectionField, setSectionField] = useState<{ sectionId: string; key: string; nonce: number } | null>(null);
  const [tipsNonce, setTipsNonce] = useState(0);
  const sidebarScrollRef = useRef<HTMLDivElement>(null);
  // Opening (or leaving) a category starts at its top; Find anything then scrolls to its field.
  // Each rail tab remembers how far it was scrolled; coming back through the rail puts the owner back there.
  const tabScroll = useRef<Record<string, number>>({});
  const restoreScrollFor = useRef<string | null>(null);
  useEffect(() => {
    const back = restoreScrollFor.current === leftTab ? tabScroll.current[leftTab] || 0 : 0;
    restoreScrollFor.current = null;
    sidebarScrollRef.current?.scrollTo?.({ top: back });
  }, [styleCategory, styleList, textCategory, textList, leftTab]);
  const [styleSearch, setStyleSearch] = useState("");
  // Region clicked in the preview → a pinned "Editing: <label>" card with only that region's controls.
  const [styleFocus, setStyleFocus] = useState<{ id: string; label: string } | null>(null);
  const [focus, setFocus] = useState<StudioFocus>({ id: null, nonce: 0 });
  const [styleScope, setStyleScope] = useState<"all" | "page">("all");
  const [askedProduct, setProductSlug] = useState(remembered.productSlug || "");
  // Before the first products, the starter's samples fill the pages being designed (standInProducts.ts). `books` stays the
  // shop's own: what shoppers get, what is checked and published, and what the pickers offer.
  const [samplesOff, setSamplesOff] = useState(remembered.samplesOff === true), [booksRead, setBooksRead] = useState(false);
  const [welcomed, setWelcomed] = useState(remembered.welcomed === true);
  const mayStandIn = !beforeShop && booksRead && features.states.starterproducts === "on";
  const allSamples = useMemo(() => (mayStandIn ? standInProducts(design, books, shopSells) : []), [mayStandIn, design?.themeBase, books, shopSells]); // eslint-disable-line react-hooks/exhaustive-deps
  const samples = samplesOff ? NO_SAMPLES : allSamples, openingLook = features.states.openingday === "on";
  const stageBooks = useMemo(() => (samples.length ? [...books, ...samples] : books), [books, samples]);
  const productSlug = booksRead ? shownProduct(stageBooks, askedProduct) : askedProduct, sampleProduct = samples.find(s => s.slug === productSlug);
  const [collectionSlug, setCollectionSlug] = useState(remembered.collectionSlug || "publications");
  const [previewStatus, setPreviewStatus] = useState<"loading" | "ready" | "error">("loading");
  const [previewRevision, setPreviewRevision] = useState(0);
  const [versions, setVersions] = useState<ThemeVersion[]>([]);
  // Online store's "new version is ready" (`starter=1`) and Studio's own notice open Version history on Compare with the starter.
  const [historyOpen, setHistoryOpen] = useState(initialLocation?.starter === true);
  const [historyOnStarter, setHistoryOnStarter] = useState(initialLocation?.starter === true);
  // ⋯ › Share a preview link: the draft as it is when the dialog opens.
  const [shareDraft, setShareDraft] = useState<{ name: string; design: any } | null>(null);
  const [historyPreview, setHistoryPreview] = useState<ThemeVersion | null>(null);
  // Studio › Designs › Preview: a whole theme shown in the canvas without touching the draft.
  const [themePreview, setThemePreview] = useState<{ id: string; label: string; design: any; books?: any[] } | null>(null);
  // The last theme switch's report (Themes › What carried over), kept until dismissed or another look replaces it.
  const [previewAt, setPreviewAt] = useState<number>();
  // Plan changes (StudioPlan.tsx): the calendar and Try it first, over the page. `day` opens it on that moment again.
  const [plan, setPlan] = useState<{ tab: PlanTab; startWith?: string; day?: number } | null>(null);
  // Ask the Helper: its chat beside the page. `helperDesign` is the design with its waiting changes, drawn but in no draft.
  const [helperOpen, setHelperOpen] = useState(initialLocation?.helper === true && !!helper && !beforeShop);
  const [helperDesign, setHelperDesign] = useState<any>(null);
  const [helperSide, setHelperSide] = useState<"before" | "after">("after");
  const [helperPublish, setHelperPublish] = useState(0);
  const [confirmAction, setConfirmAction] = useState<"publish" | "discard" | null>(null);
  const [checksOpen, setChecksOpen] = useState(false);
  // Flexible composition being arranged on the preview's grid (3.0 phase 3), or null.
  const [arrangeId, setArrangeId] = useState<string | null>(null);
  // Workbench (3.0 phase 1): docked under the preview on tablets and computers; remembered per browser.
  const [workbench, setWorkbench] = useState<{ open: boolean; tab: WorkbenchTab }>(() => ({ open: remembered.workbenchOpen === true, tab: remembered.workbenchTab || "setup" }));
  const [healthRun, setHealthRun] = useState(0);
  const [healthIssues, setHealthIssues] = useState<number | null>(null);
  const [phoneSeen, setPhoneSeen] = useState(remembered.phoneSeen === true);
  const [publishedNow, setPublishedNow] = useState(false);
  const [copiedSection, setCopiedSection] = useState<Section | null>(null);
  // Block library 3.0: the copied block, the section the block picker is adding to, and the block pointed at in it
  // (shown in the preview only, never in the draft or history).
  const [copiedBlock, setCopiedBlock] = useState<BlockClip | null>(null);
  // Brand kit (3.0 phase 6): the panel is open, and the choice it is showing on the canvas (preview only).
  const [brandKit, setBrandKit] = useState(false);
  const [brandChoice, setBrandChoice] = useState<BrandKitChoice | null>(null);
  useEffect(() => { if (!brandKit) setBrandChoice(null); }, [brandKit]);
  // The four steps (round three phase 3), opened from Essentials. A new shop's Studio (`#designer?yours=1`) opens on the
  // page itself with the green prompt under it instead (yoursPrompt.ts), and the first-visit tour stays out of its way.
  const [makeIt, setMakeIt] = useState(false);
  const guided = useRef(initialLocation?.yours === true).current;
  const [lookSeen, setLookSeen] = useState(remembered.lookSeen === true);
  // The phone beside the page while the header or footer is open (StudioPhoneBeside), with the last page state sent.
  const [phoneBeside, setPhoneBeside] = useState(remembered.phoneBeside !== false);
  const [wholeSite, setWholeSite] = useState(remembered.wholeSite === true);
  const roomBeside = useRoomBeside();
  const besideRef = useRef<PhoneBesideHandle>(null), lastState = useRef<ReturnType<typeof buildPreviewState> | null>(null);
  const latestState = useCallback(() => lastState.current, []);
  // Style › Site styles (round three phase 5): ready-made palettes and font pairings, opened from Essentials.
  /** Look: the ready looks. It gives way to one setting or one group of settings opened from anywhere. */
  const [lookOn, setLookOn] = useState(false);
  useEffect(() => { if (!lookOn && !styleCategory && !styleFocus) sidebarScrollRef.current?.scrollTo?.({ top: 0 }); }, [lookOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Opened once from the link: a reload opens Studio as usual.
    if (typeof window === "undefined") return;
    for (const flag of ["yours", "starter"] as const) {
      if (!initialLocation?.[flag] || !new RegExp(`[?&]${flag}=1`).test(window.location.hash)) continue;
      try { window.history.replaceState(null, "", window.location.hash.replace(new RegExp(`([?&])${flag}=1&?`), "$1").replace(/[?&]$/, "")); } catch { /* the panel still opened */ }
    }
    if (initialLocation?.starter) loadVersions();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Switching workspace closes the brand kit (and its preview); its choices are not saved until Apply.
  const brandTabRef = useRef<string | null>(null);
  const [blockPicker, setBlockPicker] = useState<string | null>(null);
  const [blockCandidate, setBlockCandidate] = useState<any>(null);
  const pickerWasOpen = useRef(false);
  useEffect(() => {
    if (blockPicker) { pickerWasOpen.current = true; return; }
    setBlockCandidate(null);
    if (!pickerWasOpen.current) return;
    pickerWasOpen.current = false;
    // The preview may still have the try-on block selected: point it back at the real selection.
    if (blockId === BLOCK_CANDIDATE_ID) setBlockId(null);
    try { iframeRef.current?.contentWindow?.postMessage({ type: "HIGHLIGHT_SECTION", instanceId: selectedId, blockId: blockId === BLOCK_CANDIDATE_ID ? null : blockId, scroll: false }, window.location.origin); } catch { /* ignore */ }
  }, [blockPicker]); // eslint-disable-line react-hooks/exhaustive-deps
  // A section's look (Style / Layout / Visibility settings) copied from the outline, to paste onto others.
  const [copiedStyle, setCopiedStyle] = useState<Record<string, any> | null>(null);
  // "Move to…" dialog: sections to another page, or a block to another section.
  const [moveDialog, setMoveDialog] = useState<null | { kind: "sections"; ids: string[] } | { kind: "block"; sectionId: string; blockId: string }>(null);
  const [moveDest, setMoveDest] = useState("");
  const [findOpen, setFindOpen] = useState(false);
  const goToRef = useRef<(entry: SearchEntry) => void>(() => {});
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [openPage, setOpenPage] = useState<{ slug: string; nonce: number } | null>(initialLocation?.writing ? { slug: initialLocation.writing, nonce: 1 } : null);
  const [fillSeoRequest, setFillSeoRequest] = useState(0);
  const inlineEditingRef = useRef(false);
  const afterTypingRef = useRef<(() => void) | null>(null);
  /** A top-bar press while words are being typed keeps the words first, then does what was pressed. */
  const afterTyping = (run: () => void) => {
    if (!inlineEditingRef.current) { run(); return; }
    afterTypingRef.current = run;
    try { iframeRef.current?.contentWindow?.postMessage({ type: "FINISH_TEXT" }, window.location.origin); } catch { /* the wait below still runs it */ }
    setTimeout(() => { if (afterTypingRef.current === run) { afterTypingRef.current = null; inlineEditingRef.current = false; setInlineEditing(null); run(); } }, 800);
  };
  const [inlineEditing, setInlineEditing] = useState<string | null>(null);
  // What the preview actually rendered (Header · Page · Footer · Pop-overs) and the part under the pointer.
  const [structure, setStructure] = useState<PageStructure | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  // A built-in part of the page (header, buy card, bag…) open in the inspector, instead of a section.
  const [selectedElement, setSelectedElement] = useState<ElementRef | null>(null);
  // Where a smaller part was opened from (its section, and piece), so its way back goes there.
  const [elementParent, setElementParent] = useState<{ key: string; sectionId: string; blockId: string | null; label: string } | null>(null);

  const [toast, setToast] = useState<Toast>(null);
  const [askConfirm, confirmNode] = useConfirm();
  const [askText, promptNode] = usePrompt();
  // Studio › Media (2.4): the image library, also behind every image field's "Choose from library".
  const mediaLib = useMediaLibrary();
  const [copyFilter, setCopyFilter] = useState("");
  // Saved designs stay readable for Media's "where it's used" (the owner manages them on Online store).
  // Which colour versions of each starter the control room offers (control-room/starterSites.js), for Site styles.
  const starterChoice = usePlatformStarters(!beforeShop);
  const [savedThemes] = useState<SavedTheme[]>(() => (Array.isArray(settings?.savedThemes) ? settings.savedThemes : []));
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const postPreview = (message: any) => { try { iframeRef.current?.contentWindow?.postMessage(message, window.location.origin); } catch { /* preview not ready */ } };
  const designRef = useRef(design);
  designRef.current = design;

  // Alternate book/collection templates (Studio 2.8) join the page list as "Book page · Poetry".
  const altTemplates = useMemo((): PageTemplateMeta[] => ALT_BASES.flatMap(base => alternatesFor(design, base).map(t => ({
    id: altSurface(base, t.id), label: `${ALT_BASE_LABELS[base]} · ${t.name}`,
    description: `The “${t.name}” ${ALT_BASE_LABELS[base].toLowerCase()} template.`, previewMode: (base === "productPage" ? "product" : "collection") as any,
  }))), [design.alternateTemplates]); // eslint-disable-line react-hooks/exhaustive-deps
  // Built-in pages take the shop's words ("Book page" is "Product page"); a page the owner named keeps its name.
  // Only pages whose feature is currently on are listed.
  const templates = useMemo(
    () => [...buildPageTemplates(pages, { includeDrafts: true }).map(t => t.pageSlug ? t : cw(t)), ...altTemplates]
      .filter(t => isTemplateAvailable(features, t.id)),
    [pages, altTemplates, cw, features],
  );
  const template = templates.find((t) => t.id === templateId) || templates[0];
  // Collection alternates bring sections only (their page styles follow the default collection page).
  useEffect(() => { if (parseAltSurface(template.id)?.base === "collectionPage") setStyleScope("all"); }, [template.id]);
  // "This page only" belongs to the page it was chosen on. However the canvas moves to another page (page picker,
  // a followed link, Pages › Show, a section on another page, the every-page group), Studio goes back to All pages and says so.
  const scopePageRef = useRef(`${template.id}|${showGlobal}`);
  const scopeNoteBySelfRef = useRef(false);
  useEffect(() => {
    const now = `${template.id}|${showGlobal}`;
    if (scopePageRef.current === now) return;
    scopePageRef.current = now;
    if (styleScope !== "page") return;
    setStyleScope("all");
    // Back says it in its own message (one toast slot): don't replace "Back to …" with this one.
    if (scopeNoteBySelfRef.current) { scopeNoteBySelfRef.current = false; return; }
    say("ok", "Back to All pages: changes now apply to every page.");
  }, [template.id, showGlobal]);
  const target: SectionTarget = showGlobal ? { kind: "global", group: globalGroup } : { kind: "template", id: sectionHome(template.id) };
  const sections = getSections(design, target);
  const selected = sections.find((s) => s.id === selectedId) || null;
  // A page the owner wrote whose words are parts of their own: the look of plain pages never reaches it (quietSettings.ts).
  const pageOfParts = isPageTemplateId(template.id) && sections.some(showsPageWords) && !sections.some(followsPageLook);
  // Photos and buying (the product page's own part): its pieces belong to the template on screen, an alternate's included.
  const productSurface = isProductSurface(template.id) ? template.id : "productPage";
  const productSurfaceRef = useRef(productSurface); productSurfaceRef.current = productSurface;
  /** Goes to the page a section is on. The shop page and the categories share one list, so a category page stays where it is. */
  const openSurface = (surface: string) => { if (sectionHome(templateIdRef.current) !== surface) setTemplateId(surface); };
  /** The pieces inside a page's main part (Photos and buying, or the shop page's Products). */
  const piecesOf = (d: any, type: string) => partPieces(d, type, productSurfaceRef.current, shopWords("book") === "book");
  useEffect(() => {
    if (!selected) { setBlockId(null); return; }
    if (isPagePart(selected.type)) {
      if (blockId && !(isRequiredPart(selected.type) && partPieces(design, selected.type, productSurface).has(blockId))) setBlockId(null);
      return;
    }
    const blocks = selected.settings[getBlocksKey(selected.type)] || selected.settings.blocks || [];
    if (blockId && !findBlock(blocks, blockId)) setBlockId(null);
  }, [selected, blockId, design, productSurface]);
  const colorSchemes = design.colorSchemes?.length ? design.colorSchemes : DEFAULT_COLOR_SCHEMES;
  const surfaceIds = useMemo(
    () => [...STATIC_SURFACES, ...templates.filter((t) => t.pageSlug || isAltSurface(t.id)).map((t) => t.id)],
    [templates],
  );
  const dirtyDraft = useMemo(() => !sameDesign(design, savedDraft), [design, savedDraft]);
  const unpublished = useMemo(() => !sameDesign(design, published), [design, published]);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toastSeq = useRef(0);
  // While the pointer or keyboard focus is on the message it is being read: no timer runs (a new message arriving
  // under the pointer waits too); the timer starts when both have left.
  const toastHeld = useRef({ hover: false, focus: false });
  const armToast = (id: number, ms: number) => {
    clearTimeout(toastTimer.current);
    if (toastHeld.current.hover || toastHeld.current.focus) return;
    toastTimer.current = setTimeout(() => setToast(t => (t?.id === id ? null : t)), ms);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  // A closed message can't send mouseleave/blur: forget the hold so the next message times out normally.
  useEffect(() => { if (!toast) toastHeld.current = { hover: false, focus: false }; }, [toast]);
  const say = (kind: "ok" | "warn" | "err", text: string, action?: ToastAction) => {
    const id = ++toastSeq.current;
    setToast({ kind, text, action, id });
    clearTimeout(toastTimer.current);
    if (kind === "ok" || action) armToast(id, toastDuration(text, Boolean(action)));
  };
  useEffect(() => {
    if (!features.ready || showGlobal) return;
    if (!isTemplateAvailable(features, templateId)) {
      setTemplateId("heroPage");
      setSelectedId(null);
      setBlockId(null);
      say("ok", "That feature is off, so we opened your Home page.");
    }
  }, [features, showGlobal, templateId]); // eslint-disable-line react-hooks/exhaustive-deps
  const histRef = useRef(hist); histRef.current = hist;
  /** A toast's "Undo" undoes exactly the change the toast names: call it right after that `change(…)`. It records the
   *  design the change produced; if anything else has changed since (another edit, Undo/Redo), it refuses and points
   *  the owner at step-by-step Undo instead of undoing a different change. */
  const undoAction = (): ToastAction => {
    const expect: { present?: any; past?: any[] } = {};
    // Queued after the change's own update, so it sees the design that change produced.
    setHist(h => { expect.present = h.present; expect.past = h.past; return h; });
    return {
      label: "Undo", expect,
      run: () => {
        const h = histRef.current;
        // The same step may have absorbed a follow-up edit of the same field (coalescing keeps `past` as it was), e.g. the
        // rich-text editor rewriting the HTML into its own form: that is still the change this toast names.
        if (expect.present === undefined || !h.past.length || (h.present !== expect.present && h.past !== expect.past)) {
          say("err", "That change is no longer the latest one. Use Undo (Ctrl+Z) step by step, or ⋯ menu › Version history.");
          return;
        }
        setHist(cur => cur.present === expect.present ? undo(cur) : cur);
      },
    };
  };
  /** Toolbar / shortcut / Find Undo and Redo: a toast's Undo would no longer name the latest change, so it goes. */
  const stepHistory = (dir: "undo" | "redo") => {
    setHist(dir === "undo" ? undo : redo);
    setToast(t => t?.action?.expect ? null : t);
  };

  // Studio AI writing (3.0 phase 8): a rewrite lands through the field's own onChange, then this adds the toast.
  const aiNotifyRef = useRef<StudioAiValue["notify"]>(() => {});
  aiNotifyRef.current = (kind, text, opts) => {
    if (kind === "ok" && typeof opts?.undo === "function") { say("ok", text, { label: "Undo", run: opts.undo }); return; }
    if (kind === "ok" && opts?.undo) { say("ok", text, undoAction()); return; }
    if (opts?.needsKey && !runsOnColophon()) { say("err", text, { label: "Open AI settings", run: () => window.open(`${window.location.pathname}${window.location.search}#settings/general`, "_blank", "noopener") }); return; }
    say(kind, text);
  };
  const aiSiteName = getCopy(design, "siteName");
  const aiOn = useAiWriter();
  // None while the shop helper is off (a Colophon shop): every Rewrite and Draft with AI button reads this and hides.
  const aiValue = useMemo<StudioAiValue | null>(() => (aiOn ? { notify: (...args) => aiNotifyRef.current(...args), siteName: aiSiteName } : null), [aiOn, aiSiteName]);

  // load pages + books for the preview pickers
  const loadPages = useCallback(async () => {
    setPageLoadError(false);
    try { setPages(await adminApi.getPages() || []); }
    catch { setPageLoadError(true); say("err", "Could not load your pages for the preview. Check your connection and retry."); }
    setPagesRead(true);
  }, []);
  /** The shop's products, on the same collision-safe routes as the storefront (missing or shared slugs use the product's id). */
  const loadBooks = useCallback(async () => {
    const all = await adminApi.getCategoryBooks() as any[];
    const published = resolveProductRoutes((all || []).filter(x => x.status === "published" || !x.status));
    setBooks(published); setBooksRead(true);
    return published;
  }, []);
  useEffect(() => {
    loadPages();
    void loadBooks().catch(() => say("err", "Could not load preview products. Reopen the designer to retry."));
  }, [loadPages]);
  // Media's delete guard reads the retained versions itself (they may not be loaded in History yet).
  // Custom book fields (Books › Book fields) — offered by "Connect to a detail" in the inspector.
  const [bookFields, setBookFields] = useState<BookFieldDef[]>([]);
  useEffect(() => {
    let live = true;
    Promise.resolve(adminApi.getBookFields?.()).then(list => { if (live && Array.isArray(list)) setBookFields(list); }).catch(() => { /* none yet: built-in details still connect */ });
    return () => { live = false; };
  }, []);
  const dynamicSourcesValue = useMemo(() => ({ fields: bookFields }), [bookFields]);
  const fetchVersions = useCallback(() => adminApi.listThemeVersions() as Promise<ThemeVersion[]>, []);
  const fetchStoredDesigns = useCallback(() => adminApi.listStoredDesigns(), []);
  // Version history (3.1) and the Publish / Discard dialogs describe differences in Studio's own words.
  const diffContext = useMemo((): DiffContext => ({
    templates, sectionName: (type: string) => getSectionMeta(type)?.label, sectionFields: (type: string) => getSectionFields(type),
  }), [templates]);
  const normalizeForDiff = useCallback((d: any) => normalizeDesign(d, defaults), [defaults]);
  /** The Publish / Discard lists: how many changes there are, and one line each (the first few). */
  const publishSummary = (from: any, to: any) => {
    const items = diffDesigns(normalizeForDiff(from), normalizeForDiff(to), diffContext);
    return { count: items.length, lines: summariseDiff(items) };
  };
  const loadVersions = useCallback(async () => {
    try { setVersions(await adminApi.listThemeVersions() as ThemeVersion[]); }
    catch { say("err", "Could not load version history. Check your connection and try again."); }
  }, []);

  // Every edit is one undo step with a name ("Undo: Move Newsletter up"); typing in one field merges.
  const finished = useCallback((from: any, to: any) => syncSharedLists(from, normalizeDesign(clearOldHides(from, to), defaults)), [defaults]);
  const change = useCallback((fn: (d: any) => any, meta?: { label?: string; coalesce?: string; session?: boolean }) =>
    setHist((h) => { const next = finished(h.present, fn(h.present)); return sameDesign(next, h.present) ? h : commit(h, next, meta); }), [finished]);
  const setList = (fn: (l: Section[]) => Section[], meta?: { label?: string; coalesce?: string }) => change((d) => {
    const before = getSections(d, target), after = fn(before);
    // Added, pasted or copied while looking at a category page: it shows there too (that page shares the shop page's list).
    const seen = !showGlobal && template.id === "collectionPage" ? new Set(before.map(s => s.id)) : null;
    return setSections(d, target, seen ? after.map(s => seen.has(s.id) || s.settings?.showOn ? s : { ...s, settings: { ...s.settings, showOn: "all" } }) : after);
  }, meta);
  // Adding to a custom page makes its fixed title/text a movable Page content section first (see withPageText).
  const keepPageText = (l: Section[]) => target.kind === "template" ? withPageText(l, target.id, getSectionMeta("PageContentSection")?.defaults || {}) : l;
  // A named one-off action (a block move) gets its own undo step; typing merges into one.
  const patchSelected = (patch: Record<string, any>, meta?: { label: string; coalesce?: string }) => selectedId && setList((l) => patchSectionSettings(l, selectedId, patch),
    meta ? { label: meta.label, coalesce: meta.coalesce } : { label: `Edit ${selected ? sectionTitle(selected).label : "section"}`, coalesce: `patch:${selectedId}:${Object.keys(patch).sort().join(",")}` });
  // Try another design (starters rethink, step 6): the section flips to another design of its kind, words kept.
  const selectedDesigns = useMemo(
    () => selected ? designsToTry(selected, SECTION_REGISTRY as any[]).filter(d => isSectionDesignAvailable(features, d)) : [],
    [selected?.id, selected?.type, features],
  );
  const asDesign = (id: string) => id === currentDesignId(selected!) ? selected! : withDesign(selected!, id, SECTION_REGISTRY as any[], getBlocksKey, blockFieldKeys, getSectionFields as any) as Section;
  const changeDesign = (id: string) => {
    if (!selected) return;
    const picked = selectedDesigns.find(d => d.id === id), label = picked ? layoutName(picked) : "another layout";
    const waiting = keptWords(asDesign(id));
    setList((l) => l.map(s => s.id === selected.id ? withDesign(s, id, SECTION_REGISTRY as any[], getBlocksKey, blockFieldKeys, getSectionFields as any) as Section : s), { label: `Change layout to ${label}` });
    setBlockId(null);
    say("ok", waiting ? `Now showing “${label}”. It has no place for your ${waiting}, so we kept that for your next layout.` : `Now showing “${label}”. Your ${kindOf(selected.type) === "products" ? "words and products" : "words and photos"} came along.`, undoAction());
  };
  const saveSharedBlock = (id: string, name: string) => {
    if (!selected) return;
    const key = getBlocksKey(selected.type), blocks = selected.settings[key] || selected.settings.blocks || [];
    const source = findBlock(blocks, id); if (!source) return;
    const shared: SharedBlock = { id: newId(), name, sectionType: selected.type, block: { ...JSON.parse(JSON.stringify(source)), sharedBlockId: undefined }, updatedAt: new Date().toISOString() };
    change(d => {
      const nextSections = patchSectionSettings(getSections(d, target), selected.id, { [key]: mapBlock(blocks, id, b => ({ id: b.id, sharedBlockId: shared.id, grid: b.grid, responsive: b.responsive })) });
      return setSections({ ...d, sharedBlocks: [...(d.sharedBlocks || []), shared] }, target, nextSections);
    });
    say("ok", `“${name}” is now linked and reusable.`);
  };
  const insertSharedBlock = (shared: SharedBlock) => {
    if (!selected) return;
    const key = getBlocksKey(selected.type);
    patchSelected({ [key]: [...(selected.settings[key] || selected.settings.blocks || []), { id: newId(), sharedBlockId: shared.id }] });
    say("ok", `Linked “${shared.name}” to this section.`);
  };
  const patchSharedBlock = (sharedId: string, patch: Record<string, any>) => change(d => ({
    ...d,
    sharedBlocks: (d.sharedBlocks || []).map((shared: SharedBlock) => shared.id === sharedId
      ? { ...shared, block: { ...shared.block, ...patch }, updatedAt: new Date().toISOString() } : shared),
  }));
  // Reusable lists (FAQ, team, quotes, stockists): saved, shown and stopped per section; every edit is kept in step by syncSharedLists.
  const sharedLists: SharedList[] = design.sharedLists || [];
  const listSurface = () => selected ? findSectionOwner(designRef.current, selected.id)?.surface : undefined;
  const saveSectionList = (name: string) => {
    const surface = listSurface(); if (!selected || !surface) return;
    change(d => saveAsList(d, surface, selected.id, { id: newId(), name }), { label: `Save “${name}” as a list` });
    say("ok", `“${name}” is saved. Show it in another section with “Show a saved list here”; a change in one place changes every one.`);
  };
  const linkSectionList = (listId: string) => {
    const surface = listSurface(); if (!selected || !surface) return;
    const name = sharedLists.find(l => l.id === listId)?.name || "the list";
    change(d => linkList(d, surface, selected.id, listId), { label: `Show “${name}”` });
    setBlockId(null);
    say("ok", `This section now shows “${name}”.`, undoAction());
  };
  const unlinkSectionList = () => {
    const surface = listSurface(); if (!selected || !surface) return;
    change(d => stopUsingList(d, surface, selected.id), { label: "Stop using the list here" });
    say("ok", "This section keeps its items as its own now; the list and its other places are unchanged.", undoAction());
  };
  const listProps = selected && listKindOf(selected.type) ? {
    lists: sharedLists, uses: (id: string) => listUsage(designRef.current, id).length,
    onSave: saveSectionList, onLink: linkSectionList, onUnlink: unlinkSectionList,
    onRename: (id: string, name: string) => change(d => renameList(d, id, name), { label: "Rename list" }),
    onDelete: (id: string) => {
      const name = sharedLists.find(l => l.id === id)?.name || "The list";
      change(d => deleteList(d, id), { label: "Delete list" });
      say("ok", `“${name}” is deleted. Every section that showed it keeps its items.`, undoAction());
    },
  } : undefined;
  const setStyle = (path: string, value: any) => change((d) => lastPickShows(applyGlobalStyle(d, path, value, surfaceIds), path, value), { label: `Change ${shopWords(settingLabel(path))}`, coalesce: `style:${path}` });
  /** Clears every template-only control at once (one undo step), so the template's own look comes back. */
  const resetTemplateDetails = () => {
    const keys = templateDetailsSet(designRef.current);
    if (!keys.length) return;
    change(d => keys.reduce((next, key) => applyGlobalStyle(next, key, undefined, surfaceIds), d), { label: "Reset template details" });
    say("ok", "Template details reset.", undoAction());
  };
  /** Text & labels edits; Reset to default offers Undo, which puts the owner's own wording back. */
  const setCopy = (key: string, value: string | undefined) => {
    const prev = designRef.current.copy?.[key];
    setStyle('copy.' + key, value);
    if (value === undefined && typeof prev === "string") say("ok", "Label reset to default.", { label: "Undo", run: () => setStyle('copy.' + key, prev) });
  };
  // The French words (about a seventh of Studio's code) load only when the owner switches language, so Studio opens faster.
  const setShopLanguage = async (language: "en" | "fr") => {
    if (shopLanguageOf(designRef.current) === language) return;
    let withShopLanguage: typeof import("./shopLanguageSwitch").withShopLanguage;
    try { ({ withShopLanguage } = await import("./shopLanguageSwitch")); }
    catch (error) { say("err", friendlyError(error, "switch the language")); return; }
    if (shopLanguageOf(designRef.current) === language) return;
    change((d) => withShopLanguage(d, language), { label: language === "fr" ? "Switch the shop to French" : "Switch the shop to English" });
    say("ok", language === "fr" ? "French words added to the draft. Publish to make them live." : "French words taken out of the draft. Words you rewrote are kept.", undoAction());
  };
  // Brand kit (3.0 phase 6): open the panel beside the preview; Apply writes every choice as one undoable change.
  const openBrandKit = () => {
    setAdding(null); setBlockPicker(null); setThemePreview(null); setHistoryPreview(null);
    setMobilePanel("outline"); setBrandKit(true);
  };
  const applyBrandKit = (choice: BrandKitChoice) => {
    setBrandKit(false);
    change((d) => brandKitDesign(d, choice, getSectionMeta, shopWords), { label: "Apply brand kit" });
    if (choice.home === "starter") { setTemplateId("heroPage"); setShowGlobal(false); }
    say("ok", "Brand kit applied to the draft — Publish to make it live.", undoAction());
  };
  // The press's own edits over their starter, listed in Version history › Compare with the starter (worked out only while it is open).
  const ownEditsList = useMemo(() => (historyOpen ? ownEdits(design, defaults) : []), [historyOpen, design, defaults]);
  /** Version history › Compare with the starter › Use the starter's: undo own edits back to the starter (plan 3.5). */
  const resetOwnEdits = (items: SwitchItem[]) => {
    if (!items.length) return;
    change((d) => resetToLook(d, items), { label: items.length === 1 ? `Use the starter's ${items[0].label}` : `Use the starter's settings for ${items.length} changes` });
    say("ok", items.length === 1 ? `“${items[0].label}” is the starter's again.` : `${items.length} settings are the starter's again.`, undoAction());
  };
  /** A release changed the press's starter (starterVersions.ts): the newer version, its notes and the version numbers. */
  const lookUpdate = useMemo(() => starterUpdate(design), [design]);
  /** The starter (or older look) the website began from, named for Compare with the starter. */
  const starterName: string = typeof design?.themeBase?.name === "string" ? design.themeBase.name.trim() : "";
  const [lookUpdateSeen, setLookUpdateSeen] = useState(false);
  /** Themes › Preview it: the newer version with every own edit on top, in the canvas only; the draft doesn't change. */
  const previewLookUpdate = (on: boolean) => {
    if (!on || !lookUpdate) { setThemePreview(null); return; }
    setThemePreview({ id: LOOK_UPDATE_PREVIEW, label: lookUpdate.to > lookUpdate.from ? `${lookUpdate.name}, version ${lookUpdate.to}` : `${lookUpdate.name} (new version)`, design: updateLookKeepingEdits(designRef.current, defaults, lookUpdate.theme, surfaceIds) });
  };
  /** Themes › Update look: a release changed the press's theme; take the new version and lay their edits back on. */
  const updateOwnLook = (theme: any) => {
    const kept = ownEdits(designRef.current, defaults).length;
    const name = styledName(theme);
    setThemePreview(null);
    change((d) => updateLookKeepingEdits(d, defaults, theme, surfaceIds), { label: `Update “${name}”` });
    say("ok", `“${name}” updated in the draft${kept ? `; your ${kept} change${kept === 1 ? "" : "s"} stayed on top` : ""}. Publish to make it live.`, undoAction());
  };
  useEffect(() => {
    if (brandTabRef.current !== null && brandTabRef.current !== leftTab) { setBrandKit(false); setMakeIt(false); }
    brandTabRef.current = leftTab;
  }, [leftTab]);
  // A theme/version preview shows a different design in the canvas. Any edit to the draft (inspector,
  // canvas, undo, live sync) ends it, so the canvas never keeps showing the preview over a change.
  const previewedDesignRef = useRef(design);
  useEffect(() => {
    if (previewedDesignRef.current === design) return;
    previewedDesignRef.current = design;
    setThemePreview(null);
    setHistoryPreview(null);
  }, [design]);

  const setScopedStyle = (group: string, path: string, value: any) => {
    if (WIDTH_KEYS.has(path) && device === "desktop" && value != null) setDesktopWidth(w => screenForWidth(w, Number(value)));
    if (styleScope === "page" && PAGE_STYLE_GROUPS.has(group)) change(d => lastPickShows(applyPageStyle(d, template.id, path, value), path, value));
    // Most looks also name one font for the whole website, which would win over the reading font picked here.
    else if (path === "bodyFont" && value && design.font) change(d => applyGlobalStyle(applyGlobalStyle(d, "font", undefined, surfaceIds), path, value, surfaceIds), { label: "Change the reading font" });
    else setStyle(path, value);
  };

  const renderStyleField = (g: StyleGroup, field: StyleField, write = (path: string, value: any) => setScopedStyle(g.id, path, value)) => {
    const f = schemeFieldOptions(cw(field), colorSchemes);
    const local = styleScope === "page" && PAGE_STYLE_GROUPS.has(g.id);
    const region = REGION_GROUPS.find(group => group.id === g.id)?.regions.find(r => f.key.startsWith('regions.' + r.id));
    const values = { ...design.regions, ...(local ? design[template.id]?.regions : {}) };
    const own = readStyle(local ? design[template.id] : design, f.key);
    const suffix = region ? f.key.slice(('regions.' + regionKey(region.id, "", regionFieldDevice(f.key))).length) : "";
    const effective = region ? regionValue(values, region.id, suffix, regionFieldDevice(f.key))
      : (local ? readStyle(design[template.id], f.key) : undefined) ?? readStyle(design, f.key) ?? readStyle(defaults, f.key);
    const differs = !region && !local && isChanged(f, design, starterBase);
    // A starter's own value counts as unchanged; resetting puts the starter's value back (styleDefaults).
    const fromStarter = differs && starter && readStyle(design.themeBase.look, f.key) !== undefined;
    // All pages shows the shop-wide value; say so when the previewed page draws its own instead.
    const pageOwn = !region && !local && !showGlobal ? fieldPageOverride(design, template.id, f.key) : null;
    const tuned = region ? null : fineTuneConflict(design, f.key, "productPage");
    const templateNote = region ? null : templateOnlyNote(f.key, design);
    const waiting = region ? null : unmetNeed(f.key, design);
    // Another choice decides this one now (quietSettings.ts): say which, and offer the way back.
    const quiet = region || waiting ? null : quietSetting(f.key, { ...design, ...(local && design[template.id]), onPageOfParts: pageOfParts, productsShown: stageBooks.length });
    // Changed here: one small arrow beside the name puts it back to what it follows.
    const back = region || local ? (own === undefined ? null : { to: local ? "Use the all-pages value" : "Use the larger screen's value", value: undefined })
      : differs ? { to: fromStarter ? `Use ${starter}'s value` : "Reset to default", value: defaultFor(f, starterBase) } : null;
    const undo = back ? { label: `${back.to}: ${f.label}`, tip: back.to, run: () => write(f.key, back.value) } : undefined;
    return (
      <div key={f.key} className="studio-field" data-style-key={f.key} data-template-only={templateNote ? "" : undefined} data-waits={waiting?.key} data-quiet={quiet?.id}>
        {/* Said once, above the first template-only control in a list (studio.css hides it on the ones after). */}
        {templateNote && <p className="studio-template-note" data-template-note role="note">{templateNote}</p>}
        {waiting && <div className="studio-field-status" data-needs={waiting.key}>
          <small>These settings show on your website once “{waiting.label}” is on.</small>
          <button type="button" className="studio-reset" aria-label={`Turn on ${waiting.label}`}
            onClick={() => change(d => writeDesignValue(d, waiting.key, true, "all"), { label: `Turn on ${waiting.label}` })}>Turn it on</button>
        </div>}
        {quiet && <div className="studio-field-status" data-quiet-note={quiet.id}>
          <small>{shopWords(quiet.say)}</small>
          {quiet.way && <button type="button" className="studio-reset"
            onClick={() => change(d => lastPickShows(writeDesignValue(d, quiet.way!.key, quiet.way!.value, "all"), quiet.way!.key, quiet.way!.value), { label: quiet.way!.label })}>{quiet.way.label}</button>}
        </div>}
        <FieldStateContext.Provider value={{ undo, name: f.short && shopWords(f.short) }}>
          <SectionFieldEditor field={f as any} value={effective ?? f.defaultValue}
            onChange={v => { turnCheckout(f.key); write(f.key, v); }}
            uploadFile={uploadStudioImage} />
        </FieldStateContext.Provider>
        {WIDTH_KEYS.has(f.key) && !design.fullWidth && <small className="studio-field-note" data-width-note>
          {device !== "desktop" ? `Phones and tablets always use their whole screen; switch the preview to Desktop to see this width.`
            : fillsScreen(desktopWidth, Number(effective ?? f.defaultValue)) ? `This width fills the ${desktopWidth}px preview screen. Pick a wider Screen width above the preview to see it.`
            : `Preview screen: ${desktopWidth}px wide. Smaller screens show the column at their own width.`}
        </small>}
        {pageOwn && <div className="studio-field-status" data-page-own>
          <small>{template.label} uses its own value: <b>{shownValue(pageOwn.value)}</b>. The preview shows that.</small>
          <button type="button" className="studio-reset" aria-label={`Use the all-pages value on ${template.label}: ${f.label}`}
            onClick={() => change(d => writeDesignValue(d, f.key, undefined, { surface: template.id }), { label: `Use the all-pages ${shopWords(settingLabel(f.key))}` })}>Use the all-pages value</button>
        </div>}
        {tuned && <div className="studio-field-status" data-fine-tune-wins>
          <small>Fine-tune one element › <b>{tuned.label}</b> sets its own value ({shownValue(tuned.value)}), which is drawn instead of this.</small>
          <button type="button" className="studio-reset" aria-label={`Clear the ${tuned.label} element setting so ${f.label} applies`}
            onClick={() => change(d => tuned.paths.reduce((next, path) => applyGlobalStyle(next, path, undefined, surfaceIds), d), { label: `Clear ${tuned.label} element setting` })}>Use this control instead</button>
        </div>}
        {!region && !local && (() => {
          const idea = ideaFor(ideas, "look", f.key, effective);
          return idea && <div className="studio-field-status studio-idea" data-starter-idea={f.key}>
            <small>Idea from {ideas!.starter}: “{idea}”</small>
            <button type="button" className="studio-reset" aria-label={`Use the idea from ${ideas!.starter}: ${f.label}`}
              onClick={() => setScopedStyle(g.id, f.key, idea)}>Use it</button>
          </div>;
        })()}
      </div>
    );
  };

  /** For the topics under More choices: what a switch says now, and how many settings of a topic are the owner's own. */
  const settingValues = useMemo(() => ({
    value: (key: string) => (styleScope === "page" ? readStyle(design[template.id], key) : undefined) ?? readStyle(design, key) ?? readStyle(defaults, key) ?? FIELD_DEFAULTS.get(key),
    changed: (f: StyleField) => !f.key.startsWith("regions.") && isChanged(f, design, starterBase),
  }), [design, template.id, styleScope, starterBase]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The things to choose from in a category of Style, or in the one element being fine-tuned. */
  const topicsIn = (category: string | null, focus: { id: string; label: string } | null, at: RegionDevice = device): DrawnTopic[] => {
    const group = STYLE_GROUPS.find(g => g.id === (focus?.id || category));
    if (!group) return [];
    if (!focus) return REGION_GROUPS.some(r => r.id === group.id) ? [] : styleTopicsFor(group);
    const region = REGION_GROUPS.find(g => g.id === focus.id)?.regions.find(r => r.label === focus.label), pattern = STYLE_TARGET_FIELDS[focus.label];
    if (region) return topicsFor("", regionStyleFields(group, region.id).filter(f => regionFieldDevice(f.key) === at).map(field => ({ group, field })));
    return pattern ? topicsFor("", STYLE_GROUPS.flatMap(g => g.fields.filter(f => pattern.test(f.key)).map(field => ({ group: g, field })))) : styleTopicsFor(group);
  };
  const topicOf = (category: string, focus: { id: string; label: string } | null, key?: string, at?: RegionDevice) =>
    key ? topicsIn(category, focus, at).find(t => t.fields.some(x => x.field.key === key))?.id ?? null : null;
  const openRegion = (id: string, label: string, previewDevice?: RegionDevice) => {
    if (previewDevice) setDevice(previewDevice);
    setStyleSearch(""); setStyleCategory(id); setStyleFocus({ id, label });
    setLeftTab("style"); setSelectedId(null); setBlockId(null);
  };
  const resetRegion = (group: string, id: string) => change(d => REGION_SUFFIXES.reduce((next, suffix) => {
    const path = 'regions.' + regionKey(id, suffix, device);
    return styleScope === "page" && PAGE_STYLE_GROUPS.has(group)
      ? applyPageStyle(next, template.id, path, undefined) : applyGlobalStyle(next, path, undefined, surfaceIds);
  }, d));

  // The shop's own categories (sub-categories as "Parent › Child"), then its collections, for Preview collection.
  const shownCollections = useMemo(() => shopCollections(settings?.collections).filter((c: any) => !c.hidden), [settings?.collections]);
  const previewCollections = useMemo(() => {
    const cats = normalizeCategories(Array.isArray(design.categories) ? design.categories : [...CATEGORIES]);
    const own = cats.filter((c: any) => c?.name).map((c: any) => {
      const parent = parentOf(c, cats);
      const parentName = parent ? cats.find((p: any) => p.id === parent)?.name : "";
      return { slug: slugify(c.name), label: parentName ? `${parentName} › ${c.name}` : c.name };
    });
    return [...own, ...shownCollections.map((c: any) => ({ slug: c.slug, label: c.name }))];
  }, [design.categories, shownCollections]);

  const pickerList = useMemo(() => pickerOptions({ templates, books: stageBooks, collections: previewCollections }), [templates, stageBooks, previewCollections]);
  const pickedPage = currentOption(pickerList, { templateId: template.id, showGlobal, productSlug, collectionSlug });
  // A shop whose bag is a page of its own shows it at /cart: the bar says so, and picking any page leaves it again.
  const [onBagPage, setOnBagPage] = useState(false);
  const pickerCurrent = onBagPage && pickedPage && !showGlobal ? { ...pickedPage, label: "Bag" } : pickedPage;
  // Choosing a page keeps the current workspace (Style stays open on the new page).
  /** All pages, as pictures over the page (computers). */
  const [pagesOpen, setPagesOpen] = useState(false);
  const [newPageRequest, setNewPageRequest] = useState(0);
  // Add a page: the finished pages as pictures, over All pages. Closing All pages closes it too.
  const [addingPage, setAddingPage] = useState(false);
  useEffect(() => { if (!pagesOpen) setAddingPage(false); }, [pagesOpen]);
  const openAddPage = () => { setPagesOpen(true); setAddingPage(true); };
  const pickPage = (o: PickerOption) => {
    setPagesOpen(false);
    setSelectedId(null); setBlockId(null);
    if (o.global) { setShowGlobal(true); return; }
    setShowGlobal(false); setTemplateId(o.templateId);
    if (onBagPage) { setOnBagPage(false); iframeRef.current?.contentWindow?.location.replace(previewUrlRef.current); }
    if (o.productSlug) setProductSlug(o.productSlug);
    if (o.collectionSlug) setCollectionSlug(o.collectionSlug);
  };
  useEffect(() => {
    saveUiState(uiKey, { leftTab, templateId, showGlobal, globalGroup, device, desktopWidth, productSlug, collectionSlug,
      workbenchOpen: workbench.open, workbenchTab: workbench.tab, ...(phoneSeen ? { phoneSeen } : {}), ...(welcomed ? { welcomed } : {}), ...(lookSeen ? { lookSeen } : {}), ...(phoneBeside ? {} : { phoneBeside }), ...(wholeSite ? { wholeSite } : {}), ...(samplesOff ? { samplesOff } : {}) });
  }, [uiKey, leftTab, templateId, showGlobal, globalGroup, device, desktopWidth, productSlug, collectionSlug, workbench, phoneSeen, lookSeen, phoneBeside, wholeSite, samplesOff, welcomed]);
  useEffect(() => { if (device === "mobile") setPhoneSeen(true); }, [device]);

  // ── preview wiring ──
  // "Custom pages" (the shared page sections) previews the custom page last shown, not always the first one,
  // so selecting a shared section on "About" keeps the canvas on About.
  const [sharedPageSlug, setSharedPageSlug] = useState<string | null>(null);
  useEffect(() => { if (template.pageSlug) setSharedPageSlug(template.pageSlug); }, [template.pageSlug]);
  // The blog page: its list, or its newest post while "Each post" is being designed.
  const [blogPost, setBlogPost] = useState(false);
  const keepPanel = useRef(false);
  useEffect(() => { setBlogPost(false); }, [template.id]);
  // Checkout: its form (null), or the page a shopper sees after paying, by how the order stands.
  const [after, setAfter] = useState<AfterPaying | null>(null);
  // Before paying: the form as usual (null), or with something wrong, such as a card that did not go through or an empty bag.
  const [trouble, setTrouble] = useState<string | null>(null);
  useEffect(() => { if (template.id !== "cartPage") { setAfter(null); setTrouble(null); } }, [template.id]);
  const previewUrl = useMemo(() => {
    const base = window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, "");
    const withQ = (p: string) => `${base}${p}${p.includes("?") ? "&" : "?"}preview=true`;
    return withQ(previewPath(template, { productSlug, collectionSlug, sharedPageSlug, pages, blogPost, after, trouble }));
  }, [template.id, template.pageSlug, productSlug, collectionSlug, pages, sharedPageSlug, blogPost, after, trouble]);
  const previewUrlRef = useRef(previewUrl); previewUrlRef.current = previewUrl;
  // Another page opens inside the shop that is already loaded, as a link in it would. Only a shop that hasn't loaded yet,
  // that hit an error, or that was used as a shopper (a search, an open bag, a filled-in form) is loaded again from the start (a new `load`).
  const [frame, setFrame] = useState({ url: previewUrl, load: 0 }), frameReady = useRef(false), browsed = useRef(false), framed = useRef({ url: previewUrl, again: previewRevision });
  useLayoutEffect(() => {
    const win = iframeRef.current?.contentWindow, was = framed.current;
    if (was.url === previewUrl && was.again === previewRevision) return;
    framed.current = { url: previewUrl, again: previewRevision };
    // Checkout reads whether it was paid once, as it opens: from its form to a page after paying, or back, it is loaded from the start.
    const sides = [was.url, previewUrl].map(url => new URL(url)).filter(url => url.pathname.endsWith("/checkout")).map(url => url.searchParams.has("success"));
    const bothCheckout = sides.length === 2 && sides[0] !== sides[1];
    if (was.again === previewRevision && !bothCheckout && frameReady.current && win && openInFrame(win, previewUrl, !browsed.current)) return;
    frameReady.current = false; browsed.current = mode === "browse"; setFrame(f => ({ url: previewUrl, load: f.load + 1 }));
  }, [previewUrl, previewRevision]);

  // ── Pictures of the shop's own pages and parts (pageCamera.ts): Add a part, All pages ──
  const cameraRef = useRef<PageCamera | null>(null);
  /** The page two designs differ on: the one being designed first, then the home page, then any other. */
  const differingPage = (a: any, b: any) => {
    const changed = (id: string) => !sameDesign(getSections(a, { kind: "template", id }), getSections(b, { kind: "template", id }));
    return [template, ...templates.filter(t => t.id === "heroPage"), ...templates].find(t => changed(t.id)) || template;
  };
  useEffect(() => () => { cameraRef.current?.dispose(); cameraRef.current = null; }, []);
  const camera = () => (cameraRef.current ??= createPageCamera());
  const pictureState = useRef<(d: any, at?: number, page?: any, products?: any[]) => ReturnType<typeof buildPreviewState>>(null!);
  // What every preview and picture gets beside the design: the owner's own product details, bookings, and open feature page data.
  const bookingEngineOn = features.states.bookings === "on" || features.states.classes === "on";
  const bookings = useDesignerBookings({ sells: shopSells, live: bookingEngineOn && effectiveSettings?.bookingsLive === true, starter: String(design?.themeBase?.id || ""),
    standIn: bookingEngineOn && !beforeShop && features.states.starterproducts === "on", hidden: samplesOff, opened: withFeaturesOff(effectiveSettings)?.bookingsLive != null });
  const featurePreviewData = useDesignerFeatureData(template.id, features);
  const [previewSettings, shopperSettings] = useMemo(() => {
    const base = previewSettingsWithFeatures(effectiveSettings, features);
    const hasFeatureData = Object.keys(featurePreviewData).length > 0;
    const withBookings = (shown: typeof bookings.stage) => bookFields.length || (bookingEngineOn && shown) || hasFeatureData
      ? {
          ...base,
          ...(bookFields.length ? { bookFields } : {}),
          ...(bookingEngineOn && shown ? { previewBookings: shown } : {}),
          ...(hasFeatureData ? featurePreviewData : {}),
        }
      : base;
    const stage = withBookings(bookings.stage);
    return [stage, bookings.shopper === bookings.stage ? stage : withBookings(bookings.shopper)];
  }, [effectiveSettings, features, bookFields, bookingEngineOn, bookings.stage, bookings.shopper, featurePreviewData]);
  // With the shop's own `products` a picture is what shoppers get, so its services are the shop's own too.
  pictureState.current = (d, at, page, products) => buildPreviewState(products ? shopperSettings : previewSettings, previewDesignWithFeatures(scheduledPreview(d, at), featuresRef.current), withDraftPage(withDraftPage(pages, draftPage), page), products ?? stageBooks);
  /** Each part drawn by the shop, alone on the home page, in the draft's look. [] when the list was closed first. */
  const drawParts = useCallback(async (parts: Section[], wanted: () => boolean) => {
    const shown = parts.map((part, i) => ({ ...part, id: `studio-picture-${i}`, hidden: false }));
    const taken = await camera().parts("/", pictureState.current(writeSections(designRef.current, "heroPage", shown)), shown.map(x => x.id), wanted);
    return wanted() ? shown.map(x => taken[x.id] ?? null) : [];
  }, []);
  /** Pages already pictured, kept until the design, the products or the pages change. */
  const pagePictures = useRef({ of: [] as unknown[], taken: new Map<string, Snap | null>() });
  // The whole website shows the pages as wide as the page being designed: a computer's or a phone's.
  const wholePhone = pagesOpen && wholeSite && !narrow && device === "mobile";
  const pageOf = useCallback(async (card: PageCard, wanted: () => boolean) => {
    const of = [designRef.current, stageBooks, pages, previewSettings], kept = pagePictures.current;
    if (of.some((x, i) => x !== kept.of[i])) pagePictures.current = { of, taken: new Map() };
    const { taken } = pagePictures.current, path = previewPath({ id: card.templateId, pageSlug: card.pageSlug }, { productSlug, collectionSlug, sharedPageSlug, pages });
    const key = wholePhone ? `phone ${path}` : path;
    if (!taken.has(key)) {
      const snap = await camera().page(path, pictureState.current(designRef.current), wanted, wholePhone ? 390 : undefined);
      if (!wanted()) return null;
      taken.set(key, snap);
    }
    return taken.get(key) ?? null;
  }, [stageBooks, pages, settings, productSlug, collectionSlug, sharedPageSlug, wholePhone, wholeSite && design]); // eslint-disable-line react-hooks/exhaustive-deps

  /** A page in any design, as it is at a moment (Plan changes). `against` = shown beside that design, so both show the page that differs. */
  const designPicture = useCallback((d: any, at: number | undefined, wanted: () => boolean, against?: any) => {
    const shown = against ? differingPage(against, d) : template;
    return camera().page(previewPath(shown, { productSlug, collectionSlug, sharedPageSlug, pages }), pictureState.current(d, at), wanted);
  }, [template.id, template.pageSlug, productSlug, collectionSlug, sharedPageSlug, pages]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The page being designed, as it would look with another look on (Look). */
  const lookPicture = useCallback((d: any, wanted: () => boolean) =>
    camera().page(previewPath(template, { productSlug, collectionSlug, sharedPageSlug, pages }), pictureState.current(d), wanted, PART_WIDTH),
  [template.id, template.pageSlug, productSlug, collectionSlug, sharedPageSlug, pages]); // eslint-disable-line react-hooks/exhaustive-deps

  // Full-screen "Preview in new tab" windows listen on this channel (features/site/previewTab.ts).
  const channelRef = useRef<BroadcastChannel | null>(null);
  const tabSeenRef = useRef(false);
  const draftStatusRef = useRef<"unsaved" | "draft" | "live">("live");
  draftStatusRef.current = dirtyDraft ? "unsaved" : unpublished ? "draft" : "live";
  const sendPreviewState = useCallback(() => {
    if (inlineEditingRef.current) return;
    const current = designRef.current;
    const candidateOwner = blockCandidate && blockPicker ? findSectionOwner(current, blockPicker) : null;
    const previewDesign = historyPreview?.design || themePreview?.design || (helperDesign && helperSide === "after" && helperDesign) || (candidateOwner ? withBlockCandidate(current, blockPicker!, getBlocksKey(candidateOwner.section.type), blockCandidate)
      : brandChoice ? brandKitDesign(current, brandChoice, getSectionMeta, shopWords)
      : current);
    // The shop's own product details go along, so connected details and the Details tab show in the preview.
    let state: ReturnType<typeof buildPreviewState>;
    try { state = buildPreviewState(mode === "edit" || previewDesign === themePreview?.design ? previewSettings : shopperSettings, previewDesignWithFeatures(scheduledPreview(previewDesign, previewAt), featuresRef.current), withDraftPage(pages, draftPage), previewDesign === themePreview?.design && themePreview?.books ? themePreview.books : mode === "edit" ? stageBooks : books); }
    catch (err) { console.warn("[Studio] preview snapshot could not be built", err); return; }
    try {
      deliverPreviewState(iframeRef.current?.contentWindow, state, window.location.origin);
      lastState.current = state;
      besideRef.current?.show(state);
    } catch (err) { console.warn("[Studio] preview delivery failed", err); }
    // The View website tab shows the draft itself (never an Add-section try-out, a theme being previewed or a brand-kit
    // trial) plus whether it is saved, so its banner can say so. Built only once a tab has said hello.
    if (channelRef.current && tabSeenRef.current) {
      try {
        const tabState = previewAt === undefined && previewDesign === current && !samples.length && previewSettings === shopperSettings ? state : buildPreviewState(shopperSettings, previewDesignWithFeatures(current, featuresRef.current), withDraftPage(pages, draftPage), books);
        channelRef.current.postMessage({ ...tabState, studioStatus: draftStatusRef.current });
      } catch (err) { console.warn("[Studio] preview tab delivery failed", err); }
    }
  }, [previewAt, historyPreview, themePreview, helperDesign, helperSide, previewSettings, shopperSettings, features, pages, books, stageBooks, mode, draftPage, blockCandidate, blockPicker, brandChoice]); // eslint-disable-line react-hooks/exhaustive-deps
  const sendPreviewRef = useRef(sendPreviewState);
  sendPreviewRef.current = sendPreviewState;
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const bc = new BroadcastChannel(PREVIEW_CHANNEL);
    channelRef.current = bc;
    bc.onmessage = (e) => { if (e.data?.type === "PREVIEW_READY") { tabSeenRef.current = true; sendPreviewRef.current(); } };
    return () => { bc.close(); channelRef.current = null; };
  }, []);
  // View website shows the page as shoppers get it: no forced layout (?template=…), and Studio-only test pages
  // (the missing-page route, checkout with a sample bag, a book page with no book chosen) open the home page instead.
  const viewWebsiteUrl = useMemo(() => {
    const base = window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, "");
    const alt = parseAltSurface(template.id)?.base;
    const id = alt || template.id;
    const path = id === "productPage" && productSlug && !sampleProduct ? productHref(productSlug)
      : id === "collectionPage" && collectionSlug ? `/collections/${collectionSlug}`
      : id === "storefront" ? "/?catalog=true"
      : ["wishlistPage", "accountPage", "trackingPage", "bookingsPage", "eventsPage", "classesPage", "supportPage", "membershipPage", "rentalsPage", "setsPage", "journalPage"].includes(id) ? ({ wishlistPage: "/wishlist", accountPage: "/account", trackingPage: "/track", bookingsPage: "/book", eventsPage: "/events", classesPage: "/classes", supportPage: "/support", membershipPage: "/membership", rentalsPage: "/rentals", setsPage: "/sets", journalPage: "/journal" } as Record<string, string>)[id]
      : id === "page" || template.pageSlug ? (new URL(previewUrl).pathname.replace(import.meta.env.BASE_URL.replace(/\/$/, ""), "") || "/")
      : "/";
    return `${base}${path}${path.includes("?") ? "&" : "?"}preview=true`;
  }, [template.id, template.pageSlug, productSlug, sampleProduct, collectionSlug, previewUrl]);
  const openPreviewTab = () => { window.open(viewWebsiteUrl, "_blank"); };
  // Saving or publishing changes what the View website tab's banner says, even when the design itself didn't change.
  useEffect(() => { if (tabSeenRef.current) sendPreviewRef.current(); }, [dirtyDraft, unpublished]);
  // The page follows every change as it is made (previewPace.ts).
  const [pace] = useState(() => createPreviewPace(() => sendPreviewRef.current()));
  useEffect(() => { pace.start(); return () => pace.stop(); }, [pace]);
  useEffect(() => { pace.ask(); }, [design, sendPreviewState, pace]);
  // Tell the preview which strings are editable copy, so a click types in them.
  const sendCopyMap = useCallback(() => {
    const items = COPY_SCHEMA.flatMap((g) => g.fields.map((f) => ({ key: f.key, group: g.group, label: f.label, multiline: Boolean(f.multiline), editable: !/[{}]/.test(designRef.current.copy?.[f.key] ?? DEFAULT_COPY[f.key] ?? ""), text: (designRef.current.copy?.[f.key] ?? DEFAULT_COPY[f.key] ?? "") })));
    try { iframeRef.current?.contentWindow?.postMessage({ type: "SET_COPY_MAP", items }, window.location.origin); } catch { /* ignore */ }
    const editable: any[] = [];
    const canvas: any[] = [];
    const photos: PhotoItem[] = [];
    const scanBlocks = (section: Section, blocks: any[], linked = false) => (blocks || []).forEach((block: any) => {
      const blockKeys = getBlockFields(section.type).map(f => f.key);
      for (const field of getBlockFields(section.type)) if (["text", "textarea", "html", "richtext"].includes(field.kind)) editable.push({ sectionId: section.id, blockId: block.id, shared: linked || Boolean(block.sharedBlockId), key: field.key, label: field.label, multiline: field.kind !== "text", format: ["html", "richtext"].includes(field.kind) ? "html" : undefined, editable: !isConnectedValue(block[field.key]) && (field.kind === "text" || field.kind === "textarea" || canInlineFormat(String(block[field.key] ?? "")) && ["html", "richtext"].includes(field.kind)), text: isDynamic(block[field.key]) ? "" : String(block[field.key] ?? ""), style: block.wordStyles?.[field.key], link: linkKeyFor(field.key, blockKeys) });
      canvas.push({sectionId:section.id,blockId:block.id,actions:contextCapabilities(designRef.current, section.id, block.id, getBlocksKey),gaps:[],bounds:{}});
      photos.push(...photosOf(block, getBlockFields(section.type), section.id, block.id, device === "mobile"));
      scanBlocks(section, block.children || [], linked || Boolean(block.sharedBlockId));
    });
    // Every section list the preview can render, including the header (under the header) and pop-up groups,
    // so their canvas toolbar and typing work like any other section's.
    const targets: SectionTarget[] = [{ kind: "global" }, { kind: "global", group: "headerSections" }, { kind: "global", group: "overlaySections" }, ...templates.map(t => ({ kind: "template", id: t.id }) as SectionTarget)];
    for (const target of targets) for (const section of getSections(designRef.current, target)) {
      // A page's built-in part: what it may do, and the same for each piece of Photos and buying.
      if (isPagePart(section.type)) {
        canvas.push({ sectionId: section.id, blockId: null, name: sectionTitle(section).label, above: section.type === SHOP_PART.type, actions: contextCapabilities(designRef.current, section.id, undefined, getBlocksKey), gaps: [], bounds: {} });
        if (!isRequiredPart(section.type)) continue;
        const pieces = piecesOf(designRef.current, section.type);
        for (const id of pieces.ids) canvas.push({ sectionId: section.id, blockId: id, piece: true, gaps: [], bounds: {}, name: shopWords(pieces.name(id)), actions: pieces.actions(id) });
        continue;
      }
      const gaps = getSectionFields(section.type).filter(f => GAP_KEYS.includes(f.key));
      canvas.push({sectionId:section.id,blockId:null,name:sectionTitle(section).label,actions:contextCapabilities(designRef.current,section.id,undefined,getBlocksKey),addBlock:Boolean(getSectionMeta(section.type)?.blockType),gaps:gaps.map(f=>f.key),bounds:Object.fromEntries(gaps.map(f=>[f.key,fieldBounds(f)]))});
      const sectionKeys = getSectionFields(section.type).map(f => f.key);
      for (const field of getSectionFields(section.type)) if (["text", "textarea", "html", "richtext"].includes(field.kind)) editable.push({ sectionId: section.id, blockId: null, key: field.key, label: field.label, multiline: field.kind !== "text", format: ["html", "richtext"].includes(field.kind) ? "html" : undefined, editable: !isConnectedValue(section.settings[field.key]) && (field.kind === "text" || field.kind === "textarea" || canInlineFormat(String(section.settings[field.key] ?? "")) && ["html", "richtext"].includes(field.kind)), text: isDynamic(section.settings[field.key]) ? "" : String(section.settings[field.key] ?? ""), style: section.settings.wordStyles?.[field.key], link: linkKeyFor(field.key, sectionKeys) });
      photos.push(...photosOf(section.settings, getSectionFields(section.type), section.id, null, device === "mobile"));
      scanBlocks(section, resolveSharedBlocks(section.settings[getBlocksKey(section.type)] || section.settings.blocks || [], designRef.current.sharedBlocks || []));
    }
    try { iframeRef.current?.contentWindow?.postMessage({ type: "SET_EDIT_MAP", items: editable }, window.location.origin); } catch { /* ignore */ }
    try { iframeRef.current?.contentWindow?.postMessage({ type: "SET_STYLE_TEXT_MAP", items: INLINE_STYLE_KEYS.map(key => ({ key, label: STYLE_GROUPS.flatMap(g => g.fields).find(f => f.key === key)?.label || "Shop name", multiline: key === "announcementText", editable: true })) }, window.location.origin); } catch { /* ignore */ }
    try { iframeRef.current?.contentWindow?.postMessage({type:"SET_CANVAS_MAP",items:canvas,device},window.location.origin); } catch { /* ignore */ }
    try { iframeRef.current?.contentWindow?.postMessage({ type: "SET_PHOTO_MAP", items: photos, panel: true }, window.location.origin); } catch { /* ignore */ }
  }, [templates, device, productSurface, narrow]); // eslint-disable-line react-hooks/exhaustive-deps
  // The edit map is a full scan of every section; run it only once typing/dragging settles, and when idle.
  useEffect(() => {
    let idle: number | undefined;
    const t = setTimeout(() => {
      const ric = (window as any).requestIdleCallback as undefined | ((cb: () => void, o?: { timeout: number }) => number);
      if (ric) idle = ric(sendCopyMap, { timeout: 1000 }); else sendCopyMap();
    }, 600);
    return () => { clearTimeout(t); if (idle !== undefined) (window as any).cancelIdleCallback?.(idle); };
  }, [design, sendCopyMap]);

  const onIframeLoad = () => {
    inlineEditingRef.current = false; setInlineEditing(null);
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) { setPreviewStatus("error"); return; }
      const s = doc.createElement("script");
      s.textContent = PREVIEW_BRIDGE_SOURCE;
      doc.head.appendChild(s);
    } catch { setPreviewStatus("error"); }
  };

  const highlight = useCallback((id: string | null, scroll = false, selectedBlock: string | null = blockId) => {
    try { iframeRef.current?.contentWindow?.postMessage({ type: "HIGHLIGHT_SECTION", instanceId: id, blockId: selectedBlock, scroll }, window.location.origin); } catch { /* ignore */ }
  }, [blockId]);
  // Add block: scroll the preview to the block being tried in its section (marked "Preview · not added yet").
  useEffect(() => {
    if (!blockCandidate || !blockPicker) return;
    const t = setTimeout(() => highlight(blockPicker, true, BLOCK_CANDIDATE_ID), 350);
    return () => clearTimeout(t);
  }, [blockCandidate]); // eslint-disable-line react-hooks/exhaustive-deps
  // Re-highlight right away when the selection changes, but only after edits settle when the design changes.
  useEffect(() => { highlight(selectedId); }, [selectedId, highlight]);
  useEffect(() => { if (selectedId) setSelectedElement(null); }, [selectedId]);
  // What is picked by then, not when the edit was made: a part clicked right after Undo lost its bar to the one picked before.
  const pickedNow = useRef({ selectedId, blockId }); pickedNow.current = { selectedId, blockId };
  useEffect(() => { const t = setTimeout(() => { highlight(pickedNow.current.selectedId, false, pickedNow.current.blockId); }, 250); return () => clearTimeout(t); }, [design]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (mode === "browse") browsed.current = true; iframeRef.current?.contentWindow?.postMessage({ type: "STUDIO_MODE", mode }, window.location.origin); }, [mode]);
  // A product shown sold out, on sale… while that is being styled (settingSamples.tsx). It goes only to the page being
  // edited, never into the draft or the View website tab, and stops while the owner tries the page as a shopper.
  const [askedSample, setAskedSample] = useState<ProductSample | null>(null), [offeredSample, setOfferedSample] = useState<ProductSample | null>(null), [samplesHidden, setSamplesHidden] = useState(false);
  const sampleNow = mode === "edit" && !historyPreview && !themePreview ? askedSample : null, sampleRef = useRef(sampleNow);
  sampleRef.current = sampleNow;
  useEffect(() => {
    postPreview({ type: "PRODUCT_SAMPLE", sample: sampleNow });
    if (!sampleNow || !selectedId) return;
    // Bring it into view where the page is scrolled past it, or where the piece was not on the page until now.
    const timer = setTimeout(() => {
      const part = iframeRef.current?.contentDocument?.querySelector(`[data-section-id="${CSS.escape(selectedId)}"]`), piece = blockId ? part?.querySelector(`[data-fm-block="${CSS.escape(blockId)}"]`) : part;
      const box = piece && (piece.firstElementChild || piece).getBoundingClientRect(), tall = iframeRef.current?.contentWindow?.innerHeight || 0;
      if (box && (box.top < 60 || box.top > tall - 260)) highlight(selectedId, true, blockId);
    }, 450);
    return () => clearTimeout(timer);
  }, [sampleNow]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The product a click on the page meant, while the part it sits in is still the one open. */
  const [clicked, setClicked] = useState<{ of: string; id?: string | null; slug?: string | null } | null>(null);
  const samplePage = useMemo(() => ({ show: setAskedSample, offer: setOfferedSample, hidden: samplesHidden, onHidden: setSamplesHidden,
    fits: (name: ProductSample) => {
      const b: any = stageBooks.find(x => x.slug === productSlug || x.id === productSlug), many = (b?.variants?.length ?? 0) > 1;
      return name === "choiceGone" ? many : name === "choices" ? !many : name === "addOns" ? !bookAddOns(b).length : name === "giftCard" ? !isGiftCardProduct(b) : name === "boxSet" ? !isBundle(b) && stageBooks.length > 1 : true;
    },
  }), [samplesHidden, stageBooks, productSlug]);
  // The bridge puts "Sample" on the starter's products and says where a clicked one is.
  const sampleSlugs = useMemo(() => samples.map(s => String(s.slug)), [samples]);
  // Said once beside the first row, with a place for the first product, unless the control room keeps the older stickers.
  const noProducts = booksRead && ownProducts(books).length === 0;
  const sampleMessage = { type: "SAMPLE_PRODUCTS", slugs: sampleSlugs, ...(openingLook ? { look: "line", ...(noProducts ? { first: [shopWords("Your first book"), "A photo, a name and a price", FIRST_SHAPE[String(design?.themeBase?.id)] || ""] } : {}) } : {}) };
  const sampleMessageRef = useRef(sampleMessage);
  sampleMessageRef.current = sampleMessage;
  useEffect(() => { postPreview(sampleMessageRef.current); }, [sampleSlugs, openingLook, noProducts]); // eslint-disable-line react-hooks/exhaustive-deps
  const sampleBookings = useMemo(() => [...bookings.services.map(s => s.id), ...bookings.people], [bookings.services, bookings.people]), sampleBookingsRef = useRef(sampleBookings);
  sampleBookingsRef.current = sampleBookings;
  useEffect(() => { postPreview({ type: "SAMPLE_BOOKINGS", ids: sampleBookings }); }, [sampleBookings]); // eslint-disable-line react-hooks/exhaustive-deps
  /** "Put your product here", beside the sample that was clicked; `service` when it was one of a price list ("" for any). */
  const [addHere, setAddHere] = useState<(AddHereSpot & { clicked: boolean; service?: string }) | null>(null);
  const serviceSpot = (id: string, at: AddHereSpot["at"], clicked: boolean) => ({ at, clicked, service: id, category: bookings.services.find(s => s.id === id)?.group || "" });
  /** A place on the page, on the screen: the page can be drawn smaller than it is. */
  const onScreen = (at: any): AddHereSpot["at"] => {
    const frame = iframeRef.current, b = frame?.getBoundingClientRect(), k = b && frame ? b.width / (frame.clientWidth || b.width) : 0;
    return b && at && typeof at.left === "number" ? { left: b.left + at.left * k, top: b.top + at.top * k, width: at.width * k, height: at.height * k } : null;
  };
  /** Asks the page for its first sample and opens beside it; a page without one gets the window in the middle. */
  const askToAdd = (service = false) => {
    setPagesOpen(false); if (mode !== "edit") setMode("edit");
    if ((service ? bookings.services : sampleSlugs).length && previewStatus === "ready") postPreview({ type: "SAMPLE_FIND", service });
    else setAddHere({ at: null, category: "", clicked: false, ...(service ? { service: "" } : {}) });
  };
  const serviceAdded = async (made: { id: string; name: string }, turnedOn: boolean) => {
    await bookings.reload();
    say("ok", `${made.name} is in your shop`, { label: "Undo", run: () => void (async () => {
      try {
        await bookingsAdmin("deleteService", { id: made.id });
        if (turnedOn) await bookingsAdmin("setLive", { live: false });
        await bookings.reload(); say("ok", "Taken out of your shop again");
      } catch { await bookings.reload(); say("err", "That couldn't be undone. Take it out in Bookings."); }
    })() });
  };
  const productsAdded = async (made: any[]) => {
    const name = made.length === 1 ? made[0].title : `${made.length} ${shopWords("books")}`;
    await loadBooks().catch(() => { /* saved all the same: the page shows them next time it is opened */ });
    say("ok", `${name} ${made.length === 1 ? "is" : "are"} in your shop`, { label: "Undo", run: () => void (async () => {
      try { for (const product of made) await adminApi.deleteBook(product.id); await loadBooks(); say("ok", `Taken out of your shop again`); }
      catch { await loadBooks().catch(() => {}); say("err", "That couldn't be undone. Take it out on the Products page."); }
    })() });
  };
  const hideSamples = () => { setAddHere(null); closePanel(); setSamplesOff(true); say("ok", "The samples are hidden", { label: "Show them", run: () => setSamplesOff(false) }); };
  const seeAsShopper = () => {
    if (template.id === "productPage" && sampleProduct) { say("warn", shopWords("This is a sample, so shoppers can't see this page until you add a book.")); return; }
    setPagesOpen(false); setPlan(null); if (narrow) closePanel(); setMode("browse");
  };
  // Arranging follows the selection: it stops when another section is chosen or Browse mode is on.
  useEffect(() => { if (arrangeId && (selectedId !== arrangeId || mode !== "edit")) setArrangeId(null); }, [selectedId, mode, arrangeId]);
  useEffect(() => {
    postPreview({ type: "GRID_ARRANGE", sectionId: arrangeId, device });
  }, [arrangeId, device, previewStatus, previewRevision]); // eslint-disable-line react-hooks/exhaustive-deps
  // A new page in the preview: its structure is re-read, and a part selected on the old page closes.
  useEffect(() => { setStructure(null); setHoverKey(null); if (!keepPanel.current) setSelectedElement(null); }, [previewUrl, previewRevision]);
  useEffect(() => { setPreviewStatus("loading"); const timer = setTimeout(() => setPreviewStatus(s => s === "loading" ? "error" : s), 15000); return () => clearTimeout(timer); }, [previewUrl, previewRevision]);

  // Open the settings behind a click-to-edit target (from the preview or the page structure).
  const openTarget = (target: string, label = "") => {
    const [kind, rest = ""] = target.split(":");
    if (kind === "menus" && rest.startsWith("header")) { setLeftTab("sections"); openHeader(rest === "header-main" ? "main" : "links", true); return; }
    if (kind === "menus" && (rest === "links" || rest.startsWith("footer"))) { setLeftTab("sections"); openFooter(rest === "footer-main" ? "main" : "links", true); return; }
    const tab: LeftTab | null = kind === "style" ? "style" : kind === "copy" ? "text" : kind === "menus" ? "menus" : kind === "pages" ? "pages" : null;
    if (!tab) return;
    setMobilePanel("outline");
    setSelectedId(null); setBlockId(null);
    // A part opened earlier (in the inspector) is not what the owner asked for now: close it so the path and Back stay true.
    // On computers settings share the left panel with the part's own, so the part closes there too.
    if (selectedElement) { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); }
    if (tab === "style") { setStyleSearch(""); setStyleCategory(EXTRA_STYLE_CATEGORIES[rest] || rest === "schemes" ? rest : null); }
    // Colour schemes open their whole page: a focused view holds only the pickers that use a scheme, never the schemes.
    const focused = tab === "style" && rest !== "schemes" && STYLE_GROUPS.some(g => g.id === rest);
    setStyleFocus(focused ? { id: rest, label: label || (STYLE_GROUPS.find(g => g.id === rest)?.title || rest) } : null);
    if (tab === "text") { setCopyFilter(""); setTextCategory(rest); }
    setLeftTab(tab);
    const panel = focused ? "style-focus" : target;
    setFocus(f => ({ id: target, nonce: f.nonce + 1 }));
    // The panel can mount a moment later (lazy tabs): look again before calling the button dead.
    const land = (tries: number) => setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-studio-panel="${CSS.escape(panel)}"]`);
      if (!el) { if (tries > 0) land(tries - 1); else reportDeadStudioLink(target, panel); return; }
      // Already in sight under its title: scrolling would only push the title out of the panel.
      const at = el.getBoundingClientRect().top; if (at < 0 || at > window.innerHeight * .5) el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.classList.add("studio-flash");
      setTimeout(() => el.classList.remove("studio-flash"), 1600);
    }, tries === 6 ? 120 : 200);
    land(6);
  };
  // Marketing › Search sends the owner straight to the home page's own words for Google.
  useEffect(() => {
    if (!initialLocation?.siteWords) return;
    openTarget("copy:Site & sharing");
    const timer = setTimeout(() => flashPanelRef.current('[data-copy-key="siteDefaultTitle"]'), 900);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // An admin page's "On your website", or its search, sent the owner to one setting or to Find.
  useEffect(() => {
    if (initialLocation?.find) setFindOpen(true);
    if (initialLocation?.after) openPaid(initialLocation.after);
    if (!initialLocation?.setting) return;
    const [groupId, list, key] = initialLocation.setting.split("/");
    goToRef.current({ id: "from-admin", kind: "style", title: "", where: "", keywords: "", target: { type: "style", groupId, list, key } });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Page structure rows: a built-in region opens its own controls, anything else its click-to-edit settings.
  // Open a built-in part in the inspector (Words · Style · Layout · Visibility); the preview outlines it.
  /** Clicking a built-in page's own photo opens the photos, as a photo in a section does. */
  const photoOf = (el: ElementRef) => el.label === PAGE_PHOTO;
  const openElement = (el: ElementRef, scroll = false) => {
    setSelectedId(null); setBlockId(null); setPagePhoto(photoOf(el)); setSelectedElement(el); setMobilePanel("settings");
    postPreview({ type: "SELECT_NODE", key: el.key, scroll });
  };
  /** "Header and menu": opens one of its views, with the matching part of the header outlined in the preview. */
  const openHeader = (view: HeaderView, scroll = false) => {
    const flat = (items: StructureItem[]): StructureItem[] => items.flatMap(i => [i, ...flat(i.children)]);
    const parts = flat(structure?.header || []);
    const labels = LABELS_OF[view.startsWith("link:") ? "links" : view] || LABELS_OF.main;
    const part = labels.map(l => parts.find(i => i.label === l && !i.hidden)).find(Boolean) || parts.find(i => i.label === "Header");
    openElement({ key: part?.key || `t:header:${view}`, label: part?.label || "Header", target: part?.target || "copy:Header", view }, scroll);
  };
  /** The same for the footer: clicking its links or its sign-up opens those, one step from the footer itself. */
  const openFooter = (view: FooterView, scroll = false) => {
    const flat = (items: StructureItem[]): StructureItem[] => items.flatMap(i => [i, ...flat(i.children)]);
    const parts = [...flat(structure?.footer || []), ...flat(structure?.main || []), ...flat(structure?.page || [])];
    const labels = FOOTER_LABELS_OF[/^(link:|addLink)/.test(view) ? "links" : view] || FOOTER_LABELS_OF.main;
    const part = labels.map(l => parts.find(i => i.label === l && !i.hidden)).find(Boolean) || parts.find(i => i.label === "Footer");
    openElement({ key: part?.key || "r:footerPanel", label: part?.label || "Footer", target: part?.target || "copy:Footer", footerView: view }, scroll);
  };
  // ── The two menus and what their links lead to (menuPlaces.ts) ───────────────────────────────
  const menus = useMemo(() => menuPlaces({ design, settings: effectiveSettings, pages }), [design, effectiveSettings, pages]);
  const [wanted, setWanted] = useState("");
  const openMenu = (at: MenuAt, view: string, want = "") => { setWanted(want); setLeftTab("sections"); if (at === "top") openHeader(view, true); else openFooter(view, true); };
  /** The button in a link's own settings that opens the thing it leads to. */
  const linkLeads = (to: string): { label: string; open: () => void } | null => {
    const lead = leadsTo(to, { pages, collections: beforeShop ? [] : shopCollections(settings?.collections), categories: (design?.categories || []).map((c: any) => slugify(catName(c))),
      productId: slug => beforeShop ? undefined : clickedProduct(books, { slug })?.id });
    if (lead?.kind === "page") return { label: "Open this page", open: () => { closeElement(); setLeftTab("pages"); setMobilePanel("outline"); setOpenPage({ slug: lead.slug, nonce: Date.now() }); } };
    if (lead?.kind === "collection") return { label: "Open this collection", open: () => openAdmin(`collections/${lead.id}`) };
    if (lead?.kind === "product") return { label: shopWords("Open this book"), open: () => openAdmin(`products/${lead.id}`) };
    if (lead) return { label: "Change your categories", open: () => openTarget("menus:categories") };
    // The website's own pages: the shop, order tracking, events and the rest.
    const at = to.startsWith("/") && !/^\/(page|products|books)\//.test(to) ? locationForPath(to).templateId : undefined;
    const own = /^\/(collections\/all$|\?catalog)/.test(to) ? "storefront" : at === "collectionPage" || (at === "heroPage" && to !== "/") ? undefined : at;
    return own && own !== template.id && templates.some(t => t.id === own) ? { label: "Open this page", open: () => { closeElement(); setShowGlobal(false); setSelectedId(null); setBlockId(null); setTemplateId(own); setLeftTab("sections"); } } : null;
  };
  // An admin page asked for a menu: its links are known once the page is drawn and the shop's pages are read.
  const menuToOpen = useRef(initialLocation?.menu);
  useEffect(() => {
    if (!menuToOpen.current || !structure || !pagesRead) return;
    const [, at, want = ""] = menuToOpen.current.match(/^(top|bottom):?(.*)$/)! as [string, MenuAt, string];
    menuToOpen.current = undefined;
    const link = want.startsWith("/") ? linksTo(menus, want).find(l => l.at === at) : undefined;
    openMenu(at, link ? `link:${link.key}` : want ? "addLink" : "links", want);
  }, [structure, pagesRead]); // eslint-disable-line react-hooks/exhaustive-deps
  // ── Studio Health (3.3): audit the page the preview rendered ─────────────────────────────────
  /** Slugs that exist, so Health can spot links to missing books, pages and collections. Publishing passes the real products: a link to a sample is broken for shoppers. */
  const healthKnown = (products: any[] = stageBooks) => ({
      books: new Set(products.flatMap((b: any) => [b.slug, b.id].filter(Boolean).map(String))),
      // Published custom pages, plus the shop policy pages (/page/policy-<key>; the footer only links the written ones).
      pages: new Set([
        ...pages.filter((p: any) => p.status === "published" || !p.status).map((p: any) => String(p.slug)),
        ...POLICY_KEYS.map(policySlug),
        // Without a Contact page of its own, the address shows the shop's email (PageView).
        ...(contactPageFrom(settings?.info?.email, design) ? ["contact"] : []),
      ]),
      ...(Array.isArray(design.categories) && design.categories.length
        ? { collections: collectionSlugs(design.categories, settings?.collections) } : {}),
  });
  const runHealth = (): HealthFinding[] | null => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc?.body || !doc.defaultView) return null;
    // A part is called what the list of parts calls it ("Opening"), not "Section".
    const named = (f: HealthFinding) => { const at = f.owner?.sectionId ? findSectionOwner(designRef.current, f.owner.sectionId)?.section : null; return at ? { ...f, owner: { ...f.owner!, label: sectionTitle(at).label } } : f; };
    try { return auditDocument(doc, doc.defaultView, { device, base: import.meta.env.BASE_URL, known: healthKnown() }).map(named); }
    catch (err) { console.warn("[Studio] health check failed", err); return null; }
  };
  /** Opens a section wherever it lives (a page or a shared group), as clicking it in the preview does. */
  const openSectionAnywhere = (sectionId: string) => {
    const owner = findSectionOwner(designRef.current, sectionId);
    if (!owner) return false;
    if (isGroupSurface(owner.surface)) { setShowGlobal(true); setGlobalGroup(owner.surface); }
    else if (templates.some(t => t.id === owner.surface)) { setShowGlobal(false); openSurface(owner.surface); }
    else return false;
    setLeftTab("sections"); setSelectedElement(null); setSelectedId(sectionId); setBlockId(null); setMobilePanel("settings");
    postPreview({ type: "HIGHLIGHT_SECTION", instanceId: sectionId, blockId: null, scroll: true });
    return true;
  };
  /** Choose a photo, for one photo on the page. */
  const choosePhoto = (at: { sectionId: string; blockId: string | null; key: string }, crop = false) => {
    setLeftTab("sections"); setAdding(null); setSelectedElement(null); setSelectedId(at.sectionId); setBlockId(at.blockId);
    const record = photoRecord(designRef.current, at.sectionId, at.blockId, getBlocksKey)?.record;
    setPhotoPick({ sectionId: at.sectionId, blockId: at.blockId, key: at.key, crop, phone: device === "mobile" && !!record?.[phoneKey(at.key)] }); setMobilePanel("settings");
  };
  /** Words Make it yours is about to have typed: asked again when the page has loaded, until it answers. */
  const typeHere = useRef<{ type: "TYPE_HERE"; sectionId?: string; blockId?: string; key?: string } | null>(null);
  const typedForPrompt = useRef(false);
  const goToSpot = (spot: YoursSpot) => {
    closePanel(); setPagesOpen(false);
    if (mode !== "edit") setMode("edit");
    if (spot.kind === "photo") { openSectionAnywhere(spot.sectionId); choosePhoto({ sectionId: spot.sectionId, blockId: spot.blockId || null, key: spot.field || "imageUrl" }); return; }
    if (spot.kind === "part") { openSectionAnywhere(spot.sectionId); return; }
    setShowGlobal(false); openSurface("heroPage");
    typeHere.current = { type: "TYPE_HERE", ...(spot.kind === "words" ? { sectionId: spot.sectionId, blockId: spot.blockId, key: spot.field } : {}) };
    postPreview(typeHere.current);
  };
  const showFinding = (f: HealthFinding) => {
    const el = f.element as HTMLElement | null | undefined;
    if (!el || !el.isConnected) { say("err", "That part isn't on the page any more. Choose Check again."); return; }
    setChecksOpen(false);
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const previous = el.style.outline, offset = el.style.outlineOffset;
    el.style.outline = "3px solid #e8402a"; el.style.outlineOffset = "2px";
    setTimeout(() => { el.style.outline = previous; el.style.outlineOffset = offset; }, 2400);
    say("ok", `Showing: ${f.title}`, { label: "Back to the check", run: openHealth });
  };
  const fixFinding = (f: HealthFinding | SiteFinding) => {
    if (!f.owner) return;
    setChecksOpen(false);
    if (f.owner.sectionId && openSectionAnywhere(f.owner.sectionId)) return;
    openElement({ key: f.owner.key, label: f.owner.label || "This part", target: f.owner.target, region: f.owner.region || undefined }, true);
  };
  // Studio Health lives in the Workbench on larger screens and in its dialog on phones (no room for a dock there).
  const openHealth = () => {
    if (narrow) { setChecksOpen(true); return; }
    setWorkbench({ open: true, tab: "health" });
    setHealthRun(n => n + 1);
  };
  const openWorkbench = (tab: WorkbenchTab) => {
    if (narrow) { if (tab === "health") setChecksOpen(true); else say("ok", "The Workbench is shown on tablets and computers. The website check is in the ⋯ menu at the top."); return; }
    setWorkbench({ open: true, tab });
    if (tab === "health") setHealthRun(n => n + 1);
  };
  // ── Check every page (3.0 phase 7): each kind of shop page in a hidden preview, using the unsaved draft ──
  const siteHistoryStore = siteHistoryKey(import.meta.env.BASE_URL, auth.currentUser?.uid || "local-preview");
  const [siteHistory] = useState(() => loadSiteHistory(siteHistoryStore));
  const previewHref = (path: string) => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}${path.includes("?") ? "&" : "?"}preview=true`;
  const site = useSiteHealth({
    routes: () => healthRoutes({ design: designRef.current, books, pages, policies: settings?.policies, collections: previewCollections }),
    snapshot: () => { try { return buildPreviewState(shopperSettings, previewDesignWithFeatures(designRef.current, featuresRef.current), withDraftPage(pages, draftPage), books); } catch { return null; } },
    urlFor: previewHref, device, width: canvasWidth,
    options: () => ({ base: import.meta.env.BASE_URL, known: healthKnown() }),
    history: siteHistory, onHistory: h => saveSiteHistory(siteHistoryStore, h),
  });
  // After "Open this page", check the page again once the canvas has loaded it (and open a part waiting for it).
  const afterOpenRef = useRef<{ element?: ElementRef } | null>(null);
  useEffect(() => {
    if (previewStatus !== "ready" || !afterOpenRef.current) return;
    const pending = afterOpenRef.current; afterOpenRef.current = null;
    const t = setTimeout(() => { setHealthRun(n => n + 1); if (pending.element) openElement(pending.element, true); }, 900);
    return () => clearTimeout(t);
  }, [previewStatus]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Shows a checked page on the canvas; false (and a new tab) when Studio has no template for it (policy pages). */
  const openHealthPage = (r: HealthRoute, then?: ElementRef) => {
    const d = designRef.current;
    const route = previewRoute(previewHref(r.path), import.meta.env.BASE_URL, { showHero: d?.showHero !== false });
    if (!route) { window.open(previewHref(r.path), "_blank"); return false; }
    // A category opens in the layout it was checked in (its own alternate, as shoppers see it).
    let templateId = route.templateId;
    if (route.collection && templateId === "collectionPage") {
      const cat = normalizeCategories(Array.isArray(d?.categories) ? d.categories : []).find((c: any) => c?.name && slugify(c.name) === route.collection);
      if (cat) templateId = categoryTemplateSurface(d, cat);
    }
    if (!templates.some(t => t.id === templateId)) { window.open(previewHref(r.path), "_blank"); return false; }
    // Already on the canvas: nothing will reload, so act now (never leave a pending action for some later page).
    const here = !showGlobal && template.id === templateId && (!route.product || route.product === productSlug) && (!route.collection || route.collection === collectionSlug);
    if (here) { afterOpenRef.current = null; if (then) openElement(then, true); else setHealthRun(n => n + 1); if (narrow) setMobilePanel("preview"); return true; }
    afterOpenRef.current = { element: then };
    setShowGlobal(false); setSelectedId(null); setBlockId(null); setSelectedElement(null);
    setTemplateId(templateId);
    if (route.product) setProductSlug(route.product);
    if (route.collection) setCollectionSlug(route.collection);
    setMobilePanel("preview");
    return true;
  };
  // A part found on another page: a section opens wherever it lives; a built-in part needs its page on the canvas first.
  const fixSiteFinding = (f: SiteFinding, route?: HealthRoute) => {
    if (!f.owner) return;
    if (f.owner.sectionId && findSectionOwner(designRef.current, f.owner.sectionId)) { fixFinding(f); return; }
    const el: ElementRef = { key: f.owner.key, label: f.owner.label || "This part", target: f.owner.target, region: f.owner.region || undefined };
    setChecksOpen(false);
    if (route) openHealthPage(route, el); else openElement(el, true);
  };
  const runSiteHealth = () => { openHealth(); void site.start(); };
  const sitePanel = <SiteHealthPanel site={site} onOpenPage={r => { setChecksOpen(false); return openHealthPage(r); }} onFix={fixSiteFinding} />;
  // After a publish, the live design is what Health should describe: check again if its tab is showing.
  const publishedRef = useRef(published);
  useEffect(() => {
    if (publishedRef.current === published) return;
    publishedRef.current = published;
    setPublishedNow(true);
    if (workbench.open && workbench.tab === "health") setHealthRun(n => n + 1);
  }, [published]); // eslint-disable-line react-hooks/exhaustive-deps
  const openStructureItem = (item: StructureItem) =>
    openElement({ key: item.key, label: item.label, target: item.target, region: item.region || undefined }, true);
  const closeElement = () => { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); setMobilePanel("preview"); };
  /** The page's own words are written under Pages: from the page, or from the part that holds them. */
  const writePageWords = () => { closeElement(); setLeftTab("pages"); setMobilePanel("outline"); setOpenPage({ slug: template.pageSlug || "", nonce: Date.now() }); };
  // "Open in Style" from the element inspector: the region's own controls, else its style category.
  const openElementInTheme = (el: ElementRef) => {
    const region = el.region && REGION_GROUPS.flatMap(g => g.regions).find(r => r.id === el.region);
    if (region) { openRegion(region.id, region.label); return; }
    const target = primaryTarget(el.target);
    if (target) openTarget(target, el.label);
  };
  const regionToggleState = (id: string) => {
    const region = REGION_GROUPS.flatMap(g => g.regions).find(r => r.id === id);
    if (!region) return null;
    const values = { ...design.regions, ...(design[template.id]?.regions || {}) };
    return { visible: regionValue(values, id, "Visible", device) !== false, required: Boolean(region.required) };
  };
  // Hides or shows a built-in part at the size being previewed, on every page (Undo restores it).
  const toggleRegion = (id: string, visible: boolean) => {
    const label = REGION_GROUPS.flatMap(g => g.regions).find(r => r.id === id)?.label || id;
    change(d => applyGlobalStyle(d, `regions.${regionKey(id, "Visible", device)}`, visible ? undefined : false, surfaceIds),
      { label: `${visible ? "Show" : "Hide"} ${label} on ${REGION_DEVICE_LABELS[device].toLowerCase()}` });
  };
  const renameSection = async (id: string) => {
    const section = sections.find(x => x.id === id); if (!section) return;
    const name = await askText({ title: "Rename section", label: "Name shown in the designer (shoppers never see it). Leave empty to use the section type.", defaultValue: section.label || "", confirmLabel: "Rename" });
    if (name === null) return;
    const label = name.trim().slice(0, 80);
    setList(list => list.map(x => {
      if (x.id !== id) return x;
      const { label: _old, ...rest } = x;
      return label ? { ...rest, label } : rest;
    }), { label: label ? `Rename section to ${label}` : "Clear section name" });
  };
  // Style › "Show on page": open the page where a category's part appears, then select that
  // part in the inspector once the preview has reported its structure (opening a pop-over if needed).
  // Scans keep arriving while the page loads, so it waits up to 8s; if the part never shows (switched
  // off, or it needs content first) the category's own settings open instead of a dead end.
  const pendingShow = useRef<null | { group: string; overlayOpened: boolean; until: number; timer: number }>(null);
  const nameOfCategory = (id: string) => categoryTitle(id, STYLE_GROUPS.find(g => g.id === id)?.title);
  const showOnPage = (groupId: string) => {
    const where = CATEGORY_PAGES[groupId]; if (!where) return;
    if (pendingShow.current) window.clearTimeout(pendingShow.current.timer);
    const request = { group: groupId, overlayOpened: false, until: Date.now() + 8000, timer: 0 };
    request.timer = window.setTimeout(() => {
      if (pendingShow.current !== request) return;
      pendingShow.current = null;
      setLeftTab("style"); setStyleCategory(groupId); setMobilePanel("outline");
      say("warn", `${nameOfCategory(groupId)} isn't showing on this page right now — it may be switched off or need content first. Its settings are open instead.`);
    }, 8000);
    pendingShow.current = request;
    setStyleCategory(null); setStyleFocus(null); setSelectedId(null); setBlockId(null); setShowGlobal(false);
    setLeftTab("sections"); setMobilePanel("preview");
    // Already on a custom page counts as "a custom page"; otherwise switch, which reloads the preview.
    const next = where.template === "page" && template.id.startsWith("page:") ? template.id : where.template;
    if (next && next !== template.id) setTemplateId(next);
    else postPreview({ type: "SCAN_STRUCTURE" });
  };
  useEffect(() => () => { if (pendingShow.current) window.clearTimeout(pendingShow.current.timer); }, []);
  useEffect(() => {
    const want = pendingShow.current; if (!want || !structure) return;
    const all = (items: StructureItem[]): StructureItem[] => items.flatMap(i => [i, ...all(i.children)]);
    const found = all([...structure.header, ...structure.main, ...structure.footer, ...structure.overlay, ...structure.page])
      .find(i => i.target.split("|").includes(`style:${want.group}`));
    if (found) { window.clearTimeout(want.timer); pendingShow.current = null; openStructureItem(found); return; }
    const overlay = CATEGORY_PAGES[want.group]?.overlay;
    if (overlay && !want.overlayOpened) { want.overlayOpened = true; setMode("edit"); postPreview({ type: "OPEN_OVERLAY", overlay }); }
    // Otherwise keep waiting: the page may still be loading. The timer opens the settings if it never shows.
  }, [structure]); // eslint-disable-line react-hooks/exhaustive-deps
  // Editing the Pop-up group opens the pop-up in the preview (and closes it again on leaving).
  const editingPopup = showGlobal && globalGroup === "overlaySections";
  // Opening a Style category for a pop-over (Cart drawer, Pop-up window) opens it in the preview too,
  // so its controls change something the owner can see; leaving the category closes it again.
  const [wordOverlay, setWordOverlay] = useState<{ group: string; overlay: ShowsOn["overlay"] } | null>(null); // a word picked in Find that is inside the bag, the search or the cookie notice
  const categoryOverlay = leftTab === "style" && styleCategory ? CATEGORY_PAGES[styleCategory]?.overlay
    : leftTab !== "text" ? undefined : wordOverlay?.group === textCategory ? wordOverlay.overlay : offeredSample === "emptyBag" ? "cart" : undefined;
  useEffect(() => {
    if (previewStatus !== "ready") return;
    if (editingPopup) { postPreview({ type: "OPEN_OVERLAY", overlay: "popup" }); return; }
    if (categoryOverlay) { postPreview({ type: "OPEN_OVERLAY", overlay: categoryOverlay }); return; }
    postPreview({ type: "OPEN_OVERLAY", overlay: "close" });
  }, [editingPopup, categoryOverlay, previewStatus, previewUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  const openWordRef = useRef<(key: string) => boolean>(() => false);
  const flashPanelRef = useRef<(selector: string, focusInside?: boolean) => void>(() => {});
  const wordSchema = { sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey };
  /** The page waits for typing to end before it redraws, so the look of the words being typed is sent on its own. */
  const wordSection = useRef<string | null>(null);
  useEffect(() => {
    const sectionId = wordSection.current, owner = sectionId && findSectionOwner(design, sectionId);
    if (owner) postPreview({ type: "WORD_STYLE_CSS", sectionId, css: wordStyleCss(sectionId, resolveSectionSharedBlocks(owner.section.settings, design.sharedBlocks || [])) });
  }, [design]);
  // A right click on the page (StudioPageMenu.tsx). What it picks is done by the same handler the page's own bar talks to.
  const [pageMenu, setPageMenu] = useState<PageMenuSpot | null>(null);
  const closePageMenu = useCallback(() => { setPageMenu(null); iframeRef.current?.contentWindow?.focus(); }, []);
  const fromPageRef = useRef<(d: any) => void>(() => {});
  const placeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keyHandlerRef = useRef<(input: { key: string; ctrl?: boolean; meta?: boolean; shift?: boolean; alt?: boolean; typing?: boolean; onControl?: boolean }) => boolean>(() => false);
  useEffect(() => () => { if (placeTimerRef.current) clearTimeout(placeTimerRef.current); }, []);
  // preview → editor messages
  useEffect(() => {
    const h = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== iframeRef.current?.contentWindow || !e.data) return;
      take(e.data);
    };
    const take = (d: any) => {
      if (d.type === "PREVIEW_ERROR") frameReady.current = false;
      if (d.type === "PREVIEW_ERROR") say("err", `The preview hit an error: ${String(d.message).slice(0, 200)}`);
      if (d.type === "PREVIEW_READY") { frameReady.current = true; setPreviewStatus("ready"); sendPreviewState(); if (sampleRef.current) postPreview({ type: "PRODUCT_SAMPLE", sample: sampleRef.current }); postPreview(sampleMessageRef.current); postPreview({ type: "SAMPLE_BOOKINGS", ids: sampleBookingsRef.current }); sendCopyMap(); highlight(selectedId); iframeRef.current?.contentWindow?.postMessage({ type: "STUDIO_MODE", mode }, window.location.origin); if (typeHere.current) postPreview(typeHere.current); }
      if (d.type === "TYPE_HERE_DONE") { typeHere.current = null; typedForPrompt.current = true; }
      // Not words the page can type in (a logo picture, a part that hides its heading): its settings open instead.
      if (d.type === "TYPE_HERE_MISSED" && typeHere.current) {
        typeHere.current = null;
        if (!(typeof d.sectionId === "string" && openSectionAnywhere(d.sectionId))) openTarget("style:logo", "Your shop’s name");
      }
      if (d.type === "STUDIO_ROUTE" && typeof d.href === "string") {
        const route = previewRoute(d.href, import.meta.env.BASE_URL, {
          showHero: designRef.current?.showHero !== false,
          bookTemplate: slug => bookTemplateSurface(designRef.current, booksRef.current.find(b => b.slug === slug || b.id === slug)),
        });
        // The preview reports its page on every load. The page Studio itself asked for is not a page change
        // (it keeps a chosen Home / Custom pages template); anything else (a link, a full-page load) is followed.
        const asked = samePreviewPage(d.href, previewUrlRef.current);
        // Only a real page change resets the selection: the preview also reports its route when it
        // finishes loading, which can arrive after the owner has already selected something.
        if (route && !asked && templates.some(t => t.id === route.templateId) && route.templateId !== templateIdRef.current) { setTemplateId(route.templateId); setShowGlobal(false); setSelectedId(null); setBlockId(null); }
        if (route?.templateId === "cartPage" && !asked) { setAfter(("after" in route && route.after) || null); setTrouble(("trouble" in route && route.trouble) || null); }
        setOnBagPage(Boolean(route && "bag" in route));
        if (route?.product) setProductSlug(route.product);
        if (route?.collection) setCollectionSlug(route.collection);
        sendPreviewState();
      }
      if (d.type === "KEY_COMMAND" && typeof d.key === "string") {
        keyHandlerRef.current({ key: d.key, ctrl: !!d.ctrl, meta: !!d.meta, shift: !!d.shift, alt: !!d.alt, typing: !!d.typing, onControl: !!d.onControl });
        return;
      }
      if ((d.type === "STUDIO_ELEMENT" || d.type === "ELEMENT_INFO") && typeof d.key === "string") {
        const el: ElementRef = { key: d.key, label: String(d.label || "").slice(0, 120), target: String(d.target || "").slice(0, 300),
          region: typeof d.region === "string" && d.region ? d.region.slice(0, 80) : undefined, text: String(d.text || "").slice(0, 2000), ...(typeof d.said === "string" && d.said ? { said: d.said.slice(0, 200) } : {}) };
        if (d.type === "STUDIO_ELEMENT") { setClicked(typeof d.product === "string" ? { of: el.key, slug: d.product } : null); setSelectedId(null); setBlockId(null); setSelectedElement(el); setPhotoPick(null); setPagePhoto(photoOf(el)); if (d.sampleAt) { setMobilePanel("preview"); setAddHere(d.sampleService ? serviceSpot(String(d.sampleService), onScreen(d.sampleAt), true) : { at: onScreen(d.sampleAt), category: "", clicked: true }); } else if (!d.typing) setMobilePanel("settings"); }
        else setSelectedElement(cur => cur?.key === el.key ? { ...cur, ...el, label: cur.label || el.label } : cur);
        return;
      }
      if (d.type === "STRUCTURE") { const nodes = readStructure(d.nodes); if (nodes) setStructure(buildPageStructure(nodes)); return; }
      if (d.type === "SAMPLE_FOUND") { setAddHere(typeof d.service === "string" ? serviceSpot(String(d.service), onScreen(d.at), false) : { at: onScreen(d.at), category: "", clicked: false }); return; }
      if (d.type === "LINK_BLOCKED") {
        if (linkHintShown.current) return;
        linkHintShown.current = true;
        try { if (localStorage.getItem("lm:studio-mode-hint")) return; localStorage.setItem("lm:studio-mode-hint", "1"); } catch { /* private window: hint shows once per visit */ }
        setLinkHint(true);
        return;
      }
      if (d.type === "NODE_HOVER") { setHoverKey(typeof d.key === "string" ? d.key : null); return; }
      if (d.type === "SECTION_SELECT" && d.instanceId) {
        // Any section group (under the header, above the footer, pop-up) or page.
        const owner = findSectionOwner(designRef.current, d.instanceId);
        if (!owner) return;
        if (isGroupSurface(owner.surface)) { setShowGlobal(true); setGlobalGroup(owner.surface); }
        else if (templates.some(t => t.id === owner.surface)) { setShowGlobal(false); openSurface(owner.surface); }
        else return;
        setLeftTab("sections");
        setSelectedId(d.instanceId);
        setBlockId(typeof d.blockId === "string" ? d.blockId : null);
        setClicked(typeof d.product === "string" || typeof d.blockId === "string" ? { of: d.instanceId, id: d.blockId, slug: d.product } : null);
        // Words were clicked: their own box is brought into sight, whichever tab the panel was on.
        if (typeof d.field === "string" && d.field) {
          setSectionField({ sectionId: d.instanceId, key: d.field, nonce: Date.now() });
          flashPanelRef.current(`[data-section-field="${CSS.escape(d.field)}"]`);
        }
        setPhotoPick(null); setPiece(null);
        // A sample asks for the owner's own product; the row's settings are one link away.
        if (d.sampleAt) { setMobilePanel("preview"); setAddHere(d.sampleService ? serviceSpot(String(d.sampleService), onScreen(d.sampleAt), true) : { at: onScreen(d.sampleAt), category: rowCategory(owner.section.settings), clicked: true }); return; }
        // Its settings open beside the page, or under it on a phone. Words that are being typed in need no panel.
        if (!d.typing || d.open) setMobilePanel("settings");
      }
      if (d.type === "CONTEXT_MENU" && typeof d.x === "number" && typeof d.y === "number") {
        const frame = iframeRef.current, box = frame?.getBoundingClientRect();
        if (!frame || !box) return;
        const k = box.width / (frame.clientWidth || box.width);
        setPageMenu({ at: { x: box.left + d.x * k, y: box.top + d.y * k }, sectionId: typeof d.sectionId === "string" ? d.sectionId : null, blockId: typeof d.blockId === "string" ? d.blockId : null,
          name: typeof d.name === "string" ? shopWords(d.name) : "", actions: d.actions || null, words: Boolean(d.words), product: typeof d.product === "string" ? d.product : undefined, photo: d.photo || null });
        return;
      }
      if (d.type === "SECTION_MOVE" && d.sectionId && d.beforeId) {
        change(current => applyCanvasAction(current, d, getBlocksKey));
      }
      if (d.type === "BLOCK_MOVE_TO" && typeof d.fromSectionId === "string" && typeof d.toSectionId === "string" && typeof d.blockId === "string") {
        const result = moveBlockTo(designRef.current, { fromSectionId: d.fromSectionId, blockId: d.blockId, toSectionId: d.toSectionId, beforeId: typeof d.beforeId === "string" ? d.beforeId : null }, getBlocksKey);
        if (result.error) say("err", result.error);
        else { change(() => result.design, { label: "Move block to another section" }); setSelectedId(d.toSectionId); setBlockId(d.blockId); }
      }
      // A piece of the page's main part, dragged onto another or picked from its bar.
      const mainPart = typeof d.sectionId === "string" && (d.type === "BLOCK_MOVE" || d.type === "CONTEXT_ACTION") ? findSectionOwner(designRef.current, d.sectionId)?.section.type : undefined;
      if (d.type === "BLOCK_MOVE" && isRequiredPart(mainPart)) {
        change(current => piecesOf(current, mainPart!).moveBefore(String(d.blockId), String(d.beforeId)), { label: "Move a piece" });
        return;
      }
      if (d.type === "BLOCK_MOVE" && d.sectionId && d.blockId && d.beforeId) {
        change(current => applyCanvasAction(current, d, getBlocksKey));
      }
      if (d.type === "INSERT_AT" && typeof d.sectionId === "string") {
        // Canvas toolbar › Add below, or the + line between sections: open Add section at that spot.
        const owner = findSectionOwner(designRef.current, d.sectionId);
        if (!owner) return;
        if (isGroupSurface(owner.surface)) { setShowGlobal(true); setGlobalGroup(owner.surface); }
        else if (templates.some(t => t.id === owner.surface)) { setShowGlobal(false); openSurface(owner.surface); }
        else return;
        const index = owner.sections.findIndex(sec => sec.id === d.sectionId);
        setLeftTab("sections"); setSelectedId(null); setBlockId(null);
        setAdding(d.position === "before" ? Math.max(0, index) : index + 1);
        setMobilePanel("outline");
        return;
      }
      if (d.type === "ADD_BLOCK" && d.sectionId) {
        // The page's own "add" button in an empty section opens the block picker for that section (Block library 3.0).
        const owner = findSectionOwner(designRef.current, d.sectionId);
        const meta = owner && getSectionMeta(owner.section.type); if (!owner || !meta?.blockType) return;
        openBlockPickerRef.current(d.sectionId);
      }
      if (d.type === "CONTEXT_ACTION" && typeof d.blockId === "string" && isRequiredPart(mainPart)) {
        const pieces = piecesOf(designRef.current, mainPart!), action = String(d.action);
        if (!pieces.has(d.blockId)) return;
        const name = shopWords(pieces.name(d.blockId)), next = pieces.act(d.blockId, action);
        if (next === designRef.current) return;
        change(current => piecesOf(current, mainPart!).act(d.blockId, action), { label: `${({ up: "Move", down: "Move", hide: "Hide", duplicate: "Copy", delete: "Remove" } as Record<string, string>)[action] || "Change"} ${name}` });
        if (action === "duplicate") setBlockId(piecesOf(next, mainPart!).ids.find(x => !pieces.ids.includes(x)) || null);
        if (action === "hide" || action === "delete") { setBlockId(null); say(action === "delete" ? "warn" : "ok", action === "delete" ? `${name} removed.` : `${name} is hidden. Show it again from the list on the left.`, undoAction()); }
        return;
      }
      if (d.type === "CONTEXT_ACTION" && typeof d.sectionId === "string") {
        const owner = findSectionOwner(designRef.current, d.sectionId);
        if (!owner) return;
        const name = d.blockId ? selectedBlockCrumb(owner.section, d.blockId, designRef.current, owner.surface).label : sectionTitle(owner.section).label;
        const next = applyContextAction(designRef.current, d, getBlocksKey);
        if (next === designRef.current) return;
        const verb = ({ up: "Move", down: "Move", hide: "Hide", duplicate: "Duplicate", delete: "Remove" } as Record<string, string>)[d.action] || "Change";
        const suffix = d.action === "up" ? " up" : d.action === "down" ? " down" : "";
        change(current => applyContextAction(current, d, getBlocksKey), { label: `${verb} ${name}${suffix}` });
        if (d.action === "delete" || d.action === "hide") {
          highlight(null, false, null); setSelectedId(null); setBlockId(null);
          if (d.action === "delete") say("warn", d.blockId ? `${name} removed.` : `${name} deleted.`, undoAction());
          else say("ok", d.blockId ? `${name} is hidden. Show it again from the list on the left.` : `${name} is hidden. Show it again in Parts.`, undoAction());
        } else if (d.action === "duplicate") {
          const nextOwner = findSectionOwner(next, d.sectionId);
          if (d.blockId && nextOwner) {
            const key = getBlocksKey(nextOwner.section.type);
            const allIds = (list: any[]): string[] => list.flatMap(b => [b.id, ...(b.children?.length ? allIds(b.children) : [])]);
            const beforeIds = new Set(allIds(owner.section.settings?.[key] || owner.section.settings?.blocks || []));
            const newBlock = allIds(nextOwner.section.settings?.[key] || nextOwner.section.settings?.blocks || []).find(id => !beforeIds.has(id)) || null;
            setSelectedId(d.sectionId); setBlockId(newBlock);
            if (newBlock) setTimeout(() => highlight(d.sectionId, true, newBlock), 60);
          } else {
            const beforeIds = new Set(owner.sections.map(s => s.id));
            const afterSections = findSectionOwner(next, d.sectionId)?.sections || [];
            const newSec = afterSections.find(s => !beforeIds.has(s.id))?.id || null;
            if (newSec) { setSelectedId(newSec); setBlockId(null); setTimeout(() => highlight(newSec, true), 60); }
          }
        }
      }
      if ((d.type === "SPACING_COMMIT" || d.type === "SPACING_RESET") && typeof d.sectionId === "string") {
        const owner0 = findSectionOwner(designRef.current, d.sectionId);
        const sName = owner0 ? sectionTitle(owner0.section).label : "section";
        change(current => {
          const owner = findSectionOwner(current, d.sectionId); if (!owner) return current;
          const gapFields = getSectionFields(owner.section.type).filter(f => GAP_KEYS.includes(f.key));
          const allowed = [...PADDING_KEYS, ...gapFields.map(f => f.key)];
          if (d.type === "SPACING_RESET") return allowed.reduce((dd, key) => applySpacing(dd, { ...d, key, value: null }, allowed), current);
          const field = gapFields.find(f => f.key === d.key);
          if (field && (d.value < fieldBounds(field).min || d.value > fieldBounds(field).max)) return current;
          return applySpacing(current, d, allowed);
        }, { label: d.type === "SPACING_RESET" ? `Reset ${sName} spacing` : `Change ${sName} spacing` });
      }
      if (d.type === "GRID_PLACE" && typeof d.sectionId === "string" && typeof d.blockId === "string") {
        change(current => applyGridMessage(current, d, getBlocksKey, updateSectionsById), { label: d.by ? (d.by.dw || d.by.dh ? "Resize block on grid" : "Nudge block on grid") : "Place block on grid" });
      }
      if (d.type === "TEXT_EDIT_START") { inlineEditingRef.current = true; setInlineEditing(typeof d.label === "string" ? d.label : "Text");
        // The words being typed in open their own short panel beside the page. On a phone the keyboard has that room.
        if (!narrowRef.current && !typedForPrompt.current) {
          openPiece(d);
          // Words outside a section (the Checkout heading) open the part they sit in; not when the green prompt started the typing.
          if (d.session && !typeHere.current && typeof d.sectionId !== "string") setMobilePanel("settings");
        }
      }
      if (d.type === "PIECE_PANEL") openPiece(d);
      function openPiece(d: any) {
        if (typeof d.sectionId === "string" && typeof d.key === "string") {
          setPiece({ sectionId: d.sectionId, blockId: typeof d.blockId === "string" ? d.blockId : null, key: d.key, styled: d.styled !== false, color: typeof d.color === "string" ? d.color : undefined, button: d.button || null });
          setPhotoPick(null); setMobilePanel("settings");
        }
      }
      if (d.type === "TEXT_EDIT_END") {
        // Words the green prompt asked for: done with them, the prompt comes back with what is next.
        if (typedForPrompt.current) { typedForPrompt.current = false; setSelectedId(null); setBlockId(null); }
        inlineEditingRef.current = false; setInlineEditing(null);
        // Escape: this visit's typing goes as if it never happened, without leaving a step in Undo.
        if (d.cancelled && d.session) {
          const key = `typing:${d.session}`;
          setHist(h => h.lastKey === key && h.past.length ? { ...undo(h), future: [], futureLabels: [], lastKey: undefined } : h);
        }
        setTimeout(() => { sendPreviewRef.current(); const next = afterTypingRef.current; afterTypingRef.current = null; if (next) setTimeout(next, 30); }, 0);
      }
      if (d.type === "WORD_STYLE" && typeof d.sectionId === "string" && typeof d.key === "string") {
        const block = typeof d.blockId === "string" ? d.blockId : null;
        change(current => applyWordStyle(current, { sectionId: d.sectionId, blockId: block, key: d.key, patch: d.patch }, wordSchema), { label: "Change how words look", coalesce: `typing:${d.session}`, session: true });
        wordSection.current = d.sectionId;
        return;
      }
      if (d.type === "TEXT_LINK" && typeof d.sectionId === "string" && typeof d.key === "string") {
        setSectionField({ sectionId: d.sectionId, key: d.key, nonce: Date.now() });
        setMobilePanel("settings");
        flashPanelRef.current(`[data-section-field="${CSS.escape(d.key)}"]`, true);
        return;
      }
      // A photo clicked on the page, or its Change photo: Choose a photo opens in the panel.
      if (d.type === "PHOTO_SELECT" || d.type === "PHOTO_REPLACE") {
        const target = photoTarget(designRef.current, d, { sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey });
        if (!target) return;
        choosePhoto(target, d.crop === true);
        return;
      }
      if (d.type === "DOT_MOVE") {
        const schema = { sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey };
        change(current => applyDotMove(current, d, schema), { label: "Move a dot" });
        return;
      }
      // Photos on the page (Studio plan phase 1): Move and Describe, checked in canvasPhoto.ts.
      if (d.type === "PHOTO_FOCUS" || d.type === "PHOTO_ALT") {
        const schema = { sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey };
        const target = photoTarget(designRef.current, d, schema);
        if (!target) return;
        const where = { sectionId: target.sectionId, blockId: target.blockId, key: target.key };
        if (d.type === "PHOTO_FOCUS") {
          change(current => applyPhotoFocus(current, { ...where, x: d.x, y: d.y }, schema, deviceRef.current === "mobile"), { label: "Photo focus point" });
          say("ok", "That part of the photo now always shows, whatever the screen size.", undoAction());
          return;
        }
        void askText({ title: "Describe this photo", label: "Say what the photo shows, for people who can't see it and for search engines.", defaultValue: typeof d.alt === "string" ? d.alt : "", confirmLabel: "Save description" })
          .then(text => { if (text != null) change(current => applyPhotoAlt(current, where, text, schema), { label: "Photo description" }); });
        return;
      }
      if (d.type === "INLINE_TEXT_COMMIT") {
        const schema = {
          sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey,
          copyKeys: COPY_SCHEMA.flatMap(g => g.fields.map(f => f.key)), styleKeys: INLINE_STYLE_KEYS,
          applyStyle: (dd: any, key: string, value: string) => applyGlobalStyle(dd, key, value, surfaceIds),
        };
        // The preview only sends changed text, so an unchanged draft means the edit was refused (the
        // part moved, or that field can't be typed here): say so instead of letting the words snap back.
        if (applyInlineText(designRef.current, d, schema) === designRef.current) say("err", "That text couldn't be changed in the preview. Click the part and edit it in the panel on the left.");
        else change(current => applyInlineText(current, d, schema), { label: `Edit ${typeof d.label === "string" && d.label ? shopWords(d.label) : "words"}`, coalesce: `typing:${d.session}`, session: true });
      }
      if (d.type === "INLINE_TEXT_UNAVAILABLE") {
        if (d.sectionId) {
          const owner = findSectionOwner(designRef.current, d.sectionId);
          if (owner) { setShowGlobal(isGroupSurface(owner.surface)); if (isGroupSurface(owner.surface)) setGlobalGroup(owner.surface); else openSurface(owner.surface); }
          setLeftTab("sections"); setSelectedId(d.sectionId); setBlockId(d.blockId || null); setMobilePanel("settings");
        } else if (d.kind === "copy") {
          const openWords = () => { if (!openWordRef.current(String(d.key || ""))) { setCopyFilter(d.key || ""); setLeftTab("text"); } setMobilePanel("outline"); };
          openWords();
          say("warn", "This text is built from a template; open Text & labels to change it.", { label: "Open Text & labels", run: openWords });
          return;
        }
        say("ok", "Formatted or templated text opens in the inspector so its structure is preserved.");
      }

    };
    fromPageRef.current = take;
    window.addEventListener("message", h);
    return () => window.removeEventListener("message", h);
  }, [templates, selectedId, sendPreviewState, sendCopyMap, highlight, change, mode, mediaLib.pickerApi, askText]);

  const { busy, failed: saveFailed, lastSaved, liveSyncPaused, saveDraft, publish, discard, recovery, recover, dismissRecovery, conflict, resolveConflict, incoming, resolveIncoming } = useStudioPersistence({
    design, savedDraft, published, setSavedDraft, setPublished, workspace,
    onPersisted,
    reset: (next) => { setHist(initHistory(next)); setSelectedId(null); setBlockId(null); },
    restore: next => change(() => normalizeDesign(next, defaults)), say,
    normalize: next => normalizeDesign(next, defaults),
    readPublished,
    // A page being written has its own Save; everything else keeps itself once the owner has changed something.
    // Publish saves the draft itself, so nothing is saved behind its dialog (a conflict would open a second one over it).
    autoSave: !draftPage && confirmAction !== "publish" && (beforeShop || hist.past.length > 0 || hist.future.length > 0),
  });
  /** Ctrl+S, or "Save now" in Find anything: everything saves by itself, so this only hurries it along. */
  const saveNow = () => { if (dirtyRef.current) void saveDraft(); else say("ok", "Everything is saved already."); };
  // The status pill's hover text: what it means for the shop, and when this tab last saved.
  const statusTitle = beforeShop ? (dirtyDraft ? "Saving your design in a moment." : "Saved. Your store starts with this design.") : [
    saveFailed ? "We couldn't save just now and keep trying. Keep this page open. Shoppers see no change."
      : dirtyDraft ? "Saving your changes in a moment. Only you can see them until you press Publish."
      : unpublished ? "Saved as a private draft. Shoppers see it once you press Publish."
      : "Shoppers see exactly this design.",
    lastSaved ? `${lastSaved.kind === "publish" ? "Published" : "Draft saved"} at ${new Date(lastSaved.at).toLocaleTimeString()}.` : "",
  ].filter(Boolean).join(" ");
  // Set when reading the live design fails: the Publish list is then compared with an older copy.
  const [liveCheckFailed, setLiveCheckFailed] = useState(false);
  const refreshPublished = (alive: () => boolean) => readPublished().then(
    fresh => { if (alive()) { setLiveCheckFailed(false); setPublished((prev: any) => (designEqual(prev, fresh) ? prev : fresh)); } },
    () => { if (alive()) setLiveCheckFailed(true); });
  // Studio opened from a long-lived admin session: what is live may have changed (a scheduled go-live) since the page loaded.
  useEffect(() => {
    let alive = true;
    void refreshPublished(() => alive);
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The Publish / Discard questions compare against what is live right now, not what was live when Studio opened.
  useEffect(() => {
    if (!confirmAction) return;
    let alive = true;
    void refreshPublished(() => alive);
    return () => { alive = false; };
  }, [confirmAction]); // eslint-disable-line react-hooks/exhaustive-deps
  // Plan changes shows what is live beside the plans, so it asks for it again each time it opens.
  const openPlan = (tab: PlanTab, startWith?: string) => afterTyping(() => {
    closePanel(); setPagesOpen(false); setAdding(null); setMobilePanel("preview"); setHistoryPreview(null); setThemePreview(null); setPreviewAt(undefined);
    setPlan({ tab, startWith }); void refreshPublished(() => true);
  });
  const planApi: ScheduleApi = {
    list: () => adminApi.listThemeSchedule() as any, change: adminApi.changeThemeSchedule, cancel: adminApi.cancelThemeSchedule,
    endNow: adminApi.endCampaignNow, status: () => adminApi.getSchedulerStatus(), design: adminApi.scheduledDesign,
    add: async entry => {
      // The live values of the fields edited outside Publish, so the scheduler can keep later live edits (functions/themeSchedule.js).
      const live = await readPublished().catch(() => published);
      return adminApi.addThemeSchedule({ ...entry, liveBase: { ...(live?.categories !== undefined ? { categories: live.categories } : {}), ...(live?.showUnderConstruction !== undefined ? { showUnderConstruction: live.showUnderConstruction } : {}) } });
    },
  };
  // Publishing ends a running Try it first, so the Publish question says so.
  const [trying, setTrying] = useState(false);
  useEffect(() => {
    if (confirmAction !== "publish") return;
    let alive = true;
    void adminApi.tryouts.list().then(list => { if (alive) setTrying(list.some(t => t.state === "running")); }).catch(() => {});
    return () => { alive = false; };
  }, [confirmAction]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirtyRef = useRef(dirtyDraft); dirtyRef.current = dirtyDraft;
  const showHelper = (on: boolean) => {
    setHelperOpen(on); setHelperDesign(null); setHelperSide("after");
    if (on) { setAdding(null); setMobilePanel("preview"); setMode("edit"); }
  };
  // The page picker's short names, said in full: "Product" beside "Shop page" reads as one product.
  const helperPages = useMemo(() => templates.map(t => ({ ...t, label: /^home$/i.test(t.label) ? "Home page" : t.id === "productPage" ? "Product page" : t.label })), [templates]);
  const helperCtx = useMemo<SiteCtx | null>(() => (helperOpen ? {
    design, surface: template.id, pageName: helperPages.find(t => t.id === template.id)?.label || template.label,
    templates: helperPages, pages, books, settings: effectiveSettings, words: shopWords, selectedId, features,
  } : null), [helperOpen, design, template.id, template.label, helperPages, pages, books, effectiveSettings, shopWords, selectedId, features]);
  /** Leaves for another screen. The last change is kept first; it only asks when that change could not be saved. */
  const leaveSaved = async (go: () => void) => {
    if (pageBusy) { say("err", "Wait for the page save to finish before leaving."); return; }
    if (draftPage) {
      if (await askConfirm({ title: "Leave without saving this page?", message: "The page you are writing isn't saved yet. It stays recoverable on this device.", confirmLabel: "Leave" })) go();
      return;
    }
    if (dirtyRef.current) {
      const result = await saveDraft();
      if (result === "conflict") return;
      if (result === "failed" && !await askConfirm({ title: "Your last changes aren't saved", message: "We couldn't save them just now. They stay on this device, and you can pick them up again when you come back.", confirmLabel: "Leave anyway" })) return;
    }
    go();
  };
  const exit = () => { void leaveSaved(onExit); };

  // A card in the chat can open another admin page: this page's changes are saved first, as Exit does.
  const leaving = (go: () => void) => afterTyping(() => { void leaveSaved(go); });
  const helperHost = helper && { help: helper.help && { ...helper.help, onOpen: (page: string) => leaving(() => helper.help!.onOpen(page)) },
    onOpenDraft: (card: Parameters<HelperHost["onOpenDraft"]>[0]) => leaving(() => helper.onOpenDraft(card)), onOpenTab: (tab: string) => leaving(() => helper.onOpenTab(tab)) };
  /** The chat's yes to publishing: what waits is kept first. Starter words nobody has checked go through the Publish dialog. */
  const publishFromHelper = async (keep: null | { apply: (d: any) => any; label: string }): Promise<"done" | "no" | "look"> => {
    if (inlineEditingRef.current) await new Promise<void>(done => afterTyping(done));
    if (keep) flushSync(() => change(keep.apply, { label: keep.label }));
    if (sampleSectionList(designRef.current).length) { setConfirmAction("publish"); return "look"; }
    return await publish() === "ok" ? "done" : "no";
  };
  // warn on tab close, keyboard shortcuts
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => { if (dirtyDraft || draftPage || pageBusy || inlineEditingRef.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [dirtyDraft, draftPage, pageBusy]);
  // One keyboard listener for the whole editor; the latest handlers are read through a ref, so it
  // is registered once. The preview forwards its key presses here too (KEY_COMMAND).
  // A rail button that holds two workspaces (Style: Every setting · Basics; Pages: Pages · Menus) opens the one used last.
  const lastInRail = useRef<Partial<Record<LeftTab, LeftTab>>>({});
  useEffect(() => { lastInRail.current[railHome(leftTab)] = leftTab; }, [leftTab]);
  const selectRailButton = (id: LeftTab) => {
    if (helperOpen) showHelper(false);
    if (railHome(leftTab) === id) selectRail(leftTab);
    else selectRail(lastInRail.current[id] || id);
  };
  // Clicking the tab you are already on goes back to its list; changing tabs clears the selection and remembers each tab's scroll.
  const selectRail = (id: LeftTab) => {
    setMobilePanel("outline");
    setBrandKit(false); setMakeIt(false); setPhotoPick(null); setPiece(null); setAdding(null); setBlockPicker(null);
    // Clicking the tab already open goes back to its list: settings sit in the left panel in place of the list.
    if (id === leftTab) {
      setStyleFocus(null); setSelectedId(null); setBlockId(null);
      if (selectedElement) { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); }
      return;
    }
    restoreScrollFor.current = id;
    setLeftTab(id); setStyleFocus(null); setSelectedId(null); setBlockId(null);
    if (selectedElement) { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); }
  };
  /** Closes the panel beside the page, whatever it shows, and lets go of what was picked. */
  const closePanel = () => {
    if (placeTimerRef.current) { clearTimeout(placeTimerRef.current); placeTimerRef.current = null; }
    setAdding(null); setBlockPicker(null); setBrandKit(false); setMakeIt(false); setPhotoPick(null); setPiece(null);
    setSelectedId(null); setBlockId(null);
    if (selectedElement) { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); }
    setMobilePanel("preview");
  };
  /** The computer's Parts, Add and Look buttons; pressing the one that is open closes it. */
  const openParts = () => {
    if (openNow === "parts") { closePanel(); return; }
    if (helperOpen) showHelper(false);
    setAdding(null); setBlockPicker(null); setBrandKit(false); setMakeIt(false); setPhotoPick(null); setPiece(null);
    setLeftTab("sections"); setStyleFocus(null); setSelectedId(null); setBlockId(null); setMobilePanel("outline");
    if (selectedElement) { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); }
  };
  /** `find` turns the list to the parts with that name (Find › Add to this page). */
  const openAdd = (find = "") => {
    if (adding !== null && !find) { closePanel(); return; }
    if (helperOpen) showHelper(false);
    setPagesOpen(false); setPlan(null);
    const at = selected ? sections.findIndex(x => x.id === selected.id) : -1;
    closePanel();
    setLeftTab("sections"); setStyleFocus(null); setAdding(at < 0 ? sections.length : at + 1); setAddFind(find);
  };
  const openLook = () => {
    if (openNow === "look") { closePanel(); return; }
    if (helperOpen) showHelper(false);
    closePanel();
    setLeftTab("style"); setStyleCategory(null); setStyleFocus(null); setStyleSearch(""); setShowGlobal(false);
    setLookOn(true); setLookSeen(true); setMobilePanel("outline");
  };
  const positionSection = (to: number) => {
    if (!selected || busy === "discard" || !Number.isInteger(to) || to < 0 || to >= sections.length) return;
    const id = selected.id;
    setList(list => moveSection(list, list.findIndex(item => item.id === id), to),
      { label: `Move ${sectionTitle(selected).label} to position ${to + 1}` });
  };
  const moveSelectedSection = (direction: -1 | 1) => {
    if (!selected || isRequiredPart(selected.type)) return;
    const index = sections.findIndex(x => x.id === selected.id), to = index + direction;
    if (index < 0 || to < 0 || to >= sections.length) return;
    setList(l => moveSection(l, index, to), { label: `Move ${sectionTitle(selected).label} ${direction < 0 ? "up" : "down"}` });
  };
  const runBlockShortcut = (action: "up" | "down" | "duplicate" | "delete") => {
    if (!selected || !blockId) return;
    if (isRequiredPart(selected.type)) {
      const pieces = piecesOf(designRef.current, selected.type);
      if (!pieces.has(blockId)) return;
      const name = shopWords(pieces.name(blockId)), next = pieces.act(blockId, action);
      if (next === designRef.current) return;
      change(current => piecesOf(current, selected.type).act(blockId, action), { label: `${({ up: "Move", down: "Move", duplicate: "Copy", delete: "Remove" } as Record<string, string>)[action]} ${name}` });
      if (action === "duplicate") setBlockId(piecesOf(next, selected.type).ids.find(x => !pieces.ids.includes(x)) || null);
      if (action === "delete") { setBlockId(null); say("warn", `${name} removed.`, undoAction()); }
      return;
    }
    const payload = { sectionId: selected.id, blockId, action };
    const name = selectedBlockCrumb(selected, blockId, designRef.current, productSurface).label;
    const next = applyContextAction(designRef.current, payload, getBlocksKey);
    if (next === designRef.current) return;
    const verb = ({ up: "Move", down: "Move", duplicate: "Duplicate", delete: "Remove" } as Record<string, string>)[action];
    const suffix = action === "up" ? " up" : action === "down" ? " down" : "";
    change(current => applyContextAction(current, payload, getBlocksKey), { label: `${verb} ${name}${suffix}` });
    if (action === "delete") { setBlockId(null); highlight(selected.id, false, null); say("warn", `${name} removed.`, undoAction()); }
    else if (action === "duplicate") {
      const owner = findSectionOwner(next, selected.id);
      if (owner) {
        const key = getBlocksKey(owner.section.type);
        const allIds = (list: any[]): string[] => list.flatMap(b => [b.id, ...(b.children?.length ? allIds(b.children) : [])]);
        const beforeIds = new Set(allIds(selected.settings?.[key] || selected.settings?.blocks || []));
        const newBlock = allIds(owner.section.settings?.[key] || owner.section.settings?.blocks || []).find(id => !beforeIds.has(id)) || null;
        if (newBlock) { setBlockId(newBlock); setTimeout(() => highlight(selected.id, true, newBlock), 60); }
      }
    }
  };
  const runShortcut = (action: ShortcutAction) => {
    if (busy === "discard") return;
    if (inlineEditingRef.current && action === "save") { afterTyping(() => shortcutRef.current("save")); return; }
    if (inlineEditingRef.current && ["undo", "redo", "delete", "duplicate", "moveUp", "moveDown"].includes(action)) return;
    const index = selected ? sections.findIndex(x => x.id === selected.id) : -1;
    switch (action) {
      case "find": setFindOpen(true); break;
      case "save":
        if (leftTab === "pages") break;
        saveNow();
        break;
      case "undo": stepHistory("undo"); break;
      case "redo": stepHistory("redo"); break;
      case "help": setShortcutsOpen(true); break;
      case "back": goBackPlace(); break;
      case "desktop": case "tablet": case "mobile": setDevice(action); break;
      case "toggleMode": setMode(m => m === "edit" ? "browse" : "edit"); break;
      case "workbench":
        if (narrow) openHealth();
        else if (workbench.open) setWorkbench(w => ({ ...w, open: false }));
        else openWorkbench(workbench.tab);
        break;
      case "addSection": openAdd(); break;
      case "prevSection": case "nextSection": {
        if (!sections.length) break;
        const to = index < 0 ? (action === "nextSection" ? 0 : sections.length - 1) : Math.min(sections.length - 1, Math.max(0, index + (action === "nextSection" ? 1 : -1)));
        if (to !== index) openSectionAnywhere(sections[to].id);
        break;
      }
      case "deselect":
        if (mode === "browse") setMode("edit"); else closePanel();
        break;
      case "delete":
        if (selected && blockId) runBlockShortcut("delete");
        else if (selected) delSection(selected.id);
        break;
      case "duplicate":
        if (selected && blockId) runBlockShortcut("duplicate");
        else if (selected) dupSection(selected.id);
        break;
      case "moveUp": case "moveDown":
        if (selected && blockId) runBlockShortcut(action === "moveUp" ? "up" : "down");
        else moveSelectedSection(action === "moveUp" ? -1 : 1);
        break;
      default:
        if (action.startsWith("go:")) selectRail(action.slice(3) as LeftTab);
    }
  };
  const goPendingRef = useRef(0);
  const shortcutRef = useRef(runShortcut);
  shortcutRef.current = runShortcut;
  keyHandlerRef.current = ({ key, ctrl = false, meta = false, shift = false, alt = false, typing = false, onControl = false }) => {
    const dialogOpen = !!document.querySelector("[role=dialog][aria-modal=true], .rp-dialog-root [role=dialog]");
    const pendingGo = goPendingRef.current && Date.now() - goPendingRef.current < GO_SEQUENCE_MS;
    goPendingRef.current = 0;
    if (pendingGo && !typing && !dialogOpen && !ctrl && !meta && !alt) {
      const go = resolveGoKey(key);
      if (go) { shortcutRef.current(go); return true; }
    }
    const action = resolveShortcut({ key, ctrl, meta, shift, alt, typing, dialogOpen, onControl });
    if (!action) return false;
    if (action === "goPrefix") { goPendingRef.current = Date.now(); return true; }
    shortcutRef.current(action);
    return true;
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = /input|textarea|select/i.test(el?.tagName || "") || !!el?.isContentEditable;
      const onControl = !!el?.closest?.("button, a[href], [role=button], [role=tab], [role=menuitem]");
      if (keyHandlerRef.current({ key: e.key, ctrl: e.ctrlKey, meta: e.metaKey, shift: e.shiftKey, alt: e.altKey, typing, onControl })) e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // With the details as tabs or fold-out rows, a product's reviews are one of them instead of a part of their own.
  // On the shop page's list, a section says where it shows when that isn't the page being looked at alone.
  const partNotes = useMemo((): Record<string, string> => {
    if (!showGlobal && sectionHome(template.id) === "storefront") {
      const words = { shop: "Shop page only", all: "", categories: "Categories only" };
      return Object.fromEntries(shopPageSections(design, "storefront").filter(s => !isPagePart(s.type) && words[showOnOf(s)] && !(template.id === "storefront" && showOnOf(s) === "shop")).map(s => [s.id, words[showOnOf(s)]]));
    }
    if (showGlobal || !isProductSurface(template.id) || !detailsApart(resolveProductDesign(design, template.id))) return {};
    const reviews = productPageSections(design, template.id).find(s => s.type === "ProductReviewsSection");
    return reviews ? { [reviews.id]: "Shown with the description" } : {};
  }, [design, template.id, showGlobal]);
  const outlineSections = useMemo(
    () => sections.filter(s => !(isPagePart(s.type) && s.type === "ProductReviewsSection" && features.states.reviews !== "on")),
    [sections, features.states.reviews],
  );
  const featureNotes = useMemo((): Record<string, { id: StudioFeatureKey; label: string; state: "off" | "turnOn"; settingsPage?: string }> => {
    const out: Record<string, { id: StudioFeatureKey; label: string; state: "off" | "turnOn"; settingsPage?: string }> = {};
    for (const s of outlineSections) {
      if (isPagePart(s.type)) continue;
      const info = sectionFeatureInfo(features, s.type, s.settings);
      if (info && info.state !== "on") {
        out[s.id] = { id: info.id, label: info.label, state: info.state, ...(info.settingsPage ? { settingsPage: info.settingsPage } : {}) };
      }
    }
    return out;
  }, [outlineSections, features]);

  // ── section actions ──
  /** The part a design adds: the shop's own look, photos and categories, and words that say what to write. */
  const readyShop = useCallback(() => {
    const d = designRef.current, menu = Array.isArray(d.categories) ? d.categories : [...CATEGORIES];
    return { samples: starterPhotos(shopSells), photos: websitePhotos(getSections(d, { kind: "template", id: "heroPage" })),
      // A books shop's starting menu left in another shop isn't its own.
      categories: normalizeCategories(unusedBookMenu(menu, shopSells) ? [] : menu).map((c: any) => String(c?.name || "")).filter(Boolean),
      look: { bg: d.backgroundColor, fg: d.textColor }, services: shopKind(shopSells) === "services" };
  }, [shopSells]);
  const ready = useCallback((designId: string) => inSiteStyle(designRef.current, readyPart(designId, readyShop())), [readyShop]);

  // ── Add a page (finishedPages.ts) ──
  const finishedChoices = useMemo(() => finishedPagesFor({ books: sellsBooks(shopSells), pages }), [shopSells, pages]);
  const withParts = (d: any, slug: string, parts: Section[]) => writeSections(d, `page:${slug}`, parts.map(part => inSiteStyle(d, part)));
  /** The page as it would arrive, drawn by the shop in the draft's look. */
  const finishedPicture = async (choice: FinishedPage, wanted: () => boolean) => {
    const { page, parts } = finishedPage(choice, readyShop(), pages);
    const state = pictureState.current(withParts(designRef.current, page.slug, parts), undefined, page);
    return camera().page(`/page/${page.slug}`, state, wanted);
  };
  const addFinishedPage = async (choice: FinishedPage) => {
    const { page, parts } = finishedPage(choice, readyShop(), pages);
    let made: any;
    try { made = await adminApi.createPage(page); }
    catch { say("err", "The page couldn't be added. Check your connection and try again."); return; }
    setPages(prev => [...prev, made]);
    change(d => withParts(d, made.slug, parts), { label: `Add the ${choice.label} page` });
    setPagesOpen(false); closePanel();
    showPageInPreview(made.slug);
    say("ok", `Your ${choice.label} page is ready. Click any words to make them yours.`);
  };
  /** The page on screen while shoppers can't see it. */
  const hiddenPage = !showGlobal && template.pageSlug ? pages.find((x: any) => x.slug === template.pageSlug && x.status === "draft" && x.kind !== "post") : undefined;
  const putPageOnline = async (page: any) => {
    const ok = await askConfirm({ title: `Put “${page.title}” online?`, confirmLabel: "Put it online",
      message: `${page.sample ? "Read it through first: some of its words are samples that say what to write. " : ""}Shoppers can open the page straight away.${beforeShop ? "" : " Its design goes online when you publish."}` });
    if (!ok) return;
    try { await adminApi.updatePage(page.id, { title: page.title, slug: page.slug, status: "published" }); }
    catch { say("err", "The page couldn't be put online. Check your connection and try again."); return; }
    setPages(prev => prev.map((x: any) => x.id === page.id ? { ...x, status: "published" } : x));
    say("ok", `“${page.title}” is online.`, beforeShop ? undefined : { label: "Publish its design", run: () => setConfirmAction("publish") });
  };
  /** Add section: a design id (sectionDesigns.ts; a plain design's id is its type) becomes an ordinary section. */
  const addSection = (designId: string) => {
    const s = ready(designId), meta = getSectionMeta(s.type);
    const at = adding ?? sections.length;
    setList((l) => keepPageText(insertSection(l, inSiteStyle(designRef.current, s), at)), { label: `Add ${meta?.label || "section"}` });
    setSelectedId(s.id);
    setAdding(null);
    setBlockId(null);
    setMobilePanel("settings");
    setTimeout(() => highlight(s.id, true), 400);
  };
  /** Add section › Draft with AI › Add to page: the drafted section, as one undoable change. */
  const addDraftedSection = (drafted: Section[]) => {
    if (!drafted.length) return;
    const added = drafted.map(d => ({ ...d, id: newId() }));
    const at = adding ?? sections.length;
    const label = added.length > 1 ? `Add ${added.length} sections drafted with AI` : `Add ${getSectionMeta(added[0].type)?.label || "section"} drafted with AI`;
    setList((l) => added.reduce((acc, s, i) => insertSection(acc, inSiteStyle(designRef.current, s), at + i), l), { label });
    say("ok", added.length > 1 ? `Added the ${added.length} sections the AI drafted. Check their words before publishing.` : "Added the section the AI drafted. Check its words before publishing.", undoAction());
    setSelectedId(added[0].id); setAdding(null); setBlockId(null); setMobilePanel("settings");
    setTimeout(() => highlight(added[0].id, true), 400);
  };
  /** The page's built-in parts: one of each, so they are never copied or removed. */
  const partGuard = (id: string): boolean => {
    const section = sections.find(x => x.id === id);
    if (!section || !isPagePart(section.type)) return false;
    say("ok", isRequiredPart(section.type) ? `${sectionTitle(section).label} is always on this page.` : `${sectionTitle(section).label} is part of this page. Hide it with the eye beside its name.`);
    return true;
  };
  const dupSection = (id: string) => {
    if (partGuard(id)) return;
    const src = sections.find(x => x.id === id);
    const r = duplicateSection(sections, id);
    setList(() => r.list, { label: `Duplicate ${src ? sectionTitle(src).label : "part"}` });
    if (r.newId) { setSelectedId(r.newId); setBlockId(null); setTimeout(() => highlight(r.newId!, true), 60); }
  };
  // Deleting is instant and undoable (toast › Undo, or Ctrl/Cmd+Z) — no confirmation pop-up.
  const delSection = (id: string) => {
    if (partGuard(id)) return;
    const gone = sections.find(x => x.id === id);
    setList((l) => removeSection(l, id), { label: `Delete ${gone ? sectionTitle(gone).label : "section"}` });
    if (selectedId === id) { setSelectedId(null); setBlockId(null); }
    say("warn", `Deleted ${gone ? sectionTitle(gone).label : "the part"}.`, undoAction());
  };
  // Block library 3.0: Add block (the picker), Copy block and Paste copied block. Each add is one named, undoable change.
  const openBlockPicker = (sectionId: string) => {
    setAdding(null); setLeftTab("sections"); setSelectedId(sectionId); setBlockId(null); setMobilePanel("outline"); setBlockPicker(sectionId);
  };
  const openBlockPickerRef = useRef(openBlockPicker); openBlockPickerRef.current = openBlockPicker;
  const pickerOwner = blockPicker ? findSectionOwner(design, blockPicker) : null;
  useEffect(() => { if (blockPicker && !pickerOwner) setBlockPicker(null); }, [blockPicker, pickerOwner]);
  // The picker belongs to one section on Page: leaving either closes it (and takes its try-on block off the page).
  useEffect(() => { if (blockPicker && (leftTab !== "sections" || selectedId !== blockPicker)) setBlockPicker(null); }, [leftTab, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps
  const insertBlockInto = (sectionId: string, block: any, afterId: string | null, label: string) => {
    const owner = findSectionOwner(designRef.current, sectionId); if (!owner) return;
    const key = getBlocksKey(owner.section.type);
    change(d => updateSectionsById(d, [sectionId], s => {
      const list = s.settings?.[key] || s.settings?.blocks || [];
      return { ...s, settings: { ...s.settings, [key]: afterId && findBlock(list, afterId) ? insertBlockAfter(list, afterId, block) : [...list, block] } };
    }), { label });
    setSelectedId(sectionId); setBlockId(block.id); setMobilePanel("settings"); highlight(sectionId, true, block.id);
  };
  const addBlockFromPicker = (choice: BlockChoice) => {
    const sectionId = blockPicker; setBlockPicker(null);
    if (sectionId) insertBlockInto(sectionId, choice.make(), null, choice.id === "clipboard" ? "Paste block" : `Add ${choice.label}`);
  };
  const copyBlockNow = (section: Section, id: string) => {
    const key = getBlocksKey(section.type);
    const block = findBlock(section.settings[key] || section.settings.blocks || [], id); if (!block) return;
    setCopiedBlock(copyBlock(section.type, block));
    say("ok", `Block copied. Paste it into any ${getSectionMeta(section.type)?.label || "section"} section with Paste copied block.`);
  };
  const pasteBlockNow = (section: Section, afterId: string | null) => {
    if (!canPasteBlock(copiedBlock, section.type)) {
      say("warn", copiedBlock ? `That block came from a ${getSectionMeta(copiedBlock.sectionType)?.label || "different"} section, so it only pastes into one of those.` : "Copy a block first: select it and choose Copy block.");
      return;
    }
    const linkedTo = copiedBlock!.block.sharedBlockId;
    if (linkedTo && !(designRef.current.sharedBlocks || []).some((x: SharedBlock) => x.id === linkedTo)) {
      say("warn", "The copied block was linked to a shared block that has since been deleted, so there's nothing to paste. Copy the block again.");
      return;
    }
    const block = pasteBlock([], copiedBlock!).list[0];
    const key = getBlocksKey(section.type);
    // Blocks nest 3 levels deep at most; a group pasted beside a deeply nested block goes at the end instead of losing its inner blocks.
    const fits = fitsAfter(section.settings[key] || section.settings.blocks || [], afterId, block);
    insertBlockInto(section.id, block, fits ? afterId : null, "Paste block");
    say("ok", fits ? "Block pasted." : "Block pasted at the end of the section: there it keeps all the blocks inside it (blocks nest 3 levels deep at most).", undoAction());
  };
  const pickerChoices = useMemo(() => {
    if (!pickerOwner) return [];
    const section = pickerOwner.section, meta = getSectionMeta(section.type);
    const key = getBlocksKey(section.type);
    return blockChoices(meta ? { ...meta, type: section.type } : undefined, {
      existing: section.settings?.[key] || section.settings?.blocks || [], sharedBlocks: design.sharedBlocks || [],
      clip: copiedBlock?.block.sharedBlockId && !(design.sharedBlocks || []).some((x: SharedBlock) => x.id === copiedBlock.block.sharedBlockId) ? null : copiedBlock,
      labelOf: (b, i) => blockLabel(b, i, meta?.blockLabel),
    });
  }, [pickerOwner, design.sharedBlocks, copiedBlock]);
  const pasteSection = () => {
    if (!copiedSection) return;
    const clone = duplicateSection([copiedSection], copiedSection.id).list[1];
    setList(l => keepPageText(insertSection(l, clone, l.length)), { label: `Paste ${sectionTitle(clone).label}` });
    setSelectedId(clone.id); setBlockId(null); setTimeout(() => highlight(clone.id, true), 60);
    say("ok", "Section pasted onto this page.", undoAction());
  };
  const saveSection = async (section: Section) => {
    const name = await askText({ title: "Save section for reuse", label: "Name", defaultValue: sectionTitle(section).label, confirmLabel: "Save section" });
    if (name === null) return;
    const preset = { id: `preset-${Date.now()}`, name: name.trim() || sectionTitle(section).label, section: JSON.parse(JSON.stringify(section)) };
    setStyle("sectionPresets", [...(design.sectionPresets || []), preset]); say("ok", "Section saved. Add it to any page from Add section › Your saved sections.");
  };
  const surfaceLabel = (surface: string) => isGroupSurface(surface) ? `Every page · ${groupLabel(surface)}` : templates.find(t => t.id === surface)?.label || surface;
  const STYLE_KEYS = useMemo(() => [...sectionStyleFields().map(f => f.key), ...SPACING_CARD_KEYS], []);
  // Where a block may move: other sections of the same kind, on any page.
  const blockDestinations = (sectionId: string) => {
    const from = findSectionOwner(design, sectionId);
    if (!from) return [];
    return sectionEntries(design).flatMap(entry => entry.sections
      .filter(s => s.id !== sectionId && s.type === from.section.type)
      .map(s => ({ value: s.id, label: `${surfaceLabel(entry.surface)} › ${sectionTitle(s).label}` })));
  };
  const outlineActions: OutlineActions = {
    copy: id => { const sec = sections.find(x => x.id === id); if (!sec) return; setCopiedSection(JSON.parse(JSON.stringify(sec))); say("ok", "Section copied. Use Paste copied section below, on this page or another."); },
    canPaste: Boolean(copiedSection),
    paste: afterId => {
      if (!copiedSection) return;
      const copy = duplicateSection([copiedSection], copiedSection.id).list[1];
      setList(l => keepPageText(insertSection(l, copy, l.findIndex(x => x.id === afterId) + 1)), { label: `Paste ${sectionTitle(copy).label}` });
      setSelectedId(copy.id); setBlockId(null); setTimeout(() => highlight(copy.id, true), 60);
      say("ok", "Section pasted onto this page.", undoAction());
    },
    copyStyle: id => {
      const sec = sections.find(x => x.id === id); if (!sec) return;
      setCopiedStyle(Object.fromEntries(STYLE_KEYS.filter(k => sec.settings[k] !== undefined).map(k => [k, JSON.parse(JSON.stringify(sec.settings[k]))])));
      say("ok", "Style copied. Choose Paste style on another section, or on several picked sections.");
    },
    canPasteStyle: Boolean(copiedStyle),
    pasteStyle: ids => {
      if (!copiedStyle) return;
      change(d => updateSectionsById(d, ids, sec => {
        const settings = { ...sec.settings };
        for (const k of STYLE_KEYS) delete settings[k];
        return { ...sec, settings: { ...settings, ...JSON.parse(JSON.stringify(copiedStyle)) } };
      }), { label: ids.length > 1 ? `Paste style onto ${ids.length} sections` : "Paste style" });
      say("ok", ids.length > 1 ? `Style pasted onto ${ids.length} sections.` : "Style pasted.", undoAction());
    },
    moveToPage: ids => { setMoveDest(""); setMoveDialog({ kind: "sections", ids }); },
    saveForReuse: id => { const sec = sections.find(x => x.id === id); if (sec) void saveSection(sec); },
    setVisible: (ids, visible) => change(d => updateSectionsById(d, ids, sec => ({ ...sec, visible })),
      { label: `${visible ? "Show" : "Hide"} ${ids.length} section${ids.length === 1 ? "" : "s"}` }),
    remove: ids => {
      const run = () => {
        change(d => updateSectionsById(d, ids, () => null), { label: `Delete ${ids.length} section${ids.length === 1 ? "" : "s"}` });
        if (selectedId && ids.includes(selectedId)) { setSelectedId(null); setBlockId(null); }
        say("warn", `Deleted ${ids.length} part${ids.length === 1 ? "" : "s"}.`, undoAction());
      };
      // One or two sections are undone from the toast; three or more ask first.
      if (ids.length < 3) { run(); return; }
      void askConfirm({ title: `Delete ${ids.length} sections?`, message: "They will be removed from this page. You can undo this right after with the Undo button or Ctrl+Z.", confirmLabel: `Delete ${ids.length} sections` })
        .then(ok => { if (ok) run(); });
    },
    moveBlock: (sectionId, blockId) => { setMoveDest(""); setMoveDialog({ kind: "block", sectionId, blockId }); },
  };
  const confirmMove = () => {
    const dialog = moveDialog; if (!dialog || !moveDest) return;
    setMoveDialog(null);
    if (dialog.kind === "sections") {
      change(d => dialog.ids.reduce((acc, id) => moveSectionTo(acc, id, moveDest), d),
        { label: `Move ${dialog.ids.length === 1 ? "section" : `${dialog.ids.length} sections`} to ${surfaceLabel(moveDest)}` });
      if (selectedId && dialog.ids.includes(selectedId)) { setSelectedId(null); setBlockId(null); }
      say("ok", `Moved to ${surfaceLabel(moveDest)}.`, undoAction());
      return;
    }
    const result = moveBlockTo(designRef.current, { fromSectionId: dialog.sectionId, blockId: dialog.blockId, toSectionId: moveDest }, getBlocksKey);
    if (result.error) { say("err", result.error); return; }
    change(() => result.design, { label: "Move block to another section" });
    setSelectedId(moveDest); setBlockId(dialog.blockId);
    say("ok", "Block moved.", undoAction());
  };
  // ── the whole website at once (StudioWholeSite.tsx) ──
  const wholeParts = useMemo(() => {
    const read = new Map<string, WholePart[]>();
    return (card: PageCard): WholePart[] => {
      const surface = sectionHome(card.templateId);
      if (!read.has(surface)) read.set(surface, getSections(design, { kind: "template", id: surface }).map(s => ({ id: s.id, name: shopWords(partName(s.type, getSectionMeta(s.type)?.label)), ...(isPagePart(s.type) && { fixed: true }) })));
      return read.get(surface)!;
    };
  }, [design, shopWords]);
  /** The shop page and the categories share one list, so a part goes to the shop page. */
  const takesParts = (card: PageCard) => card.templateId === "storefront" || sectionHome(card.templateId) !== "storefront";
  const openFromWhole = (card: PageCard, partId?: string) => {
    pickPage(card.option);
    if (!partId) { closePanel(); return; }
    openSectionAnywhere(partId);
  };
  const moveOnWhole = (partId: string, card: PageCard, before: string | null) => {
    const surface = sectionHome(card.templateId), part = findSectionOwner(designRef.current, partId)?.section;
    if (!part || isPagePart(part.type) || !takesParts(card)) return;
    const at = indexFor(getSections(designRef.current, { kind: "template", id: surface }), partId, before);
    const name = sectionTitle(part).label, page = `“${card.label === "Home" ? "Home page" : shopWords(card.label)}”`;
    change(d => moveSectionTo(d, partId, surface, at), { label: `Move ${name} on ${page}` });
    say("ok", `${name} is now on ${page}.`, undoAction());
  };
  // ── alternate templates (2.8) ──
  const createTemplateAsk = async (base: AltBase, from: string) => {
    const name = await askText({ title: `New ${ALT_BASE_LABELS[base].toLowerCase()} template`, label: "Name (e.g. Poetry)", defaultValue: "", confirmLabel: "Create template" });
    if (name === null || !name.trim()) return;
    const made = createAlternate(designRef.current, base, name, from);
    change(() => made.design, { label: `Create template “${name.trim()}”` });
    setShowGlobal(false); setTemplateId(altSurface(base, made.id)); setSelectedId(null); setBlockId(null);
    say("ok", `Template “${name.trim()}” created from ${from === base ? "the default" : "that template"}. ${base === "productPage" ? "Pick it for books in Books › edit › Categories & tags, or for a whole category in Menus › Shop categories." : "Pick it for categories in Menus › Shop categories."}`);
  };
  const renameTemplateAsk = async (base: AltBase, id: string, current: string) => {
    const name = await askText({ title: "Rename template", label: "Name", defaultValue: current, confirmLabel: "Rename" });
    if (name === null || !name.trim()) return;
    change(d => renameAlternate(d, base, id, name), { label: "Rename template" });
  };
  const deleteTemplateNow = (base: AltBase, id: string, name: string) => {
    change(d => deleteAlternate(d, base, id), { label: `Delete template “${name}”` });
    setTemplateId(base); setSelectedId(null); setBlockId(null);
    say("warn", `Template “${name}” deleted. Anything that used it shows the default layout.`, undoAction());
  };
  /** Add section › "Add it there instead": add a section to the group or page it is made for, and go there. */
  const addSectionBestPlace = (designId: string) => {
    const s = ready(designId), meta = getSectionMeta(s.type);
    const best = meta?.bestIn;
    const label = { label: `Add ${meta?.label || "section"}` };
    if (best?.group) {
      const group = best.group;
      change(d => writeSections(d, group, [...(Array.isArray(d[group]) ? d[group] : []), s]), label);
      setShowGlobal(true); setGlobalGroup(group);
    } else if (best?.template && templates.some(t => t.id === best.template)) {
      const page = best.template;
      change(d => writeSections(d, page, [...(d[page]?.sections || []), s]), label);
      setShowGlobal(false); setTemplateId(page);
    } else { addSection(designId); return; }
    setSelectedId(s.id); setAdding(null); setBlockId(null); setMobilePanel("settings");
    setTimeout(() => highlight(s.id, true), 600);
  };
  const renamePresetAsk = async (preset: any) => {
    const name = await askText({ title: "Rename saved section", label: "Name", defaultValue: preset.name || "", confirmLabel: "Rename" });
    if (name === null || !name.trim()) return;
    change(d => renamePreset(d, preset.id, name), { label: "Rename saved section" });
  };
  const deletePresetNow = (preset: any) => {
    change(d => deletePreset(d, preset.id), { label: "Delete saved section" });
    say("warn", `“${preset.name}” deleted from your saved sections.`, undoAction());
  };
  const renameSharedAsk = async (shared: SharedBlock) => {
    const name = await askText({ title: "Rename shared block", label: "Name", defaultValue: shared.name || "", confirmLabel: "Rename" });
    if (name === null || !name.trim()) return;
    change(d => renameSharedBlock(d, shared.id, name), { label: "Rename shared block" });
  };
  const deleteSharedNow = (shared: SharedBlock) => {
    change(d => deleteSharedBlock(d, shared.id), { label: "Delete shared block" });
    say("warn", `“${shared.name}” deleted. Where it was placed, a copy stays.`, undoAction());
  };
  const addPreset = (preset: any) => {
    const source = preset.section;
    const clone = duplicateSection([source], source.id).list[1];
    const at = adding;
    setList(l => keepPageText(insertSection(l, clone, at ?? l.length)), { label: `Add ${preset.name || "saved section"}` }); setSelectedId(clone.id); setAdding(null); setBlockId(null); setMobilePanel("settings");
    setTimeout(() => highlight(clone.id, true), 400);
  };

  // ── Find anything (Ctrl/Cmd+K): one search over every control, word, page, section and action ──
  // Built-in parts of the previewed page (header, buy card, bag…), so they can be found by name.
  const structureElements = useMemo(() => {
    if (!structure) return [];
    const zones: [string, StructureItem[]][] = [["Header", structure.header], ["Page", structure.main], ["Footer", structure.footer], ["Pop-ups", structure.overlay], ["Whole page", structure.page]];
    const out: { key: string; label: string; where: string; target: string }[] = [];
    const walk = (items: StructureItem[], where: string) => items.forEach(i => { out.push({ key: i.key, label: i.label, where, target: i.target }); walk(i.children, `${where} › ${i.label}`); });
    for (const [zone, items] of zones) walk(items, `This page › ${zone}`);
    return out;
  }, [structure]);
  // Built only while Find anything is open: it indexes thousands of entries, so rebuilding it on every keystroke
  // with the window closed was wasted work (Phase 4).
  const indexing = findOpen || (leftTab === "style" && Boolean(styleSearch.trim()));
  const searchIndex = useMemo(() => {
    if (!indexing) return [] as ReturnType<typeof buildStudioIndex>;
    const all = buildStudioIndex({
      styleGroups: [...STYLE_GROUPS, ...Object.entries(EXTRA_STYLE_CATEGORIES).map(([id, c]) => ({ id, title: c.title, hint: c.blurb, fields: [] }))],
      copySchema: COPY_SCHEMA, templates, pages,
      sectionsByTemplate: {
        __global: getSections(design, { kind: "global" }),
        headerSections: getSections(design, { kind: "global", group: "headerSections" }),
        overlaySections: getSections(design, { kind: "global", group: "overlaySections" }),
        ...Object.fromEntries(templates.map(t => [t.id, getSections(design, { kind: "template", id: t.id })])),
      },
      sectionLabel: (type: string) => getSectionMeta(type)?.label || type,
      elements: structureElements,
      books, ai: aiOn,
    });
    const shortcuts: SearchEntry[] = beforeShop ? [] : turnOnShortcuts(features).map(s => ({
      id: `settings:turnOn:${s.id}`,
      kind: "area" as const,
      title: `Turn on ${s.label}`,
      where: `Settings › General › ${s.group}`,
      keywords: s.keywords,
      detail: s.description,
      target: { type: "settings" as const, page: s.settingsPage, featureId: s.id },
    }));
    const withShortcuts = shortcuts.length ? [...all, ...shortcuts] : all;
    if (!beforeShop) return withShortcuts;
    return withShortcuts.filter(e => {
      if (e.target.type === "action" && SHOP_ONLY_ACTIONS.has(e.target.id)) return false;
      if (e.target.type === "tab" && (e.target.tab === "media" || e.target.tab === "pages")) return false;
      return true;
    });
  }, [indexing, design, STYLE_GROUPS, COPY_SCHEMA, templates, pages, structureElements, books, aiOn, beforeShop, features]);
  // What Every setting's own search shows first: the settings, lists and words that fit what was typed, in the order Find
  // anything ranks them (plain words, spelling mistakes forgiven). The plain letter-for-letter matches follow under them.
  const found = useMemo(() => {
    if (leftTab !== "style" || !styleSearch.trim()) return { fields: [], lists: [], words: [] };
    const hits = searchStudio(searchIndex.filter(e => e.target.type === "style" || e.target.type === "copy"), styleSearch, { limit: 60 });
    return {
      fields: hits.flatMap(e => {
        const t = e.target;
        const group = t.type === "style" && t.key && !t.key.startsWith("regions.") ? STYLE_GROUPS.find(g => g.id === t.groupId) : undefined;
        const field = group?.fields.find(f => t.type === "style" && f.key === t.key);
        return group && field ? [{ group, field }] : [];
      // The switch for the thing itself comes first: "announcement" finds "Show announcement bar" before its colours.
      }).sort((a, b) => Number(switchFor(b.field, styleSearch)) - Number(switchFor(a.field, styleSearch))).slice(0, 6).map((x, _, all) => ({ ...x, place: all.findIndex(y => y.group.id === x.group.id) })).sort((a, b) => a.place - b.place),
      lists: hits.filter(e => e.target.type === "style" && !e.target.key).slice(0, 2),
      // Asking for a size or a colour is asking for a setting, never for a sentence that happens to say "size".
      words: /big|small|larg|size|colou?r|font|space|wide/i.test(styleSearch) ? [] : hits.filter(e => e.target.type === "copy" && e.target.key).slice(0, 3),
    };
  }, [leftTab, searchIndex, styleSearch]);
  // Commands for the current selection, offered first in Find anything.
  const selectedIndex = selected ? sections.findIndex(x => x.id === selected.id) : -1;
  const paletteContext = useMemo(() => contextCommands({
    section: selected && selectedIndex >= 0 ? { id: selected.id, label: sectionTitle(selected).label, visible: selected.visible !== false, first: selectedIndex === 0, last: selectedIndex === sections.length - 1 } : undefined,
    element: selectedElement ? { label: selectedElement.label || "Page part", hasTheme: elementTabs(selectedElement, device as RegionDevice, design).styleGroups.length > 0 } : undefined,
    canPasteStyle: Boolean(copiedStyle),
    blocks: selected ? {
      takesBlocks: Boolean(getSectionMeta(selected.type)?.blockType),
      blockLabel: blockId ? selectedBlockCrumb(selected, blockId, design, productSurface).label : undefined,
      canPaste: canPasteBlock(copiedBlock, selected.type),
    } : undefined,
  }), [selected, selectedIndex, sections.length, selectedElement, copiedStyle, copiedBlock, blockId, device, design]);
  const runContext = (id: string) => {
    const sid = selected?.id;
    switch (id) {
      case "section-duplicate": runShortcut("duplicate"); break;
      case "section-delete": runShortcut("delete"); break;
      case "section-up": runShortcut("moveUp"); break;
      case "section-down": runShortcut("moveDown"); break;
      case "section-hide": if (sid) outlineActions.setVisible([sid], false); break;
      case "section-show": if (sid) outlineActions.setVisible([sid], true); break;
      case "section-copy": if (sid) outlineActions.copy(sid); break;
      case "section-copy-style": if (sid) outlineActions.copyStyle(sid); break;
      case "block-add": if (sid) openBlockPicker(sid); break;
      case "block-copy": if (selected && blockId) copyBlockNow(selected, blockId); break;
      case "block-paste": if (selected) pasteBlockNow(selected, blockId); break;
      case "section-paste-style": if (sid) outlineActions.pasteStyle([sid]); break;
      case "section-move-page": if (sid) outlineActions.moveToPage([sid]); break;
      case "section-save": if (sid) outlineActions.saveForReuse(sid); break;
      case "element-theme": if (selectedElement) openElementInTheme(selectedElement); break;
      case "element-close": closeElement(); break;
    }
  };
  const openPanelAt = (selector: string) => { setMobilePanel("settings"); setPhotoPick(null); setPiece(null); flashPanel(selector); };
  /** The list of settings the menu asked for, handed to the panel once ("" = the list of lists). */
  const [openAt, setOpenAt] = useState<string | undefined>(undefined), onOpenedAt = useCallback(() => setOpenAt(undefined), []);
  const pageMenuItems = (spot: PageMenuSpot): PageMenuItem[] => {
    const icon = (Icon: typeof Eye) => <Icon size={17} />, has = (name: string) => Boolean(spot.actions) && !spot.actions!.locked?.includes(name);
    const act = (action: string) => () => fromPageRef.current({ type: "CONTEXT_ACTION", sectionId: spot.sectionId, blockId: spot.blockId, action });
    const add = (position: string) => () => fromPageRef.current({ type: "INSERT_AT", sectionId: spot.sectionId, position });
    const sec = selected && selected.id === spot.sectionId ? selected : null, own = Boolean(sec && !isPagePart(sec.type)), whole = own && !spot.blockId;
    const settings = () => { setPhotoPick(null); setPiece(null); setMobilePanel("settings"); };
    const list = (id: string) => () => { settings(); setOpenAt(id); };
    const product = spot.product && !beforeShop ? clickedProduct(stageBooks, { slug: spot.product, id: spot.product }) : null;
    // A built-in part: the header's and footer's own pages, or the part's topics under More choices.
    const el = sec ? null : selectedElement, on = (labels?: string[]) => Boolean(labels?.some(l => structureHas(l)));
    const inHeader = Boolean(el && headerView), inFooter = Boolean(el && footerView);
    const region = el?.region ? regionToggleState(el.region) : null;
    const partLists: PageMenuItem[] = !el ? [] : inHeader ? HEADER_LISTS.filter(l => l.id === "main" || l.id === "add" || on(LABELS_OF[l.id])).map(l => ({ label: l.label, icon: <TopicMark icon={l.icon} />, onPick: () => openHeader(l.id) }))
      : inFooter ? FOOTER_LISTS.filter(l => (l.id !== "signup" || features.states.newsletter === "on") && (l.id === "main" || l.id === "add" || on(FOOTER_LABELS_OF[l.id]))).map(l => ({ label: l.label, icon: <TopicMark icon={l.icon} />, onPick: () => openFooter(l.id) }))
      : selectedTabs ? topicsFor(selectedTabs.topicsId || ownPart?.title || (bagPart ? "Shopping bag" : el.label), [...selectedTabs.style, ...selectedTabs.layout, ...selectedTabs.visibility]).map(t => ({ label: t.title, icon: <TopicMark icon={t.icon} />, onPick: list(t.id) })) : [];
    return tidyMenu([
      product && (product.sample ? { label: shopWords("Put your book here"), icon: icon(Package), onPick: () => setAddHere({ at: { left: spot.at.x, top: spot.at.y, width: 0, height: 0 }, category: rowCategory(sec?.settings), clicked: true }) }
        : { label: shopWords("Edit this book"), icon: icon(Package), onPick: () => openAdmin(`products/${product.id}`) }),
      spot.words && { label: "Edit the words", icon: icon(Type), onPick: () => postPreview({ type: "MENU_WORDS" }) },
      spot.photo && { label: "Change the photo", icon: icon(ImageIcon), onPick: () => fromPageRef.current({ type: "PHOTO_REPLACE", ...spot.photo }) },
      { label: "Settings", icon: icon(SlidersHorizontal), onPick: settings },
      "line",
      // Picked right here, as pictures: the page changes at once and no panel opens.
      own && { label: "Layout", icon: icon(LayoutTemplate), across: 2, items: selectedDesigns.length < 2 ? [] : selectedDesigns.map(d => { const as = asDesign(d.id), now = d.id === currentDesignId(sec!);
        return { label: layoutName(d), on: now, art: <SectionThumb type={as.type} settings={as.settings} look={thumbLook} />, onPick: () => { if (!now) changeDesign(d.id); } }; }) },
      own && { label: "Colours", icon: icon(Palette), across: colorSchemes.length === 3 ? 5 : 4, items: [
        ...colourTiles(colorSchemes, design).map(t => ({ label: t.name, on: colourNow(sec!.settings) === t.id, art: <ColourPicture design={design} background={t.background} text={t.text} />,
          onPick: () => patchSelected(colourPatch(sec!.settings, t.id), { label: `Colours: ${t.name}` }) })),
        { label: "Yours…", on: colourNow(sec!.settings) === "yours", art: <span className="studio-choice-aa" data-any><Plus size={18} /></span>, onPick: () => openPanelAt("[data-studio-colours]") },
      ] },
      own && { label: "Space around it", icon: icon(MoveVertical), items: SPACES.map(s => ({ label: s.label, on: spaceNow(sec!.settings) === s.id, onPick: () => patchSelected(spacePatch(sec!.id, sec!.settings, s.id), { label: `Space: ${s.label}` }) })) },
      own && { label: "More choices", icon: icon(ListChecks), items: [
        ...partTopics(sec!.type, colorSchemes).map(t => ({ label: t.title, icon: <TopicMark icon={t.icon} />, onPick: list(t.id) })),
        { label: "Space and width", icon: <TopicMark icon="space" />, onPick: list("layout") }, { label: "On phones", icon: <TopicMark icon="phone" />, onPick: list("phones") }, { label: "Show it only sometimes", icon: <TopicMark icon="clock" />, onPick: list("visibility") },
      ] },
      el && { label: inHeader ? "Change the header" : inFooter ? "Change the footer" : "Change its look", icon: icon(ListChecks), items: partLists },
      !sec && selectedElement && { label: "Every setting for this", icon: icon(Palette), onPick: () => openElementInTheme(selectedElement) },
      "line",
      sec && { label: "Add a part", icon: icon(Plus), items: [
        { label: "Above this one", icon: icon(ArrowUp), onPick: add("before") },
        { label: "Below this one", icon: icon(ArrowDown), onPick: add("after") },
        ...(copiedSection ? [{ label: "Paste the copied part below", icon: icon(Clipboard), onPick: () => outlineActions.paste(sec.id) }] : []),
      ] },
      has("move") && { label: "Move", icon: icon(ArrowUpDown), items: [
        { label: "Up", icon: icon(ArrowUp), disabled: !spot.actions!.up, keys: whole ? "Alt ↑" : undefined, onPick: act("up") },
        { label: "Down", icon: icon(ArrowDown), disabled: !spot.actions!.down, keys: whole ? "Alt ↓" : undefined, onPick: act("down") },
        ...(whole ? [{ label: "To another page…", icon: icon(ArrowRightLeft), onPick: () => outlineActions.moveToPage([sec!.id]) }] : []),
      ] },
      sec && { label: "Copy", icon: icon(Copy), items: [
        ...(has("duplicate") ? [{ label: "Duplicate", icon: icon(CopyPlus), keys: whole ? "Ctrl/⌘ D" : undefined, onPick: act("duplicate") }] : []),
        ...(whole ? [
          { label: "Copy this part", icon: icon(Copy), onPick: () => outlineActions.copy(sec.id) },
          { label: "Copy its look", icon: icon(Paintbrush), onPick: () => outlineActions.copyStyle(sec.id) },
          ...(copiedStyle ? [{ label: "Paste the look here", icon: icon(Clipboard), onPick: () => outlineActions.pasteStyle([sec.id]) }] : []),
          { label: "Save it to use again", icon: icon(Bookmark), onPick: () => outlineActions.saveForReuse(sec.id) },
        ] : []),
        ...(own && spot.blockId ? [{ label: "Copy to paste elsewhere", icon: icon(Copy), onPick: () => copyBlockNow(sec!, spot.blockId!) }] : []),
        ...(own && canPasteBlock(copiedBlock, sec!.type) ? [{ label: "Paste the copied piece here", icon: icon(Clipboard), onPick: () => pasteBlockNow(sec!, spot.blockId) }] : []),
      ] },
      "line",
      region && !region.required && { label: `Hide on ${REGION_DEVICE_LABELS[device].toLowerCase()}`, icon: icon(EyeOff), onPick: () => toggleRegion(el!.region!, false) },
      has("hide") && { label: "Hide", icon: icon(EyeOff), onPick: act("hide") },
      has("delete") && { label: "Remove", icon: icon(Trash2), tone: "danger", keys: whole ? "Delete" : undefined, onPick: act("delete") },
    ]);
  };
  useEffect(() => { if (leftTab !== "pages") setOpenPage(null); }, [leftTab]);
  // Pages tab: the canvas follows the page being edited, so its unsaved body/title edits are visible.
  const showPageInPreview = useCallback((slug: string) => {
    setShowGlobal(false); setSelectedId(null); setBlockId(null); setTemplateId(`page:${slug}`);
  }, []);

  const flashPanel = (selector: string, focusInside = false) => setTimeout(() => {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) return;
    // A whole panel already in sight stays put: centring it would push its title out of view.
    const at = el.getBoundingClientRect().top;
    if (focusInside) el.scrollIntoView({ behavior: "smooth", block: "center" });
    else if (at < 0 || at > window.innerHeight * .5) el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.classList.add("studio-flash");
    setTimeout(() => el.classList.remove("studio-flash"), 1600);
    // The setting itself, not the little "About" button beside its name.
    if (focusInside) el.querySelector<HTMLElement>("input:not([disabled]), textarea, select, button:not([aria-label^='About'])")?.focus({ preventScroll: true });
  }, 160);
  flashPanelRef.current = flashPanel;
  /** Opens a word where it lives: its group, the thing it belongs to, then its own box. False when there is no such word. */
  const openWord = (key: string) => {
    const g = COPY_SCHEMA.find(x => x.fields.some(f => f.key === key));
    if (!g) return false;
    setCopyFilter(""); setTextCategory(g.group, topicOfWord(g, key)); setLeftTab("text");
    setFieldFocus({ key, nonce: Date.now() });
    flashPanel(`[data-copy-key="${CSS.escape(key)}"]`, true);
    return true;
  };
  openWordRef.current = openWord;
  const autoFitPage = (overwrite = false) => {
    const r = autoFitSections(sections, overwrite);
    const regions = autoFitRegions({ ...design.regions, ...(target.kind === "template" ? design[target.id]?.regions : {}) }, overwrite);
    if (!r.touched && !regions.changes.length) { say("ok", "Nothing new to adjust for phones. Check the phone preview for this page."); return; }
    change(d => {
      let next = setSections(d, target, r.value);
      for (const [key, value] of Object.entries(regions.value)) {
        next = target.kind === "template" ? applyPageStyle(next, target.id, `regions.${key}`, value)
          : applyGlobalStyle(next, `regions.${key}`, value, surfaceIds);
      }
      return next;
    });
    setDevice("mobile");
    say("ok", `Auto-fitted ${r.touched} sections and ${regions.changes.length} page-part settings for phones. Check the preview; Undo (Ctrl+Z) reverts.`);
  };
  const runAction = (id: string) => {
    if (beforeShop && SHOP_ONLY_ACTIONS.has(id)) {
      say("ok", "That comes with your store. Finish your design, start your trial, and it's ready inside.");
      return;
    }
    switch (id) {
      case "save": afterTyping(() => saveNow()); break;
      case "publish":
        if (inlineEditingRef.current) afterTyping(() => setConfirmAction("publish"));
        else if (unpublished || dirtyDraft) setConfirmAction("publish"); else say("ok", "Nothing to publish — the live shop already matches this draft.");
        break;
      case "discard":
        if (inlineEditingRef.current) afterTyping(() => setConfirmAction("discard"));
        else if (unpublished) setConfirmAction("discard"); else say("ok", "No draft changes to discard.");
        break;
      case "history": setHistoryOpen(true); loadVersions(); break;
      case "schedule": openPlan("calendar"); break;
      case "try-first": openPlan("try"); break;
      case "check": openHealth(); break;
      case "workbench-health": openWorkbench("health"); break;
      case "workbench-changes": openWorkbench("changes"); break;
      case "workbench-setup": openWorkbench("setup"); break;
      case "brand-kit": openBrandKit(); break;
      case "site-health": runSiteHealth(); break;
      case "preview-tab": openPreviewTab(); break;
      case "undo": stepHistory("undo"); break;
      case "redo": stepHistory("redo"); break;
      case "device-desktop": setDevice("desktop"); if (narrow) setMobilePanel("preview"); break;
      case "device-tablet": setDevice("tablet"); if (narrow) setMobilePanel("preview"); break;
      case "device-mobile": setDevice("mobile"); if (narrow) setMobilePanel("preview"); break;
      case "mode-toggle": setMode(m => m === "edit" ? "browse" : "edit"); break;
      case "autofit-page": setLeftTab("sections"); autoFitPage(false); break;
      case "add-section": openAdd(); break;
      case "ai-draft": closePanel(); setLeftTab("sections"); setAddWithAi(true); setAdding(sections.length); break;
      case "fill-page-seo": setLeftTab("pages"); setFillSeoRequest(Date.now()); break;
    }
  };
  // ── Where am I, and the way back (placeHistory.ts) ──────────────────────────────────────────
  // The place is watched from state, so every way of moving (Find, a click in the preview, Show on page, the rail,
  // the page picker, a followed link) is remembered without each call site recording it. Back restores the last one.
  const place = useMemo((): Place => normalizePlace({
    leftTab, styleCategory, styleList, textCategory, textList, styleFocus, templateId: template.id, showGlobal, globalGroup,
    selectedId: selected?.id || null, blockId: selected ? blockId : null, element: selectedElement,
  }), [leftTab, styleCategory, styleList, textCategory, textList, styleFocus, template.id, showGlobal, globalGroup, selected?.id, blockId, selectedElement]);
  const [placeHist, setPlaceHist] = useState<PlaceHistory>(EMPTY_PLACES);
  const restoredAt = useRef(0);
  const placeSig = placeKey(place);
  useEffect(() => {
    const now = Date.now(), restoring = now - restoredAt.current < 400;
    setPlaceHist(h => restoring ? settlePlace(h, place, now) : visitPlace(h, place, now));
  }, [placeSig]); // eslint-disable-line react-hooks/exhaustive-deps
  const placeLabels: PlaceLabels = {
    workspace: tab => tab === "style" ? "Every setting" : sidebarTabs.find(([id]) => id === tab)?.[1] || tab,
    styleCategory: id => id === CHANGED_CATEGORY ? "What I've changed" : nameOfCategory(id),
    textCategory: id => id === CHANGED_CATEGORY ? "Text I've changed" : id,
    styleList: p => { const topics = topicsIn(p.styleCategory, p.styleFocus), t = topics.length > 1 && topics.find(x => x.id === p.styleList); return t ? shopWords(t.title) : null; },
    textList: title => shopWords(title),
    page: p => p.showGlobal ? `Every page · ${groupLabel(p.globalGroup as SectionGroupKey)}` : templates.find(t => t.id === p.templateId)?.label || p.templateId,
    section: p => { const owner = p.selectedId ? findSectionOwner(design, p.selectedId) : null; return owner ? sectionTitle(owner.section).label : null; },
    block: p => { const owner = p.selectedId && p.blockId ? findSectionOwner(design, p.selectedId) : null; return owner && p.blockId ? selectedBlockCrumb(owner.section, p.blockId, design, productSurface).label : null; },
  };
  /** An earlier place as it can be shown now: a section or block deleted since is taken out, a page that is gone returns null. */
  const resolvePlace = (p: Place): Place | null => {
    if (!sidebarTabs.some(([id]) => id === p.leftTab)) return null;
    if (!p.showGlobal && !templates.some(t => t.id === p.templateId)) return null;
    let next = p;
    if (p.selectedId) {
      const owner = findSectionOwner(designRef.current, p.selectedId);
      if (!owner || owner.surface !== (p.showGlobal ? p.globalGroup : sectionHome(p.templateId))) next = { ...next, selectedId: null, blockId: null };
      else if (p.blockId && isPagePart(owner.section.type)) { if (!partPieces(designRef.current, owner.section.type, productSurfaceRef.current).has(p.blockId)) next = { ...next, blockId: null }; }
      else if (p.blockId) {
        const blocks = owner.section.settings?.[getBlocksKey(owner.section.type)] || owner.section.settings?.blocks || [];
        if (!findBlock(blocks, p.blockId)) next = { ...next, blockId: null };
      }
    }
    // A page part belongs to the page it was found on; its key means nothing on another page.
    if (next.element && (next.showGlobal !== showGlobal || next.templateId !== templateIdRef.current)) next = { ...next, element: null };
    return next;
  };
  const applyPlace = (p: Place) => {
    restoredAt.current = Date.now();
    if (p.leftTab !== leftTab) restoreScrollFor.current = p.leftTab;
    setAdding(null); setBlockPicker(null);
    setLeftTab(p.leftTab as LeftTab);
    setStyleSearch(""); setCopyFilter("");
    setStyleCategory(p.styleCategory, p.styleList); setTextCategory(p.textCategory, p.textList); setStyleFocus(p.styleFocus);
    setShowGlobal(p.showGlobal);
    if (p.showGlobal) setGlobalGroup(p.globalGroup as SectionGroupKey); else setTemplateId(p.templateId);
    setSelectedId(p.selectedId); setBlockId(p.blockId);
    setSelectedElement(p.element);
    postPreview({ type: "SELECT_NODE", key: p.element ? p.element.key : null });
    setMobilePanel(p.selectedId || p.element ? "settings" : "outline");
    if (p.selectedId) setTimeout(() => highlight(p.selectedId, true, p.blockId), 350);
  };
  const goBackPlace = () => {
    if (inlineEditingRef.current) { afterTyping(() => goBackPlace()); return; }
    const result = goBack(placeHist, resolvePlace, Date.now());
    if (!result) {
      say("ok", placeHist.back.length ? "The places you were in before are gone, so there is nowhere to go back to." : "Nothing to go back to yet. Back returns you to where you were before your last jump.");
      if (placeHist.back.length) setPlaceHist(h => ({ ...h, back: [] }));
      return;
    }
    const leavesPage = styleScope === "page" && (result.place.templateId !== template.id || Boolean(result.place.showGlobal) !== showGlobal);
    scopeNoteBySelfRef.current = leavesPage;
    applyPlace(result.place);
    setPlaceHist(result.history);
    say("ok", `Back to ${describePlace(result.place, placeLabels)}${leavesPage ? ". Editing scope is All pages again." : ""}`);
  };
  const backTarget = peekBack(placeHist);
  /** A crumb steps back out to its level (the last crumb is where you are). */
  const crumbAction = (level: ReturnType<typeof placeCrumbs>[number]["level"]): (() => void) | undefined => {
    switch (level) {
      case "workspace": return () => {
        setStyleSearch(""); setCopyFilter("");
        if (leftTab === "style") { setStyleCategory(null); setStyleFocus(null); }
        if (leftTab === "text") setTextCategory(null);
        setSelectedId(null); setBlockId(null); if (selectedElement) closeElement();
      };
      case "category": return () => { setStyleFocus(null); setStyleCategory(styleCategory); if (textList) setTextCategory(textCategory); setSelectedId(null); setBlockId(null); if (selectedElement) closeElement(); };
      case "focus": return () => { setStyleCategory(styleCategory); if (selectedElement) closeElement(); };
      case "page": return () => { setSelectedId(null); setBlockId(null); if (selectedElement) closeElement(); };
      case "section": return () => setBlockId(null);
      default: return undefined;
    }
  };
  // Words or a part that only the thank-you page has: the page turns to it. Other words, picked from the list, turn it back
  // (words clicked on the thank-you page itself, such as "Total", leave it open).
  const wordsShown = leftTab === "text" && textCategory === "Checkout" ? textList : null;
  useEffect(() => {
    const group = wordsShown && COPY_SCHEMA.find(x => x.group === "Checkout");
    if (group) {
      const words = group.fields.map(f => f.key).filter(key => showsAfterPaying(key) && topicOfWord(group, key) === wordsShown);
      // The word asked for says which page; opening the list alone shows its first word's, unless they are on every one.
      const asked = fieldFocus && words.includes(fieldFocus.key) ? fieldFocus.key : undefined;
      if (words.length) openPaid(asked ? afterPayingAs(asked) : words.every(afterPayingAs) ? afterPayingAs(words[0]) : undefined);
      else {
        // Words said when something is wrong turn the form to it; any other list turns back to the form as usual.
        // A list with only one or two of them (the order summary, gift cards) stays on the form unless one is asked for.
        const listed = group.fields.map(f => f.key).filter(key => topicOfWord(group, key) === wordsShown);
        const asked = listed.find(key => key === fieldFocus?.key), wrong = listed.filter(troubleOf);
        const as = asked ? troubleOf(asked) : wrong.length > listed.length / 2 ? troubleOf(wrong[0]) : undefined;
        if (as) openTrouble(as);
        else if (template.id === "cartPage" && !selectedElement) { setAfter(null); setTrouble(null); }
      }
    } else if (styleFocus) turnCheckout(styleFocus.id.replace(/^regions?[.:-]/, ""));
  }, [wordsShown, styleFocus]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Turns to a page after paying: the one named, or the one already shown when what was opened is on all of them. */
  const openPaid = (as?: AfterPaying) => { if (template.id !== "cartPage") { setShowGlobal(false); setTemplateId("cartPage"); } setTrouble(null); setAfter(now => as || now || "paid"); };
  const openTrouble = (as: string) => { if (template.id !== "cartPage") { setShowGlobal(false); setTemplateId("cartPage"); } setAfter(null); setTrouble(as); };
  /** Turns checkout to the page a word, setting or part is on, when it is not on the form as usual. */
  const turnCheckout = (key: string) => {
    const wrong = troubleOf(key);
    if (showsAfterPaying(key)) openPaid(afterPayingAs(key)); else if (wrong) openTrouble(wrong);
  };
  /** The shop's own product whose page is shown: what is kept on it opens that product, not the whole list. */
  const shownBook = template.id.split("~")[0] === "productPage" && !sampleProduct ? clickedProduct(stageBooks, { slug: productSlug }) : null;
  const shownCollection = template.id.split("~")[0] === "collectionPage" ? shownCollections.find((c: any) => c.slug === collectionSlug) : null;
  /** One product's page, one collection's, and the pages after an order: where the product or the order itself is kept. */
  const shownFrom = beforeShop ? null
    : shownBook ? { statusLabel: shownBook.title, hint: shopWords("Its photos, words and price are kept on the book."), manageLabel: shopWords("Open this book"), adminPlace: `products/${shownBook.id}` }
    : shownCollection ? { statusLabel: shownCollection.name, hint: shopWords("Its name, picture and books are kept on the collection."), manageLabel: "Open this collection", adminPlace: `collections/${shownCollection.id}` }
    : template.id === "trackingPage" || (template.id === "cartPage" && after) ? { statusLabel: after ? "A sample order" : "Where shoppers follow an order", hint: "Your shop’s own orders are in Orders.", manageLabel: "Open Orders", adminPlace: "orders" } : null;
  /** Opens one of Find's places (studioPlaces), on the page where the change can be seen. */
  const goPlace = (go: string, title: string, page?: string) => {
    if (placeTimerRef.current) { clearTimeout(placeTimerRef.current); placeTimerRef.current = null; }
    const [kind, rest = ""] = go.split(":");
    if (kind === "action") { runAction(rest as StudioActionId); return; }
    if (kind === "nav") {
      if (rest === "parts") { if (openNow !== "parts") openParts(); }
      else if (rest === "add") { if (adding === null) openAdd(); }
      else if (rest === "look") { if (openNow !== "look") openLook(); }
      else if (rest === "pages") { closePanel(); setPagesOpen(true); }
      else { closePanel(); selectRail(rest as LeftTab); setMobilePanel("outline"); }
      return;
    }
    closePanel(); setLookOn(false); setShowGlobal(false);
    const act = () => {
      placeTimerRef.current = null;
      if (kind === "bag") openBag();
      else if (kind === "paid") { openPaid((rest || "paid") as AfterPaying); setLeftTab("sections"); setStyleFocus(null); setMobilePanel("outline"); }
      else if (kind === "trouble") { openTrouble(rest); setLeftTab("sections"); setStyleFocus(null); setMobilePanel("outline"); }
      else if (kind === "header") { setLeftTab("sections"); openHeader(rest as HeaderView, true); }
      else if (kind === "footer") { setLeftTab("sections"); openFooter(rest as FooterView, true); }
      else openTarget(go, title);
    };
    if (page && page !== template.id) { setTemplateId(page); placeTimerRef.current = setTimeout(act, kind === "bag" ? 1800 : 60); }
    else act();
  };
  /** Turns the preview to a page that shows these settings or words: a change nobody can see feels broken. */
  const turnToShow = (kind: "style" | "copy", group: string, key?: string) => {
    const shows = kind === "style" ? styleShowsOn(group) : wordShowsOn(group, key);
    const page = pageToTurnTo(shows, template.id, templates.map(x => x.id), group);
    if (page) { setShowGlobal(false); setTemplateId(page); }
    setWordOverlay(kind === "copy" && shows.overlay ? { group, overlay: shows.overlay } : null);
  };
  const goToResult = goToRef.current = (entry: SearchEntry, query = "") => {
    if (placeTimerRef.current) { clearTimeout(placeTimerRef.current); placeTimerRef.current = null; }
    const t = entry.target;
    // All pages and the calendar cover the panel and the page: what was asked for would open unseen behind them.
    setPagesOpen(false); setPlan(null);
    setBrandKit(false); setMakeIt(false); setPhotoPick(null); setPiece(null); setAdding(null); setBlockPicker(null);
    setMobilePanel("outline");
    if (t.type === "action") { runAction(t.id); return; }
    if (t.type === "context") { runContext(t.id); return; }
    if (t.type === "part") { openAdd(t.find); return; }
    if (t.type === "place") { goPlace(t.go, entry.title, t.page); return; }
    if (t.type === "admin") { openAdmin(t.place); return; }
    if (t.type === "settings") {
      if (t.featureId && features.states[t.featureId as StudioFeatureKey] === "turnOn") {
        void turnOnFeature(t.featureId as StudioFeatureKey);
        return;
      }
      openAdmin(`settings/${t.page}`);
      return;
    }
    if (t.type === "style" || t.type === "copy") {
      turnToShow(t.type, t.type === "style" ? t.groupId : t.group, t.key);
      if (t.key) turnCheckout(t.key.replace(/^regions\./, ""));
    }
    if (t.type === "element") {
      const item = structure && [...structure.header, ...structure.main, ...structure.footer, ...structure.overlay, ...structure.page]
        .flatMap(function all(i: StructureItem): StructureItem[] { return [i, ...i.children.flatMap(all)]; }).find(i => i.key === t.key);
      if (item) { setLeftTab("sections"); openStructureItem(item); } else say("err", "That part isn't on the page in the preview any more.");
      return;
    }
    if (t.type === "book") { setSelectedId(null); setBlockId(null); setShowGlobal(false); setProductSlug(t.slug); setTemplateId("productPage"); setLeftTab("sections"); return; }
    if (t.type === "tab") {
      // "Browse Style / Text & labels" means the browse home, not the last category used.
      setLeftTab(t.tab); setStyleFocus(null); setSelectedId(null); setBlockId(null);
      setStyleCategory(null); setStyleSearch(""); setTextCategory(""); setCopyFilter("");
      if (HOW_TO_NEXT[entry.id]) say("ok", HOW_TO_NEXT[entry.id]);
      return;
    }
    if (t.type === "style") {
      setSelectedId(null); setBlockId(null); setStyleSearch(""); setStyleCategory(t.groupId, t.list || topicOf(t.groupId, null, t.key)); setStyleFocus(null); setLeftTab("style");
      // Search lists an element setting once (its desktop field); open it at the size being previewed.
      let key = t.key;
      const region = key ? REGION_GROUPS.find(g => g.id === t.groupId)?.regions.find(r => {
        const prefix = "regions." + regionKey(r.id, "", regionFieldDevice(key!));
        return key!.startsWith(prefix) && REGION_SUFFIXES.includes(key!.slice(prefix.length));
      }) : undefined;
      if (region && key) {
        // "…phone padding" opens the phone setting (and the phone preview); otherwise the size being previewed.
        const asked = searchedDevice(query);
        if (asked && asked !== device) setDevice(asked);
        const prefix = "regions." + regionKey(region.id, "", regionFieldDevice(key));
        key = "regions." + regionKey(region.id, key.slice(prefix.length), asked || device);
        openRegion(t.groupId, region.label);
        setStyleCategory(t.groupId, topicOf(t.groupId, { id: t.groupId, label: region.label }, key, regionFieldDevice(key)));
      }
      if (key) setFieldFocus({ key, nonce: Date.now() });
      const panel = `style:${t.groupId}`;
      setFocus(f => ({ id: panel, nonce: f.nonce + 1 }));
      flashPanel(key ? `[data-style-key="${CSS.escape(key)}"]` : `[data-studio-panel="${CSS.escape(panel)}"]`, Boolean(key));
      return;
    }
    if (t.type === "copy") {
      setSelectedId(null); setBlockId(null);
      if (t.key && openWord(t.key)) return;
      setTextCategory(t.group); setCopyFilter(""); setLeftTab("text");
      setFocus(f => ({ id: `copy:${t.group}`, nonce: f.nonce + 1 }));
      flashPanel(`[data-studio-panel="${CSS.escape(`copy:${t.group}`)}"]`);
      return;
    }
    if (t.type === "menus" && /^menus:(header|footer|links)/.test(t.panel)) { openTarget(t.panel); return; }
    if (t.type === "menus") { setLeftTab("menus"); setSelectedId(null); flashPanel(`[data-studio-panel="${CSS.escape(t.panel)}"]`); return; }
    if (t.type === "template") { setSelectedId(null); setBlockId(null); setShowGlobal(false); setTemplateId(t.id); setLeftTab("sections"); return; }
    if (t.type === "section") {
      if (t.templateId === "__global" || isGroupSurface(t.templateId)) { setShowGlobal(true); setGlobalGroup(t.templateId === "__global" ? "globalSections" : t.templateId as SectionGroupKey); }
      else { setShowGlobal(false); setTemplateId(t.templateId); }
      setLeftTab("sections"); setSelectedId(t.sectionId); setBlockId(null); setMobilePanel("settings");
      setTimeout(() => highlight(t.sectionId, true, null), 500);
      return;
    }
    if (t.type === "page") { setLeftTab("pages"); setOpenPage({ slug: t.slug, nonce: Date.now() }); }
  };

  const sidebarTabs: [LeftTab, string][] = WORKSPACES.map(w => [w.id, w.label]);
  // Drawings in the shop's own look: its page colours, accent and heading font. Add a part's stand in for a moment until the
  // shop's own pictures are ready, so they hold no photos: sample ones looked like someone else's shop.
  const pictures = adding !== null || selectedId !== null;
  const thumbLook = useMemo(() => !pictures ? undefined : {
    bg: design.backgroundColor, fg: design.textColor, accent: design.primaryColor || design.accentColor, font: design.headingFont,
    // A picked part's layouts are drawn with its own photo, then the website's own, then samples.
    photos: [...new Set([...(selected && adding === null ? [partPhoto(selected.settings, selected.settings?.[getBlocksKey(selected.type)])] : []), ...(adding === null ? sections.map(x => partPhoto(x.settings)) : []),
      ...(adding === null ? starterPhotos(shopSells).photos.map(ph => ph.url) : [])].filter((x): x is string => !!x))].slice(0, 8),
  }, [pictures, adding === null, selected, sections, design.backgroundColor, design.textColor, design.primaryColor, design.accentColor, design.headingFont, shopSells]);
  const q = copyFilter.trim().toLowerCase();
  const visibleStyleGroups = filterSettingGroups(STYLE_GROUPS, styleSearch, styleCategory);
  // Style home: task headings over the same categories, with "changed" counts.
  // "N changed" badges walk every Style field: only while Style is open (Phase 4).
  const changed = useMemo(() => leftTab === "style" ? changedCounts(STYLE_GROUPS, design, starterBase) : { total: 0, byGroup: {} as Record<string, number> },
    [leftTab, STYLE_GROUPS, design, starterBase]);
  const themeHome: HomeHeading[] = THEME_HEADINGS.map(h => ({
    ...h,
    categories: h.groups
      .filter(id => id in EXTRA_STYLE_CATEGORIES || STYLE_GROUPS.some(g => g.id === id))
      .map(id => {
        const group = STYLE_GROUPS.find(g => g.id === id);
        return { id, title: categoryTitle(id, group?.title), blurb: blurbFor(group, id), icon: CATEGORY_ICONS[id], hint: STYLE_HINTS[id] && shopWords(STYLE_HINTS[id]), changed: changed.byGroup[id], onPage: Boolean(CATEGORY_PAGES[id]) };
      }),
  })).filter(h => h.categories.length > 0);
  const textHome: HomeHeading[] = TEXT_HEADINGS.map(h => ({
    ...h,
    categories: h.groups
      .filter(name => COPY_SCHEMA.some(g => g.group === name))
      .map(name => {
        const group = COPY_SCHEMA.find(g => g.group === name);
        return { id: name, title: name, blurb: TEXT_BLURBS[name] || "", icon: CATEGORY_ICONS[name], hint: TEXT_HINTS[name] && shopWords(TEXT_HINTS[name]), changed: group ? changedCopyCount(group.fields, design) : 0 };
      }),
  })).filter(h => h.categories.length > 0);
  const textChangedTotal = useMemo(() => leftTab === "text" ? COPY_SCHEMA.reduce((n, g) => n + changedCopyCount(g.fields, design), 0) : 0, [leftTab, COPY_SCHEMA, design]);

  // Media › Where it's used: section names as Page shows them; a click opens that section.
  const mediaNames = useMemo(() => ({ surface: surfaceLabel, section: (s: any) => s.label || sectionTitle(s).label }), [templates]);
  const openMediaPlace = (place: UsagePlace) => {
    if (!place.templateId || !place.sectionId) return;
    goToResult({ target: { type: "section", templateId: place.templateId, sectionId: place.sectionId } } as SearchEntry);
  };

  const everPublished = Boolean(settings?.design || publishedNow);
  // Every shop has a published design, the plain one it was made with; a website is the owner’s once a starter is live.
  const starterLive = Boolean(published?.themeBase?.id);
  const servicesShop = shopKind(shopSells) === "services";
  const aboutServices = confirmAction === "publish" ? publishServices(bookings, design, effectiveSettings?.bookingsLive === true) : null;
  const yours = useMemo(() => yoursItems({ design, live: starterLive ? published : null, words: shopWords, lookSeen, service: servicesShop,
    product: beforeShop || features.states.starterproducts !== "on" ? undefined : servicesShop ? (bookings.settings ? bookings.own > 0 : undefined) : booksRead ? ownProducts(books).length > 0 : undefined }), [design, starterLive, published, shopWords, lookSeen, beforeShop, booksRead, books, servicesShop, bookings.settings, bookings.own, features.states.starterproducts]);
  const yoursLeft = yours.some(i => !i.done);
  // The first time a new shop's website opens with its samples in it: what they are, and the first thing to do.
  const welcome = !welcomed && openingLook && previewStatus === "ready" && mode === "edit" && !addHere
    && (servicesShop ? bookings.services.length > 0 && bookings.own === 0 : samples.length > 0 && noProducts);
  // On a phone the settings take the lower half: what is being changed moves up into the half that is left.
  const sheetOpen = narrow && mobilePanel === "settings" && (!!selectedId || !!selectedElement);
  useEffect(() => {
    if (!sheetOpen) return;
    const t = setTimeout(() => { if (selectedElement) postPreview({ type: "SELECT_NODE", key: selectedElement.key, scroll: true }); else highlight(selectedId, true); }, 260);
    return () => clearTimeout(t);
  }, [sheetOpen, selectedId, blockId, selectedElement?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  // One the owner looked at and left for later goes to the back, so the prompt never keeps asking for the same thing.
  const [yoursAsked, setYoursAsked] = useState<YoursItem["id"][]>([]);
  const goYours = (item: YoursItem) => { setYoursAsked(a => [...a.filter(id => id !== item.id), item.id]); if (item.id === "product") askToAdd(servicesShop); else if (item.spot) goToSpot(item.spot); else { setPagesOpen(false); openLook(); } };
  const makeItSample = useMemo(() => stillSample(design, getSectionMeta as any, 6, pages), [design, pages]);
  const makeItNext = useMemo(() => nextFour({
    design, sells: shopSells, hasOwnProducts: ownProducts(books).length > 0 || bookings.own > 0 || settings?.bookingsLive === true,
    phoneChecked: phoneSeen, published: everPublished,
  }), [design, shopSells, books, bookings.own, settings, phoneSeen, everPublished]);
  // It belongs to Essentials: another workspace shows its own panel, and coming back starts from the list.
  const lookOpen = lookOn && railHome(leftTab) === "style";
  useEffect(() => { if (railHome(leftTab) !== "style" || styleCategory || styleFocus) setLookOn(false); }, [leftTab, styleCategory, styleFocus]);
  // The open page in the owner's words: "Home page", "Every page · Footer".
  const pageName = showGlobal ? `Every page · ${groupLabel(globalGroup)}` : /^home$/i.test(template.label) ? "Home page" : template.id === "productPage" ? "Product page" : shownCollection ? "Collection page" : template.label;
  // Which card and wallet pictures the footer shows: ticked in Style › Payment icons and in Footer › Payment icons.
  const paymentIconChoices = <div className="studio-tick-list">
    {!resolveFooterBadges(design, settings).length && <p className="studio-hint">None are ticked, so none show. Tick the ones you take.</p>}
    {PAYMENT_BADGE_OPTIONS.map(o => {
      const cur = resolveFooterBadges(design, settings), on = cur.includes(o.id);
      return <label key={o.id} className="flex items-center gap-2 text-xs">
        <input type="checkbox" checked={on} onChange={() => setStyle("footerBadges", on ? cur.filter((x: string) => x !== o.id) : [...cur, o.id])} />
        {o.label}
      </label>;
    })}
    {Array.isArray(design.footerBadges) && <button type="button" className={btn} onClick={() => setStyle("footerBadges", undefined)}>Reset to Settings › Payments</button>}
  </div>;
  // Inside a category its own title leads: the workspace's title, tabs and search wait at its front page.
  const insideCategory = leftTab === "style" ? Boolean(styleCategory || styleFocus) && !styleSearch.trim() : leftTab === "text" && Boolean(textCategory) && !copyFilter.trim();
  // Whole names only: as many as fit on the line, never cut off.
  const scopePill = <ScopePill scope={styleScope} pageLabel={template.label} pageOnly={parseAltSurface(template.id)?.base !== "collectionPage"} onScope={setStyleScope} />;
  const sidebarPanel = (
        <div className="studio-sidebar" aria-label="Editor panel" role="region" onFocusCapture={e => {
          // Stepping into a word that only one of checkout's pages has turns the page to it.
          const key = (e.target as Element).closest?.("[data-copy-key]")?.getAttribute("data-copy-key");
          if (key && (afterPayingAs(key) || troubleOf(key))) turnCheckout(key);
        }}>
          <div className="studio-panel-context" data-workspace={leftTab} hidden={(lookOpen || insideCategory) && !brandKit && !makeIt}>
            {leftTab === "sections" ? <>
              <div className="studio-panel-title">
                <strong>{pageName}</strong>
                <ActionMenu label="Section tools" actions={[
                  { label: outlineTools ? "Hide the search and filters" : "Find or filter sections", icon: <Search size={14} />, onSelect: () => { setAdding(null); setOutlineTools(on => !on); } },
                  { label: "Auto-fit page for phones", icon: <Smartphone size={14} />, onSelect: () => autoFitPage(false) },
                  { label: selected ? "Copy selected section" : "Copy a section (select one first)", icon: <Copy size={14} />,
                    onSelect: () => { if (!selected) { say("ok", "Select a section in the list or the preview first, then copy it."); return; } setCopiedSection(JSON.parse(JSON.stringify(selected))); say("ok", "Section copied. Open any page, then Section tools › Paste copied section."); } },
                  { label: copiedSection ? "Paste copied section" : "Paste (nothing copied yet)", icon: <Clipboard size={14} />,
                    onSelect: () => { if (!copiedSection) { say("warn", "Copy a section first: open its ⋯ menu in the list, then Copy section."); return; } pasteSection(); } },
                ]} />
              </div>
              <small>Click to go there. Drag to reorder.</small>
            </> : <>
              <strong>{railHome(leftTab) === "style" ? "Look" : workspaceLabel(railHome(leftTab))}</strong>
              <WorkspaceSwitch active={leftTab} onSelect={selectRail} onLooks={railHome(leftTab) === "style" ? () => { setLeftTab("style"); setStyleCategory(null); setStyleFocus(null); setStyleSearch(""); setLookOn(true); } : undefined} />
              {leftTab !== "style" && <small>{leftTab === "essentials" ? "The first things to set. Every setting holds the rest." : leftTab === "text" ? "Edit the words your shoppers see." : leftTab === "menus" ? "Manage links, categories and their order." : leftTab === "media" ? "Every picture on your website. Click one to describe it or see where it is used." : "Create pages and edit their content or layout."}</small>}
            </>}
          </div>
          <div className="flex-1 overflow-auto" ref={sidebarScrollRef} onScroll={e => { tabScroll.current[leftTab] = e.currentTarget.scrollTop; }}>
            {brandKit && <StudioBrandKit design={design} onPreview={setBrandChoice} onApply={applyBrandKit} onClose={() => setBrandKit(false)} />}
            {makeIt && !brandKit && <StudioMakeItYours design={design} sells={shopSells} words={shopWords} meta={getSectionMeta} samples={starterPhotos(shopSells)}
              change={change} say={(tone, text) => say(tone, text, tone === "ok" ? undoAction() : undefined)} pages={pages} setPages={setPages} siteName={aiSiteName}
              nameField={(() => { const hit = essentialCopyField("siteName"); return hit ? <StudioCopyField field={hit.field} design={design} settings={settings} aiWhere={hit.group} onChange={value => setCopy("siteName", value)} /> : null; })()}
              logoField={(() => { const hit = essentialStyleField("logoUrl"); return hit ? renderStyleField(hit.group, hit.field) : null; })()}
              nextFour={makeItNext} stillSample={makeItSample} onGo={item => goSetup(item)} onClose={() => setMakeIt(false)} />}
            {lookOpen && !brandKit && !makeIt && <StudioLook design={design} change={change} picture={lookPicture}
              starterStyles={design.themeBase?.id ? offeredStyles(design.themeBase.id, starterChoice) : []} surfaceIds={surfaceIds} pageName={surfaceLabel} onPart={id => { setLookOn(false); openSectionAnywhere(id); }}
              field={(key, label, short) => { const hit = essentialStyleField(key); return hit ? renderStyleField(hit.group, { ...hit.field, label, short }, hit.field.kind === "color" ? (path, value) => change(d => changeLookColour(d, path, value), { label: `Change ${label}`, coalesce: `look:${path}` }) : undefined) : null; }}
              onEverySetting={() => { setLookOn(false); setLeftTab("style"); }}
              onOwnSchemes={() => { setLookOn(false); openTarget("style:schemes", "Colour schemes"); }} />}
            <div hidden={brandKit || makeIt || lookOpen}>
            {leftTab === "essentials" && <div className="studio-essentials" data-studio-panel="essentials">
              {starterOf(design) && <section className="studio-essential studio-make-open" data-essential="make-it-yours">
                <h3>Make it yours</h3>
                <p className="studio-hint">Four quick steps: name and logo, colours, fonts, pages and homepage.</p>
                <button type="button" className={btn} data-open-make-it-yours onClick={() => { setMobilePanel("outline"); setMakeIt(true); }}>Open the four steps</button>
              </section>}
              <section className="studio-essential studio-make-open" data-essential="site-styles">
                <h3>Look</h3>
                <p className="studio-hint">Ready-made colours and fonts. One click tries one on every page.</p>
                <button type="button" className={btn} data-open-site-styles onClick={() => { setMobilePanel("outline"); setLookOn(true); }}>See the looks</button>
              </section>
              {cw(ESSENTIALS).map(step => (
                <section key={step.id} className="studio-essential" data-essential={step.id} aria-labelledby={`essential-${step.id}`}>
                  <h3 id={`essential-${step.id}`}>{step.title}</h3>
                  <p className="studio-hint">{step.hint}</p>
                  {(step.copy || []).map(key => {
                    const hit = essentialCopyField(key);
                    return hit ? <StudioCopyField key={key} field={hit.field} design={design} settings={settings} aiWhere={hit.group} hideHint onChange={value => setCopy(key, value)} /> : null;
                  })}
                  {(step.style || []).map(key => {
                    const hit = essentialStyleField(key);
                    return hit ? renderStyleField(hit.group, hit.field) : null;
                  })}
                  {step.open && <button type="button" className={btn} onClick={() => {
                    if (step.open!.tab === "sections") { setShowGlobal(false); setTemplateId("heroPage"); }
                    selectRail(step.open!.tab);
                  }}>{step.open.label}</button>}
                </section>
              ))}
              <p className="studio-essentials-more">The rest of the look is under <b>Every setting</b> above, and each page's sections are under <b>Page</b>.</p>
            </div>}
            {leftTab === "sections" && pickerOwner && (
              <StudioBlockPicker key={blockPicker!} sectionLabel={sectionTitle(pickerOwner.section).label} choices={pickerChoices}
                onPreview={choice => setBlockCandidate(choice ? choice.make() : null)} onPick={addBlockFromPicker}
                onClose={() => { setBlockPicker(null); setMobilePanel("settings"); }} />
            )}
            {leftTab === "sections" && !blockPicker && !showGlobal && (
              <StudioTemplateCard design={design} templateId={template.id} books={books} previewBookSlug={productSlug}
                onSwitch={id => { setTemplateId(id); setSelectedId(null); setBlockId(null); }}
                onPreviewBook={setProductSlug}
                onCreate={createTemplateAsk} onRename={renameTemplateAsk} onDelete={(base, id, name) => {
                  void askConfirm({ title: "Delete this template?", message: `“${name}” will be removed. Books and categories that use it show the default layout instead. You can undo this right after.`, confirmLabel: "Delete template" })
                    .then(ok => { if (ok) deleteTemplateNow(base, id, name); });
                }} />
            )}
            {leftTab === "sections" && !blockPicker && !showGlobal && template.id === "cartPage" && (
              <StudioCheckoutSide after={after} trouble={trouble} onChange={(nextAfter, nextTrouble) => { setAfter(nextAfter); setTrouble(nextTrouble); }} />
            )}
            {leftTab === "sections" && !blockPicker && (template.id === "page" || template.id.startsWith("page:")) && !sections.some(showsPageWords) && (
              <div className="studio-info-card mx-4 my-3 space-y-2" data-studio-panel="page-content">
                <p className="font-bold text-sm">The page text is fixed at the bottom</p>
                <p className="studio-hint">This page's title and text (written in Pages) always sit below every section here, so nothing can go under them. Make them a <b>Page content</b> section, then move it up or down like any other section. The page looks the same until you move it.</p>
                <button className={btn} onClick={() => {
                  const s = makeSection("PageContentSection", getSectionMeta("PageContentSection")?.defaults || {});
                  setList((l) => insertSection(l, s, l.length), { label: "Make page text movable" }); setSelectedId(s.id); setBlockId(null);
                }}>Make page text movable</button>
              </div>
            )}
            {leftTab === "sections" && !blockPicker && !showGlobal && !beforeShop && (() => {
              const pageLink = featurePageLink(features, template.id) || shownFrom;
              if (!pageLink) return null;
              return (
                <div className="studio-feature-live-bar" data-studio-feature-bar role="status">
                  <div className="studio-feature-live-copy">
                    <span className="studio-feature-live-head">
                      {"live" in pageLink && <i className="studio-feature-live-dot" data-live={pageLink.live ? "true" : "false"} aria-hidden="true" />}
                      {pageLink.statusLabel}
                    </span>
                    <small>{pageLink.hint}</small>
                  </div>
                  <button type="button" className="studio-feature-manage-btn" onClick={() => openAdmin(pageLink.adminPlace)}>
                    {pageLink.manageLabel} →
                  </button>
                </div>
              );
            })()}
            {leftTab === "sections" && !blockPicker && <StudioStructure structure={structure} hoverKey={hoverKey} selectedKey={selectedElement?.key || null} deviceLabel={REGION_DEVICE_LABELS[device]}
              pageLabel={template.label} showGlobal={showGlobal} group={globalGroup}
              groupCounts={Object.fromEntries(SECTION_GROUP_KEYS.map(k => [k, Array.isArray(design[k]) ? design[k].length : 0]))}
              onHover={key => postPreview({ type: "HOVER_NODE", key })}
              onOpen={openStructureItem} onHeader={() => openHeader("main", true)} onFooter={() => openFooter("main", true)}
              onOpenTarget={(target, label) => openTarget(target, label)}
              onOverlay={overlay => { if (overlay === "cart") { openBag(); return; } if (overlay !== "close") setMode("edit"); if (overlay === "menu") setDevice("mobile"); postPreview({ type: "OPEN_OVERLAY", overlay }); }}
              hiddenOverlays={design.phoneMenuFullScreen === true ? [] : ["menu"]}
              regionState={regionToggleState} onToggleRegion={toggleRegion}
              onGlobal={group => { setShowGlobal(true); setGlobalGroup(group); setSelectedId(null); setBlockId(null); }}
              onAddSection={() => setAdding(sections.length)} partsInList={isProductSurface(template.id) || isShopSurface(template.id)}
              onPage={() => { setShowGlobal(false); setSelectedId(null); setBlockId(null); }}>
              <StudioOutline previewAt={previewAt} onPreviewAt={setPreviewAt} tools={outlineTools} key={showGlobal ? `__group:${globalGroup}` : template.id}
              sections={outlineSections} selectedId={selectedId} blockId={blockId} device={device}
              hoveredId={hoverKey?.startsWith("s:") ? hoverKey.slice(2) : null}
              onHover={id => postPreview({ type: "HOVER_NODE", key: id ? `s:${id}` : null })}
              onRename={renameSection} actions={outlineActions} sharedBlocks={design.sharedBlocks || []} templateId={showGlobal ? "" : sectionHome(template.id)} notes={partNotes} featureNotes={featureNotes}
              onSelect={(id, block) => { setSelectedId(id); setBlockId(block || null); setMobilePanel("settings"); highlight(id, true, block || null); }}
              onReorder={list => setList(() => list)} onPatch={(id, patch) => setList(list => patchSectionSettings(list, id, patch))}
              onAdd={setAdding} onAddBlock={openBlockPicker} onDuplicate={dupSection} onDelete={delSection}
              onToggle={id => setList(list => toggleSection(list, id))} />
            </StudioStructure>}
            {leftTab === "sections" && !blockPicker && !showGlobal && template.id === "heroPage" && <details className="studio-structure-group studio-page-options" open={design.showHero === false}>
              <summary><SlidersHorizontal size={16} aria-hidden="true" /><span>Page options</span><ChevronRight className="studio-row-go" size={16} aria-hidden="true" /></summary>
              <label className="studio-page-option">
                <span>Show a Home page</span>
                <input type="checkbox" role="switch" checked={design.showHero !== false}
                  onChange={(e) => setStyle("showHero", e.target.checked ? undefined : false)} aria-describedby="studio-home-toggle-help" />
              </label>
              <p id="studio-home-toggle-help" className="studio-hint">
                {design.showHero === false
                  ? "Off: your shop opens straight on the catalog. The sections above are kept but not shown."
                  : "On: your shop opens on these sections, with the catalog one click away. Turn off to open straight on the catalog."}
              </p>
            </details>}
            {leftTab === "style" && !insideCategory && <div className="studio-settings-search">
              <div className="studio-search-box"><input className="studio-search" aria-label="Search style settings" placeholder="Search colours, fonts, spacing…" value={styleSearch} onChange={e => { setStyleSearch(e.target.value); if (e.target.value) setStyleFocus(null); }} />
                {styleSearch && <button type="button" aria-label="Clear search" title="Clear search" onClick={() => setStyleSearch("")}><X size={16} /></button>}</div>
              {(styleSearch || styleScope === "page") && scopePill}
            </div>}
            {leftTab === "style" && !styleSearch.trim() && !styleCategory && !styleFocus && !showGlobal && (
              <StudioPageOverrides design={design} surface={template.id} pageLabel={template.label}
                onUseAll={key => change(d => writeDesignValue(d, key, undefined, { surface: template.id }))}
                onMakeAll={(key, value) => change(d => writeDesignValue(d, key, value, "all"))} />
            )}
            {leftTab === "style" && !styleSearch.trim() && !styleCategory && !styleFocus && (
              <SettingsHome headings={themeHome} map={SHOP_MAP} onOpen={(id) => { turnToShow("style", id); setStyleCategory(id); }} onShowOnPage={showOnPage}
                changedTotal={changed.total} onOpenChanged={() => setStyleCategory(CHANGED_CATEGORY)} />
            )}
            {leftTab === "style" && !styleSearch.trim() && styleCategory && !styleFocus && (() => {
              const group = STYLE_GROUPS.find(g => g.id === styleCategory);
              const isChangedView = styleCategory === CHANGED_CATEGORY;
              const local = styleScope === "page" && PAGE_STYLE_GROUPS.has(styleCategory);
              const topics = topicsIn(styleCategory, null), open = openTopic(topics, styleList), inList = Boolean(open) && topics.length > 1;
              return (
                <div data-studio-panel={`style:${styleCategory}`}>
                  <CategoryHeader title={isChangedView ? "What I've changed" : inList ? shopWords(open!.title) : categoryTitle(styleCategory, group?.title)}
                    blurb={isChangedView || inList ? undefined : blurbFor(group, styleCategory)}
                    tools={!isChangedView && PAGE_STYLE_GROUPS.has(styleCategory) ? scopePill : undefined} />
                  {styleCategory === "tokens" && <div className="px-4 pb-4"><StudioScalePreview design={design} /></div>}
                  {styleCategory === "schemes" && <div className="px-4 pb-4">
                    <StudioColorSchemes design={design} change={change} confirm={askConfirm}
                      onNotice={(text, canUndo) => say("ok", text, canUndo ? undoAction() : undefined)} />
                  </div>}
                  {styleCategory === "paymentIcons" && <div className="px-4 pb-4 space-y-4">
                    <p className="studio-hint">Checkout itself always offers the methods enabled in Settings › Payments.</p>
                    {paymentIconChoices}
                  </div>}
                  {isChangedView && <div className="studio-changed-list">
                    {!changed.total && <p className="studio-empty">Nothing changed yet. Every theme setting uses its default.</p>}
                    {STYLE_GROUPS.filter(g => changed.byGroup[g.id]).map(g => (
                      <section key={g.id} className="studio-subsection">
                        <div className="studio-changed-group"><strong>{g.title}</strong>
                          <button type="button" className="studio-reset" onClick={() => setStyleCategory(g.id)}>Open category</button></div>
                        <div className="studio-subsection-body"><WholeNameContext.Provider value>{changedFields(g, design, starterBase).map(f => renderStyleField(g, f))}</WholeNameContext.Provider></div>
                      </section>
                    ))}
                  </div>}
                  {group?.id === "riso" && !inList && (() => {
                    const line = templateDetailsLine(design);
                    return line && <div className="px-4 pb-3"><div className="studio-field-status" data-template-reset>
                      <small>{line}</small>
                      <button type="button" className="studio-reset" onClick={resetTemplateDetails}>Reset template details</button>
                    </div></div>;
                  })()}
                  {group && (REGION_GROUPS.some(r => r.id === group.id)
                    ? <div className="px-4 pb-4"><StudioRegionBrowser groupId={group.id} fields={group.fields} device={device}
                        values={{ ...design.regions, ...(local ? design[template.id]?.regions : {}) }} onPick={openRegion} /></div>
                    : <div className="px-4 pb-4"><StyleTopics topics={topics} topic={styleList} onTopic={id => setStyleCategory(styleCategory, id)} showKey={fieldFocus?.key}
                        renderField={x => renderStyleField(x.group, x.field)}
                        after={t => t.id === "announcement" && group.id === "header" && <StudioAnnouncements design={design} change={change}
                          onNotice={(text, canUndo) => say("ok", text, canUndo ? undoAction() : undefined)} />} /></div>)}
                </div>
              );
            })()}
            {leftTab === "style" && styleFocus && !styleSearch && (() => {
              const focusGroup = STYLE_GROUPS.find(g => g.id === styleFocus.id)!;
              const regionGroup = REGION_GROUPS.find(g => g.id === styleFocus.id);
              const region = regionGroup?.regions.find(r => r.label === styleFocus.label);
              // A part that spans several elements (the cookie banner) lists them to pick from.
              if (regionGroup && !region) return <div data-studio-panel="style-focus"><Group title={categoryTitle(regionGroup.id, regionGroup.title)} hint={focusGroup.hint} open>
                <StudioRegionBrowser groupId={regionGroup.id} fields={focusGroup.fields} device={device}
                  values={{ ...design.regions, ...(styleScope === "page" ? design[template.id]?.regions : {}) }} onPick={openRegion} />
              </Group></div>;
              const topics = topicsIn(null, styleFocus), open = openTopic(topics, styleList), picked = topics.flatMap(t => t.fields);
              return (
                <div data-studio-panel="style-focus">
                  <CategoryHeader title={shopWords(open && topics.length > 1 ? open.title : styleFocus.label)} tools={region || picked.some(x => PAGE_STYLE_GROUPS.has(x.group.id)) ? scopePill : undefined} />
                  <div className="px-4 pb-4">
                    {region && !(open && topics.length > 1) && <div className="studio-region-context">
                      <p>{REGION_DEVICE_LABELS[device]} · {styleScope === "page" ? template.label : "All pages"}</p>
                      <p className="studio-hint">{device === "desktop" ? "For every screen. A tablet or a phone can have its own." : "Left alone, it follows the bigger screen. A change here is for this size and smaller."}</p>
                      <div className="studio-region-actions">
                        <button type="button" className="studio-reset" onClick={() => resetRegion(styleFocus.id, region.id)}>Reset {REGION_DEVICE_LABELS[device].toLowerCase()} styling</button>
                        <button type="button" className="studio-reset" onClick={() => {
                          setTextCategory(region.copy || regionGroup!.copy); setCopyFilter(""); setStyleFocus(null); setLeftTab("text");
                        }}>Edit words in Text &amp; labels</button>
                      </div>
                    </div>}
                    <StyleTopics topics={topics} topic={styleList} onTopic={id => setStyleCategory(styleCategory, id)} showKey={fieldFocus?.key} renderField={x => renderStyleField(x.group, x.field)} />
                  </div>
                </div>
              );
            })()}
            {leftTab === "style" && !styleFocus && styleSearch.trim() && (() => {
              const shown = new Set(found.fields.map(x => x.field.key));
              const rest = visibleStyleGroups.map(g => ({ ...g, fields: g.fields.filter(f => !shown.has(f.key)) })).filter(g => g.fields.length);
              const links = (title: string, entries: SearchEntry[]) => entries.length > 0 && <section className="studio-found">
                <h3>{title}</h3>
                <div className="studio-found-links">{entries.map(e => <button key={e.id} type="button" onClick={() => goToResult(e, styleSearch)}>
                  <span><b>{shopWords(e.title)}</b><small>{shopWords((e.trail || e.where).split(" › ").slice(1).join(" › "))}</small></span><ChevronRight size={16} aria-hidden="true" />
                </button>)}</div>
              </section>;
              if (!shown.size && !rest.length && !found.lists.length && !found.words.length) return <div className="studio-empty">
                <p>Nothing found for “{styleSearch.trim()}”. Try one of these:</p>
                <div className="studio-found-tries">{suggestSearches(styleSearch).map(t => <button key={t} type="button" onClick={() => setStyleSearch(t)}>{t}</button>)}</div>
              </div>;
              return <>
                {links("Go to", found.lists)}
                {shown.size > 0 && <section className="studio-found"><h3>Best matches</h3>
                  <WholeNameContext.Provider value>{found.fields.map(({ group, field }, i) => <div key={field.key} className="studio-found-field">
                    {found.fields[i - 1]?.group.id !== group.id && <small>{group.title}</small>}{renderStyleField(group, field)}
                  </div>)}</WholeNameContext.Provider>
                </section>}
                {links("Words on your website", found.words)}
                {rest.length > 0 && (shown.size > 0 || found.lists.length > 0) && <h3 className="studio-found-more">More places</h3>}
                {rest.map(g => {
                  const local = styleScope === "page" && PAGE_STYLE_GROUPS.has(g.id);
                  return <Group key={g.id} id={`style:${g.id}`} title={g.title} hint={local ? "This page only." : undefined} open={!shown.size}>
                    {REGION_GROUPS.some(group => group.id === g.id)
                      ? <StudioRegionBrowser groupId={g.id} fields={g.fields} device={device}
                        values={{ ...design.regions, ...(local ? design[template.id]?.regions : {}) }} onPick={openRegion} />
                      : <div className="studio-subsection-body"><WholeNameContext.Provider value>{g.fields.map(f => renderStyleField(g, f))}</WholeNameContext.Provider></div>}
                  </Group>;
                })}
              </>;
            })()}

            {leftTab === "text" && (
              <div className="studio-words">
                <div className="studio-words-search" hidden={insideCategory}>
                  <div className="studio-library-search">
                    <Search size={15} aria-hidden="true" />
                    <input value={copyFilter} onChange={(e) => setCopyFilter(e.target.value)} placeholder="Search any label or message…" aria-label="Search text" />
                    {copyFilter && <button type="button" className="studio-search-clear" aria-label="Clear search" onClick={() => setCopyFilter("")}><X size={14} aria-hidden="true" /></button>}
                  </div>
                </div>
                {!q && !textCategory && <SettingsHome headings={textHome} onOpen={(id) => { turnToShow("copy", id); setTextCategory(id); }}
                  changedTotal={textChangedTotal} changedNoun="label" onOpenChanged={() => setTextCategory(CHANGED_CATEGORY)} />}
                {!q && !textCategory && (
                  <section className="studio-words-language" data-studio-panel="copy:Shop language">
                    <h3><label htmlFor="studio-shop-language">Shop language</label></h3>
                    <select id="studio-shop-language" value={shopLanguageOf(design)} onChange={(e) => void setShopLanguage(e.target.value === "fr" ? "fr" : "en")}>
                      <option value="en">English</option>
                      <option value="fr">Français (Québec)</option>
                    </select>
                    <p className="studio-hint">French fills every word you haven't changed. Selling to Quebec? Its language law asks for French pages.</p>
                  </section>
                )}
                {!q && textCategory && <CategoryHeader title={textCategory === CHANGED_CATEGORY ? "Text I've changed" : textList ? shopWords(textList) : textCategory}
                  blurb={textList ? undefined : textCategory === CHANGED_CATEGORY ? "Every label you rewrote. Reset one to go back to the default wording." : TEXT_BLURBS[textCategory]}
                  />}
                {!q && textCategory === CHANGED_CATEGORY && <div className="studio-changed-list">
                  {!textChangedTotal && <p className="studio-empty">No labels changed yet. Every word uses its default.</p>}
                  {COPY_SCHEMA.filter(g => changedCopyCount(g.fields, design)).map(g => (
                    <section key={g.group} className="studio-subsection">
                      <div className="studio-changed-group"><strong>{g.group}</strong>
                        <button type="button" className="studio-reset" onClick={() => setTextCategory(g.group)}>Open category</button></div>
                      <div className="studio-subsection-body"><WholeNameContext.Provider value>{g.fields.filter(f => typeof design.copy?.[f.key] === "string").map(f => <StudioCopyField key={f.key} field={f} design={design} settings={settings} aiWhere={g.group}
                        onChange={value => setCopy(f.key, value)} />)}</WholeNameContext.Provider></div>
                    </section>
                  ))}
                </div>}
                {q && !COPY_SCHEMA.some(g => g.fields.some(f => `${f.label} ${g.group} ${f.default} ${f.key}`.toLowerCase().includes(q))) && <p className="studio-empty">No matching text. Try a shorter word or clear search.</p>}
                {COPY_SCHEMA.map((g) => {
                  if (!q && g.group !== textCategory) return null;
                  const fs = g.fields.filter((f) => !q || `${f.label} ${g.group} ${f.default} ${f.key}`.toLowerCase().includes(q));
                  if (!fs.length) return null;
                  const fieldsList = fs.map(f => <StudioCopyField key={f.key} field={f} design={design} settings={settings} aiWhere={g.group}
                    onChange={value => setCopy(f.key, value)} />);
                  if (!q) return <div key={g.group} data-studio-panel={`copy:${g.group}`} className="px-4 pb-4">
                    <WordTopics group={g} topic={textList} onTopic={list => setTextCategory(g.group, list)} design={design} focus={fieldFocus} shown={key => shownCopy(design, settings, key)}
                      renderWord={(f, name) => <StudioCopyField key={f.key} field={f} name={name} design={design} settings={settings} aiWhere={g.group} onChange={value => setCopy(f.key, value)} />} />
                  </div>;
                  return (
                    <Group key={g.group} id={`copy:${g.group}`} title={g.group} open>
                      <WholeNameContext.Provider value>{fieldsList}</WholeNameContext.Provider>
                    </Group>
                  );
                })}
              </div>
            )}

            <div hidden={leftTab !== "pages"}>
              <StudioPages blogOff={features.states.blog !== "on"} membershipsOn={features.states.memberships === "on"} pages={pages} setPages={setPages} say={say} onDraft={setDraftPage} onShow={showPageInPreview} openSlug={openPage} onBusy={setPageBusy}
                loadError={pageLoadError} onRetryLoad={loadPages}
                active={leftTab === "pages"}
                menuLinks={slug => linksTo(menus, `/page/${slug}`)} onOpenMenu={openMenu}
                onComments={beforeShop ? undefined : slug => openAdmin("reviews#blog-comments", slug)}
                formatTitle={pageTitleFormat} fillSeoRequest={fillSeoRequest} newPageRequest={newPageRequest} onNewPage={openAddPage}
                onAddressChange={async (from, to, wasPublished) => {
                  const notes: string[] = [];
                  const links = menuLinksTo(designRef.current.menus, from);
                  if (links) {
                    change((d) => applyGlobalStyle(d, "menus", renamePageInMenus(d.menus, from, to), surfaceIds), { label: `Point menu links at /page/${to}` });
                    notes.push(`${links} menu link${links === 1 ? " now points" : "s now point"} to the new address (Publish to update the shop menu).`);
                  }
                  if (wasPublished) {
                    const next = redirectsAfterRename(await adminApi.getRedirects(), from, to);
                    if (next) { await adminApi.saveRedirects(next); notes.push(`/page/${from} now forwards to /page/${to}.`); }
                  }
                  return notes.join(" ");
                }}
                onReorder={(ordered) => {
                  const raw: any[] = Array.isArray(design.categories) ? design.categories : [...CATEGORIES];
                  const cats = raw.map((c, i) => (typeof c === "string" ? { id: `cat-${i}`, name: c, description: "", showInNav: true } : c));
                  setStyle("navOrder", intoWholeOrder(design, reslotPages(buildNavItems(cats, ordered, design.navOrder), ordered)));
                }}
                onEditSections={(slug) => { setShowGlobal(false); setTemplateId(`page:${slug}`); setSelectedId(null); setLeftTab("sections"); }} />
              {features.states.blog === "on" && <div className="studio-divider-section">
                <StudioJournal say={say} languages={offeredLanguages(design)} />
              </div>}
            </div>

            {leftTab === "media" && (
              <StudioMediaPanel lib={mediaLib} design={design} published={published} pages={pages} names={mediaNames}
                savedThemes={savedThemes} getVersions={fetchVersions} getStoredDesigns={fetchStoredDesigns}
                onDesignChange={(fn, label) => change(fn, { label })}
                onOpenPlace={openMediaPlace}
                onOpenPage={slug => { setLeftTab("pages"); setOpenPage({ slug, nonce: Date.now() }); }}
                say={say} askConfirm={askConfirm} />
            )}

            {leftTab === "menus" && (
              <>
                <StudioCategories design={design} published={published} confirm={askConfirm} onChange={(c) => setStyle("categories", c)}
                  onReorder={(c) => change(d => ({ ...d, categories: c, navOrder: intoWholeOrder(d, categoryNavOrder(d.categories ?? [...CATEGORIES], c, pages, d.navOrder)) }))}
                  onBooksChanged={(all) => setBooks(all.filter(b => b.status === "published" || !b.status))} />
                <div className="studio-divider-section p-4 space-y-2">
                  <p className="text-sm font-bold">Menu at the top</p>
                  <p className="studio-hint">Its links, their order and their words are changed in Header and menu.</p>
                  <button className={btn} onClick={() => openTarget("menus:header-links")}>Open the menu links</button>
                </div>
                <div className="studio-divider-section p-4 space-y-2">
                  <p className="text-sm font-bold">Links at the bottom</p>
                  <p className="studio-hint">The footer’s links and their groups are changed in Footer.</p>
                  <button className={btn} onClick={() => openTarget("menus:links")}>Open the footer links</button>
                </div>
              </>
            )}
            </div>
          </div>
        </div>
  );
  // ── Publish: what changes, and the page it shows most on, as it is and as it will be ──
  const publishItems = useMemo(() => confirmAction === "publish" ? diffDesigns(normalizeForDiff(published), normalizeForDiff(design), diffContext) : [], [confirmAction, published, design, normalizeForDiff, diffContext]);
  const sample = useMemo(() => confirmAction === "publish" ? stillTheSample(yours, design) : { text: "", partId: null }, [confirmAction, yours, design]);
  const publishPicture = (side: "live" | "draft", wanted: () => boolean) => {
    // Shoppers' own page: their products only, so a product page nobody can open yet is shown as the home page.
    const differs = differingPage(published, design), shown = differs.id === "productPage" && !books.length ? templates.find(t => t.id === "heroPage") || differs : differs;
    return camera().page(previewPath(shown, { productSlug: shownProduct(books, productSlug), collectionSlug, sharedPageSlug, pages }), pictureState.current(side === "live" ? published : designRef.current, undefined, undefined, books), wanted);
  };
  /** What the changes make worse on the pages they touch, on a computer and a phone (publishCheck.ts). */
  const checkChanges = async (wanted: () => boolean): Promise<NewProblem[]> => {
    const live = everPublished ? normalizeForDiff(published) : null, draft = normalizeForDiff(designRef.current), options = { base: import.meta.env.BASE_URL, known: healthKnown(books) };
    const differs = (key: string) => !live || !sameDesign(live[key], draft[key]);
    const everywhere = [...new Set([...Object.keys(draft), ...Object.keys(live || {})])].some(key => differs(key) && !templates.some(t => t.id === key));
    const checks: PageCheck[] = [];
    for (const t of pagesToCheck(templates, t => differs(t.id), everywhere)) {
      if (t.id.startsWith("productPage") && !books.length) continue;
      const path = previewPath(t, { productSlug: shownProduct(books, productSlug), collectionSlug, sharedPageSlug, pages }), name = t.id === "heroPage" ? "home page" : t.id === "productPage" ? "product page" : /page$/i.test(t.label) ? t.label : `${t.label} page`;
      for (const on of ["computer", "phone"] as const) {
        const seen = (d: any) => camera().look(path, pictureState.current(d, undefined, undefined, books), on === "phone" ? 390 : PICTURE_WIDTH, (doc, win) => publishFindings(doc, win, { ...options, device: on === "phone" ? "mobile" : "desktop" }), wanted);
        const found = await seen(designRef.current);
        if (!wanted()) return [];
        if (!found) throw new Error("page not drawn");
        // The live page is only asked when the draft's has something: most changes break nothing.
        checks.push({ page: { id: t.id, label: name }, on, draft: found, live: found.length && live ? await seen(published) || [] : [] });
      }
    }
    return newProblems(checks);
  };
  const showNewProblem = (p: NewProblem) => {
    setConfirmAction(null);
    if (p.on.length === 1) setDevice(p.on[0] === "phone" ? "mobile" : "desktop");
    const t = templates.find(x => x.id === p.page.id) || template, path = previewPath(t, { productSlug, collectionSlug, sharedPageSlug, pages });
    if (p.finding.owner) fixSiteFinding(p.finding, { id: t.id, label: t.label, group: "Other", path }); else openSurface(t.id);
  };
  // ── Workbench (3.0 phase 1) ──
  const changeRows = useMemo((): ChangeRow[] => {
    const past = hist.pastLabels ?? hist.past.map(() => "Edit");
    const future = hist.futureLabels ?? hist.future.map(() => "Edit");
    const start = hist.past.length >= HISTORY_LIMIT ? "Earliest step kept" : "Where you started";
    return [start, ...past, ...future].map((label, i) => ({ label, state: i < past.length ? "past" : i === past.length ? "current" : "future" }));
  }, [hist]);
  const jumpHistory = (steps: number) => {
    setHist(h => jumpBy(h, steps));
    setToast(t => t?.action?.expect ? null : t);
  };
  const changesOpen = !narrow && workbench.open && workbench.tab === "changes";
  const deferredDesign = useDeferredValue(design);
  const sinceLive = useMemo(() => changesOpen ? summariseDiff(diffDesigns(normalizeForDiff(published), normalizeForDiff(deferredDesign), diffContext)) : null,
    [changesOpen, published, deferredDesign, normalizeForDiff, diffContext]);
  const setupItems = useMemo(() => setupChecklist({
    design, defaults, policies: settings?.policies, phoneChecked: phoneSeen, healthIssues, siteIssues: site.history.length && site.history[site.history.length - 1].failed === 0 ? site.history[site.history.length - 1].issues : null,
    published: settings?.design || publishedNow ? published : null,
  }), [design, defaults, settings, phoneSeen, healthIssues, site.history, publishedNow, published]);
  const settingOpen = (): StudioLocation["setting"] => {
    const open = leftTab === "style" && styleCategory && !styleFocus && !styleSearch && !selectedId ? openTopic(topicsIn(styleCategory, null), styleList) : undefined;
    return open && `${styleCategory}/${open.id}`;
  };
  /** The menu, or the link of it, whose settings are open. */
  const menuOpen = (): StudioLocation["menu"] => {
    const at: MenuAt = headerView ? "top" : "bottom", view = headerView || footerView || "";
    if (leftTab !== "sections" || !/^(links$|link:)/.test(view)) return undefined;
    const to = menus.find(l => l.at === at && `link:${l.key}` === view)?.to;
    return to?.startsWith("/") ? `${at}:${to as `/${string}`}` : at;
  };
  const currentStudioReturn = (): StudioReturn => ({
    location: {
      templateId: showGlobal ? undefined : template.id,
      showGlobal: showGlobal || undefined,
      productSlug: template.id === "productPage" && productSlug ? productSlug : undefined,
      collectionSlug: template.id === "collectionPage" && collectionSlug ? collectionSlug : undefined,
      after: !showGlobal && after ? "paid" : undefined,
      leftTab,
      device,
      sectionId: selectedId || undefined,
      // The page of settings that was open, so coming back lands on it and not on the whole list.
      setting: settingOpen(),
      menu: menuOpen(),
    },
    label: menuOpen() ? "Menu" : showGlobal ? "Every page" : shownCollection ? "Collection page" : template.label,
  });
  /** Another admin page, once the last change is kept. */
  const openAdmin = (place: string, writing?: string) => leaving(() => {
    const ret = currentStudioReturn();
    if (writing) Object.assign(ret, { location: { ...ret.location, leftTab: "pages", writing }, label: "Blog post" });
    if (onOpenAdmin) onOpenAdmin(place, ret);
    else window.location.hash = `#${place}`;
  });
  const turnOnFeature = async (id: string) => {
    if (beforeShop || turningOn) return;
    const key = id as StudioFeatureKey;
    const isWay = (WAY_IDS as readonly string[]).includes(key);
    const isExtra = ["repeats", "trade", "points", "countries", "languages"].includes(key);
    if (!isWay && !isExtra) {
      openAdmin("settings/general#gs-ways");
      return;
    }
    const label = turnOnShortcuts(features).find(s => s.id === key)?.label || key;
    setTurningOn(key);
    try {
      if (isWay) {
        await adminApi.updateFirstWeek({ ways: { [key]: true } });
        window.dispatchEvent(new CustomEvent(WAYS_CHANGED_EVENT, { detail: [key] }));
      } else {
        await adminApi.setExtraFeature(key as any, true);
      }
      (window as any).__studioOnTurnOn?.(key);
      const nextTemplate = pageTemplateForFeature(key);
      say("ok", `${label} is now on.`, nextTemplate ? {
        label: "Open page",
        run: () => { setPagesOpen(false); setShowGlobal(false); setTemplateId(nextTemplate); setSelectedId(null); setBlockId(null); setLeftTab("sections"); },
      } : undefined);
    } catch {
      say("err", "Couldn't turn that on right now. Check your connection and try again.");
    } finally {
      setTurningOn(null);
    }
  };
  const toDos = setupItems.filter(i => !i.done).length;
  const goSetup = (item: SetupItem) => {
    const go = item.go;
    if (!go) return;
    if (go.kind === "target") openTarget(go.target, item.title);
    else if (go.kind === "tab") selectRail(go.tab);
    else if (go.kind === "device") { setDevice(go.device); if (narrow) setMobilePanel("preview"); }
    else if (go.kind === "health") openHealth();
    else if (go.kind === "brand") openBrandKit();
    else if (go.kind === "admin") openAdmin(go.hash.replace(/^#/, ""));
    else if (go.kind === "section") { if (!openSectionAnywhere(go.id)) say("err", "That section isn't on any page any more."); }
    else if (go.kind === "publish") {
      if (!unpublished && !dirtyDraft) say("ok", "Make a change first: there's nothing new to publish.");
      else setConfirmAction("publish");
    }
  };
  // Opened from the to-dos pill, Studio actions or W; closed, it takes no room under the page.
  const workbenchPanel = !narrow && workbench.open && (
    <StudioWorkbench open={workbench.open} tab={workbench.tab}
      onOpen={openWorkbench} onCollapse={() => setWorkbench(w => ({ ...w, open: false }))}
      healthIssues={healthIssues}
      health={<HealthFindings run={runHealth} runKey={healthRun + 1} onResult={setHealthIssues}
        pageLabel={showGlobal ? `Every page · ${groupLabel(globalGroup)}` : template.label} deviceLabel={REGION_DEVICE_LABELS[device].toLowerCase()}
        designResults={workbench.open && workbench.tab === "health" ? [...designChecks(design), designSize(design)] : []} onShow={showFinding} onFix={fixFinding} site={sitePanel} />}
      changes={{ rows: changeRows, onJump: jumpHistory, sinceLive, blocked: inlineEditing ? "Finish typing on the page first" : null }}
      setup={{ items: setupItems, onGo: goSetup }} />
  );
  const canvasPanel = (
        <main className="studio-canvas" onClick={e => { if (mode === "edit" && e.target === e.currentTarget) closePanel(); }}>
          {/* Shown only when there is something to say: a scheduled time, a link that didn't open, a preview loading or failing. */}
          <div className="studio-canvas-status" data-quiet={(previewAt === undefined || themePreview?.id === PLAN_PREVIEW) && !(linkHint && mode === "edit") && previewStatus === "ready" && !viewTools && !otherSize || undefined}>
            {previewAt !== undefined && themePreview?.id !== PLAN_PREVIEW && <button type="button" className={btn} onClick={() => setPreviewAt(undefined)}>
              {/^fr/i.test(document.documentElement.lang) ? "Revenir à maintenant" : "Back to now"}
            </button>}
            {linkHint && mode === "edit" && <span role="status" data-studio-link-hint>Links don't open while you're editing. {narrow ? "To follow them, press ⋯ at the top, then See it as a shopper." : "Press the eye at the top to use the page as a shopper."}</span>}
            <span role="status" className={previewStatus === "error" ? "studio-preview-status is-error" : previewStatus === "loading" ? "studio-preview-status" : "studio-preview-status is-ready"}>{previewStatus === "loading" ? "Loading preview…" : previewStatus === "error" ? "Preview unavailable" : "Preview connected"}</span>{previewStatus === "error" && <button className={btn} onClick={() => setPreviewRevision(r => r + 1)}>Retry preview</button>}
            {otherSize && !viewTools && <span role="status" className="studio-other-size" data-studio-other-size>{otherSize}
              <button type="button" className="studio-text-button" onClick={() => { setZoom("fit"); setDesktopWidth(1200); }}>Back to normal</button></span>}
            {viewTools && <>
              {device === "desktop" && <label className="studio-zoom"><span className="studio-zoom-word">Screen width</span><select aria-label="Desktop preview screen width" value={String(desktopWidth)} onChange={e => setDesktopWidth(Number(e.target.value) as DesktopWidth)}>
                {DESKTOP_WIDTHS.map(w => <option key={w} value={w}>{DESKTOP_WIDTH_LABELS[w]}</option>)}</select></label>}
              <label className="studio-zoom"><span className="studio-zoom-word">Zoom</span><select aria-label="Preview zoom" value={String(zoom)} onChange={e => setZoom(e.target.value === "fit" ? "fit" : Number(e.target.value) as Zoom)}>
                <option value="fit">Fit to screen</option><option value="100">100%</option><option value="75">75%</option><option value="50">50%</option></select></label>
              <button type="button" className="studio-text-button" onClick={() => setViewTools(false)}>Done</button>
            </>}
          </div>
          {template.id === "productPage" && !productSlug ? <p className="studio-empty">Choose a product in All pages to see this page.</p> :
          <StudioPreviewFrame deviceWidth={canvasWidth} fill={zoom === "fit" && (narrow ? device === "mobile" : device === "desktop" && desktopWidth === 1200)} zoom={zoom} loading={previewStatus === "loading"} loadingText="Loading your shop preview…">
            <iframe ref={iframeRef} key={frame.load} src={frame.url} title="Live preview" onLoad={onIframeLoad} className="w-full h-full border-0" />
          </StudioPreviewFrame>}
          {helperDesign && <BeforeAfter side={helperSide} onSide={setHelperSide} />}
          {workbenchPanel}
        </main>
  );
  /** The words the preview shows in a part of the page, or in one of its pieces. */
  const readPartText = (sectionId: string, piece: string | null): string => {
    try {
      const doc = iframeRef.current?.contentDocument, part = doc?.querySelector(`[data-section-id="${CSS.escape(sectionId)}"]`);
      const node = piece ? part?.querySelector(`[data-fm-block="${CSS.escape(piece)}"]`) : part;
      if (!doc || !node) return "";
      // One line for each piece of text, so "Format" beside "Paperback" doesn't read as one word. A part's own style sheet isn't
      // words: it filled the room here, and Reviews opened with nothing in it.
      const walk = doc.createTreeWalker(node, 4 /* text */), out: string[] = [];
      while (walk.nextNode()) if (!/^(STYLE|SCRIPT)$/.test(walk.currentNode.parentElement?.tagName || "")) out.push((walk.currentNode.nodeValue || "").replace(/\s+/g, " ").trim());
      return out.filter(Boolean).join("\n").slice(0, 6000);
    } catch { return ""; }
  };
  /** The product page's and shop page's own part, which takes small pieces (a shipping note) that no section can. */
  const fixedPart = showGlobal ? undefined : sections.find(s => isRequiredPart(s.type));
  const [addPiece, setAddPiece] = useState(false);
  const ownPage = template.id === "productPage" && !showGlobal && selected?.type === "ProductMainSection";
  const productRow = { product: beforeShop ? null : ownPage ? clickedProduct(stageBooks, { slug: productSlug }) : clicked && clicked.of === (selectedId || selectedElement?.key) ? clickedProduct(stageBooks, clicked) : null,
    open: (p: { id: string; sample?: boolean }) => p.sample ? setAddHere({ at: null, category: "", clicked: false }) : openAdmin(`products/${p.id}`) };
  const shownName = template.id.split("~")[0] === "collectionPage" ? previewCollections.find(c => c.slug === collectionSlug)?.label : undefined;
  const namedPage = !shownName ? null
    : shownCollection ? { says: `“${shownCollection.name}” is the collection’s own name. Change it, and the words under it, on the collection.`, button: beforeShop ? undefined : "Open this collection", open: () => openAdmin(`collections/${shownCollection.id}`) }
    : { says: `“${shownName.split(" › ").pop()}” is the category’s own name. Change it, and the words under it, in Shop categories.`, button: "Open Shop categories", open: () => openTarget("menus:categories") };
  const PartPanel = selected?.type === SHOP_PART.type ? StudioShopPart : StudioProductPart;
  const partPanel = selected && isPagePart(selected.type) && (
          <PartPanel section={selected} blockId={blockId} design={design} settings={effectiveSettings} features={features} surface={productSurface}
            device={device} scope={styleScope} pageLabel={template.label} onScope={setStyleScope} change={change}
            onNotice={(text, undoable) => say("ok", text, undoable ? undoAction() : undefined)}
            onPick={id => { setBlockId(id); highlight(selected.id, true, id); }}
            readText={piece => readPartText(selected.id, piece)} readKey={structure}
            inside={[...(isRequiredPart(selected.type) && !blockId ? structure?.page || [] : []), ...(structure?.inside || []).filter(i => i.section === selected.id && i.block === (blockId || ""))]}
            onOpenInside={item => { const label = blockId ? shopWords(piecesOf(design, selected.type).name(blockId)) : sectionTitle(selected).label;
              setElementParent({ key: item.key, sectionId: selected.id, blockId, label }); openStructureItem(item); }}
            renderField={({ group, field }) => renderStyleField(group, field)} onCopy={(key, value) => setCopy(key, value)}
            onToggle={() => setList(l => toggleSection(l, selected.id), { label: `${selected.visible === false ? "Show" : "Hide"} ${sectionTitle(selected).label}` })}
            onBack={() => { setSelectedId(null); setBlockId(null); setMobilePanel("outline"); }} backLabel={pageName}
            addAsked={addPiece} onAddSeen={() => setAddPiece(false)} named={namedPage} />
  );
  const saveColoursAs = async (colours: OwnColours, use: (d: any, id: string) => any) => {
    const name = await askText({ title: "Save these colours", label: "Name", defaultValue: "My colours", confirmLabel: "Save colours" });
    if (!name?.trim()) return;
    const list = editableSchemes(designRef.current), id = newSchemeId(list), { id: _own, ...full } = ownScheme(colours)!;
    change(d => use(writeSchemes(d, [...list, { ...full, id, name: name.trim() }]), id), { label: `Save colours: ${name.trim()}` });
    say("ok", `“${name.trim()}” is now under Colours on every part.`, undoAction());
  };
  const inspectorPanel = partPanel || selected && (
          <StudioInspector onWritePage={!showGlobal && template.pageSlug ? writePageWords : undefined} section={selected} blockId={blockId} piece={piece?.sectionId === selected.id ? piece : null} onPhones={() => { if (!narrow) setDevice("mobile"); }}
            featureOff={!isPagePart(selected.type) ? featureNotes[selected.id] : undefined}
            onTurnOn={beforeShop ? undefined : id => { void turnOnFeature(id); }}
            turningOn={turningOn}
            manageLink={!beforeShop && !isPagePart(selected.type) ? sectionAdminLink(features, selected.type, selected.settings) || undefined : undefined}
            onOpenAdmin={beforeShop ? undefined : openAdmin}
            onPiece={next => afterTyping(() => setPiece(p => next && p ? { ...p, key: next.key } : null))}
            onMatchRest={() => { change(d => matchTheRest(d, [selected.id]), { label: "Match the rest" }); say("ok", "This part follows the website's look again.", undoAction()); }}
            onSaveColours={colours => saveColoursAs(colours, (d, id) => patchPart(d, selected.id, null, { colorSchemeId: id }, getBlocksKey))} showField={sectionField?.sectionId === selected.id ? sectionField.nonce : undefined} showKey={sectionField?.key}
            onSpacingHandles={() => { setMode("edit"); if (narrow) setMobilePanel("preview"); postPreview({ type: "HIGHLIGHT_SECTION", instanceId: selected.id, blockId: null, scroll: true }); setTimeout(() => postPreview({ type: "SPACING_HANDLES", on: true }), 60); }} onSelectBlock={setBlockId} colorSchemes={colorSchemes}
            device={device} sharedBlocks={design.sharedBlocks || []} onSaveShared={saveSharedBlock} onPatchShared={patchSharedBlock} onInsertShared={insertSharedBlock}
            onAddBlock={() => openBlockPicker(selected.id)} onCopyBlock={id => copyBlockNow(selected, id)}
            canPasteBlock={canPasteBlock(copiedBlock, selected?.type)} onPasteBlock={afterId => pasteBlockNow(selected, afterId)}
            showOn={!showGlobal && sectionHome(template.id) === "storefront" ? showOnOf(selected) : undefined}
            onCategoryPage={template.id === "collectionPage"}
            onShowOn={where => { const words = { shop: "the shop page", all: "the shop page and every category", categories: "category pages" }[where];
              patchSelected({ showOn: where === "shop" ? undefined : where }, { label: `Show it on ${words}` });
              if (where === (template.id === "storefront" ? "categories" : "shop")) say("ok", `It now shows only on ${words}, so it isn't on the page you are looking at.`, undoAction()); }}
            onPatch={patchSelected} onDelete={() => delSection(selected.id)}
            onToggle={() => setList((l) => toggleSection(l, selected.id))} onNotice={(text) => say("ok", text)}
            onPosition={positionSection} positions={sections.map(item => ({ id: item.id, label: [sectionTitle(item).label, partSays(item.settings)].filter(Boolean).join(": ") }))}
            onMoveBlock={outlineActions.moveBlock}
            onReplayMotion={() => { setMode("edit"); postPreview({ type: "HIGHLIGHT_SECTION", instanceId: selected.id, blockId: null, scroll: true }); setTimeout(() => postPreview({ type: "MOTION_REPLAY", sectionId: selected.id }), 450); }}
            arranging={arrangeId === selected?.id} onArrange={on => { setArrangeId(on ? selected.id : null); if (on) setMode("edit"); }}
            design={design} look={thumbLook} designs={selectedDesigns} designId={selected ? currentDesignId(selected) : undefined} onDesign={changeDesign} outcome={asDesign} openAt={openAt} onOpenedAt={onOpenedAt} listProps={listProps}
            onKeepSample={() => setList(l => l.map(x => x.id === selected.id ? { ...x, sample: false } : x), { label: "Keep the sample section" })}
            onBlankSample={() => setList(l => l.map(x => x.id === selected.id ? (({ sample: _s, ...rest }) => ({ ...rest, settings: { ...(getSectionMeta(x.type)?.defaults || {}) } }))(x as any) : x), { label: "Start the section blank" })} />
  );

  const selectedTabs = useMemo(() => selectedElement ? elementTabs(selectedElement, device, design) : null, [selectedElement, device, design]);
  const parentOfElement = elementParent && elementParent.key === selectedElement?.key ? elementParent : null;
  const headerView = selectedElement && (structurePath(structure, selectedElement.key)[0] || "Header") === "Header" ? headerViewOf(selectedElement) : null;
  const headerPanel = headerView && (
          <StudioHeaderPart leads={linkLeads} wanted={wanted} view={headerView} onView={view => openHeader(view)} design={design} settings={effectiveSettings} features={features} pages={pages}
            onTurnOn={beforeShop ? undefined : id => { void turnOnFeature(id); }} turningOn={turningOn}
            device={device} scope={styleScope} pageLabel={template.label} onScope={setStyleScope} change={change}
            onNotice={(text, undoable) => say("ok", text, undoable ? undoAction() : undefined)}
            renderField={({ group, field }) => renderStyleField(group, field)} onCopy={(key, value) => setCopy(key, value)}
            onOpenCategories={() => openTarget("menus:categories")} schemes={colorSchemes} onSaveColours={colours => saveColoursAs(colours, (d, id) => writePlaceColours(d, "header", { colorSchemeId: id }))}
            sharedCount={Array.isArray(design.headerSections) ? design.headerSections.length : 0}
            onOpenShared={() => { closeElement(); setLeftTab("sections"); setShowGlobal(true); setGlobalGroup("headerSections"); setMobilePanel("outline"); }}
            onBack={() => { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); setLeftTab("sections"); setStyleFocus(null); setMobilePanel("outline"); }}
            backLabel={pageName} />
  );
  const footerPath = selectedElement ? structurePath(structure, selectedElement.key)[0] : "";
  // "Payment icons" and "Social media icons" also name parts of other pages: only the footer's own open here.
  const footerView = selectedElement && !headerView && (selectedElement.footerView || footerPath === "Footer" || selectedElement.label === "Newsletter box") ? footerViewOf(selectedElement) : null;
  const footerPanel = footerView && (
          <StudioFooterPart leads={linkLeads} wanted={wanted} view={footerView} onView={footerView => openFooter(footerView, true)} onReveal={() => { setTimeout(() => postPreview({ type: "SELECT_NODE", key: "r:footerPanel", scroll: true }), 400); }} design={design} settings={effectiveSettings} features={features} pages={pages}
            onTurnOn={beforeShop ? undefined : id => { void turnOnFeature(id); }} turningOn={turningOn}
            device={device} scope={styleScope} pageLabel={template.label} onScope={setStyleScope} change={change}
            onNotice={(text, undoable) => say("ok", text, undoable ? undoAction() : undefined)}
            renderField={({ group, field }) => renderStyleField(group, field)} onCopy={(key, value) => setCopy(key, value)} paymentIcons={paymentIconChoices}
            schemes={colorSchemes} onSaveColours={colours => saveColoursAs(colours, (d, id) => writePlaceColours(d, "footer", { colorSchemeId: id }))}
            sharedCount={Array.isArray(design.globalSections) ? design.globalSections.length : 0}
            onOpenShared={() => { closeElement(); setLeftTab("sections"); setShowGlobal(true); setGlobalGroup("globalSections"); setMobilePanel("outline"); }}
            onBack={() => { setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); setLeftTab("sections"); setStyleFocus(null); setMobilePanel("outline"); }}
            backLabel={pageName} />
  );
  const usedPhotos = useMemo(() => photoPick || pagePhoto ? [...new Set(collectStrings(design)
    .filter(s => /(image|photo|picture|poster)url$|^(image|photo|src)$/i.test(String(s.path[s.path.length - 1])) && /^(https?:\/\/|\/|data:image)/.test(s.value)).map(s => s.value))].slice(0, 24) : [], [photoPick, pagePhoto, design]);
  // A built-in page, or the bag: its layouts, look and colours come first (StudioPagePart.tsx).
  const ownPart = selectedElement && !headerView && !footerView && !showGlobal ? pagePartOf(template.id, selectedElement, sections.some(showsPageWords)) : null;
  const bagPart = selectedElement && !ownPart && BAG_LABELS.has(selectedElement.label);
  // A photo on top of the page sits above what is on the screen: bring it into view once it is drawn.
  const photoToShow = useRef(false);
  const revealPagePhoto = () => { photoToShow.current = true; };
  // "Shopping bag" in the list of parts opens the bag on the page, then its panel.
  const bagToOpen = useRef(false);
  const openBag = () => { bagToOpen.current = true; setMode("edit"); postPreview({ type: "OPEN_OVERLAY", overlay: "cart" }); };
  useEffect(() => {
    const flat = (items: StructureItem[]): StructureItem[] => items.flatMap(i => [i, ...flat(i.children)]);
    const bag = bagToOpen.current && flat([...(structure?.overlay || []), ...(structure?.main || [])]).find(i => BAG_LABELS.has(i.label));
    if (bag) { bagToOpen.current = false; openStructureItem(bag); }
    if (structure && keepPanel.current) { keepPanel.current = false; openPagePanel(); }
    if (!photoToShow.current) return;
    const photo = flat(structure?.main || []).find(i => i.label === PAGE_PHOTO);
    if (photo) { photoToShow.current = false; postPreview({ type: "SELECT_NODE", key: photo.key, scroll: true }); }
  }, [structure]); // eslint-disable-line react-hooks/exhaustive-deps
  const openPagePanel = () => {
    const flat = (items: StructureItem[]): StructureItem[] => items.flatMap(i => [i, ...flat(i.children)]);
    const main = PAGE_PARTS[template.id]?.main || [], all = flat(structure?.main || []);
    const page = all.find(i => WHOLE_PAGE.has(i.label) && i.label !== PAGE_PHOTO) || all.find(i => main.includes(i.region));
    if (page) openStructureItem(page);
  };
  const elementLead = ownPart ? <PageLead spec={ownPart} surface={template.id} design={design} schemes={colorSchemes} books={books} change={change}
      onNotice={text => say("ok", text, undoAction())} onPhoto={() => setPagePhoto(true)} onReveal={revealPagePhoto} onShows={side => { const post = side === "post"; if (post !== blogPost) { keepPanel.current = true; setBlogPost(post); } }}
      onWrite={writePageWords} onSaveColours={colours => saveColoursAs(colours, (d, id) => writePage(d, template.id, { pageSchemeId: id }))} />
    : bagPart ? <BagLead design={design} schemes={colorSchemes} change={change} onSaveColours={colours => saveColoursAs(colours, (d, id) => writePlaceColours(d, "cartDrawer", { colorSchemeId: id }))} /> : undefined;
  const regionsOnPage = useMemo(() => { const ids = new Set<string>(); const walk = (items: StructureItem[]) => items.forEach(i => { if (i.region) ids.add(i.region); walk(i.children); }); walk(structure?.main || []); return ids; }, [structure]);
  const pagePhotoPanel = ownPart && pagePhoto && <div className="studio-inspector">
    <div className="studio-inspector-top"><BackPill label={ownPart.title} onClick={() => setPagePhoto(false)} /></div>
    <StudioPhotoPanel lib={mediaLib} current={String(design[template.id]?.pagePhotoUrl || "")} used={usedPhotos} say={(kind, text) => say(kind, text)}
      onPick={item => change(d => writePage(d, template.id, pickPatch("pagePhotoUrl", item, d[template.id])), { label: "Change photo" })}
      onUse={url => change(d => writePage(d, template.id, { pagePhotoUrl: url, pagePhotoUrl__media: undefined }), { label: "Change photo" })}
      shows={String(design[template.id]?.pagePhotoAlt ?? "")} onShows={text => change(d => writePage(d, template.id, { pagePhotoAlt: text }), { label: "Photo description" })} />
  </div>;
  const structureHas = (label: string): boolean => { const find = (list: StructureItem[] = []): boolean => list.some(i => i.label === label && !i.hidden || find(i.children)); return Boolean(structure) && [structure!.header, structure!.main, structure!.page, structure!.footer].some(v => find(v as StructureItem[])); };
  const elementPanel = headerPanel || footerPanel || pagePhotoPanel || selectedElement && selectedTabs && (
          <StudioElementInspector openAt={openAt} onOpenedAt={onOpenedAt} element={ownPart ? { ...selectedElement, label: ownPart.title } : bagPart ? { ...selectedElement, label: "Shopping bag" } : selectedElement}
            foot={!ownPart && !showGlobal && pageAround(template.id, selectedElement) && <button type="button" className="studio-more-toggle" data-page-panel onClick={openPagePanel}><span>Layout and colours of this page</span><ChevronRight size={16} aria-hidden="true" /></button>}
            lead={elementLead} moreGroups={ownPart ? pageShowsGroup({ spec: ownPart, onPage: regionsOnPage, visible: id => regionToggleState(id)?.visible !== false, onToggle: toggleRegion, available: id => isRegionAvailable(features, id) }) : undefined} path={structurePath(structure, selectedElement.key)} tabs={selectedTabs} design={design} settings={effectiveSettings}
            deviceLabel={REGION_DEVICE_LABELS[device]} scope={styleScope} pageLabel={template.label} onScope={setStyleScope}
            renderField={({ group, field }) => renderStyleField(group, field)}
            onCopy={(key, value) => setCopy(key, value)}
            onOpenTheme={() => openElementInTheme(selectedElement)}
            onOpenText={group => { setCopyFilter(""); setTextCategory(group); setLeftTab("text"); setMobilePanel("outline"); }}
            onOpenTarget={target => openTarget(target, selectedElement.label)}
            onBack={() => {
              setSelectedElement(null); postPreview({ type: "SELECT_NODE", key: null }); setLeftTab("sections"); setStyleFocus(null);
              if (parentOfElement) { setSelectedId(parentOfElement.sectionId); setBlockId(parentOfElement.blockId); highlight(parentOfElement.sectionId, true, parentOfElement.blockId); return; }
              setMobilePanel("outline");
            }}
            backLabel={parentOfElement?.label || pageName} inside={Boolean(parentOfElement)} />
  );

  // The path (Back and where you are) sits at the top of the left panel on a computer, and under the top bar on a phone.
  // The page's own list and a picked part's settings have their own way back, so the path is for the other workspaces.
  // At the top of a workspace its own heading already says where you are, so no path is shown there.
  const crumbs = placeCrumbs(place, placeLabels);
  const crumbsBar = leftTab !== "sections" && !selected && !selectedElement && crumbs.length > 1 && (
      <StudioBreadcrumb
        crumbs={crumbs.map(c => ({ label: c.label, onSelect: crumbAction(c.level) }))}
        onBack={goBackPlace} canBack={placeHist.back.length > 0}
        backTitle={backTarget ? `Back to ${describePlace(backTarget, placeLabels)} (Alt+←)` : "Nothing to go back to yet. Back returns you to where you were before your last jump (Alt+←)"} />
  );

  // ── Choose a photo (computers): the photo clicked on the page, in the panel ──
  const photoSchema = { sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey };
  const photoNow = photoPick && selected?.id === photoPick.sectionId ? photoTarget(design, photoPick, photoSchema) : null;
  const photoAlt = photoNow ? altKeyOf(photoNow.key, photoNow.fields) : undefined;
  // Phones can have a photo of their own. A field with a phone twin already (Image banner) keeps using that one.
  const photoKey = photoNow ? (photoPick!.phone ? phoneKey(photoNow.key) : photoNow.key) : "";
  const phoneChoice = photoNow && !photoNow.key.startsWith("mobile") && !photoNow.fields.some(f => f.key === `mobile${photoNow.key[0].toUpperCase()}${photoNow.key.slice(1)}`);
  const putPhoto = (patch: (record: any) => Record<string, any>) => {
    const where = photoPick;
    if (!where) return;
    change(current => { const now = photoTarget(current, where, photoSchema); return now ? applyPhotoPatch(current, where, patch(now.record), photoSchema) : current; }, { label: where.phone ? "Change photo on phones" : "Change photo" });
  };
  const photoPanel = photoNow && selected && <div className="studio-inspector">
    <div className="studio-inspector-top"><BackPill label={sectionTitle(selected).label} onClick={() => setPhotoPick(null)} /></div>
    <StudioPhotoPanel lib={mediaLib} current={String(photoNow.record?.[photoKey] || photoNow.record?.[photoNow.key] || "")}
      phones={phoneChoice ? { on: !!photoPick!.phone, own: !!photoNow.record?.[phoneKey(photoNow.key)],
        onSwitch: on => { setPhotoPick(p => p && { ...p, phone: on }); if (!narrow) setDevice(on ? "mobile" : "desktop"); },
        onSame: () => putPhoto(() => Object.fromEntries(["", "__media", "__focalX", "__focalY"].map(k => [`${phoneKey(photoNow.key)}${k}`, undefined]))) } : undefined} used={usedPhotos} say={(kind, text) => say(kind, text)}
      onPick={item => putPhoto(record => pickPatch(photoKey, item, record))} onUse={url => putPhoto(() => ({ [photoKey]: url, [`${photoKey}__media`]: undefined }))}
      close={photoPick!.crop && !photoPick!.phone ? { now: Math.max(100, Number(photoNow.record?.[`${photoNow.key}__zoom`]) || 100), onChange: size => { const where = photoPick!;
        change(current => applyPhotoPatch(current, where, { [`${where.key}__zoom`]: size > 100 ? size : undefined }, photoSchema), { label: "How close the photo is", coalesce: `photo-close:${where.sectionId}:${where.blockId}:${where.key}` }); } } : undefined}
      shows={photoAlt ? String(photoNow.record?.[photoAlt] ?? "") : undefined} onShows={text => { const where = photoPick!; change(current => applyPhotoAlt(current, where, text, photoSchema), { label: "Photo description" }); }}
      onMore={() => { const where = photoPick!; setPhotoPick(null); setSectionField({ sectionId: where.sectionId, key: where.key, nonce: Date.now() }); }} />
  </div>;

  // Where the part being added will sit, in words.
  const above = adding ? sections[adding - 1] : null;
  const addPlace = showGlobal ? `It goes on every page, in ${groupLabel(globalGroup)}.` : above ? `It goes under “${sectionTitle(above).label}”.` : sections.length ? "It goes at the top of the page." : `It goes on ${template.label}.`;

  // ── The panel beside the page (computers): only what was picked or opened, then it goes ──
  const picked = !blockPicker && mobilePanel === "settings" ? photoPanel || (selected ? inspectorPanel : elementPanel) : null;
  const panelOpen = mode === "edit" && (!!blockPicker || mobilePanel === "outline" || Boolean(picked));
  const openNow: "parts" | "add" | "look" | null = adding !== null ? "add" : !panelOpen || picked || blockPicker ? null : brandKit || makeIt ? null : leftTab === "sections" ? "parts" : railHome(leftTab) === "style" ? "look" : null;
  const shopperView = mode === "browse";
  const besidePart = device === "desktop" && roomBeside && !narrow && !helperOpen && !shopperView && previewStatus !== "error" ? (headerView ? "header" : footerView ? "footer" : null) : null;
  const siteColours = useMemo(() => websiteColours(design, colorSchemes), [design.backgroundColor, design.textColor, design.primaryColor, design.buttonColor, colorSchemes]);
  const statusChip = (
        <span className="studio-status" role="status" data-studio-status={saveFailed && dirtyDraft ? "error" : dirtyDraft ? "unsaved" : unpublished ? "draft" : "live"}
          title={statusTitle}>
          <i className="studio-status-dot" aria-hidden="true" />
          <strong>{saveFailed && dirtyDraft ? "Couldn't save" : dirtyDraft && draftPage ? "Not saved yet" : dirtyDraft || busy === "draft" ? "Saving…" : beforeShop ? "Saved" : unpublished ? "Draft saved" : "Published"}</strong>
        </span>
  );
  const publishButton = !beforeShop && (
        <button className={btnPrimary} data-studio-publish disabled={(!unpublished && !dirtyDraft && !inlineEditing && !helperDesign) || (busy !== null && busy !== "draft")} onClick={() => afterTyping(() => (helperDesign ? setHelperPublish(n => n + 1) : setConfirmAction("publish")))}
          title={!unpublished && !dirtyDraft ? "No changes to publish yet: the shop already shows this design" : "Review and put your changes on the live shop"}>{busy === "publish" ? "Publishing…" : "Publish"}</button>
  );
  // Everything the bar has no room for, in four parts named for when you need them.
  const studioActions: MenuAction[] = [
    ...WORKSPACES.filter(w => (beforeShop ? w.id === "text" : ["pages", "text", "media"].includes(w.id))).map(w => ({ group: "Your website", label: w.label, icon: <w.Icon size={14} />, onSelect: () => selectRailButton(w.id) })),
    { group: "Your website", label: "Brand kit…", icon: <Sparkles size={14} />, onSelect: openBrandKit },
    ...(!narrow ? [{ group: "Before you publish", label: "What's left to do", icon: <ListChecks size={14} />, hint: toDos ? String(toDos) : undefined, onSelect: () => openWorkbench("setup") }] : []),
    { group: "Before you publish", label: "Website check", icon: <ShieldCheck size={14} />, onSelect: openHealth },
    ...(!beforeShop ? [{ group: "Before you publish", label: "Share a preview link…", icon: <Link2 size={14} />, onSelect: () => setShareDraft({ name: "Your draft", design: designRef.current }) },
      { group: "Before you publish", label: "Plan changes…", icon: <CalendarDays size={14} />, onSelect: () => openPlan("calendar") }] : []),
    ...(!beforeShop ? [{ group: "See it", label: "View website", icon: <Eye size={14} />, onSelect: openPreviewTab }] : []),
    ...(narrow ? [{ group: "See it", label: "See it as a shopper", icon: <MousePointer2 size={14} />, onSelect: () => afterTyping(seeAsShopper) }]
      : [{ group: "See it", label: device === "tablet" ? "Back to the computer size" : "Tablet preview", icon: <Tablet size={14} />, onSelect: () => setDevice(device === "tablet" ? "desktop" : "tablet") },
        { group: "See it", label: "Screen width and zoom", icon: <Monitor size={14} />, onSelect: () => setViewTools(true) }]),
    ...(allSamples.length || bookings.waiting || bookings.waitingPeople ? [{ group: "See it", label: samplesOff ? "Show the samples" : "Hide the samples", icon: <Package size={14} />, onSelect: () => setSamplesOff(off => !off) }] : []),
    ...(narrow && hist.future.length ? [{ group: "History and help", label: "Redo", icon: <Redo2 size={14} />, onSelect: () => stepHistory("redo") }] : []),
    ...(!beforeShop ? [{ group: "History and help", label: "Version history", icon: <History size={14} />, onSelect: () => { setHistoryOnStarter(false); setHistoryOpen(true); loadVersions(); } }] : []),
    { group: "History and help", label: "Take the tour", icon: <CircleHelp size={14} />, onSelect: () => setTipsNonce(n => n + 1) },
    ...(!beforeShop && unpublished && !inlineEditing ? [{ group: "History and help", label: "Discard saved draft…", icon: <Trash2 size={14} />, tone: "danger" as const, onSelect: () => setConfirmAction("discard") }] : []),
  ];

  return (
    <WebsiteColoursProvider value={siteColours}>
    <StudioPickerProvider value={pickerData}>
    <style>{ownFontsCss(design) + QUIET_ONCE_CSS}</style>
    <DynamicSourcesContext.Provider value={dynamicSourcesValue}>
    <StudioAiContext.Provider value={aiValue}>
    <SettingValues.Provider value={settingValues}>
    <SampleOnPage.Provider value={samplePage}>
    <div className="rp studio-editor" data-rp-appearance={appearance} data-studio-editor data-panel={panelOpen || undefined} data-typing={!!inlineEditing || undefined} data-shopper={shopperView || undefined} data-helper={helperOpen || undefined} data-workbench={(!narrow && workbench.open) || undefined}>
      {shopperView ? <div className="studio-shopper-pill" role="status"><span>You're seeing it as a shopper</span>
        <button type="button" className={btnPrimary} data-studio-mode-switch aria-pressed="true" onClick={() => setMode("edit")}>Back to editing</button></div>
      : <StudioTopBar compact={narrow} exitLabel={beforeShop ? "Done" : "Exit"} onExit={() => afterTyping(exit)}
        picker={<AllPagesButton current={pickerCurrent} open={pagesOpen} onToggle={() => afterTyping(() => { setPlan(null); if (!pagesOpen && (wholeSite || narrow)) closePanel(); setPagesOpen(on => !on); })} />}
        open={plan ? null : openNow} onParts={() => afterTyping(() => { setPlan(null); setPagesOpen(false); openParts(); })} onAdd={() => afterTyping(() => { setPlan(null); setPagesOpen(false); openAdd(); })} onLook={() => afterTyping(() => { setPlan(null); if (!(pagesOpen && wholeSite && !narrow)) setPagesOpen(false); openLook(); })}
        onFind={() => setFindOpen(true)}
        status={statusChip} undo={hist.past.length ? undoLabel(hist) : null} redo={hist.future.length ? redoLabel(hist) : null}
        onUndo={() => afterTyping(() => stepHistory("undo"))} onRedo={() => afterTyping(() => stepHistory("redo"))}
        onShopper={() => afterTyping(seeAsShopper)} phone={device === "mobile"} onPhone={() => setDevice(device === "mobile" ? "desktop" : "mobile")}
        helper={helper && !beforeShop ? { open: helperOpen, onToggle: () => afterTyping(() => showHelper(!helperOpen)) } : null}
        actions={studioActions} publish={publishButton} />}

      {/* Read aloud when a section is added or removed; the list itself shows no count. */}
      <span className="studio-sr" role="status" data-studio-section-count>{(showGlobal ? `Every page · ${groupLabel(globalGroup)}` : template.label) + ` · ${sections.length} ${sections.length === 1 ? "section" : "sections"}`}</span>
      {/* A release changed the shop's starter: one line under the bar, with the way to Compare with the starter (starterVersions.ts). */}
      {lookUpdate && !lookUpdateSeen && !brandKit && !makeIt && !lookOpen && !shopperView && <div className="studio-recovery" role="status" data-studio-look-update>
        <span>A new version of {lookUpdate.name} is ready. Your own changes stay on top.</span>
        <SecondaryButton size="sm" onClick={() => { setHistoryOnStarter(true); setHistoryOpen(true); loadVersions(); setLookUpdateSeen(true); }}>See what's new</SecondaryButton>
        <SecondaryButton size="sm" onClick={() => setLookUpdateSeen(true)}>Not now</SecondaryButton>
      </div>}
      {recovery && <div className="studio-recovery" role="status"><span>Local edits from {new Date(recovery.savedAt).toLocaleString()}.{recovery.conflict ? " The server draft has changed; recovering will load your local version as unsaved edits." : " Recover your unsaved work?"}</span><SecondaryButton onClick={recover}>Recover local changes</SecondaryButton><SecondaryButton onClick={() => { void askConfirm({ title: "Discard local edits?", message: "The unsaved edits kept on this device will be deleted. This can't be undone.", confirmLabel: "Discard local edits" }).then(ok => { if (ok) dismissRecovery(); }); }}>Discard local recovery</SecondaryButton></div>}
      {liveSyncPaused && <div className="studio-recovery" role="status" data-studio-live-sync-paused><span>Live updates from other tabs are paused. Reload the designer before publishing to be safe.</span></div>}
      {themePreview && <div className="studio-recovery studio-incoming" role="status" data-studio-theme-preview>
        <span>{themePreview.id === PLAN_PREVIEW ? themePreview.label : `Previewing “${themePreview.label}” in the canvas`}. Your draft hasn't changed.</span>
        {themePreview.id === LOOK_UPDATE_PREVIEW && <SecondaryButton size="sm" onClick={() => { setThemePreview(null); setHistoryOnStarter(true); setHistoryOpen(true); }}>Back to the update</SecondaryButton>}
        {themePreview.id === PLAN_PREVIEW && <SecondaryButton size="sm" onClick={() => { const day = previewAt; setThemePreview(null); setPreviewAt(undefined); setPlan({ tab: "calendar", day }); }}>Back to the calendar</SecondaryButton>}
        <SecondaryButton size="sm" onClick={() => { if (themePreview.id === PLAN_PREVIEW) setPreviewAt(undefined); setThemePreview(null); }}>Stop preview</SecondaryButton>
      </div>}
      {incoming && <div className="studio-recovery studio-incoming" role="status" data-studio-incoming>
        <span>
          {incoming.remote.published ? "This design was published" : "This design was saved"} in another tab or device{incoming.remote.updatedAt ? ` at ${new Date(incoming.remote.updatedAt).toLocaleTimeString()}` : ""}.{" "}
          {incoming.paths.length
            ? <>You both changed {incoming.paths.slice(0, 3).map(path => shopWords(conflictLabel(path, templates))).join(", ")}{incoming.paths.length > 3 ? ` and ${incoming.paths.length - 3} more` : ""}. Bringing their changes in keeps your edit for those.</>
            : "Your unsaved edits are to other settings, so both can be kept."}
        </span>
        <PrimaryButton size="sm" onClick={() => resolveIncoming("combine")}>{incoming.paths.length ? "Bring in theirs, keep mine" : "Bring in their changes"}</PrimaryButton>
        <SecondaryButton size="sm" onClick={async () => {
          const ok = await askConfirm({ title: "Use their version?", message: "Your unsaved edits in this tab will be replaced by the version saved in the other tab or device. To keep a copy first, use ⋯ menu › Version history › Save checkpoint.", confirmLabel: "Use their version" });
          if (ok) resolveIncoming("theirs");
        }}>Use their version</SecondaryButton>
        <SecondaryButton size="sm" onClick={() => resolveIncoming("later")}>Later</SecondaryButton>
      </div>}
      {draftPage && leftTab !== "pages" && <div className="studio-recovery" role="status"><span>{pageBusy ? "Saving" : "Unsaved edits to"} page “{draftPage.title || draftPage.slug || "Untitled"}”. {pageBusy ? "Wait for the save to finish." : "Return to Pages to review and save it."}</span>{!pageBusy && <SecondaryButton onClick={() => setLeftTab("pages")}>Return to Pages</SecondaryButton>}</div>}
      {hiddenPage && !draftPage && !pagesOpen && !plan && mode === "edit" && <div className="studio-page-offline" role="status" data-page-offline><EyeOff size={16} aria-hidden="true" /><span>Shoppers can't see this page yet.</span><button type="button" onClick={() => afterTyping(() => void putPageOnline(hiddenPage))}>Put it online</button></div>}
      {sampleProduct && template.id === "productPage" && !pagesOpen && !plan && mode === "edit" && !historyPreview && !themePreview && <div className="studio-page-offline studio-page-sample" role="status" data-page-sample><Package size={16} aria-hidden="true" /><span>{shopWords("A sample book, so you can style this page.")}</span><button type="button" onClick={() => afterTyping(() => setAddHere({ at: null, category: "", clicked: false }))}>Put yours here</button></div>}
      {bookings.services.length > 0 && template.id === "bookingsPage" && !pagesOpen && !plan && mode === "edit" && !historyPreview && !themePreview && <div className="studio-page-offline studio-page-sample" role="status" data-page-sample><Package size={16} aria-hidden="true" /><span>Sample services, so you can style this page.</span><button type="button" onClick={() => afterTyping(() => setAddHere({ at: null, category: "", clicked: false, service: "" }))}>Put yours here</button></div>}
      {toast && (
        <div role={toast.kind === "err" ? "alert" : "status"} data-studio-toast={toast.kind}
          // A message that is being read stays up: it waits while the pointer or keyboard focus is on it.
          onMouseEnter={() => { toastHeld.current.hover = true; clearTimeout(toastTimer.current); }}
          onFocus={() => { toastHeld.current.focus = true; clearTimeout(toastTimer.current); }}
          onMouseLeave={() => { toastHeld.current.hover = false; if (toast.kind === "ok" || toast.action) armToast(toast.id, 2000); }}
          onBlur={e => { if (e.currentTarget.contains(e.relatedTarget as Node | null)) return; toastHeld.current.focus = false; if (toast.kind === "ok" || toast.action) armToast(toast.id, 2000); }}
          className="studio-toast">
          <span>{toast.text}</span>
          {toast.action && <button type="button" onClick={() => { const action = toast.action!; setToast(null); action.run(); }}>{toast.action.label}</button>}
          {toast.kind !== "ok" && <button type="button" onClick={() => setToast(null)}>Dismiss</button>}
        </div>
      )}

      <OpenSettingsContext.Provider value={beforeShop ? null : page => openAdmin(`settings/${page}`)}><KeptInAdmin.Provider value={beforeShop || !keptIn ? null : { find: topics => forProduct(keptIn(topics), shownBook?.id), open: openAdmin }}>
      <ClickedProductContext.Provider value={productRow}>
      <CopyTargetContext.Provider value={openTarget}>
      <MediaPickerContext.Provider value={mediaLib.pickerApi}>
      <FocusContext.Provider value={focus}>
      <div className="studio-workspace" {...inertWhen(busy === "discard")}>
        {pagesOpen && addingPage && <StudioAddPage pages={finishedChoices} picture={finishedPicture} onPick={addFinishedPage} onBack={() => setAddingPage(false)}
          onBlank={() => { setPagesOpen(false); selectRail("pages"); setMobilePanel("outline"); setNewPageRequest(n => n + 1); }} />}
        {pagesOpen && !addingPage && <StudioAllPages options={pickerList} current={pickerCurrent} beforeShop={beforeShop} picture={pageOf}
          moreInSettings={turnOnShortcuts(features).filter(s => s.hasPage)}
          onOpenSettings={page => { setPagesOpen(false); openAdmin(`settings/${page}`); }}
          onTurnOn={beforeShop ? undefined : id => { void turnOnFeature(id); }}
          turningOn={turningOn}
          groups={allPages({ templates, options: pickerList, pages, draft: design, live: published, productSlug, collectionSlug })}
          onPick={pickPage} onClose={() => setPagesOpen(false)}
          whole={narrow ? undefined : { on: wholeSite, onChange: on => { closePanel(); setWholeSite(on); }, phone: device === "mobile", lookOpen: openNow === "look", onLook: openLook,
            partsOf: wholeParts, takes: takesParts, onOpen: openFromWhole, onMove: moveOnWhole, onEdge: (card, edge) => { pickPage(card.option); if (edge === "header") openHeader("main", true); else openFooter("main", true); } }}
          onAddPage={() => setAddingPage(true)} />}
        {plan && <StudioPlan tab={plan.tab} onTab={tab => setPlan({ ...plan, tab })} startWith={plan.startWith} firstDay={plan.day} onClose={() => setPlan(null)}
          draft={design} live={published} everPublished={everPublished} savedThemes={savedThemes} picture={designPicture} placeOf={surfaceLabel}
          api={planApi} tryouts={adminApi.tryouts}
          onLookAround={(shown, label, day) => { setPlan(null); setMode("edit"); setThemePreview({ id: PLAN_PREVIEW, label, design: shown }); setPreviewAt(day); }}
          onLiveChanged={() => { void refreshPublished(() => true); }} askConfirm={askConfirm} say={(kind, text) => say(kind, text)} />}
          <div className="studio-panels">
            {/* The panel is here only while something is picked or opened; the page gets the whole width the rest of the time. */}
            {panelOpen && <div id="studio-left" key="panel" className="studio-left-col" data-workspace={leftTab} data-sheet-size={narrow ? sheetSize : undefined} data-wide={(!picked && adding === null && ["pages", "menus", "text", "media"].includes(leftTab)) || undefined}>
              {narrow && <button type="button" className="studio-sheet-handle" aria-label={sheetSize === "tall" ? "Shrink panel" : "Expand panel"}
                onClick={() => { if (sheetDragRef.current?.moved) { sheetDragRef.current = null; return; } setSheetSize(s => s === "tall" ? "half" : "tall"); }}
                onPointerDown={e => { sheetDragRef.current = { y: e.clientY, moved: false }; e.currentTarget.setPointerCapture?.(e.pointerId); }}
                onPointerMove={e => { if (!sheetDragRef.current) return; if (Math.abs(e.clientY - sheetDragRef.current.y) > 12) sheetDragRef.current.moved = true; }}
                onPointerUp={e => {
                  const start = sheetDragRef.current;
                  if (!start) return;
                  const dy = e.clientY - start.y;
                  if (dy > 70) { sheetDragRef.current = null; afterTyping(closePanel); }
                  else if (dy < -48) { setSheetSize("tall"); }
                  else if (dy > 24 && sheetSize === "tall") { setSheetSize("half"); }
                  else if (!start.moved) { sheetDragRef.current = null; }
                }}
                onPointerCancel={() => { sheetDragRef.current = null; }}><span aria-hidden="true" /></button>}
              {!picked && crumbsBar}
              <div className="studio-left-body">{picked || sidebarPanel}</div>
              <button type="button" className="studio-panel-close" aria-label="Close" title="Close (Esc)" onClick={() => afterTyping(closePanel)}><X size={18} aria-hidden="true" /></button>
            </div>}
            <div id="studio-canvas" key="canvas" className="studio-canvas-col">{canvasPanel}{besidePart && !phoneBeside && <ShowPhoneBeside onShow={() => setPhoneBeside(true)} />}</div>
            {besidePart && phoneBeside && <StudioPhoneBeside key="phone" ref={besideRef} src={previewUrl} look={headerLook(design)} part={besidePart} latest={latestState} onClose={() => setPhoneBeside(false)} />}
          </div>
        {helperHost && helperCtx && <Suspense fallback={null}><StudioHelper host={helperHost} ctx={helperCtx} publishAsked={helperPublish} busy={busy !== null && busy !== "draft"}
          onPreview={(next) => { setHelperDesign(next && finished(designRef.current, next)); if (next) setHelperSide("after"); }}
          onPage={id => { setShowGlobal(false); setSelectedId(null); setBlockId(null); setTemplateId(id); }}
          onShow={id => { highlight(id, true, null); setTimeout(() => highlight(selectedId), 900); }}
          onKeep={(apply, label) => change(apply, { label })}
          summary={next => publishSummary(published, next)} onPublish={publishFromHelper} onClose={() => showHelper(false)} /></Suspense>}
      </div>
      {!picked && !panelOpen && !(narrow && selectedId) && !pagesOpen && !plan && adding === null && !shopperView && !helperOpen && !inlineEditing && !addHere && confirmAction !== "publish" && (yoursLeft || (!starterLive && !beforeShop)) &&
        <StudioYoursPrompt items={yours} asked={yoursAsked} onNext={item => afterTyping(() => goYours(item))} onPublish={beforeShop ? null : () => afterTyping(() => setConfirmAction("publish"))} />}
      </FocusContext.Provider>
      </MediaPickerContext.Provider>
      </CopyTargetContext.Provider>
      </ClickedProductContext.Provider>
      </KeptInAdmin.Provider></OpenSettingsContext.Provider>
      {addHere?.service !== undefined && <StudioAddService spot={addHere} places={bookings.services.find(s => s.id === addHere.service)?.places} photos={bookings.services.some(s => s.id === addHere.service && s.photo && (s.places || 1) > 1)} settings={bookings.settings} live={effectiveSettings?.bookingsLive === true} narrow={narrow}
        onSaved={(made, turnedOn) => void serviceAdded(made, turnedOn)} onClose={() => setAddHere(null)}
        onLook={addHere.clicked ? () => { setAddHere(null); setMobilePanel("settings"); } : null} onHide={bookings.services.length ? hideSamples : null} />}
      {addHere && addHere.service === undefined && <StudioAddHere spot={addHere} sells={shopSells} narrow={narrow} onSaved={made => void productsAdded(made)} onClose={() => setAddHere(null)}
        onLook={addHere.clicked ? () => { setAddHere(null); setMobilePanel("settings"); } : null}
        onHide={allSamples.length && !samplesOff ? hideSamples : null} />}
      <MediaPickerDialog lib={mediaLib} />
      {welcome && <StudioWelcome shop={shopName(design)} service={servicesShop} words={shopWords} narrow={narrow} onAdd={() => { setWelcomed(true); askToAdd(servicesShop); }} onClose={() => setWelcomed(true)} />}
      <StudioTour restart={tipsNonce} hold={makeIt || guided || welcome} />

      <Dialog open={!!moveDialog} onClose={() => setMoveDialog(null)}
        title={moveDialog?.kind === "block" ? "Move block to another section" : `Move ${moveDialog?.kind === "sections" && moveDialog.ids.length > 1 ? `${moveDialog.ids.length} sections` : "section"} to another page`}
        description={moveDialog?.kind === "block" ? "Blocks can move to another section of the same kind, on any page." : "The section leaves this page and goes to the end of the page you pick. Undo brings it back."}
        footer={<><SecondaryButton onClick={() => setMoveDialog(null)}>Cancel</SecondaryButton><PrimaryButton disabled={!moveDest} onClick={confirmMove}>Move</PrimaryButton></>}>
        {moveDialog && (() => {
          const options = moveDialog.kind === "block" ? blockDestinations(moveDialog.sectionId)
            : [...SECTION_GROUP_KEYS.map(k => ({ value: k as string, label: surfaceLabel(k) })), ...templates.map(t => ({ value: t.id, label: t.label }))]
              .filter(o => o.value !== (showGlobal ? globalGroup : sectionHome(template.id)) && o.value !== "collectionPage");
          return options.length ? <div className="rp-field">
            <label className="rp-label" htmlFor="studio-move-dest">{moveDialog.kind === "block" ? "Section" : "Page"}</label>
            <select id="studio-move-dest" className="rp-input" value={moveDest} onChange={e => setMoveDest(e.target.value)}>
              <option value="">Choose…</option>
              {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div> : <p className="studio-hint">There's no other section of this kind yet. Add one first, then move the block into it.</p>;
        })()}
      </Dialog>
      <Dialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title="Keyboard shortcuts" description="Plain-key shortcuts work when you aren't typing in a field.">
        {/* Built only while open: the list is over a hundred elements, and Studio re-renders on every edit. */}
        {shortcutsOpen && <div className="studio-shortcuts">
          {[...new Set(SHORTCUTS.map(x => x.group))].map(group => <section key={group}>
            <h3>{group}</h3>
            <dl>{group === "Page" && MOUSE.map(m => <div key={m.keys}><dt><kbd>{m.keys}</kbd></dt><dd>{m.label}</dd></div>)}{SHORTCUTS.filter(x => x.group === group).map(x => <div key={x.action}><dt><kbd>{x.keys}</kbd></dt><dd>{x.label}</dd></div>)}</dl>
          </section>)}
        </div>}
      </Dialog>
      <StudioSearch open={findOpen} start={initialLocation?.find} onClose={() => setFindOpen(false)} index={searchIndex} context={paletteContext} beforeShop={beforeShop} features={features} parts={SECTION_REGISTRY} elsewhere={beforeShop ? undefined : findElsewhere} onPick={goToResult} />
      <StudioShareLink share={shareDraft} onClose={() => setShareDraft(null)}
        links={{ create: (d, name, days) => adminApi.createPreviewLink(d, name, days), list: () => adminApi.listPreviewLinks(), revoke: token => adminApi.revokePreviewLink(token) }}
        askConfirm={askConfirm} say={(kind, text) => say(kind, text)} />
      <StudioHistory open={historyOpen} onClose={() => { setHistoryOpen(false); setHistoryOnStarter(false); setHistoryPreview(null); setThemePreview(null); }}
        openOnStarter={historyOnStarter}
        starter={starterName ? <OwnEditsPanel lookName={lookUpdate?.name || starterName} edits={ownEditsList} update={lookUpdate} previewing={themePreview?.id === LOOK_UPDATE_PREVIEW}
          onPreview={(on) => { previewLookUpdate(on); if (on) { setHistoryOpen(false); setHistoryOnStarter(false); } }} onReset={resetOwnEdits} onUpdate={updateOwnLook} /> : null}
        versions={versions} reload={loadVersions} draft={design} published={published} normalize={normalizeForDiff} ctx={diffContext}
        previewingId={historyPreview?.id || null} onPreview={setHistoryPreview}
        onRestoreAll={(v) => {
          change(() => normalizeDesign(v.design, defaults), { label: `Restore “${versionName(v)}”` });
          setHistoryPreview(null); setHistoryOpen(false);
          say("ok", `“${versionName(v)}” restored to your draft. Press Publish to show it to shoppers.`, undoAction());
        }}
        onRestoreItem={(v, item: DiffItem) => {
          change(d => restoreItem(d, normalizeDesign(v.design, defaults), item), { label: `Restore ${item.label}` });
          say("ok", `${item.label} restored from “${versionName(v)}”.`, undoAction());
        }}
        actions={{ saveCheckpoint: (name, d) => adminApi.saveThemeCheckpoint(name, d) as Promise<ThemeVersion>, update: adminApi.updateThemeVersion, remove: adminApi.deleteThemeVersion }}
        askText={askText} askConfirm={askConfirm} say={(kind, text) => say(kind, text)} />
      {confirmAction === "publish" && <StudioPublish items={publishItems} firstTime={!everPublished} picture={publishPicture}
        sample={sample.text} onFixSample={() => { setConfirmAction(null); const next = yours.find(i => !i.done && i.id !== "look"); if (next) goYours(next); else if (sample.partId) openSectionAnywhere(sample.partId); }}
        warning={liveCheckFailed ? "Couldn't check the live shop just now. The changes above compare with the last version the designer saw, so they may miss changes made elsewhere." : null}
        check={checkChanges} onFix={showNewProblem}
        products={allSamples.length ? { samples: samples.length > 0, own: ownProducts(books).length, add: () => { setConfirmAction(null); askToAdd(); } } : null}
        services={aboutServices ? { ...aboutServices, add: () => { setConfirmAction(null); askToAdd(true); }, open: () => { setConfirmAction(null); openAdmin("bookings"); } } : null}
        busy={busy !== null && busy !== "draft"} onSchedule={() => { setConfirmAction(null); openPlan("calendar", ""); }} onTry={() => { setConfirmAction(null); openPlan("try"); }} trying={trying}
        onPublish={() => { setConfirmAction(null); void publish(); }} onClose={() => setConfirmAction(null)} />}
      <Dialog open={confirmAction === "discard"} onClose={() => setConfirmAction(null)} title="Discard this draft?">
        <div className="space-y-4">
          {confirmAction === "discard" && (() => {
            const summary = publishSummary(design, published);
            if (!summary.count) return <p className="text-sm font-bold">Nothing differs from the live shop — discarding changes nothing.</p>;
            return <>
              <p className="text-sm font-bold">{summary.count} change{summary.count === 1 ? "" : "s"}</p>
              <p className="text-sm">These draft changes will be permanently replaced by the current live design:</p>
              <ul className="list-disc pl-5 text-sm space-y-1">{summary.lines.map(x => <li key={x}>{x}</li>)}</ul>
            </>;
          })()}
          <div className="flex justify-end gap-2"><button className={btn} onClick={() => setConfirmAction(null)}>Cancel</button><button className={`${btn} studio-btn-danger`} disabled={busy !== null && busy !== "draft"} onClick={() => { setConfirmAction(null); discard(); }}>Discard draft</button></div>
        </div>
      </Dialog>
      <Dialog open={!!conflict} onClose={() => resolveConflict("cancel")} title="Saved in another tab or device"
        description="Since you opened the designer, this design was also saved somewhere else, and both versions changed the same settings.">
        {conflict && <div className="space-y-4">
          <p className="text-sm">Changed in both places:</p>
          <ul className="list-disc pl-5 text-sm space-y-1">{conflict.paths.slice(0, 8).map(path => <li key={path}>{shopWords(conflictLabel(path, templates))}</li>)}
            {conflict.paths.length > 8 && <li>…and {conflict.paths.length - 8} more</li>}</ul>
          <p className="text-sm">Everything else from both versions is kept either way.{conflict.kind === "publish" ? " Nothing is published until you review the combined design and press Publish again." : ""}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <button className={btn} onClick={() => resolveConflict("cancel")}>Cancel</button>
            <button className={btn} onClick={() => resolveConflict("theirs")}>Use the other version</button>
            <button className={btnPrimary} onClick={() => resolveConflict("mine")}>{conflict.kind === "publish" ? "Keep mine, then review" : "Keep mine and save"}</button>
          </div>
        </div>}
      </Dialog>
      <StudioHealth open={checksOpen} onClose={() => setChecksOpen(false)} run={runHealth}
        pageLabel={showGlobal ? `Every page · ${groupLabel(globalGroup)}` : template.label} deviceLabel={REGION_DEVICE_LABELS[device].toLowerCase()}
        designResults={checksOpen ? [...designChecks(design), designSize(design)] : []} onShow={showFinding} onFix={fixFinding} site={sitePanel} />
      {adding !== null && <StudioSectionLibrary registry={SECTION_REGISTRY} appBlocks={appBlocks} features={features} design={design} look={thumbLook} draw={drawParts} ready={ready} services={shopKind(shopSells) === "services"}
        surface={showGlobal ? globalGroup : template.id} place={addPlace} startOnAi={addWithAi} startFind={addFind}
        onPick={addSection} onPickBestPlace={addSectionBestPlace} onPickPreset={addPreset} onAddDraft={aiOn ? addDraftedSection : undefined}
        onRenamePreset={renamePresetAsk} onDeletePreset={deletePresetNow} onRenameShared={renameSharedAsk} onDeleteShared={deleteSharedNow}
        small={fixedPart && { text: fixedPart.type === SHOP_PART.type ? "Something small above the products, such as a delivery note?" : "Something small beside the price, such as a shipping note?",
          onOpen: () => { setAdding(null); setSelectedElement(null); setSelectedId(fixedPart.id); setBlockId(null); setMobilePanel("settings"); setAddPiece(true); } }}
        onClose={() => setAdding(null)} />}
      {/* Last, so a question asked from inside another dialog (History, Media…) opens on top of it. */}
      {pageMenu && <StudioPageMenu font={design.headingFont && googleFontHref(String(design.headingFont))} at={pageMenu.at} title={pageMenu.name || (pageMenu.sectionId ? selected ? sectionTitle(selected).label : "This part" : selectedElement?.label || "This part")} items={pageMenuItems(pageMenu)} onClose={closePageMenu} />}
      {confirmNode}
      {promptNode}
    </div>
    </SampleOnPage.Provider>
    </SettingValues.Provider>
    </StudioAiContext.Provider>
    </DynamicSourcesContext.Provider>
    </StudioPickerProvider>
    </WebsiteColoursProvider>
  );
}
