// The website cards Online store and setup share (plan "Choose a website, the way a theme store does it", approved
// 23 December 2026): a tall picture of the real sample shop, its name and its colours. A press opens the website's own
// page (WebsitePage.tsx). The rules (which starters, their colours, the pictures) live in websiteChoice.ts.
import { useState } from "react";
import { StatusBadge } from "./riso/components";
import type { StarterChoice } from "./lookGallery";
import { coloursOf, starterTheme, thumbUrl } from "./websiteChoice";
import "./websites.css";

/** A starter's colour versions as named swatches; nothing when it has only one. */
export function Colours({ id, value, onPick, choice, label }: { id: string; value: string | null; onPick: (style: string) => void; choice?: StarterChoice; label: string }) {
  const colours = coloursOf(id, choice);
  if (colours.length < 2) return null;
  return (
    <div role="radiogroup" aria-label={label} className="rp-colour-chips">
      {colours.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={s.id === value} className="rp-colour-chip" onClick={() => onPick(s.id)}>
          <span aria-hidden className="rp-colour-dots">{s.swatches.map((c, i) => <i key={i} style={{ background: c }} />)}</span>{s.name}
        </button>
      ))}
    </div>
  );
}

/** The same colours as plain dots, each half paper and half accent, with its name for a screen reader and on hover. */
export function ColourDots({ id, value, onPick, choice, name, disabled }: { id: string; value: string | null; onPick: (style: string) => void; choice?: StarterChoice; name: string; disabled?: boolean }) {
  const colours = coloursOf(id, choice);
  if (colours.length < 2) return null;
  return (
    <div role="radiogroup" aria-label={`Colours of ${name}`} className="rp-site-dots">
      {colours.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={s.id === value} aria-label={s.name} title={s.name} disabled={disabled} onClick={() => onPick(s.id)}>
          <i aria-hidden style={{ background: `linear-gradient(90deg, ${s.swatches[0]} 50%, ${s.swatches[2] ?? s.swatches[1]} 50%)` }} />
        </button>
      ))}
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

/** One website to choose from. */
export function WebsiteCard({ id, style, onStyle, choice, isNew, onOpen }: {
  id: string; style: string | null; onStyle: (style: string) => void; choice?: StarterChoice; isNew?: boolean; onOpen: () => void;
}) {
  const name = starterTheme(id, null)?.name;
  if (!name) return null;
  return (
    <li className="rp-site-card" data-starter-card={id}>
      <button type="button" className="rp-site-pic" onClick={onOpen} aria-label={`Open ${name}`} data-open-website={id}>
        <WebsitePicture id={id} style={style} name={name} />
      </button>
      <div className="rp-site-meta">
        <h3>{name}{isNew && <> <StatusBadge tone="info" glyph={false}>New</StatusBadge></>}</h3>
        <ColourDots id={id} value={style} onPick={onStyle} choice={choice} name={name} />
      </div>
    </li>
  );
}
