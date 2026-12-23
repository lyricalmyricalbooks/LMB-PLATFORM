// The helper's answers as a small bento (23 December 2026, Julian: "respond in the colophon bento look"): one coloured
// tile that says what it is, white tiles for what it holds, the buttons under them. Every card in the chat is built from
// these, in the tab, the pop-up and beside the page in Studio. Colours mean what they mean on every page
// (admin/CLAUDE.md): apricot needs you, mint money or done, sky stock, lilac people and plans.
import type { ReactNode } from "react";
import { Check, CornerUpLeft, TriangleAlert } from "lucide-react";
import type { HelperChange, HelperLine } from "../shopHelper";
import { isLong, isNew, byProduct, madeRows, valueText } from "./changes";
import { answerParts, artFor, barsFor, leadRow, sizeOf } from "./tileRules";
import { TileArt } from "../riso/tileArt";
import "./tiles.css";

export type Tone = "mint" | "apricot" | "sky" | "lilac" | "alert" | "plain";
export type Row = [string, string];

/** The coloured tile on top: what this is, and its one big figure when it has one. */
export function Lead({ tone, title, figure, note, done, children }: { tone: Tone; title: string; figure?: string; note?: string; done?: boolean; children?: ReactNode }) {
  const art = tone !== "plain" && artFor(title);
  return (
    <div className="hb-lead" data-tone={tone} data-figure={figure ? true : undefined}>
      {done && <span className="hb-tick" aria-hidden><Check size={16} strokeWidth={2.6} /></span>}
      <div>
        <p className="hp-title">{title}</p>
        {figure && <p className="hb-figure">{figure}</p>}
        {note && <p className="hb-note">{note}</p>}
        {children}
      </div>
      {art && <TileArt name={art} />}
    </div>
  );
}

/** "100 → 112": what it was, small and struck out, then what it becomes. */
function Value({ value }: { value: string }) {
  const [from, to, ...more] = value.split(" → ");
  if (to === undefined || more.length) return <>{value}</>;
  return <><s><span className="rp-sr-only">was </span>{from}</s> <span><span className="rp-sr-only">becomes </span>{to}</span></>;
}

const SMALL: Record<string, typeof Check> = { "You can": CornerUpLeft, After: TriangleAlert, Later: CornerUpLeft };
/** Labels and values, each in its own tile, sized by how much it says. The small print ("You can: Undo it") goes under them. */
export function Tiles({ rows }: { rows: Row[] }) {
  const tiles = rows.filter(([label]) => !Object.hasOwn(SMALL, label)), small = rows.filter(([label]) => Object.hasOwn(SMALL, label));
  return (
    <>
      {!!tiles.length && <dl className="hb-tiles">{tiles.map(([label, value]) => <div key={label} data-size={sizeOf(value)} data-careful={label === "Careful" || undefined}><dt>{label}</dt><dd><Value value={value} /></dd></div>)}</dl>}
      {small.map(([label, value]) => { const Icon = SMALL[label]; return <p key={label} className="hb-small"><Icon size={14} aria-hidden />{label === "You can" ? `You can ${value.charAt(0).toLowerCase()}${value.slice(1)}` : `${label}: ${value.charAt(0).toLowerCase()}${value.slice(1)}`}</p>; })}
    </>
  );
}

/** The same rows against each other: a bar for each, as on Sales and Customers. */
export function Bars({ title, rows, tone = "sky" }: { title?: string; rows: Row[]; tone?: Tone }) {
  const share = barsFor(rows.map(([, value]) => value));
  return (
    <div className="hb-tile hb-bars" data-tone={tone}>
      {title && <h4>{title}</h4>}
      <dl>{rows.map(([label, value], i) => <div key={label}><dt>{label}</dt><dd>{value}</dd>{share && <i aria-hidden style={{ width: `${share[i]}%` }} />}</div>)}</dl>
    </div>
  );
}

/** Something only shown: its main figure in the coloured tile, and the rest under it. */
export function Shown({ tone, title, rows }: { tone: Tone; title: string; rows: Row[] }) {
  // People: the name is the news, and the others are a list under it.
  if (tone === "lilac" && rows.length > 3 && rows.every(([, v]) => /\d/.test(v))) {
    const [first, ...others] = rows;
    return <><Lead tone={tone} title={title} figure={first[0]} note={first[1]} /><div className="hb-tile"><dl className="hb-lines hb-people">{others.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div></>;
  }
  const lead = leadRow(rows), rest = lead ? rows.filter((r) => r !== lead) : rows, bars = rest.length > 3 && barsFor(rest.map(([, v]) => v));
  return <><Lead tone={tone} title={title} {...(lead ? { figure: lead[1], note: lead[0] } : {})} />{bars ? <Bars rows={rest} tone={tone} /> : <Tiles rows={rest} />}</>;
}

const Line = ({ line }: { line: HelperLine }) => {
  const from = line.show?.from ?? valueText(line.field, line.from), to = line.show?.to ?? valueText(line.field, line.to);
  return isNew(line) ? <>{to}</> : <><s><span className="rp-sr-only">was </span>{from}</s> <span><span className="rp-sr-only">becomes </span>{to}</span></>;
};
const Lines = ({ lines }: { lines: HelperLine[] }) => <dl className="hb-lines">{lines.map((line) => <div key={`${line.variantId}-${line.field}`} data-long={isLong(line) || undefined}><dt>{line.label}</dt><dd><Line line={line} /></dd></div>)}</dl>;
/** The same, inside a tile that is already there: a step of a bigger job. */
export function PlanRows({ change }: { change: Pick<HelperChange, "changes" | "make"> }) {
  if (change.make) return <dl className="hb-lines">{madeRows(change.make).map(([label, value]) => <div key={label} data-long={sizeOf(value) === "long" || undefined}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
  return <>{byProduct(change.changes).map(([product, lines]) => <div key={product} className="hb-flat"><strong>{product}</strong><Lines lines={lines} /></div>)}</>;
}

/** What a change would do: a tile for each value, or for each product when there are several. */
export function PlanTiles({ change }: { change: Pick<HelperChange, "changes" | "make"> }) {
  if (change.make) return <Tiles rows={madeRows(change.make)} />;
  const groups = byProduct(change.changes);
  const size = (line: HelperLine) => (isLong(line) ? "long" : sizeOf(String(line.show?.to ?? valueText(line.field, line.to))));
  return (
    <ul className="hb-tiles">
      {groups.flatMap(([product, lines]) => (groups.length === 1 || lines.length === 1
        ? lines.map((line) => <li key={`${product}-${line.variantId}-${line.field}`} data-size={size(line)}><strong>{product}</strong><span className="hb-label">{line.label}</span><div className="hb-value"><Line line={line} /></div></li>)
        : [<li key={product} data-size={lines.some(isLong) ? "long" : "wide"}><strong>{product}</strong><Lines lines={lines} /></li>]))}
    </ul>
  );
}

/** An answer in words. Figures it gave line by line ("Blue mug: 12 sold") become tiles. */
export function Answer({ text }: { text: string }) {
  const parts = answerParts(text);
  if (!parts) return <p className="hp-bubble">{text}</p>;
  const { lead, rows, tail } = parts, bars = rows.length > 3 && barsFor(rows.map(([, v]) => v));
  return (
    <div className="hp-card" data-answer>
      {lead && <Lead tone="mint" title={lead} />}
      {bars ? <Bars rows={rows} tone="mint" /> : <Tiles rows={rows} />}
      {tail && <p className="hp-bubble">{tail}</p>}
    </div>
  );
}
