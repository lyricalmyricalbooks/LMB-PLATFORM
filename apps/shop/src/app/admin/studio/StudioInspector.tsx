import { scheduleIssue } from "../../features/site/sectionSchedule";
import { SHOP_TZ } from "../../features/site/shopTime";
import type { ComponentProps } from "react";
import { StudioListCard } from "./StudioListCard";
import { sampleBanner } from "../../features/site/sampleBanner";
import { StudioSpacingControls } from "./StudioSpacingControls";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { SettingsLink } from "./SettingsLink";
import { uploadStudioImage } from "./mediaUpload";
import { ConnectableField } from "./StudioConnect";
import { BlockFieldEditor, BlockListFieldEditor, getBlockFields, getBlocksKey, getSectionFields, getSectionMeta, SectionFieldEditor } from "../ThemeEditorExtensions";
import { sectionStyleFields, styleFieldFits, type SectionStyleField, type SectionTab } from "./sectionStyleSchema";
import { SectionStyleRow, StudioSectionStyle } from "./StudioSectionStyle";
import { topicsFor } from "./settingTopics";
import { fieldName } from "./fieldName";
import { FinishingTouches } from "./StudioFinishing";
import { ActionMenu, SelectField, SecondaryButton, usePrompt } from "../riso/components";
import { findBlock, freshBlockIds, mapBlock, resolveSharedBlocks, type Section, type SharedBlock } from "./studioModel";
import { updateBlocks } from "./studioWorkflow";
import { blockLabel, NestedBlocks, plural } from "./StudioOutline";
import { BackPill, MoreChoices, PanelPages, SettingValues, TopicSettings, topicHint, type MoreGroup } from "./StudioMoreChoices";
import { StudioProductRow } from "./StudioProductRow";
import { listKindOf } from "./sharedLists";
import type { ShowOn } from "../../features/site/pageParts";
import { autoFitSection, resetPhoneLayout } from "./autoMobile";
import { StudioSearchInput } from "./StudioSearchInput";
import { layerOrder, setBlockGrid, shiftLayer } from "./gridPlacement";
import { inWords, ownLook } from "./siteStyle";
import { ColourChoice, GridChoice, LayoutChoice, PlaceChoice, SpaceChoice } from "./StudioPartChoices";
import { StudioPiecePanel, type Piece } from "./StudioPiecePanel";
import { linkKeyFor, mergeWordStyle } from "../../features/site/wordStyles";
import { OWN_SCHEME_ID, findScheme, ownScheme, resolveScheme, schemeList, softScheme, SOFT_SCHEME_ID, type OwnColours } from "../../features/site/colorSchemes";
import { partName } from "./partNames";
import type { SectionDesign } from "./sectionDesigns";
import type { ThumbLook } from "./sectionThumbs";
import { layoutUses } from "./partSettings";
import { positionBlock, appliesNow, siblingsOf, HIDE_DEVICES, splitCommon, WHICH_KEYS, tabAfterSelection, withDeviceHidden, type InspectorTab } from "./inspectorState";

const SHOW_ON: { id: ShowOn; label: string }[] = [{ id: "shop", label: "Shop only" }, { id: "all", label: "Categories too" }, { id: "categories", label: "Categories only" }];

/** Boxes for what a part says, shows or links to. */
const SAYS = new Set(["text", "textarea", "html", "richtext", "image", "video", "link", "list"]);

/** How wide a part is goes with its spacing, whatever list the schema keeps it in. */
const WIDE = new Set(["outerGap", "boxMaxWidth"]);
const CODE = new Set(["customCss", "customClass"]);
/** A part's look under More choices, sorted by what it changes. The right click menu lists the same topics. */
export const partTopics = (type: string, schemes: any[]) => topicsFor("section", sectionStyleFields(schemes).filter(f => styleFieldFits(f.key, type) && f.tab === "style" && f.group !== "Phones" && f.group !== "Screen sizes" && !WIDE.has(f.key) && !CODE.has(f.key))
  .map(field => ({ group: { id: "section", title: "", fields: [] }, field: field as any })));
const isSet = (v: unknown) => v !== undefined && v !== "" && v !== null && v !== false;

export function StudioInspector({ onWritePage, openAt, onOpenedAt, piece, onPiece, onPhones, onSaveColours, onMatchRest, outcome, showOn, onShowOn, onCategoryPage, showField, showKey, onSpacingHandles, onKeepSample, onBlankSample, section, blockId, colorSchemes, device, sharedBlocks, onSaveShared, onPatchShared, onInsertShared, onPatch, onSelectBlock, onDelete, onToggle, onNotice, positions, onPosition, arranging = false, onArrange, onReplayMotion, onAddBlock, onCopyBlock, canPasteBlock = false, onPasteBlock, onMoveBlock, designs, designId, onDesign, design, look, listProps, featureOff, onTurnOn, turningOn, manageLink, onOpenAdmin }: {
  /** Set when this already-placed section belongs to a shop feature that is currently off. */
  featureOff?: { id?: string; label: string; state: "off" | "turnOn"; settingsPage?: string };
  onTurnOn?: (id: string) => void;
  turningOn?: string | null;
  manageLink?: { hint: string; label: string; adminPlace: string };
  onOpenAdmin?: (place: string) => void;
  /** The website being edited and its look, for the pictures of layouts and colours. */
  design?: any; look?: ThumbLook;
  /** One piece of words clicked on the page: its own short panel shows instead of the part's (null = back to the part). */
  piece?: Piece | null; onPiece?: (next: { key: string } | null) => void; /** Show the page at phone size. */ onPhones?: () => void;
  /** Keeps this part's own colours as a set for other parts. */
  onSaveColours?: (colours: OwnColours) => void;
  /** Puts the part back in the website's own look (siteStyle.ts). */
  onMatchRest?: () => void;
  section: Section; blockId: string | null; colorSchemes: any[];
  /** Changes each time words of this section are clicked on the page, and which setting holds those words. */
  showField?: number; showKey?: string | null;
  /** Shows the drag handles for spacing on the page. */
  onSpacingHandles?: () => void;
  device: "desktop" | "tablet" | "mobile"; sharedBlocks: SharedBlock[];
  onSaveShared: (blockId: string, name: string) => void; onInsertShared: (shared: SharedBlock) => void;
  onPatchShared: (sharedId: string, patch: Record<string, any>) => void;
  onPatch: (patch: Record<string, any>, meta?: { label: string; coalesce?: string }) => void; onSelectBlock: (id: string | null) => void;
  onDelete: () => void; onToggle: () => void; 
  /** The shop page and the category pages share one list of sections: where this one shows. Unset = any other page. */
  showOn?: ShowOn; onShowOn?: (where: ShowOn) => void;
  /** A category page is open: "Categories only" is offered too. */
  onCategoryPage?: boolean;
  /** Moves a block to another section (the dialog that asks which one). */
  onMoveBlock?: (sectionId: string, blockId: string) => void;
  /** Try another design: the designs of this section's kind, the one it is now, and the switch (one undoable change). */
  designs?: SectionDesign[]; designId?: string; onDesign?: (id: string) => void;
  /** The part as it would be with a layout, for the layout pictures. */
  outcome?: (id: string) => { type: string; settings: Record<string, any> };
  onNotice?: (text: string) => void;
  /** A section still as the starter wrote it (`sample: true`): keep it as it is, or start it blank (plan "Starters on a real shop", part 4). */
  onKeepSample?: () => void; onBlankSample?: () => void;
  /** More choices › Where it sits: the page's sections and moving this one to a place among them. */
  positions?: { id: string; label: string }[]; onPosition?: (index: number) => void;
  /** Flexible composition: whether its blocks are being arranged on the preview's grid (3.0 phase 3). */
  arranging?: boolean; onArrange?: (on: boolean) => void;
  /** Plays this section's motion again in the preview (3.0 phase 4). */
  onReplayMotion?: () => void;
  /** Block library 3.0: open the block picker, copy a block, and paste the copied block (after a block, or at the end). */
  onAddBlock?: () => void; onCopyBlock?: (blockId: string) => void; canPasteBlock?: boolean; onPasteBlock?: (afterId: string | null) => void;
  /** The page's own words, under Pages (the part that holds them). */
  onWritePage?: () => void;
  /** A list of settings to open, asked for elsewhere (the right click menu). */
  openAt?: string; onOpenedAt?: () => void;
  /** Reusable lists (FAQ, team, quotes, stockists): the Reusable list card. */
  listProps?: Omit<ComponentProps<typeof StudioListCard>, "section" | "askText" | "blockSelected">;
}) {
  // The open group under More choices ("content" = none), and whether More choices is open at all.
  const [sectionTab, setTab] = useState<InspectorTab>("content");
  const [moreOpen, setMoreOpen] = useState(false);
  const [askText, promptNode] = usePrompt();
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  // The open group sticks when another section of the same kind is selected; a different kind starts on the common settings.
  const lastType = useRef(section.type);
  useEffect(() => {
    if (lastType.current !== section.type) setMoreOpen(false);
    setTab(cur => tabAfterSelection(cur, lastType.current, section.type));
    lastType.current = section.type;
  }, [section.id, section.type]);
  useEffect(() => { setSearch(""); }, [section.id, blockId]);
  // The next page of settings opens from its top, also where the panel is a sheet that scrolls as a whole (phones).
  useEffect(() => {
    const box = ref.current;
    for (const el of [box, box?.querySelector(".studio-inspector-body"), box?.parentElement]) if (el) el.scrollTop = 0;
  }, [sectionTab, moreOpen, section.id, blockId]);
  const byHand = useMemo(() => ownLook(section, design), [section, design]);
  const styleFields = useMemo(() => sectionStyleFields(colorSchemes).filter(f => styleFieldFits(f.key, section.type)), [colorSchemes, section.type]);
  const meta = getSectionMeta(section.type);
  const key = getBlocksKey(section.type);
  const blocks = section.settings[key] || section.settings.blocks || [];
  const supportsBlocks = Boolean(meta?.blockType && getBlockFields(section.type).length);
  const placement = blockId ? findBlock(blocks, blockId) : undefined;
  const block = placement ? resolveSharedBlocks([placement], sharedBlocks)[0] : undefined;
  const { common, rest } = useMemo(() => {
    // Only the settings this part's layout draws (`partSettings.ts`). A block has only a few settings, so all of those show.
    if (block) return { common: (getBlockFields(section.type) as any[]).filter(f => layoutUses(section.type, f.key, section.settings, block)), rest: [] as any[] };
    const all = getSectionFields(section.type) as any[];
    return splitCommon(all.filter(f => layoutUses(section.type, f.key, section.settings) && appliesNow(f, all, section.settings)));
  }, [section.type, section.settings, block]);
  // Words, photos and links are changed on the page, so their boxes wait under More choices. What a part is about (which
  // products, which address, which form) can't be pointed at, so it stays in sight. A part without layouts to try has
  // little else, so it shows everything.
  const pictured = !block && Boolean(onDesign && designs && designs.length > 1);
  // A photo that isn't there yet can't be clicked either, so its box shows (and stays while this part is picked).
  const noPhotoLayout = section.type === "PhotoOpeningSection" && (section.settings.layout === "words" || section.settings.layout === "drawing");
  const noPhoto = useMemo(() => new Set(["imageUrl", "sideImageUrl", ...(section.settings.layout === "pair" ? ["secondImageUrl"] : [])].filter(k => !section.settings[k] && !noPhotoLayout).concat(section.settings.layout === "drawing" ? ["drawingUrl", "drawingSize"] : [])), [section.id, section.type, section.settings.layout]);
  const inSight = (f: { key: string; kind?: string }) => (WHICH_KEYS.has(f.key) && f.kind !== "richtext") || noPhoto.has(f.key);
  const top = pictured ? common.filter(inSight) : common;
  // Under More choices the boxes are sorted by what you want to change: what it says and shows, then how it is set out.
  // The older Layout list is left out when the pictures above already offer everything in it.
  const waiting = pictured ? [...common.filter(f => !inSight(f)), ...rest].filter(f => !(f.key === "layout" && Array.isArray(f.options) && f.options.every((o: any) => designs!.some(d => d.type === section.type && d.settings?.layout === o.value)))) : rest;
  const words = pictured ? waiting.filter(f => SAYS.has(f.kind)) : [], setOut = pictured ? waiting.filter(f => !SAYS.has(f.kind)) : rest;
  // Words clicked on the page: their own box shows, opening More choices when it waits in there.
  useEffect(() => {
    if (!showField || piece) return;
    setSearch("");
    if (showKey && words.some(f => f.key === showKey)) { setMoreOpen(true); setTab("words"); }
    else if (showKey && setOut.some(f => f.key === showKey)) { setMoreOpen(true); setTab("details"); }
  }, [showField]);
  // Words clicked on the page open their own short panel, with More choices closed until it is asked for.
  useEffect(() => { if (piece) setMoreOpen(false); }, [piece?.sectionId, piece?.blockId, piece?.key]);
  // Asked for by name (the right click menu): that list opens, or More choices itself for "".
  useEffect(() => { if (openAt === undefined) return; setSearch(""); setMoreOpen(true); setTab((openAt || "content") as InspectorTab); onOpenedAt?.(); }, [openAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const patchBlock = (patch: any, meta?: { label: string; coalesce?: string }) => {
    if (placement?.sharedBlockId && !Object.keys(patch).some(k => k === "grid" || k === "responsive" || k === "hidden")) onPatchShared(placement.sharedBlockId, patch);
    else if (block) onPatch(updateBlocks(section, key, list => mapBlock(list, block.id, b => ({ ...b, ...patch }))), meta);
  };
  const patchResponsive = (group: "responsive" | "grid", field: string, value: any) => patchBlock({
    [group]: { ...(block?.[group] || {}), [device]: { ...(block?.[group]?.[device] || {}), [field]: value } },
  });
  const fitPhone = (overwrite: boolean) => {
    const r = autoFitSection(section, overwrite);
    if (!Object.keys(r.value).length) { onNotice?.(r.changes.length ? `${r.changes[0]}. Nothing else needed changing.` : "This section already looks right on phones — nothing to change."); return; }
    onPatch(r.value);
    onNotice?.(`Phone layout updated: ${r.changes.join("; ")}. Switch to the phone preview to check it; Undo (Ctrl+Z) reverts.`);
  };
  const resetPhone = () => {
    const patch = resetPhoneLayout(section);
    if (!Object.keys(patch).length) { onNotice?.("This section has nothing set just for phones or tablets."); return; }
    onPatch(patch);
    onNotice?.("Phone and tablet adjustments removed from this section.");
  };
  /** Turns a linked placement into an ordinary block holding the shared content, so later edits stay here. */
  const makeIndependent = () => {
    if (!placement?.sharedBlockId) return;
    const source = sharedBlocks.find(s => s.id === placement.sharedBlockId)?.block;
    if (!source) { onNotice?.("Its shared source is missing, so there's no content to copy into it."); return; }
    const { sharedBlockId: _link, ...own } = placement;
    const copy: any = { ...JSON.parse(JSON.stringify(source)), ...own, id: placement.id };
    delete copy.sharedBlockId;
    // Children inherited from the source get their own ids (other placements show the same source children).
    if (!placement.children && Array.isArray(source.children)) copy.children = source.children.map(freshBlockIds);
    onPatch(updateBlocks(section, key, list => mapBlock(list, placement.id, () => copy)));
    onNotice?.("This block no longer syncs: editing it no longer changes the reusable block. Undo (Ctrl+Z) links it again.");
  };
  const siblings = placement ? siblingsOf(blocks, placement.id) : null;
  const plain = (section as any).label || partName(section.type, meta?.label);
  const title = block ? blockLabel(block, Math.max(0, siblings?.findIndex(b => b.id === blockId) ?? 0), meta?.blockLabel) : plain;
  const hidden = block ? !!block.hidden : section.visible === false;
  const fr = /^fr/i.test(document.documentElement.lang);
  const field = (f: any) => <div key={f.key} className="studio-field" data-section-field={f.key}>
    {block ? f.kind === "list" ? <BlockListFieldEditor field={f as any} value={block[f.key]} onChange={v => patchBlock({ [f.key]: v })} /> :
      <ConnectableField fieldKind={f.kind} label={f.label} aiWhere={`${meta?.label || section.type} › ${meta?.blockLabel || "block"}`} value={block[f.key]} onChange={v => patchBlock({ [f.key]: v })}>
        <BlockFieldEditor field={f as any} value={block[f.key]} onChange={v => patchBlock({ [f.key]: v })} uploadFile={uploadStudioImage} block={block} onPatchBlock={patchBlock} />
      </ConnectableField> :
      <ConnectableField fieldKind={f.kind} label={f.label} aiWhere={meta?.label || section.type} value={section.settings[f.key]} onChange={v => onPatch({ [f.key]: v })}>
        <SectionFieldEditor field={f as any} value={section.settings[f.key]} settings={section.settings} onChange={v => onPatch({ [f.key]: v })} onPatch={onPatch} uploadFile={uploadStudioImage} />
      </ConnectableField>}
  </div>;

  // One piece of words clicked on the page: a line of text or a button, with only its own few choices.
  const pieceFields: any[] = piece ? (block ? getBlockFields(section.type) : getSectionFields(section.type)) as any[] : [];
  const pieceField = piece && (piece.blockId || null) === (blockId || null) ? pieceFields.find(f => f.key === piece.key) : undefined;
  const holder: any = block || section.settings;
  const pieceKeys = pieceFields.map(f => f.key), pieceLink = pieceField && pieceFields.find(f => f.key === linkKeyFor(pieceField.key, pieceKeys));
  const spare = pieceLink && pieceFields.find(f => f.kind === "text" && f.key !== "scrollLabel" && f.key !== pieceField.key && linkKeyFor(f.key, pieceKeys) && !holder[f.key] && layoutUses(section.type, f.key, section.settings, block) && appliesNow(f, pieceFields, holder));
  // Only the box itself: writing help and connecting it to a product's details are the same box's buttons under More choices.
  const plainField = (f: any) => holder[f.key] && typeof holder[f.key] === "object" ? field(f) : <div className="studio-field" data-section-field={f.key}>
    {block ? <BlockFieldEditor field={f} value={block[f.key]} onChange={v => patchBlock({ [f.key]: v })} uploadFile={uploadStudioImage} block={block} onPatchBlock={patchBlock} />
      : <SectionFieldEditor field={f} value={section.settings[f.key]} settings={section.settings} onChange={v => onPatch({ [f.key]: v })} onPatch={onPatch} uploadFile={uploadStudioImage} />}
  </div>;
  const piecePanel = () => {
    const id = section.settings.colorSchemeId;
    const scheme = id === OWN_SCHEME_ID ? ownScheme(section.settings.ownColours) : id === SOFT_SCHEME_ID ? softScheme(design) : findScheme(schemeList({ colorSchemes }), id);
    const c = resolveScheme(scheme || { background: design?.backgroundColor, text: design?.textColor, accent: design?.primaryColor, ...(design?.buttonColor && { buttonBg: design.buttonColor }), ...(design?.buttonTextColor && { buttonText: design.buttonTextColor }) });
    const save = block ? patchBlock : onPatch;
    return <StudioPiecePanel key={`${piece!.blockId}:${piece!.key}`} piece={piece!} words={String(holder[pieceField.key] || "")} rich={pieceField.kind === "html" || pieceField.kind === "richtext"} style={holder.wordStyles?.[pieceField.key] || {}}
      says={plainField({ ...pieceField, label: "It says" })} goesTo={pieceLink && plainField({ ...pieceLink, label: "It goes to" })}
      colours={{ background: c.background, text: c.text, soft: c.muted, accent: c.accent, button: c.buttonBg, buttonText: c.buttonText }}
      onStyle={(patch, meta) => save({ wordStyles: mergeWordStyle(holder.wordStyles, pieceField.key, patch) }, meta)}
      onPhones={() => onPhones?.()} onAdd={spare && piece!.button ? () => { save({ [spare.key]: "See more", [linkKeyFor(spare.key, pieceKeys)!]: "/?catalog=true" }, { label: "Add another button" }); onPiece?.({ key: spare.key }); } : undefined} />;
  };

  const styleSet = (list: SectionStyleField[], find = "") => <StudioSectionStyle fields={list} settings={section.settings} search={find} onPatch={onPatch} />;
  const isPhone = (f: SectionStyleField) => f.group === "Phones" || f.group === "Screen sizes";
  const fieldsOf = (tab: SectionTab) => styleFields.filter(f => f.tab === tab && !isPhone(f));

  const orderGroup: MoreGroup | null = (() => {
    const choices = placement ? siblings?.map((item, index) => ({
      id: item.id, label: blockLabel(resolveSharedBlocks([item], sharedBlocks)[0], index, meta?.blockLabel),
    })) : positions;
    if (!choices || choices.length < 2 || (!placement && !onPosition)) return null;
    const current = choices.findIndex(item => item.id === (placement?.id ?? section.id));
    if (current < 0) return null;
    const label = placement ? (fr ? "Position du bloc" : "Block position") : (fr ? "Position de la section" : "Section position");
    return { id: "order", icon: "order", title: fr ? "Ordre" : "Where it sits", hint: fr ? `${current + 1} sur ${choices.length}` : `${current + 1} of ${choices.length}`, render: () => <SelectField label={label} value={String(current)}
      onChange={event => {
        const to = Number(event.target.value);
        if (!placement) return onPosition?.(to);
        onPatch(updateBlocks(section, key, list => positionBlock(list, placement.id, to)), { label: label + " · " + (to + 1) });
      }}>
      {choices.map((item, index) => <option key={item.id} value={String(index)}>
        {index + 1} / {choices.length} · {index === current ? (fr ? "Position actuelle" : "Current position") :
          (index < current ? (fr ? "Avant " : "Before ") : (fr ? "Après " : "After ")) + item.label}
      </option>)}
    </SelectField> };
  })();

  const scheduleCard = () => {
    const { showFrom, showUntil } = section.settings;
    const issue = scheduleIssue(section.settings);
    return <div className="studio-control-card">
      <strong>{fr ? "Fuseau horaire de la boutique" : "Shop time zone"} · {SHOP_TZ}</strong>
      {issue && <p role="alert">{issue === "order"
        ? (fr ? "La fin doit suivre le début." : "The end must be after the start.")
        : issue === "skipped" ? (fr ? "Cette heure est omise lors du changement d’heure." : "The clocks skip this time. Choose another time.")
        : (fr ? "Vérifiez les dates." : "Check the dates.")}</p>}
      {issue === "order" && showFrom !== showUntil && <SecondaryButton onClick={() => onPatch({ showFrom: showUntil, showUntil: showFrom }, { label: "Swap schedule dates" })}>{fr ? "Inverser les dates" : "Swap dates"}</SecondaryButton>}
      {(showFrom || showUntil) && <SecondaryButton onClick={() => onPatch({ showFrom: undefined, showUntil: undefined }, { label: "Clear schedule" })}>{fr ? "Effacer l’horaire" : "Clear schedule"}</SecondaryButton>}
    </div>;
  };

  const compositionCard = () => block && <div className="studio-control-card">
    <strong>Responsive layout · {device}</strong>
    <p className="studio-hint">Changes here only apply at this screen size. Blank = same as the computer version. The Hide boxes work whichever size you are previewing.</p>
    <label>Alignment<select value={block.responsive?.[device]?.align || ""} onChange={e => patchResponsive("responsive", "align", e.target.value || undefined)}><option value="">Same as the larger screen</option><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
    <div className="studio-hide-devices" role="group" aria-label="Hide this block on some screens">
      {HIDE_DEVICES.map(h => {
        // Hidden on tablets covers phones too (the storefront rule is "up to tablet width").
        const coveredByTablet = h.device === "mobile" && Boolean(block.responsive?.tablet?.hidden);
        return <label key={h.device} title={coveredByTablet ? "Already hidden on phones because it is hidden on tablets and phones" : undefined}><input type="checkbox" disabled={coveredByTablet} checked={coveredByTablet || Boolean(block.responsive?.[h.device]?.hidden)}
        onChange={e => patchBlock({ responsive: withDeviceHidden(block.responsive, h.device, e.target.checked) })} /> {h.label}</label>;
      })}
    </div>
    <div className="studio-grid-fields" data-studio-panel="block-look">
      {[["rotate", "Rotate (°)", -45, 45], ["scale", "Size (%)", 50, 150], ["opacity", "See-through (%)", 10, 100]].map(([field, label, min, max]) => <label key={String(field)}>{label}<input type="number" min={Number(min)} max={Number(max)} value={block.responsive?.[device]?.[String(field)] ?? ""} onChange={e => patchResponsive("responsive", String(field), e.target.value === "" ? undefined : Math.max(Number(min), Math.min(Number(max), Number(e.target.value))))} /></label>)}
    </div>
    <div className="studio-grid-fields">
      {[["column", "Column", 1, 24], ["span", "Width", 1, 24], ["row", "Row", 1, 30], ["rowSpan", "Height", 1, 12], ["z", "Layer", 0, 20]].map(([field, label, min, max]) => <label key={String(field)}>{label}<input type="number" min={Number(min)} max={Number(max)} value={block.grid?.[device]?.[String(field)] ?? ""} onChange={e => patchResponsive("grid", String(field), e.target.value ? Number(e.target.value) : undefined)} /></label>)}
    </div>
  </div>;

  const reuseCard = () => <>
    {block && <div className="studio-control-card" data-studio-panel="block-clipboard">
      <div className="studio-inline-actions">
        {onCopyBlock && <button className="studio-link-button" onClick={() => onCopyBlock(block.id)}>Copy block</button>}
        {onPasteBlock && <button className="studio-link-button" disabled={!canPasteBlock} title={canPasteBlock ? undefined : "Copy a block from a section of this kind first"}
          onClick={() => onPasteBlock(block.id)}>Paste copied block after this one</button>}
        {section.type === "CompositionSection" && !placement?.sharedBlockId && <button className="studio-link-button" onClick={async () => { const name = await askText({ title: "Save as reusable block", label: "Name", defaultValue: title, confirmLabel: "Save block" }); if (name?.trim()) onSaveShared(block.id, name.trim()); }}>Save as reusable block</button>}
        {placement?.sharedBlockId && <button className="studio-link-button" onClick={makeIndependent}>Stop matching this block</button>}
      </div>
      {block.sharedBlockId && <small>Linked to {sharedBlocks.find(s => s.id === block.sharedBlockId)?.name || "a missing reusable block"}. Content updates from its library source; layout stays local.</small>}
    </div>}
    {!block && listProps && <StudioListCard {...listProps} section={section} askText={askText} blockSelected={false} />}
  </>;

  const topics = block ? [] : partTopics(section.type, colorSchemes);
  const groups: MoreGroup[] = (block ? [
    section.type === "CompositionSection" && { id: "layout", icon: "layout", title: "Place and size", hint: `For the ${device === "mobile" ? "phone" : device === "tablet" ? "tablet" : "computer"} version`, render: compositionCard },
    (onCopyBlock || onPasteBlock) && { id: "reuse", icon: "reuse", title: "Copy and reuse", hint: "Use it somewhere else", render: reuseCard },
    orderGroup,
  ] : [
    words.length > 0 && { id: "words", icon: "words", title: "Words, photos and links", hint: "What it says and shows", render: () => <>{words.map(field)}</> },
    setOut.length > 0 && { id: "details", icon: "layout", title: pictured ? "How it's set out" : "Words and details", hint: pictured ? "Layout, and what shows" : "Labels, switches and the rest", render: () => <>{setOut.map(field)}</> },
    ...topics.map((t): MoreGroup => ({ id: t.id, title: t.title, icon: t.icon, hint: topicHint(t, x => x.field.short || fieldName(x.field.label, x.field.key).name), changed: t.fields.filter(x => isSet(section.settings[x.field.key])).length,
      render: () => <SettingValues.Provider value={{ value: k => section.settings[k], changed: () => false }}>
        <TopicSettings topic={t} renderField={x => <SectionStyleRow key={x.field.key} field={x.field as any} settings={section.settings} onPatch={onPatch} />} />
        {t.id === "move" && onReplayMotion && <div className="studio-topic-set" data-studio-panel="motion-preview"><SecondaryButton size="sm" onClick={onReplayMotion}>Play it on the page</SecondaryButton></div>}
      </SettingValues.Provider> })),
    { id: "layout", title: "Space and width", icon: "space", hint: "Room around it, and its width", render: () => <>
      {onSpacingHandles && <SecondaryButton size="sm" onClick={onSpacingHandles}>Drag the spacing on the page</SecondaryButton>}
      <StudioSpacingControls section={section} device={device} onPatch={onPatch} />
      {styleSet([...fieldsOf("layout"), ...styleFields.filter(f => WIDE.has(f.key))])}
    </> },
    { id: "phones", icon: "phone", title: "On phones", hint: "Sizes, columns, hide it", render: () => <>
      {styleSet(styleFields.filter(isPhone))}
      <div className="studio-control-card" data-studio-panel="phone-layout">
        <strong>Phone &amp; tablet layout</strong>
        <p className="studio-hint">Works out phone spacing, heading size{section.type === "CompositionSection" ? ", and stacked block placement for phones and tablets" : " and columns"} from your desktop design. Values you set yourself are kept.</p>
        <button className="studio-link-button" onClick={() => fitPhone(false)}>Auto-fit this section for phones</button>
        <button className="studio-link-button" onClick={() => fitPhone(true)}>Redo all phone values (replaces mine)</button>
        <button className="studio-link-button" onClick={resetPhone}>Reset phone layout</button>
      </div>
    </> },
    { id: "visibility", icon: "clock", title: "Show it only sometimes", hint: "Between two dates", render: () => <>
      {scheduleCard()}
      {styleSet(fieldsOf("visibility"))}
    </> },
    listProps && listKindOf(section.type) && { id: "reuse", icon: "reuse", title: "Use this list on other pages", hint: "Change it once, everywhere", render: reuseCard },
    orderGroup,
    { id: "code", icon: "code", title: "Your own code", hint: "For someone who writes CSS", render: () => styleSet(styleFields.filter(f => CODE.has(f.key))) },
  ]).filter(Boolean) as MoreGroup[];
  const open = moreOpen ? groups.find(g => g.id === sectionTab) : undefined;
  const pieceName = pieceField && (piece!.button ? "Button" : pieceField.kind === "html" || pieceField.kind === "richtext" ? "Text" : "Words");
  const q = search.trim().toLowerCase();
  const found = q ? [...words, ...setOut].filter(f => `${f.label} ${f.key}`.toLowerCase().includes(q)) : [];
  const foundStyle = q ? styleFields.filter(f => `${f.label} ${f.group} ${f.key}`.toLowerCase().includes(q)) : [];

  return <aside ref={ref} className="studio-inspector" aria-label="Content settings" tabIndex={-1}>
    {promptNode}
    {/* The panel around these settings has the way to close them. */}
    <div className="studio-inspector-top">
      {open ? <BackPill label={title} onClick={() => setTab("content")} /> : pieceField ? <BackPill label={title} onClick={() => onPiece?.(null)} /> : block && <BackPill label={plain} onClick={() => onSelectBlock(null)} />}
    </div>
    <header className="studio-inspector-head">
      <h2>{open ? open.title : !moreOpen && pieceName || title}</h2>
      {!open && !pieceField && !block && section.sample && onKeepSample && <ActionMenu text="Sample words" size="sm" label="Sample words: keep them, start blank or remove" actions={[
        { label: "Keep these words and pictures", onSelect: onKeepSample },
        ...(onBlankSample ? [{ label: "Start blank", onSelect: onBlankSample }] : []),
        { label: "Remove this section", tone: "danger" as const, onSelect: onDelete },
      ]} />}
    </header>
    {groups.length > 0 && !open && <PanelPages label={title} open={moreOpen} onOpen={on => { setMoreOpen(on); setTab("content"); setSearch(""); }} />}
    <div className="studio-inspector-body">
      {featureOff && !open && !block && <div className="studio-feature-off-banner" role="status" data-studio-feature-off-banner>
        <p>This section is hidden on your shop because {featureOff.label} is off. Your saved content is safe if you turn it back on.</p>
        <div className="studio-feature-off-actions">
          <button type="button" className="studio-text-button" onClick={onDelete}>Remove section</button>
          {featureOff.state === "turnOn" && featureOff.id && onTurnOn && (
            <button
              type="button"
              className="studio-turnon-chip"
              data-turn-on={featureOff.id}
              disabled={turningOn === featureOff.id}
              onClick={() => onTurnOn(featureOff.id!)}
            >
              {turningOn === featureOff.id ? "Turning on…" : `Turn on ${featureOff.label}`}
            </button>
          )}
          {featureOff.state === "turnOn" && featureOff.settingsPage && (
            <SettingsLink to={featureOff.settingsPage}>Open Settings</SettingsLink>
          )}
        </div>
      </div>}
      {!featureOff && manageLink && onOpenAdmin && !open && !block && (
        <div className="studio-section-manage-row" data-studio-manage-link>
          <span>{manageLink.hint}</span>
          <button type="button" className="studio-text-button" onClick={() => onOpenAdmin(manageLink.adminPlace)}>
            {manageLink.label} →
          </button>
        </div>
      )}
      {hidden && !open && <div className="studio-note-row" role="status" data-studio-hidden-note>
        <span>Hidden on your website.</span>
        <button type="button" className="studio-text-button" onClick={block ? () => patchBlock({ hidden: false }) : onToggle}>{block ? "Show it" : "Show this section"}</button>
      </div>}
      {!moreOpen && !pieceField && <StudioProductRow />}
      {moreOpen ? null : pieceField ? piecePanel() : <>
      {!block && section.sample && onKeepSample && sampleBanner(section) && <p className="studio-hint">Shoppers see this banner once you keep it or change it.</p>}
      {!block && onWritePage && section.type === "PageContentSection" && section.settings.showBody !== false && !section.settings.bodyOverride &&
        <section className="studio-choice"><button type="button" className="studio-more-toggle" data-write-page onClick={onWritePage}><span>Write this page</span><ChevronRight size={16} aria-hidden="true" /></button></section>}
      {!block && section.type === "CompositionSection" && <div className="studio-control-card" data-studio-panel="grid-arrange">
        <strong>Arrange on the page · {device}</strong>
        <p className="studio-hint">Drag blocks on the grid in the preview to move them; drag a block's corner to resize it. Arrow keys move the focused block one cell, Shift + arrows resize it. Placement is kept for each screen size.</p>
        {onArrange && <button className="studio-link-button" aria-pressed={arranging} onClick={() => onArrange(!arranging)}>{arranging ? "Stop arranging" : "Arrange on page"}</button>}
        {blocks.length > 1 && <>
          <strong>Layers (front first)</strong>
          <ol className="studio-layers" aria-label="Layers, front first">
            {layerOrder(blocks, device).map((b: any) => {
              const forward = shiftLayer(blocks, b.id, device, "forward"), back = shiftLayer(blocks, b.id, device, "back");
              const setZ = (z: number | null) => z != null && onPatch(updateBlocks(section, key, list => setBlockGrid(list, b.id, device, { z })));
              return <li key={b.id}>
                <button className="studio-link-button" onClick={() => onSelectBlock(b.id)}>{blockLabel(b, blocks.indexOf(b), meta?.blockLabel)}</button>
                <button className="studio-link-button" disabled={forward == null} onClick={() => setZ(forward)}>Bring forward</button>
                <button className="studio-link-button" disabled={back == null} onClick={() => setZ(back)}>Send back</button>
              </li>;
            })}
          </ol>
        </>}
      </div>}
      {/* Its layouts, then what is in it (which products, its photos, its columns), then how it looks. */}
      {!block && pictured && <LayoutChoice key={section.id} few={top.length > 0 || supportsBlocks} designs={designs!} current={designId || ""} onPick={onDesign!} look={look} outcome={outcome} />}
      {top.map(field)}
      {!block && supportsBlocks && <div className="studio-section-blocks" data-studio-section-blocks>
        <h3>{plural(meta?.blockLabel || "Block")}</h3>
        {!blocks.length && <p className="studio-hint" data-empty-blocks>This section has no {plural(meta?.blockLabel || "block").toLowerCase()} yet, so it shows nothing on the shop. Add one below.</p>}
        <NestedBlocks blocks={blocks} section={section} depth={0} selectedId={section.id} blockId={blockId} label={meta?.blockLabel || "Block"} library={sharedBlocks}
          onSelect={(_id, child) => onSelectBlock(child || null)} onChange={next => onPatch(updateBlocks(section, key, () => next))} onMoveBlock={onMoveBlock} />
        <div className="studio-section-blocks-add">
          {onAddBlock && <SecondaryButton size="sm" onClick={onAddBlock}><Plus size={14} aria-hidden="true" /> Add {(meta?.blockLabel || "block").toLowerCase()}</SecondaryButton>}
          {onPasteBlock && canPasteBlock && <SecondaryButton size="sm" onClick={() => onPasteBlock(null)}>Paste copied block</SecondaryButton>}
          {sharedBlocks.filter(shared => !shared.sectionType || shared.sectionType === section.type).map(shared => <SecondaryButton size="sm" key={shared.id} onClick={() => onInsertShared(shared)}>+ {shared.name}</SecondaryButton>)}
        </div>
      </div>}
      {!block && <>
        <PlaceChoice type={section.type} settings={section.settings} onPatch={onPatch} />
        <GridChoice type={section.type} settings={section.settings} onPatch={onPatch} />
        <ColourChoice id={section.id} onSave={onSaveColours} settings={section.settings} schemes={colorSchemes} design={design} onPatch={onPatch} />
        <SpaceChoice id={section.id} settings={section.settings} onPatch={onPatch} />
        <FinishingTouches key={`finish-${section.id}`} type={section.type} settings={section.settings} hasBlocks={supportsBlocks} onPatch={onPatch} onPlay={onReplayMotion}
          first={positions?.[0]?.id === section.id} last={positions?.[positions.length - 1]?.id === section.id} />
        {onMatchRest && byHand.length > 0 && <p className="studio-match-rest" data-match-rest>Has its own {inWords(byHand)}. <button type="button" className="studio-text-button" onClick={onMatchRest}>Match the rest</button></p>}
      </>}
      {!block && showOn && onShowOn && <div className="studio-pill-field">
        <span id="studio-show-on">Show it on</span>
        <div className="studio-pill-row" role="group" aria-labelledby="studio-show-on" data-studio-pills="showOn">
          {SHOW_ON.filter(o => o.id !== "categories" || showOn === "categories" || onCategoryPage).map(o => <button key={o.id} type="button" aria-pressed={showOn === o.id} data-pill={o.id} onClick={() => { if (showOn !== o.id) onShowOn(o.id); }}>{o.label}</button>)}
        </div>
      </div>}
      </>}
      {moreOpen && device !== "desktop" && <p className="studio-hint">Sizes and places set here are for {device === "mobile" ? "phones" : "tablets"}. Words, photos and the layout are the same on every screen.</p>}
      {moreOpen && <MoreChoices label={title} groups={groups} group={open ? open.id : null} onGroup={id => setTab((id || "content") as InspectorTab)}
        top={!block && <StudioSearchInput ariaLabel="Search this section's settings" placeholder="Find a setting…" value={search} onChange={setSearch} />}
        results={!block && q ? <div className="studio-topic">
          {found.map(field)}
          {foundStyle.length > 0 && styleSet(foundStyle)}
          {!found.length && !foundStyle.length && <p className="studio-hint">No matching settings.</p>}
        </div> : undefined} />}
    </div>
  </aside>;
}
