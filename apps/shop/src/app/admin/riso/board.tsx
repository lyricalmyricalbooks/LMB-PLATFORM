/**
 * The richer page top and list (Julian picked "Build the full restyle", 23 December 2026): one wide coloured tile that
 * says the page's most useful thing, two small ones beside it, then one white card holding the filters, the search and
 * the rows. Colour means the same on every page: apricot needs you, mint is money or working, sky is stock, lilac is
 * people. Everything here is drawn from tokens, so night mode follows.
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { sellsBooks } from "../../../shared/shopSells";
import { useShopSells } from "../shopWords";
import { TileArt, type TileArtName } from "./tileArt";
import "./board.css";

export type BoardTone = "mint" | "apricot" | "sky" | "lilac";

/** True when a name has a word too long for a tile's biggest letters: `data-long` makes them smaller. */
export const longWord = (text: string) => text.split(/[\s-]+/).some((word) => word.length > 12) || undefined;

/** The row of tiles: the first is twice as wide as the others. On a phone they stack, the lead tile first. */
export function Board({ children, label, stack, wide }: { children: ReactNode; label: string; /** The two small tiles sit one above the other. */ stack?: boolean;
  /** Two tiles, the first twice as wide: for a narrower page such as Settings. */ wide?: boolean }) {
  return <section className="rp-board" data-stack={stack || undefined} data-wide={wide || undefined} aria-label={label}>{children}</section>;
}

export function BoardTile({ title, aside, tone, chart, art, media, className, phone, children }: {
  title: ReactNode; aside?: ReactNode; tone?: BoardTone;
  /** A white tile's chart colour: people lilac, stock sky, money mint (the default). */
  chart?: BoardTone;
  /** A drawing in the space the words leave: for a tile that is only a figure and a line. */
  art?: TileArtName;
  /** Photos that fill the right side of the wide tile. */
  media?: ReactNode; className?: string;
  /** Keeps a small tile on a phone, where only the wide one shows otherwise. */
  phone?: boolean; children?: ReactNode;
}) {
  return (
    <div className={`rp-btile${className ? ` ${className}` : ""}`} data-tone={tone} data-chart={tone ? undefined : chart} data-media={media ? "" : undefined} data-phone={phone || undefined} data-art={art}>
      <div className="rp-btile-body">
        <div className="rp-btile-top"><h2>{title}</h2>{aside ? <span className="rp-btile-aside">{aside}</span> : null}</div>
        {children}
        {art ? <TileArt name={art} /> : null}
      </div>
      {media ? <div className="rp-btile-media">{media}</div> : null}
    </div>
  );
}

/** A product's photo, square (or a book's own shape in a bookshop). Without one: its first letter on a soft tile. */
export function Photo({ src, name = "", size, className }: { src?: string; name?: string; size?: number; className?: string }) {
  const [broken, setBroken] = useState("");
  const tall = sellsBooks(useShopSells());
  const style = size ? ({ ["--rp-photo" as string]: `${size}px` } as CSSProperties) : undefined;
  const shown = src && broken !== src;
  return (
    <span className={`rp-photo${className ? ` ${className}` : ""}`} data-tall={tall || undefined} style={style} aria-hidden="true">
      {shown ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(src)} /> : <span>{name.trim().charAt(0).toUpperCase()}</span>}
    </span>
  );
}

/** What a row is about: a small icon on its colour. White when the row already sits on a coloured card. */
export function RowPic({ icon: Icon, tone }: { icon: LucideIcon; tone?: BoardTone }) {
  return <span className="rp-rowpic" data-tone={tone} aria-hidden="true"><Icon size={19} strokeWidth={1.8} /></span>;
}

/** A name with its picture in front, for a table's first column: a product photo, a person's initials or a RowPic. */
export function PicName({ pic, children }: { pic: ReactNode; children: ReactNode }) {
  return <span className="rp-picname">{pic}<span>{children}</span></span>;
}

/** Up to three photos overlapping: what is in an order. */
export function PhotoStack({ items, size = 48 }: { items: Array<{ src?: string; name?: string }>; size?: number }) {
  return <span className="rp-photostack" aria-hidden="true">{items.slice(0, 3).map((p, i) => <Photo key={i} {...p} size={size} />)}</span>;
}

const TONES: BoardTone[] = ["lilac", "mint", "apricot", "sky"];
/** A person's initials on a round tile; the same person keeps the same colour on every page. */
export function Initials({ name, plain, size }: { name: string; plain?: boolean; size?: number }) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = `${words[0]?.[0] || ""}${words.length > 1 ? words[words.length - 1][0] : ""}`.toUpperCase();
  const sum = [...name].reduce((n, c) => n + c.charCodeAt(0), 0);
  return <span className="rp-initials" data-tone={plain ? "plain" : TONES[sum % TONES.length]} aria-hidden="true"
    style={size ? ({ ["--rp-initials" as string]: `${size}px` } as CSSProperties) : undefined}>{letters || "?"}</span>;
}

export type Bar = {
  key: string; value: number;
  /** What the pointer shows ("Dec 14 to 20: CA$812"). Also the words a screen reader hears. */
  tip: string;
  /** Under the bar. */
  axis?: string;
  /** Over the bar; leave it out when the pointer's words are enough. */
  label?: string;
  strong?: boolean;
};
/** Upright bars for a few days or weeks. One series, one colour, the picked one darker; the value shows on hover. */
export function Bars({ bars, label, tone = "soft", ends }: { bars: Bar[]; label: string; tone?: "soft" | "ink";
  /** The axis names only its two ends ("Sep 28" … "This week"). */
  ends?: boolean }) {
  const max = Math.max(...bars.map((b) => b.value), 0) || 1;
  const axis = bars.some((b) => b.axis);
  // Words over a bar ("Best week, CA$812") are wider than it: in the first or last third they line up with its edge.
  const near = (b: Bar, i: number) => ((b.label?.length || 0) < 5 ? undefined : i < bars.length / 3 ? "start" : i >= (bars.length * 2) / 3 ? "end" : undefined);
  return (
    <ul className="rp-bars" aria-label={label} data-tone={tone} data-ends={ends || undefined} data-many={bars.length > 16 || undefined}>
      {bars.map((b, i) => (
        <li key={b.key} data-near={near(b, i)} data-strong={b.strong || undefined} data-tip={b.tip}>
          <span className="rp-sr-only">{b.tip}</span>
          <span className="rp-bars-plot" aria-hidden="true">
            <i style={{ height: b.value > 0 ? `${Math.max(3, (b.value / max) * 100)}%` : "2px" }}>{b.label ? <b>{b.label}</b> : null}</i>
          </span>
          {axis ? <span className="rp-bars-axis" aria-hidden="true">{b.axis || "\u00a0"}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** A tile's big amount. It gets smaller as it gets longer, so CA$12,525.80 stays on one line in a narrow tile. */
export const BigFigure = ({ text }: { text: string }) => <p className="rp-btile-big" data-size="figure" style={{ "--chars": text.length } as CSSProperties}>{text}</p>;

/** Ranked bars that lie down: a name, its amount and a bar in proportion to the biggest. */
export function RankBars({ rows, label }: { rows: Array<{ key: string; name: string; value: number; text: string; tone?: BoardTone }>; label: string }) {
  const max = Math.max(...rows.map((r) => r.value), 0) || 1;
  return (
    <ul className="rp-rankbars" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key}><span className="rp-rankbars-name">{r.name}</span><span className="rp-rankbars-text">{r.text}</span>
          <i aria-hidden="true" data-tone={r.tone || "mint"} style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} /></li>
      ))}
    </ul>
  );
}

/** A short list inside a tile: a photo, a name and one line. */
export function TileList({ children, label }: { children: ReactNode; label: string }) {
  return <ul className="rp-tilelist" aria-label={label}>{children}</ul>;
}
export function TileRow({ media, name, note, warn, onOpen }: { media: ReactNode; name: string; note?: ReactNode; warn?: boolean; onOpen?: () => void }) {
  const words = <><span className="rp-tilelist-name">{name}</span>{note ? <span className="rp-tilelist-note" data-warn={warn || undefined}>{note}</span> : null}</>;
  return <li>{onOpen
    ? <button type="button" onClick={onOpen}>{media}<span className="rp-tilelist-words">{words}</span></button>
    : <div>{media}<span className="rp-tilelist-words">{words}</span></div>}</li>;
}

/** The white card a page's rows sit in, its filters and search along the top. */
export function ListCard({ head, children, label }: { head?: ReactNode; children: ReactNode; label?: string }) {
  return <section className="rp-listcard" aria-label={label}>{head ? <div className="rp-listcard-head" role="search" aria-label="Search and filter">{head}</div> : null}{children}</section>;
}

export type FilterTab<T extends string> = { id: T; label: string; count?: ReactNode;
  /** Only on a phone, where the row swipes; on a laptop it sits in the menu beside it. */
  narrow?: boolean };
/** The filters along the top of a list, each with its count: the only place the page shows that count. */
export function FilterTabs<T extends string>({ label, tabs, value, onChange }: { label: string; tabs: Array<FilterTab<T>>; value: T | ""; onChange: (id: T) => void }) {
  return (
    <div className="rp-ftabs" role="group" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.id} type="button" className="rp-ftab" data-narrow={t.narrow || undefined} aria-pressed={value === t.id} onClick={() => onChange(t.id)}>
          <span className="rp-ftab-label">{t.label}</span>{t.count !== undefined ? <span className="rp-ftab-count">{t.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** How far along something is, in steps, with the words under it. `warn`: the current step needs the owner. */
export function StepTrack({ step, of = 4, text, warn, strong }: { step: number; of?: number; text: ReactNode; warn?: boolean; strong?: boolean }) {
  return (
    <span className="rp-steps">
      <span className="rp-steps-bar" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} data-on={i < step ? (warn && i === step - 1 ? "warn" : "") : undefined} />)}</span>
      <span className="rp-steps-text" data-strong={strong || undefined}>{text}</span>
    </span>
  );
}

export type Part = { key: string; value: number; name: string; look: "ink" | "accent" | "soft" };
/** One bar cut into parts of a whole. Always beside words that name each part. */
export function PartBar({ parts, tall }: { parts: Part[]; tall?: boolean }) {
  const shown = parts.filter((p) => p.value > 0);
  if (!shown.length) return <span className="rp-partbar" data-tall={tall || undefined} aria-hidden="true" />;
  return (
    <span className="rp-partbar" data-tall={tall || undefined} aria-hidden="true">
      {shown.map((p) => <i key={p.key} data-look={p.look} style={{ flexGrow: p.value }} title={`${p.name}: ${p.value.toLocaleString()}`} />)}
    </span>
  );
}

/** Used or left out of a whole: a thin round meter. */
export function Meter({ value, of, label }: { value: number; of: number; label: string }) {
  const pct = of > 0 ? Math.min(100, Math.max(0, (value / of) * 100)) : 0;
  return <span className="rp-meter" role="img" aria-label={label}><i style={{ width: `${pct}%` }} /></span>;
}

/** One share of a whole as a ring, its percentage in the middle and both parts named under it. */
export function Donut({ share, part, rest }: { share: number; part: string; rest: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, share)) * 100);
  const round = 2 * Math.PI * 40;
  return (
    <div className="rp-donut">
      <div className="rp-donut-ring">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="40" /><circle cx="50" cy="50" r="40" data-part="" strokeDasharray={`${(pct / 100) * round} ${round}`} transform="rotate(-90 50 50)" /></svg>
        <strong>{pct}%</strong>
      </div>
      <p><span data-part="">{part}</span><span>{rest}</span></p>
    </div>
  );
}

/** Several people overlapping: who a tile is about. */
export function InitialsStack({ names, size = 46 }: { names: string[]; size?: number }) {
  return <span className="rp-initialstack" aria-hidden="true">{names.slice(0, 3).map((n, i) => <Initials key={i} name={n} plain size={size} />)}</span>;
}

/** One value in proportion to the biggest on the list, for a table's column. */
export function RowBar({ value, max, tone = "lilac" }: { value: number; max: number; tone?: BoardTone }) {
  return <span className="rp-rowbar" aria-hidden="true">{value > 0 ? <i data-tone={tone} style={{ width: `${Math.max(3, (value / (max || 1)) * 100)}%` }} /> : null}</span>;
}
