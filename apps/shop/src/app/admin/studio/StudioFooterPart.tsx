// The footer in the one panel (option A of the footer designs, 23 December 2026): its layouts, what is in the footer, and its
// links in groups the owner names. A piece or a link opens its own few settings; "Add a piece" and "Add a link" swap the
// panel for what can be added. What each choice writes: footerPanel.ts; the settings shown: pieceTabs.ts.
import { Fragment, useMemo, type ReactNode } from "react";
import {
  ArrowUp, ArrowUpToLine, CalendarDays, ChevronRight, CircleDollarSign, CreditCard, Eye, EyeOff, FileText, GripVertical, Languages, Link2, Mail, Plus, ScrollText,
  Share2, Store, Tag, X, type LucideIcon,
} from "lucide-react";
import { shopCollections } from "../../features/site/categoryMembership.mjs";
import { namedKind, wantedFirst } from "./menuPlaces";
import { useShopWords } from "../shopWords";
import { SortableList, SortableRow } from "../dndSortable";
import { IconButton } from "../riso/components";
import { COPY_SCHEMA } from "../../features/site/storeCopy";
import { isAutomatic } from "../../features/site/footerNavigation";
import { FOOTER_SPOTS, type FooterSpot } from "../../features/site/footerPlaces";
import { SPOT_NAMES } from "./headerPanel";
import { inviteHeading, movingLine, shapeHoldsSignup } from "../../features/site/footerShapes";
import { footerSignup } from "../../features/site/footerStyle";
import { shopSocialLinks } from "../../features/site/socialAccounts";
import { SettingsLink } from "./SettingsLink";
import { newMenuItem, resolveHref, type MenuItem } from "../../features/site/storeMenu";
import { REGION_DEVICE_LABELS, type RegionDevice } from "../../features/site/storefrontRegions";
import type { PickedField } from "./elementCatalog";
import {
  addableFooterLinks, addableFooterPieces, addFooterLink, addGroup, countFooterLinks, editFooterLink, findFooterLink, findStored, FOOTER_PIECE_NAMES, FOOTER_TILES, footerGroupRows,
  footerLook, footerParentView, footerPieces, footerPieceSpot, placeFooterPiece, footerPieceShown, footerTile, tileShape, LINK_COPY, moveGroup, moveToGroup, nameGroup, pickFooterTile, removeFooterLink, removeGroup,
  reorderChildren, reorderFooterLinks, setSignupPlace, toggleFooterPiece,
  type FooterLinkRow, type FooterPieceId, type FooterView,
} from "./footerPanel";
import { pieceCopy, pieceField, pieceTabs } from "./pieceTabs";
import { StudioCopyField } from "./StudioCopyField";
import { StudioElementInspector } from "./StudioElementInspector";
import { BackPill, type MoreGroup } from "./StudioMoreChoices";
import { LinkPicker } from "./StudioPickers";
import { ColourChoice } from "./StudioPartChoices";
import { writeDesignValue } from "../../features/site/designModel";
import { placeColours, writePlaceColours } from "./pagePart";
import type { OwnColours } from "../../features/site/colorSchemes";
import { footerPieceState, type StudioFeatureKey, type StudioFeatures } from "./studioFeatures";

type Change = (fn: (d: any) => any, meta?: { label?: string; coalesce?: string }) => void;
export type FooterPartProps = {
  /** The address someone came here to add: it is offered first. */
  wanted?: string;
  /** What a link leads to, and the button that opens it. */
  leads?: (to: string) => { label: string; open: () => void } | null;
  view: FooterView; onView: (view: FooterView) => void;
  design: any; settings?: any; pages: any[];
  features?: StudioFeatures;
  onTurnOn?: (id: StudioFeatureKey) => void;
  turningOn?: string | null;
  device: RegionDevice; scope: "all" | "page"; pageLabel: string; onScope: (scope: "all" | "page") => void;
  change: Change; onNotice: (text: string, undo?: boolean) => void;
  renderField: (picked: PickedField) => ReactNode;
  onCopy: (key: string, value: string | undefined) => void;
  /** Brings the footer into view in the preview once it has been drawn again. */
  onReveal: () => void;
  /** The sections every page shows above the footer. */
  onOpenShared: () => void; sharedCount: number;
  /** Which card and wallet pictures show (the same ticks as Style › Payment icons). */
  paymentIcons: ReactNode;
  /** The website's colour sets, and keeping the owner's own mix as one every part can use. */
  schemes: any[]; onSaveColours: (colours: OwnColours) => void;
  onBack: () => void; backLabel: string;
};

const ADDABLE: Partial<Record<FooterPieceId, { hint: string; icon: LucideIcon }>> = {
  contact: { hint: "So people can write or visit", icon: Mail }, social: { hint: "The accounts you have linked", icon: Share2 },
  payment: { hint: "The ways customers can pay you", icon: CreditCard }, policies: { hint: "Returns, privacy and terms", icon: ScrollText },
  hours: { hint: "When people can visit", icon: CalendarDays }, currency: { hint: "Show prices in another currency", icon: CircleDollarSign },
  language: { hint: "For shops in two languages", icon: Languages }, top: { hint: "A small button in the corner", icon: ArrowUpToLine },
};
/** Said instead of "is now in your footer" when the piece has nothing to show yet. */
const WAITING: Partial<Record<FooterPieceId, string>> = {
  social: "Social icons are on. They show once you link an account in Settings, under Your shop.",
  policies: "Your policies show here once you write them in Settings, under Your shop.",
  language: "The language choice shows here once your shop is in two languages.",
};
const INTRO: Partial<Record<FooterPieceId, string>> = {
  payment: "The ways customers can pay you, as small pictures.", policies: "Links to the policies you have written.",
  currency: "Visitors pick the currency they see prices in. You are still paid in your own.", language: "Visitors switch your website between English and French.",
  top: "A small button that takes visitors back to the top of the page. It shows once they have scrolled down.",
};
const LINK_ICONS: [RegExp, LucideIcon][] = [[/^(Shop|Home)/, Store], [/^(Category|Collection)/, Tag], [/./, FileText]];

const copyField = (key: string, label?: string) => {
  const field = COPY_SCHEMA.flatMap(g => g.fields).find(f => f.key === key)!;
  return label ? { ...field, label, hint: undefined } : field;
};

export function StudioFooterPart(p: FooterPartProps) {
  const w = useShopWords();
  const look = footerLook(p.design), tile = footerTile(p.design), shape = tileShape(p.design);
  const field = (key: string, label?: string) => { const x = pieceField(key); return x && p.renderField(label ? { ...x, field: { ...x.field, label } } : x); };
  const ctx = useMemo(() => ({ settings: p.settings, pages: p.pages }), [p.settings, p.pages]);
  const groups = useMemo(() => footerGroupRows(p.design, p.settings, p.pages), [p.design, p.settings, p.pages]);
  const collections = useMemo(() => shopCollections(p.settings?.collections), [p.settings?.collections]);
  const linkId = p.view.startsWith("link:") ? p.view.slice(5) : "";
  const link = linkId ? findFooterLink(groups, linkId) : undefined;
  // A link that is gone (undone, or removed somewhere else) leaves its list on screen, never an empty panel.
  const view = linkId && !link ? "links" : p.view;
  const piece = view in FOOTER_PIECE_NAMES ? view as FooterPieceId : null;
  const up = footerParentView(view, groups);
  const id = view === "main" ? "ftrMain" : piece ? `ftr${piece[0].toUpperCase()}${piece.slice(1)}` : "ftrLink";
  const { tabs, first } = useMemo(() => pieceTabs(id, p.device, p.design), [id, p.device, p.design]);
  const words = piece ? pieceCopy(id, p.design, "") : [];
  const word = (key: string, label?: string, hint?: string) => <StudioCopyField key={key} field={hint ? { ...copyField(key, label), hint } : copyField(key, label)} design={p.design} settings={p.settings} onChange={value => p.onCopy(key, value)} />;
  const email = String(p.settings?.info?.email || "").trim();

  const pills = (label: string, group: string, options: { id: string; label: string }[], value: string | null, onPick: (id: string) => void) => <div className="studio-pill-field">
    <span id={`studio-pills-${group}`}>{label}</span>
    <div className="studio-pill-row" role="group" aria-labelledby={`studio-pills-${group}`} data-studio-pills={group}>
      {options.map(o => <button key={o.id} type="button" aria-pressed={value === o.id} data-pill={o.id} onClick={() => { if (value !== o.id) onPick(o.id); }}>{o.label}</button>)}
    </div>
  </div>;
  const chooser = (title: string, back: string, onBack: () => void, intro: string, body: ReactNode) => <aside className="studio-inspector studio-element-inspector" aria-label={title} data-studio-footer-panel={view}>
    <div className="studio-inspector-top"><BackPill label={back} onClick={onBack} /></div>
    <header className="studio-inspector-head"><h2>{title}</h2></header>
    <div className="studio-inspector-body"><p className="studio-hint studio-piece-intro">{intro}</p>{body}</div>
  </aside>;
  const choice = (key: string, Icon: LucideIcon, title: string, hint: string, onClick: () => void) => <button key={key} type="button" className="studio-piece-choice" data-add-piece={key} onClick={onClick}>
    <span className="studio-piece-icon"><Icon size={18} aria-hidden="true" /></span>
    <span className="studio-piece-choice-words"><strong>{title}</strong><small>{hint}</small></span>
    <Plus size={16} aria-hidden="true" />
  </button>;

  if (view === "add") {
    const pieces = addableFooterPieces(p.design, p.settings, p.features);
    const languageTurnOn = Boolean(p.features && !p.features.beforeShop && footerPieceState(p.features, "language", look).state === "turnOn");
    return chooser("Add a piece", "Footer", () => p.onView("main"), "It goes where it fits the layout you picked.",
      <>
        <div className="studio-piece-choices">
          {pieces.map(key => choice(key, ADDABLE[key]!.icon, FOOTER_PIECE_NAMES[key], ADDABLE[key]!.hint, () => {
            const next = toggleFooterPiece(p.design, key, true), shows = footerPieceShown(next, p.settings, key, p.features);
            p.change(d => toggleFooterPiece(d, key, true), { label: `Add ${FOOTER_PIECE_NAMES[key]}` });
            p.onNotice(!shows || (key === "social" && !shopSocialLinks(p.settings).length) ? (WAITING[key] || "That footer piece isn't set up in your shop settings yet.") : `${FOOTER_PIECE_NAMES[key]} ${/s$/.test(FOOTER_PIECE_NAMES[key]) ? "are" : "is"} now in your footer.`, shows);
            if (shows) p.onView(key);
          }))}
          {!pieces.length && <p className="studio-hint">Everything that can go in the footer is already there.</p>}
        </div>
        {languageTurnOn && (
          <div className="studio-piece-more-settings" data-footer-more-settings>
            <p className="studio-hint">Available for your shop: More languages.</p>
            <div className="studio-turnon-chips">
              {p.onTurnOn && (
                <button
                  type="button"
                  className="studio-turnon-chip"
                  data-turn-on="languages"
                  disabled={p.turningOn === "languages"}
                  onClick={() => p.onTurnOn!("languages")}
                >
                  {p.turningOn === "languages" ? "Turning on…" : "Turn on More languages"}
                </button>
              )}
              <SettingsLink to="general#gs-extras">Open Settings</SettingsLink>
            </div>
          </div>
        )}
      </>);
  }

  const lastGroup = groups[groups.length - 1];
  if (view === "addLink") {
    const add = (item: MenuItem, label: string) => { p.change(d => addFooterLink(d, ctx, lastGroup?.id ?? "", item), { label }); p.onView(`link:${item.id}`); };
    return chooser("Add a link", "Links", () => p.onView("links"), lastGroup?.heading ? `It goes at the end of “${lastGroup.heading}”. Drag it where you want it.` : "It goes at the end. Drag it where you want it.",
      <div className="studio-piece-choices">
        {choice("own", Link2, "Your own link", "Any page, product or web address", () => add(newMenuItem({ label: "New link", type: "url", value: "" }), "Add a footer link"))}
        {wantedFirst(addableFooterLinks(p.design, p.settings, p.pages), o => resolveHref(o.item), p.wanted).map(o => choice(o.key, LINK_ICONS.find(([re]) => re.test(o.kind))![1], w(o.label), w(o.kind), () => add(o.item, `Add “${o.label}” to the footer`)))}
      </div>);
  }

  const main = () => {
    const rows = footerPieces(p.design, p.settings, countFooterLinks(p.design, p.settings, p.pages), p.features);
    return <>
      <p className="studio-hint studio-piece-intro">The same on every page of your website.</p>
      <h3 className="studio-part-sub" id="studio-footer-layout">Layout</h3>
      <div className="studio-layout-tiles" role="group" aria-labelledby="studio-footer-layout">
        {FOOTER_TILES.map(t => <button key={t.id} type="button" className="studio-layout-tile" data-footer-layout-choice={t.art} aria-pressed={tile === t.id}
          onClick={() => { p.change(d => pickFooterTile(d, t.id), { label: `Footer layout: ${t.label}` }); p.onReveal(); }}>
          <span className="studio-footer-art" data-art={t.art} aria-hidden="true"><b /><i /><i /><i /><i /></span>{t.label}
        </button>)}
      </div>
      {shape && <div className="studio-piece-fields" data-footer-own={shape}>
        {(shape === "tiles" || shape === "picture") && field("footerPhotoUrl", shape === "tiles" ? "Picture on a tile (empty = no picture)" : "Your picture (empty = your name on your bright colour)")}
        {shape === "picture" && <>
          {pills("The picture stands", "picture-side", [{ id: "left", label: "Left" }, { id: "right", label: "Right" }], look.footerPictureSide === "right" ? "right" : "left",
            next => p.change(d => writeDesignValue(d, "footerPictureSide", next === "right" ? "right" : "", "all"), { label: `Picture on the ${next}` }))}
          {word("footerInviteHeading", "Large words beside it", inviteHeading(look) ? undefined : "Such as an invitation to visit. Empty = your name.")}
          {word("footerInviteText", "A sentence under them")}
        </>}
        {shape === "moving" && <>
          {word("footerMovingLine", "The sentence that runs across", movingLine(look) ? undefined : "Until you write one, your name runs across.")}
          {word("footerMovingMark", "The mark between")}
          {field("footerMovingSpeed", "Seconds for one round")}
          <p className="studio-hint">It stands still for visitors who have turned motion off on their device, and anyone can pause it.</p>
        </>}
        {shape === "ticket" && <>
          {field("footerPaperColor", "Colour of the paper")}
          {look.hideFooterBrand === true && <div className="studio-note-row"><span>Your name is hidden, and it is the heart of the ticket.</span>
            <button type="button" className="studio-text-button" onClick={() => p.change(d => toggleFooterPiece(d, "brand", true), { label: "Show Name and words" })}>Show it</button></div>}
          {look.showFooterHours !== true && <div className="studio-note-row" data-footer-needs-hours><span>There is room for your opening hours on it.</span>
            <button type="button" className="studio-text-button" onClick={() => { p.change(d => toggleFooterPiece(d, "hours", true), { label: "Add Opening hours" }); p.onView("hours"); }}>Add them</button></div>}
        </>}
        {shape === "links" && <p className="studio-hint">Open a link under Links to write a few words beside it, or to give it your bright colour.</p>}
        {shape === "tiles" && <><p className="studio-hint">The tiles take your website’s four colours in turn. They are the same ones your categories have.</p>
          {[1, 2, 3, 4].map(n => <Fragment key={n}>{field(`bandColor${n}`, `Colour ${n}`)}</Fragment>)}</>}
      </div>}
      <ColourChoice id="footer" settings={placeColours(look, "footer")} schemes={p.schemes} design={p.design} onSave={p.onSaveColours}
        onPatch={(patch, meta) => p.change(d => writePlaceColours(d, "footer", patch), meta || { label: "Colours of the footer" })} />
      <h3 className="studio-part-sub">What is in it</h3>
      <div className="studio-pieces studio-value-rows" data-studio-pieces>
        {rows.map(r => <div key={r.id} className="studio-tree-row" data-piece-row={r.id} data-hidden={r.hidden || undefined}>
          <button type="button" className="studio-tree-label" onClick={() => p.onView(r.id)}><strong>{r.name}</strong><small>{r.value}</small></button>
          <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
          {r.optional ? <IconButton label={`Take out ${r.name}`} onClick={() => { p.change(d => toggleFooterPiece(d, r.id, false), { label: `Take out ${r.name}` }); p.onNotice(`${r.name} ${/s$/.test(r.name) ? "are" : "is"} out of your footer.`, true); }}><X size={14} /></IconButton>
            : r.eye ? <IconButton label={`${r.hidden ? "Show" : "Hide"} ${r.name}`} onClick={() => p.change(d => toggleFooterPiece(d, r.id, r.hidden), { label: `${r.hidden ? "Show" : "Hide"} ${r.name}` })}>{r.hidden ? <EyeOff size={14} /> : <Eye size={14} />}</IconButton>
            : <span className="studio-row-blank" aria-hidden="true" />}
        </div>)}
      </div>
      <button type="button" className="studio-piece-add" onClick={() => p.onView("add")}><Plus size={16} aria-hidden="true" /> Add a piece</button>
    </>;
  };

  const linkRow = (r: FooterLinkRow, depth = 0) => <SortableRow key={r.id} id={r.id} className="studio-piece-row">
    {({ handleProps }) => <>
      <div className="studio-tree-row" data-footer-link={r.id} data-depth={depth}>
        <button {...handleProps} type="button" className="studio-grip" aria-label={`Move ${r.label}`} title="Drag to move this link"><GripVertical size={15} /></button>
        <button type="button" className="studio-tree-label" onClick={() => p.onView(`link:${r.id}`)}><strong>{r.label || "No words yet"}</strong><small>{w(namedKind(r, collections))}</small></button>
        <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
      </div>
    </>}
  </SortableRow>;

  const flat = groups.flatMap(g => g.links.map(l => ({ group: g.id, id: l.id })));
  const links = () => <>
    {/* One list across the groups, so a link can be dragged from one to another: it joins the group it is dropped in. */}
    <SortableList items={flat} getId={x => x.id} onReorder={(next, from, to) => {
      const joined = flat[to].group, moved = flat[from].id;
      p.change(d => reorderFooterLinks(d, ctx, next.map(x => (x.id === moved ? { ...x, group: joined } : x))), { label: "Move a footer link" });
    }}>
      <div className="studio-footer-groups" data-studio-panel="menus:links">
        {groups.map((g, i) => <section key={g.id} className="studio-footer-group" aria-label={g.heading || "Links"} data-footer-group-row={g.id}>
          <div className="studio-footer-group-head">
            {g.copyKey ? word(g.copyKey, "Heading") : <label className="studio-scheme-field">Heading
              <input data-footer-heading value={g.heading} placeholder="No heading" onChange={e => p.change(d => nameGroup(d, ctx, g.id, e.target.value), { label: "Rename a footer group", coalesce: `footer-group-${g.id}` })} />
            </label>}
          </div>
          <div className="studio-pieces studio-value-rows studio-link-rows">{g.links.map(l => linkRow(l))}</div>
          {!g.links.length && <p className="studio-hint">No links yet, so visitors don’t see this group. Add a link, or open one and move it here.</p>}
          <div className="studio-footer-group-foot">
            {i > 0 && <button type="button" className="studio-text-button" aria-label={`Move the group ${g.heading} up`} onClick={() => p.change(d => moveGroup(d, ctx, g.id, -1), { label: "Move a footer group" })}><ArrowUp size={13} aria-hidden="true" /> Move up</button>}
            {groups.length > 1 && <button type="button" className="studio-text-button" aria-label={`Take out the group ${g.heading}`} onClick={() => { p.change(d => removeGroup(d, ctx, g.id), { label: `Take out the group “${g.heading}”` }); p.onNotice(`“${g.heading}” and its links are out of your footer.`, true); }}>Take it out</button>}
          </div>
        </section>)}
      </div>
    </SortableList>
    <button type="button" className="studio-piece-add" onClick={() => p.onView("addLink")}><Plus size={16} aria-hidden="true" /> Add a link</button>
    <button type="button" className="studio-piece-add" onClick={() => p.change(d => addGroup(d, ctx, "New group").design, { label: "Add a footer group" })}><Plus size={16} aria-hidden="true" /> Add a group</button>
  </>;

  const linkPanel = ({ row, group, parent }: NonNullable<typeof link>) => {
    const stored = findStored(p.design?.menus?.footer, row.id), automatic = isAutomatic({ id: row.id } as MenuItem);
    const edit = (patch: Partial<MenuItem>, label: string, coalesce?: string) => p.change(d => editFooterLink(d, ctx, row.id, patch), { label, coalesce });
    const copyKey = LINK_COPY[row.id], lead = p.leads?.(row.to);
    const own = automatic ? undefined : stored;
    const problem = own && (!own.label.trim() ? "Give this link some words, or remove it." : row.kind === "Nowhere yet" ? "Pick where this link goes." : "");
    return <>
      {copyKey ? word(copyKey, "Word") : <label className="studio-scheme-field studio-footer-word">Word
        <input data-footer-word value={automatic ? stored?.label || "" : own?.label ?? row.label} placeholder={automatic ? row.label : "What it says"}
          onChange={e => edit({ label: e.target.value }, "Rename a footer link", `footer-word-${row.id}`)} />
      </label>}
      {automatic && !copyKey && <p className="studio-hint">Only the footer changes. Leave it empty to use the page’s own name.</p>}
      {row.id === "footer-contact" && <><p className="studio-hint">It opens an email to {email || "your shop"}.</p><SettingsLink to="general#gs-identity">Change your email</SettingsLink></>}
      {own && <LinkPicker ownLink label="Where it goes" value={own.type === "url" ? own.value || "" : resolveHref(own)} onChange={value => edit({ type: "url", value }, "Change where a footer link goes", `footer-to-${row.id}`)} />}
      {problem && <p role="status" className="studio-link-problem">{problem}</p>}
      {own && /^https?:/i.test(resolveHref(own)) && <p className="studio-hint">Links to another website open in a new tab.</p>}
      {shape === "links" && <>
        <label className="studio-scheme-field studio-footer-word">A few words beside it
          <input data-footer-note value={stored?.note || ""} placeholder={row.id === "footer-contact" && email ? email : "Such as 36 pieces, or Free over $80"} onChange={e => edit({ note: e.target.value }, "Words beside a footer link", `footer-note-${row.id}`)} />
        </label>
        {pills("Its colour", "link-strong", [{ id: "plain", label: "Like the others" }, { id: "strong", label: "Bright" }], stored?.strong ? "strong" : "plain", next => edit({ strong: next === "strong" }, "Colour of a footer link"))}
      </>}
      {!parent && groups.length > 1 && pills("Which group", "group", groups.map(g => ({ id: g.id, label: g.heading || "No heading" })), group.id,
        next => p.change(d => moveToGroup(d, ctx, row.id, next), { label: "Move a footer link to another group" }))}
      {row.children.length > 0 && <>
        <h3 className="studio-part-sub">Links under it</h3>
        <SortableList items={row.children} getId={c => c.id} onReorder={next => p.change(d => reorderChildren(d, ctx, row.id, next.map(c => c.id)), { label: "Move a footer link" })}>
          <div className="studio-pieces studio-value-rows studio-link-rows">{row.children.map(c => linkRow(c, 1))}</div>
        </SortableList>
      </>}
      {own && !parent && <button type="button" className="studio-piece-add" onClick={() => {
        const item = newMenuItem({ label: "New link", type: "url", value: "" });
        p.change(d => addFooterLink(d, ctx, group.id, item, row.id), { label: "Add a link under another" });
        p.onView(`link:${item.id}`);
      }}><Plus size={16} aria-hidden="true" /> Add a link under it</button>}
      {lead && <button type="button" className="studio-piece-link" data-link-leads onClick={lead.open}><span>{lead.label}</span><ChevronRight size={16} aria-hidden="true" /></button>}
      <button type="button" className="studio-text-button studio-link-remove" onClick={() => {
        p.change(d => removeFooterLink(d, ctx, row.id), { label: `Remove footer link “${row.label}”` });
        p.onNotice(`“${row.label}” is out of the footer.${automatic ? " You can put it back with Add a link." : ""}`, true);
        p.onView(up || "links");
      }}>Take it out of the footer</button>
    </>;
  };

  const pieceLead = (key: FooterPieceId) => {
    const hidden = !footerPieceShown(p.design, p.settings, key), inside = footerSignup(look), accounts = shopSocialLinks(p.settings);
    return <>
      {hidden && <div className="studio-note-row"><span>Hidden on your website.</span><button type="button" className="studio-text-button" onClick={() => p.change(d => toggleFooterPiece(d, key, true), { label: `Show ${FOOTER_PIECE_NAMES[key]}` })}>Show it</button></div>}
      {!hidden && footerPieceSpot(p.design, key) !== null && pills("Where it sits", "footer-spot", FOOTER_SPOTS.map(id => ({ id, label: SPOT_NAMES[id] })), footerPieceSpot(p.design, key) || null,
        next => p.change(d => placeFooterPiece(d, key, next as FooterSpot), { label: `Move ${FOOTER_PIECE_NAMES[key]}: ${SPOT_NAMES[next as FooterSpot].toLowerCase()}` }))}
      {INTRO[key] && <p className="studio-hint studio-piece-intro">{INTRO[key]}</p>}
      {key === "links" && links()}
      {key === "brand" && <>{look.footerLogo !== "image" && word("footerWordmark", "Name")}{word("footerAbout", "A few words under it")}</>}
      {key === "signup" && <>
        {tile === "card" ? <p className="studio-hint studio-piece-intro">The Card layout holds the sign-up, in place of your name and words.</p>
          : shapeHoldsSignup(look) ? <p className="studio-hint studio-piece-intro">This layout has a place for the sign-up.</p>
          : pills("Where it sits", "signup", [{ id: "in", label: "In the footer" }, { id: "above", label: "Just above it" }], hidden ? null : inside ? "in" : "above",
            next => p.change(d => setSignupPlace(d, next === "in"), { label: next === "in" ? "Sign-up in the footer" : "Sign-up just above the footer" }))}
        {tile !== "card" && !shapeHoldsSignup(look) && <p className="studio-hint">{inside && shape ? "It shows in the footer, on every page." : inside ? "It takes the place of your name and words, on every page." : "It shows on your shop page and your categories. On your home page, add a Newsletter section where you want it."}</p>}
        {word("newsletterHeading", "Heading")}{word("newsletterText", "Words")}{word("newsletterPlaceholder", "Hint inside the box")}{word("newsletterButton", "Button")}
      </>}
      {key === "contact" && <>
        <p className="studio-hint studio-piece-intro">{email ? `Your email is ${email}.` : "Your shop has no email yet, so visitors get your Contact page."}</p>
        <SettingsLink to="general#gs-identity">{email ? "Change your email" : "Add your email"}</SettingsLink>
        {word("footerLocation", "Address or town")}
      </>}
      {key === "small" && word("footerCopyright", "Copyright line", "{year} is this year and {name} is your shop’s name.")}
      {key === "hours" && <>{word("footerHoursHeading", "Heading")}{word("footerHours", "Your hours", "One line each, such as Mon to Fri 10 to 6")}</>}
      {key === "social" && <><p className="studio-hint studio-piece-intro">{accounts.length ? `${accounts.map(l => l.name).join(", ")}.` : "Link your accounts and their icons show here."}</p>
        <SettingsLink to="general#gs-social">{accounts.length ? "Change your accounts" : "Link your accounts"}</SettingsLink></>}
      {key === "payment" && p.paymentIcons}
      {key === "top" && word("backToTop", "Word")}
      {first.map(x => p.renderField(x))}
    </>;
  };

  const title = view === "main" ? "Footer" : piece ? FOOTER_PIECE_NAMES[piece] : link?.row.label || "Link";
  const moreGroups: MoreGroup[] = view === "main" ? [{
    id: "shared", title: "Above the footer", hint: "Sections every page shows",
    render: () => <button type="button" className="studio-piece-link" onClick={p.onOpenShared}><span>Shared sections above the footer ({p.sharedCount})</span><ChevronRight size={16} aria-hidden="true" /></button>,
  }] : [];

  return <StudioElementInspector element={{ key: `footer|${view}`, label: title, target: "copy:Footer" }} path={[]} tabs={{ ...tabs, words }} design={p.design} settings={p.settings}
    deviceLabel={REGION_DEVICE_LABELS[p.device]} scope={p.scope} pageLabel={p.pageLabel} onScope={p.onScope} everyPage
    renderField={p.renderField} onCopy={p.onCopy} onOpenTheme={() => {}} onOpenText={() => {}} onOpenTarget={() => {}}
    onBack={up ? () => p.onView(up) : p.onBack} backLabel={!up ? p.backLabel : up === "main" ? "Footer" : up === "links" ? "Links" : findFooterLink(groups, up.slice(5))?.row.label || "Links"}
    inside={Boolean(up)} lead={view === "main" ? main() : piece ? pieceLead(piece) : link ? linkPanel(link) : null} moreGroups={moreGroups} />;
}
