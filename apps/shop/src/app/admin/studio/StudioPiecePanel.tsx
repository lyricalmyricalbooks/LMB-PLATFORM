// The short panel for one piece of words clicked on the page (primetime plan, step 2): a line of text (what it says, size,
// bold, italic, colour) or a button (what it says, where it goes, its look, size, colour). Same order, same tiles as a part's own
// panel. The choices are the ones the bar on the page writes (wordStyles.ts), so the two always agree.
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { WORD_SIZES, type ButtonLook, type WordStyle } from "../../features/site/wordStyles";
import { ColourRow } from "./StudioColour";
import { contrastRatio, readableOn } from "../../features/site/colorSchemes";
import { toHexColour, toHsv } from "./colourMath";

/** What the page said about the words that were clicked: `button` is how the button around them looks now. */
export type Piece = { sectionId: string; blockId: string | null; key: string; styled?: boolean; button?: { look: ButtonLook; bg: string; color: string; radius: string; /** The words around the button, which an outline follows. */ around: string } | null;
  /** The colour the words had when they were clicked. */ color?: string };
const LOOKS: { id: ButtonLook; label: string }[] = [{ id: "filled", label: "Filled" }, { id: "outline", label: "Outline" }, { id: "link", label: "Plain link" }];
const WORD_TILES = [{ id: "", label: "Original" }, { id: "text", label: "Words" }, { id: "soft", label: "Soft" }, { id: "accent", label: "Bright" }] as const;

export function StudioPiecePanel({ piece, says, goesTo, words, rich, style, colours, onStyle, onPhones, onAdd }: {
  piece: Piece; says: ReactNode; goesTo?: ReactNode;
  /** The words themselves, for the pictures of the button. */
  words: string; /** Words with formatting of their own: bold and italic are for the words picked on the page. */ rich?: boolean;
  style: WordStyle; /** The part's own colours, for the tiles. */ colours: { background: string; text: string; soft: string; accent: string; button: string; buttonText: string };
  onStyle: (patch: Record<string, unknown>, meta: { label: string; coalesce?: string }) => void;
  /** Something only phones get was picked: show the page at phone size. */ onPhones: () => void;
  /** Buttons with a free place beside them. */
  onAdd?: () => void;
}) {
  const [open, setOpen] = useState(false), [phones, setPhones] = useState(false), onPhone = phones || !!style.phoneSize;
  // Another piece starts at the top of the panel, where its words are, however far down the last one was read.
  const top = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { for (let n = top.current?.parentElement; n?.closest(".studio-left-col, .studio-panel"); n = n.parentElement) if (n.scrollTop) n.scrollTop = 0; }, []);
  const button = piece.button, was: ButtonLook = style.was || button?.look || "filled", look: ButtonLook = style.look || was;
  const own = button ? style.fill : style.color?.startsWith("#") ? style.color : undefined;
  // The page says how it looked when it was clicked: words over a photo are light whatever the part's own words are.
  const [came] = useState(() => (style.color ? undefined : piece.color) || colours.text);
  const around = button?.around || colours.text, stage = (contrastRatio(around, colours.background) ?? 21) >= 3 ? colours.background : "var(--rp-text-muted)";
  const filled = was === "filled" && !style.fill && !style.look && button ? { bg: button.bg, text: button.color } : { bg: colours.button, text: colours.buttonText };
  const [plain] = useState(filled);
  const start = own || (button ? (look === "filled" ? plain.bg : around) : !style.color ? came : style.color === "soft" ? colours.soft : style.color === "accent" ? colours.accent : colours.text);
  const key = button ? "fill" : "color";
  const pickOwn = (c: string) => onStyle({ [key]: c, ...(button && { was }) }, { label: "Your own colour", coalesce: `piece-colour:${piece.sectionId}:${piece.blockId}:${piece.key}` });
  const looks = LOOKS.filter(l => l.id !== "link" || was === "link");
  const bold = style.bold, italic = style.italic;
  return <div ref={top} data-studio-piece={button ? "button" : "words"}>
    {says}{goesTo}
    {piece.styled !== false && <>
      {button && <section className="studio-choice" data-piece-look>
        <h3>Style</h3>
        <div className="studio-choice-grid" data-two role="group" aria-label="Style">
          {looks.map(l => <button key={l.id} type="button" className="studio-choice-tile" aria-pressed={look === l.id} data-look={l.id}
            onClick={() => { if (look !== l.id) onStyle({ look: l.id === was ? null : l.id, was }, { label: `Button: ${l.label}` }); }}>
            <span className="studio-piece-stage" style={{ background: stage, color: own && l.id !== "filled" ? own : around }}>
              <span data-look={l.id} style={{ borderRadius: button.radius, ...(l.id === "filled" && { background: own || plain.bg, color: own ? readableOn(own) : plain.text }) }}>{words || "Button"}</span>
            </span>
            <span>{l.label}</span>
          </button>)}
        </div>
      </section>}
      <section className="studio-choice" data-piece-size>
        <h3>Size</h3>
        <div className="studio-segments" data-three role="group" aria-label="Size">
          {WORD_SIZES.map(s => <button key={s.id} type="button" aria-pressed={(style.size || "M") === s.id} onClick={() => onStyle({ size: s.id }, { label: `Size: ${s.label}` })}>{s.label}</button>)}
        </div>
        <h4>On phones</h4>
        <div className="studio-segments" role="group" aria-label="On phones">
          <button type="button" aria-pressed={!onPhone} onClick={() => { setPhones(false); if (style.phoneSize) onStyle({ phoneSize: null }, { label: "Size on phones: the same" }); }}>The same</button>
          <button type="button" aria-pressed={onPhone} onClick={() => { setPhones(true); onPhones(); }}>Another size</button>
        </div>
        {/* The six sizes only once they are wanted: most words are the same on both. */}
        {onPhone && <div className="studio-segments" data-three role="group" aria-label="Size on phones" data-phone-size>
          {WORD_SIZES.map(s => <button key={s.id} type="button" aria-pressed={style.phoneSize === s.id} onClick={() => { onStyle({ phoneSize: s.id }, { label: `Size on phones: ${s.label}` }); onPhones(); }}>{s.label}</button>)}
        </div>}
      </section>
      {!button && !rich && <section className="studio-choice" data-piece-letters>
        <h3>Letters</h3>
        <div className="studio-segments" role="group" aria-label="Letters">
          <button type="button" aria-pressed={bold === undefined && !italic} onClick={() => onStyle({ bold: null, italic: null }, { label: "Letters as they came" })}>Original</button>
          <button type="button" aria-pressed={bold === true} onClick={() => onStyle({ bold: bold === true ? null : true }, { label: "Bold" })}><b>Bold</b></button>
          <button type="button" aria-pressed={italic === true} onClick={() => onStyle({ italic: italic === true ? null : true }, { label: "Italic" })}><i>Italic</i></button>
        </div>
      </section>}
      <section className="studio-choice" data-piece-colour>
        <h3>Colour</h3>
        <div className="studio-choice-grid" data-four={(!button && style.color !== "text") || undefined} data-two={button ? true : undefined} role="group" aria-label="Colour">
          {button ? <Tile label="Website" on={!own} colour={look === "filled" ? plain.bg : around} onClick={() => { setOpen(false); if (own) onStyle({ fill: null }, { label: "The website's button colour" }); }} />
            : WORD_TILES.filter(t => t.id !== "text" || style.color === "text").map(t => <Tile key={t.id} label={t.label} on={!own && (style.color || "") === t.id} colour={t.id ? colours[t.id] : came} onClick={() => { setOpen(false); onStyle({ color: t.id || null }, { label: `Colour: ${t.label}` }); }} />)}
          <Tile label="Yours" on={!!own} colour={own} id="yours" onClick={() => { if (!own) { const hsv = toHsv(start); pickOwn(hsv ? toHexColour(hsv) : "#111111"); } setOpen(true); }} />
        </div>
        {own && <div className="studio-colour-rows"><ColourRow label={button ? "Button colour" : "Colour of these words"} value={own} open={open} onOpen={setOpen} onChange={pickOwn} /></div>}
      </section>
      {onAdd && <button type="button" className="studio-wide-button" data-piece-add onClick={onAdd}>Add another button</button>}
    </>}
  </div>;
}

const Tile = ({ label, on, colour, onClick, id }: { label: string; on: boolean; colour?: string; onClick: () => void; id?: string }) =>
  <button type="button" className="studio-choice-tile" aria-pressed={on} data-piece-tile={id || label.toLowerCase()} onClick={onClick}>
    <span className="studio-choice-aa studio-piece-dot" data-any={!colour || undefined} aria-hidden="true" style={{ background: colour }}>{!colour && "+"}</span>
    <span>{label}</span>
  </button>;
