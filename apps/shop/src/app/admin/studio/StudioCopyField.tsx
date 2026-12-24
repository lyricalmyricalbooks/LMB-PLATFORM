import { createContext, useContext, useId, useMemo } from "react";
import { useCatalogWords, useShopSells, useShopWords } from "../shopWords";
import { starterWords } from "../sells";
import { getCopyTemplate, shopCopyFallback, type CopyField } from "../../features/site/storeCopy";
import { StudioAiRewrite } from "./StudioAiRewrite";
import { FieldName } from "./fieldName";
import { ideaFor, starterIdeas } from "./starterIdeas";

/**
 * The {words} in a default that the shop fills in (an order count, an email…). Listed under the box
 * when the field's own hint doesn't already explain them, so they aren't deleted or misspelt.
 */
export function copyPlaceholders(field: CopyField): string[] {
  const found = [...new Set((String(field.default ?? "").match(/\{[a-zA-Z_]+\}/g) || []))];
  return found.filter(token => !(field.hint || "").includes(token));
}

/** Lets a note under a word open the Studio control that overrides it (set by StudioEditor; absent = note text only). */
export const CopyTargetContext = createContext<((target: string, label?: string) => void) | null>(null);

/** Studio › Style › Product page layout › Add-to-bag text (`addToBagLabel`) wins over the Text & labels word on the product page. */
export function addToBagOverride(design: any): boolean {
  return [design, design?.storefront, design?.productPage].some(d => typeof d?.addToBagLabel === "string" && d.addToBagLabel.trim() !== "");
}

/** The word as shoppers read it now: the owner's own, else the shop's, else the default. */
export function shownCopy(design: any, settings: any, key: string): string {
  const override = design.copy?.[key];
  return typeof override === "string" ? override : shopCopyFallback(settings, key) ?? getCopyTemplate(design, key);
}

/** Missing copy inherits its default; a deliberately empty string remains empty. */
export function StudioCopyField({ field: bookField, name, design, settings, onChange, aiWhere, hideHint }: {
  field: CopyField;
  /** Its short name under a heading that already says the rest (wordTopics.ts). Without it: the label's own short name. */
  name?: string;
  design: any; onChange: (value: string | undefined) => void;
  /** The Text & labels group, told to the AI when the owner chooses Rewrite with AI (3.0 phase 8). */
  aiWhere?: string;
  /** Published shop settings, for defaults that come from the shop's own text (`shopCopyFallback`). */
  settings?: any;
  /** Suppress the field's hint when the surrounding section already displays it. */
  hideHint?: boolean;
}) {
  const id = useId();
  const w = useShopWords();
  const field = useCatalogWords()(bookField);
  const openTarget = useContext(CopyTargetContext);
  const override = design.copy?.[field.key];
  // A shop that doesn't sell books started with its own words ("Search products"): those are its default, and Reset
  // goes back to them, never to the book shop's words.
  const sells = useShopSells();
  const starter = useMemo(() => starterWords(sells)[field.key] as string | undefined, [sells, field.key]);
  const customized = typeof override === "string" && override !== starter;
  const shown = shownCopy(design, settings, field.key);
  const tokens = copyPlaceholders(field);
  return <div data-copy-key={field.key} className="studio-copy-field">
    <FieldName label={field.label} htmlFor={id} state={{ name,
      hint: [!hideHint && field.hint, tokens.length > 0 && `Words in { } are filled in by the shop; keep them as they are: ${tokens.join(", ")}`].filter(Boolean).map(t => String(t).replace(/\.?$/, ".")).join(" "),
      undo: customized ? { label: `Reset to default: ${field.label}`, tip: "Put the first words back", run: () => onChange(starter) } : undefined }} />
    {/* A long sentence wraps, so it is read whole; words that are one line on the page still can't hold a line break. */}
    <textarea id={id} value={shown} rows={field.multiline ? 3 : Math.min(5, Math.ceil(shown.length / 40) || 1)} data-one-line={field.multiline ? undefined : ""}
      aria-describedby={`${id}-status`} onKeyDown={e => { if (!field.multiline && e.key === "Enter") e.preventDefault(); }}
      onChange={e => onChange(field.multiline ? e.target.value : e.target.value.replace(/\s*\n\s*/g, " "))} />
    <div className="studio-field-status">
      <small className="rp-sr-only" id={`${id}-status`}>{customized ? override === "" ? "Changed from default: left blank on purpose" : "Changed from default" : "Using default"}</small>
      <StudioAiRewrite kind={field.multiline ? "textarea" : "text"} label={field.label} where={aiWhere ? `Text & labels › ${aiWhere}` : "Text & labels"} value={shown} onChange={onChange} />
    </div>
    {(() => {
      // The starter's own wording for this word, offered on a real shop (plan "Starters on a real shop", part 4).
      const ideas = starterIdeas(design);
      const idea = ideaFor(ideas, "copy", field.key, shown);
      return idea && <div className="studio-field-status studio-idea" data-starter-idea={field.key}>
        <small>Idea from {ideas!.starter}: “{idea}”</small>
        <button type="button" className="studio-reset" onClick={() => onChange(idea)} aria-label={`Use the idea from ${ideas!.starter}: ${field.label}`}>Use it</button>
      </div>;
    })()}
    {field.key === "addToBagLabel" && addToBagOverride(design) && <p className="studio-hint" data-copy-override-note>
      Style › Product page › Add-to-bag text is set and wins. Clear it there to use these words.
      {openTarget && <> <button type="button" className="studio-reset" onClick={() => openTarget("style:productPage", w("Book page · photos & layout"))}>Open Add-to-bag text</button></>}
    </p>}
  </div>;
}
