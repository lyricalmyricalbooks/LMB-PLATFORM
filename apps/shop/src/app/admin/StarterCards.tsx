// The website cards Online store and setup share (plan "Choose a website, the way a theme store does it", approved
// 23 December 2026): a tall picture of the real sample shop, its name and its colours. A press opens the website's own
// page (WebsitePage.tsx), or the working shop in the list itself (`tries`, StarterTry.tsx). The rules (which starters, their colours, the pictures) live in websiteChoice.ts.
import { useState, type PointerEvent } from "react";
import { StatusBadge } from "./riso/components";
import type { StarterChoice } from "./lookGallery";
import { coloursOf, starterTheme, thumbUrl } from "./websiteChoice";
import "./websites.css";

/** The colours shown at first: the starter's own, and every one once asked for or when a shared theme is on. */
export function useColours(id: string, value: string | null, choice?: StarterChoice) {
  const colours = coloursOf(id, choice);
  const [open, setOpen] = useState("");
  const all = open === id || !!colours.find((s) => s.id === value)?.shared;
  return { colours, shown: all ? colours : colours.filter((s) => !s.shared), left: all ? 0 : colours.filter((s) => s.shared).length, showAll: () => setOpen(id) };
}

/** A starter's colour versions as named swatches; nothing when it has only one. */
export function Colours({ id, value, onPick, choice, label }: { id: string; value: string | null; onPick: (style: string) => void; choice?: StarterChoice; label: string }) {
  const { colours, shown, left, showAll } = useColours(id, value, choice);
  if (colours.length < 2) return null;
  return (
    <div role="radiogroup" aria-label={label} className="rp-colour-chips">
      {shown.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={s.id === value} className="rp-colour-chip" onClick={() => onPick(s.id)}>
          <span aria-hidden className="rp-colour-dots">{s.swatches.map((c, i) => <i key={i} style={{ background: c }} />)}</span>{s.name}
        </button>
      ))}
      {left > 0 && <button type="button" className="rp-colour-chip" data-more-colours="" onClick={showAll}>{left} more</button>}
    </div>
  );
}

/** The same colours as plain dots, each half paper and half accent, with its name for a screen reader and on hover. */
export function ColourDots({ id, value, onPick, choice, name, disabled }: { id: string; value: string | null; onPick: (style: string) => void; choice?: StarterChoice; name: string; disabled?: boolean }) {
  const { colours, shown, left, showAll } = useColours(id, value, choice);
  if (colours.length < 2) return null;
  return (
    <div role="radiogroup" aria-label={`Colours of ${name}`} className="rp-site-dots" data-all={!left && shown.length > 6 ? "" : undefined}>
      {shown.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={s.id === value} aria-label={s.name} title={s.name} disabled={disabled} onClick={() => onPick(s.id)}>
          <i aria-hidden style={{ background: `linear-gradient(90deg, ${s.swatches[0]} 50%, ${s.swatches[2] ?? s.swatches[1]} 50%)` }} />
        </button>
      ))}
      {left > 0 && <button type="button" data-more-colours="" aria-label={`Show ${left} more colours of ${name}`} title="More colours" disabled={disabled} onClick={showAll}>+{left}</button>}
    </div>
  );
}

/** The website's home page in that colour: the computer's picture, or the phone's on a phone (its name if neither loads). */
export function WebsitePicture({ id, style, name, phone = true, eager }: { id: string; style: string | null; name: string; phone?: boolean; eager?: boolean }) {
  const [broken, setBroken] = useState("");
  const src = thumbUrl(id, style);
  if (broken === src) return <span className="rp-site-missing">{name}</span>;
  return (
    <picture>
      {phone && <source media="(max-width: 767px)" srcSet={thumbUrl(id, style, undefined, "phone")} />}
      <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setBroken(src)} />
    </picture>
  );
}

/** The colour version a card shows first: the one picked on it, else the starter's first offered one. */
export const firstColour = (id: string, choice?: StarterChoice) => coloursOf(id, choice)[0]?.id ?? null;

/** With a mouse, the picture follows the pointer down its page. The wheel always moves the page itself. */
const follow = (e: PointerEvent<HTMLElement>) => {
  if (e.pointerType !== "mouse") return;
  const box = e.currentTarget.getBoundingClientRect();
  if (box.height > 0) e.currentTarget.style.setProperty("--down", `${Math.round(Math.min(1, Math.max(0, ((e.clientY - box.top) / box.height) * 1.3 - 0.15)) * 100)}%`);
};

/** One website to choose from. `tries`: a press opens the working shop right here (StarterTry.tsx), not a page of its own. */
export function WebsiteCard({ id, style, onStyle, choice, isNew, tries, onOpen }: {
  id: string; style: string | null; onStyle: (style: string) => void; choice?: StarterChoice; isNew?: boolean; tries?: boolean; onOpen: () => void;
}) {
  const name = starterTheme(id, null)?.name;
  if (!name) return null;
  return (
    <li className="rp-site-card" data-starter-card={id}>
      <button type="button" className="rp-site-pic" onClick={onOpen} aria-label={`${tries ? "Try" : "Open"} ${name}`} data-open-website={id}
        {...(tries ? { "data-tries": "", onPointerMove: follow, onPointerLeave: (e: PointerEvent<HTMLElement>) => e.currentTarget.style.removeProperty("--down") } : {})}>
        <WebsitePicture id={id} style={style} name={name} />
        {tries && <span className="rp-site-try" aria-hidden="true">Try it</span>}
      </button>
      <div className="rp-site-meta">
        <h3>{name}{isNew && <> <StatusBadge tone="info" glyph={false}>New</StatusBadge></>}</h3>
        <ColourDots id={id} value={style} onPick={onStyle} choice={choice} name={name} />
      </div>
    </li>
  );
}
