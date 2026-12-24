// Photos on the page (Studio plan phase 1, 2 December 2026): the preview finds a section's or card's photo by its
// address, and Studio checks every change here against the section's own fields before writing it.
import { altKeys } from "./mediaLibrary";
import { patchPart } from "./inlineText";
import { findSectionOwner } from "./studioWorkflow";
import { phoneKey } from "../../features/site/mediaRef";
import { MAX_BLOCK_DEPTH } from "./studioModel";

type Field = { key: string; kind: string; label?: string };
export type PhotoSchema = {
  sectionFields: (type: string) => Field[];
  blockFields: (type: string) => Field[];
  blocksKey: (type: string) => string;
};
/** One photo the preview can offer tools for. */
export type PhotoItem = {
  sectionId: string; blockId: string | null; key: string; url: string; label: string;
  altKey: string | null; alt: string; focalX: number; focalY: number;
};
export type PhotoAction = { sectionId?: unknown; blockId?: unknown; key?: unknown };

/** Where a photo's description is kept, when its part has a box for one. */
export const altKeyOf = (key: string, fields: { key: string; kind?: string }[]) => altKeys(key).find(k => fields.some(x => x.key === k && (x.kind === "text" || x.kind === "textarea")));
const pct = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : 50);

/** The photos one record (section settings or a card) shows, with where their description lives. */
export function photosOf(record: any, fields: Field[], sectionId: string, blockId: string | null, onPhone = false): PhotoItem[] {
  if (!record) return [];
  return fields.filter(f => f.kind === "image" && typeof record[f.key] === "string" && record[f.key].trim()).map(f => {
    const altKey = altKeys(f.key).find(k => fields.some(x => x.key === k && (x.kind === "text" || x.kind === "textarea"))) || null;
    const shown = onPhone && record[phoneKey(f.key)] ? phoneKey(f.key) : f.key;
    return {
      sectionId, blockId, key: f.key, url: record[f.key], label: f.label || "Photo", altKey,
      alt: altKey ? String(record[altKey] ?? "") : "", focalX: pct(record[`${shown}__focalX`]), focalY: pct(record[`${shown}__focalY`]),
    };
  });
}

/** The record a photo belongs to (a section's settings or one of its cards), or null when it isn't there any more. */
export function photoRecord(design: any, sectionId: string, blockId: string | null, blocksKey: (type: string) => string): { type: string; record: any } | null {
  const owner = findSectionOwner(design, sectionId);
  if (!owner) return null;
  if (!blockId) return { type: owner.section.type, record: owner.section.settings || {} };
  const library = design.sharedBlocks || [];
  const find = (list: any[], depth = 0): any => {
    if (depth >= MAX_BLOCK_DEPTH) return null;
    for (const block of list || []) {
      const source = block.sharedBlockId ? library.find((s: any) => s.id === block.sharedBlockId) : null;
      if (block.id === blockId) return source ? source.block : block;
      const found = find(block.children ?? source?.block.children ?? [], depth + 1);
      if (found) return found;
    }
    return null;
  };
  const record = find(owner.section.settings?.[blocksKey(owner.section.type)] || owner.section.settings?.blocks || []);
  return record ? { type: owner.section.type, record } : null;
}

/** The photo field a preview message names, checked against the section's own fields. */
export function photoTarget(design: any, action: PhotoAction, schema: PhotoSchema): { sectionId: string; blockId: string | null; key: string; record: any; fields: Field[] } | null {
  if (!action || typeof action.sectionId !== "string" || typeof action.key !== "string") return null;
  const blockId = typeof action.blockId === "string" && action.blockId ? action.blockId : null;
  const found = photoRecord(design, action.sectionId, blockId, schema.blocksKey);
  if (!found) return null;
  const fields = blockId ? schema.blockFields(found.type) : schema.sectionFields(found.type);
  if (!fields.some(f => f.key === action.key && f.kind === "image")) return null;
  return { sectionId: action.sectionId, blockId, key: action.key, record: found.record, fields };
}

/** Set the part of a photo that always shows. Same design when the message doesn't name a real photo. */
export function applyPhotoFocus(design: any, action: PhotoAction & { x?: unknown; y?: unknown }, schema: PhotoSchema, onPhone = false): any {
  const target = photoTarget(design, action, schema);
  if (!target || typeof action.x !== "number" || typeof action.y !== "number") return design;
  const key = onPhone && target.record[phoneKey(target.key)] ? phoneKey(target.key) : target.key;
  return patchPart(design, target.sectionId, target.blockId,
    { [`${key}__focalX`]: pct(action.x), [`${key}__focalY`]: pct(action.y) }, schema.blocksKey);
}

/** Move a dot on a shoppable photo (`key` is its "across" setting; "down" is the same name with Y). Same design when the message doesn't name a real dot. */
export function applyDotMove(design: any, action: PhotoAction & { x?: unknown; y?: unknown }, schema: PhotoSchema): any {
  if (typeof action.sectionId !== "string" || typeof action.blockId !== "string" || (action.key !== "x" && action.key !== "secondX")) return design;
  if (typeof action.x !== "number" || typeof action.y !== "number") return design;
  const down = action.key === "x" ? "y" : "secondY", found = photoRecord(design, action.sectionId, action.blockId, schema.blocksKey);
  if (!found || !schema.blockFields(found.type).some(f => f.key === down)) return design;
  const inside = (v: number) => Math.min(96, Math.max(4, pct(v)));
  return patchPart(design, action.sectionId, action.blockId, { [action.key]: inside(action.x), [down]: inside(action.y) }, schema.blocksKey);
}

/** Set a photo's description (what screen readers and search engines read). */
export function applyPhotoAlt(design: any, action: PhotoAction, text: string, schema: PhotoSchema): any {
  const target = photoTarget(design, action, schema);
  if (!target) return design;
  const altKey = altKeyOf(target.key, target.fields);
  if (!altKey) return design;
  return patchPart(design, target.sectionId, target.blockId, { [altKey]: text.trim() }, schema.blocksKey);
}

/** Put a new photo in place (the patch comes from the media library: its address plus its sizes). */
export function applyPhotoPatch(design: any, action: PhotoAction, patch: Record<string, any>, schema: PhotoSchema): any {
  const target = photoTarget(design, action, schema);
  if (!target) return design;
  const allowed = Object.fromEntries(Object.entries(patch).filter(([k]) => k === target.key || k.startsWith(`${target.key}__`) || altKeys(target.key).includes(k)));
  return patchPart(design, target.sectionId, target.blockId, allowed, schema.blocksKey);
}
