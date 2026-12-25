// The helper's answers (redesigned 25 December 2026, Julian: "Make the responses in the AI Helper designed better"). One
// card for each answer: its top says the answer itself, large; what it rests on follows as quiet rows with the shop's own
// photos and figures; then one black button. Every card in the chat is built from these, in the tab, the pop-up and beside
// the page in Studio. Colours mean what they mean on every page (admin/CLAUDE.md): apricot needs you, mint money or done,
// sky stock and orders, lilac people and plans, alert can't be undone or went wrong. "white" is an answer in words, "plain"
// a quiet line about something already settled.
import type { ReactNode } from "react";
import { Check, ChevronRight, CornerUpLeft, TriangleAlert } from "lucide-react";
import type { HelperChange, HelperLine } from "../shopHelper";
import { Photo } from "../riso/board";
import { usePhotoFinder } from "../productPhotos";
import type { SparkBar } from "./reports";
import type { OrderShown, Row } from "./finish";
import { isLong, isNew, byProduct, madeRows, valueText } from "./changes";
import { answerParts, barsFor, comparedParts, headlineOf, lengthOf, partsOf, saidParts, sizeOf, splitFigure, stepParts } from "./tileRules";
import "./tiles.css";

export type Tone = "mint" | "apricot" | "sky" | "lilac" | "alert" | "plain" | "white";
export type { Row };

/** The top of a card. `figure`: the answer is a number, and the title says of what. */
export function Lead({ tone, kicker, title, figure, note, done, side, children }: { tone: Tone; kicker?: string; title: string; figure?: string; note?: string; done?: boolean; /** Beside the words: bars by month. */ side?: ReactNode; children?: ReactNode }) {
  return (
    <div className="hb-lead" data-tone={tone} data-figure={figure ? true : undefined} data-length={lengthOf(figure || title)}>
      {done && <span className="hb-tick" aria-hidden><Check size={24} strokeWidth={3} /></span>}
      <div>
        {(figure || kicker) && <p className="hb-kicker">{figure ? title : kicker}</p>}
        {figure ? <p className="hb-figure">{figure}</p> : <p className="hp-title">{done && !/^(Kept|Published|Brought)/.test(title) && <span className="rp-sr-only">Done: </span>}{title}</p>}
        {note && <p className="hb-note">{note}</p>}
        {children}
      </div>
      {side}
    </div>
  );
}

/** How it went over time, beside a figure. The bar the figure is about is dark. */
export function Spark({ bars }: { bars: SparkBar[] }) {
  const most = Math.max(...bars.map((b) => b.value));
  return (
    <div className="hb-spark" role="img" aria-label={bars.map((b) => b.says).join(", ")}>
      {bars.map((b, i) => <span key={i} data-on={b.on || undefined}><i style={{ height: `${Math.max(3, Math.round((b.value / most) * 100))}%` }} />{b.label}</span>)}
    </div>
  );
}

/** "100 → 112": what it was, small and struck out, then what it becomes. */
function Value({ value }: { value: string }) {
  const [from, to, ...more] = value.split(" → ");
  if (to === undefined || more.length) return <>{value}</>;
  return <Was from={from} to={to} />;
}
const Was = ({ from, to }: { from: ReactNode; to: ReactNode }) => <><s><span className="rp-sr-only">was </span>{from}</s> <span><span className="rp-sr-only">becomes </span>{to}</span></>;

/** Said in a box of its own under the rows, or as one quiet line. */
const SMALL: Record<string, "undo" | "gone"> = { "You can": "undo", Later: "undo", After: "gone" };
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** A line about something of its own opens it: the whole line is the button. */
type OnOpen = (place: string) => void;
const Item = ({ place, name, onOpen, size, children }: { place?: string; name: string; onOpen?: OnOpen; size?: string; children: ReactNode }) => (place && onOpen
  ? <div data-size={size} data-opens>{children}<dd className="hb-go"><button type="button" aria-label={`Open ${name}`} onClick={() => onOpen(place)}><ChevronRight size={18} aria-hidden /></button></dd></div>
  : <div data-size={size}>{children}</div>);

/** Labels and values, one under the other. The small print ("You can: Undo it") goes under them. */
export function Tiles({ rows, onOpen }: { rows: Row[]; onOpen?: OnOpen }) {
  const main = rows.filter(([label]) => !Object.hasOwn(SMALL, label) && label !== "Careful"), of = (is: (label: string) => boolean) => rows.filter(([label]) => is(label));
  return (
    <>
      {!!main.length && <dl className="hb-rows">{main.map(([label, value, place]) => <Item key={label} place={place} name={label} onOpen={onOpen} size={sizeOf(value)}><dt>{label}</dt><dd><Value value={value} /></dd></Item>)}</dl>}
      {of((l) => l === "Careful").map(([label, value]) => <p key={value} className="hb-box" data-careful><TriangleAlert size={18} aria-hidden /><span><b>{label}</b> {value}</span></p>)}
      {of((l) => SMALL[l] === "gone").map(([, value]) => <p key={value} className="hb-box"><TriangleAlert size={18} aria-hidden /><b>{`${value.replace(/\.$/, "")}.`}</b></p>)}
      {of((l) => SMALL[l] === "undo").map(([label, value]) => <p key={label} className="hb-small"><CornerUpLeft size={15} aria-hidden />{label === "You can" ? `You can ${lower(value)}` : `${label}: ${lower(value)}`}</p>)}
    </>
  );
}

/** Said on every card that spends or removes something for good. */
export const CantUndo = ({ children }: { children?: ReactNode }) => <p className="hb-box"><TriangleAlert size={18} aria-hidden /><b>This can’t be undone.{children}</b></p>;

/** One order: where it stands, how far along it is, and what is in it. */
export function OrderTop({ title, order, rows, onOpen }: { title: string; order: OrderShown; rows: Row[]; onOpen?: OnOpen }) {
  const photo = usePhotoFinder(), pics = order.items.map((i) => photo(i)), some = pics.some(Boolean);
  return (
    <>
      <Lead tone="sky" kicker={title} title={order.says}>
        {order.steps && <ol className="hb-track">{order.steps.map((s, i) => <li key={s} data-at={i < order.at ? "done" : i === order.at ? "now" : undefined}>{s}<span className="rp-sr-only">{i <= order.at ? ", done" : ", not yet"}</span></li>)}</ol>}
      </Lead>
      {!!order.items.length && <dl className="hb-rows hb-list">{order.items.map((item, i) => (
        <Item key={i} place={item.id ? `products/${item.id}` : undefined} name={item.title} onOpen={onOpen}><dt>{some && <Photo src={pics[i]} name={item.title} size={48} />}<span>{item.title}{item.detail && <small>{item.detail}</small>}</span></dt><dd>{item.price}</dd></Item>
      ))}</dl>}
      <Tiles rows={rows} onOpen={onOpen} />
    </>
  );
}

/** Names with their figures: products with their photos, people, places. `of`: what they add up to, drawn as one bar. */
export function List({ rows, tone = "sky", of, bare, onOpen }: { rows: Row[]; onOpen?: OnOpen; tone?: Tone; of?: string; /** No bars: these are not all of one kind. */ bare?: boolean }) {
  const photo = usePhotoFinder(), pics = rows.map(([title]) => photo({ title })), some = pics.some(Boolean), split = rows.map(([, v]) => splitFigure(v));
  const parts = of ? partsOf(of, rows) : null, bars = !parts && !bare && rows.length > 2 && barsFor(rows.map(([, v], i) => split[i]?.[0] ?? v));
  return (
    <>
      {parts && <div className="hb-share" aria-hidden>{parts.map((p, i) => p > 0 && <i key={i} data-part={i} style={{ flexGrow: p }} />)}{parts.reduce((a, b) => a + b, 0) < 99.5 && <i style={{ flexGrow: 100 - parts.reduce((a, b) => a + b, 0) }} />}</div>}
      <dl className="hb-rows hb-list" data-tone={tone}>
        {rows.map(([label, value, place], i) => (
          <Item key={label} place={place} name={label} onOpen={onOpen} size={split[i] ? "figure" : sizeOf(value)}>
            <dt>{some && <Photo src={pics[i]} name={label} size={48} />}{parts && <i className="hb-key" data-part={parts[i] ? i : undefined} aria-hidden />}<span>{label}{split[i]?.[1] && <small>{split[i]![1]}</small>}{bars && <i className="hb-bar" aria-hidden><i style={{ width: `${bars[i]}%` }} /></i>}</span></dt>
            <dd><Value value={split[i] ? split[i]![0] : value} /></dd>
          </Item>
        ))}
      </dl>
    </>
  );
}

/** Something only shown: what it comes to on top, and the rest under it. */
export function Shown({ tone, title, rows, onOpen }: { tone: Tone; title: string; rows: Row[]; onOpen?: OnOpen }) {
  const { rest, place, ...lead } = headlineOf(title, rows, tone === "lilac"), figures = rest.filter(([, v]) => splitFigure(v)).length;
  return <><Lead tone={tone} {...lead} side={place && onOpen ? <button type="button" className="hb-open" aria-label={`Open ${lead.title}`} onClick={() => onOpen(place)}><ChevronRight size={20} aria-hidden /></button> : undefined} />{!!rest.length && (figures > 1 && !rest.some(([l]) => Object.hasOwn(SMALL, l) || l === "Careful") ? <List rows={rest} tone={tone} of={lead.figure} bare={!!lead.figure} onOpen={onOpen} /> : <Tiles rows={rest} onOpen={onOpen} />)}</>;
}

const Line = ({ line }: { line: HelperLine }) => {
  const from = line.show?.from ?? valueText(line.field, line.from), to = line.show?.to ?? valueText(line.field, line.to);
  return isNew(line) ? <>{to}</> : <Was from={from} to={to} />;
};
const Lines = ({ lines }: { lines: HelperLine[] }) => <dl className="hb-lines">{lines.map((line) => <div key={`${line.variantId}-${line.field}`} data-long={isLong(line) || undefined}><dt>{line.label}</dt><dd><Line line={line} /></dd></div>)}</dl>;
/** The same, inside a row that is already there: a step of a bigger job. */
export function PlanRows({ change }: { change: Pick<HelperChange, "changes" | "make"> }) {
  if (change.make) return <dl className="hb-lines">{madeRows(change.make).map(([label, value]) => <div key={label} data-long={sizeOf(value) === "long" || undefined}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
  return <>{byProduct(change.changes).map(([product, lines]) => <div key={product} className="hb-flat"><strong>{product}</strong><Lines lines={lines} /></div>)}</>;
}

/** What a change would do: each product with its photo, what it is now and what it becomes. */
export function PlanTiles({ change }: { change: Pick<HelperChange, "changes" | "make"> }) {
  const photo = usePhotoFinder();
  if (change.make) return <Tiles rows={madeRows(change.make)} />;
  const groups = byProduct(change.changes), pic = (lines: HelperLine[], title: string) => (lines[0].productId ? photo({ id: lines[0].productId, title }) : ""), some = groups.some(([product, lines]) => pic(lines, product));
  return (
    <ul className="hb-rows hb-plan">
      {groups.map(([product, lines]) => {
        const one = lines.length === 1 && !isLong(lines[0]) ? lines[0] : null;
        return (
          <li key={product} data-one={one ? true : undefined}>
            <div className="hb-name">{some && <Photo src={pic(lines, product)} name={product} size={48} />}<span><strong>{product}</strong>{one && <small>{one.label}</small>}</span></div>
            {one ? <div className="hb-value"><Line line={one} /></div> : <Lines lines={lines} />}
          </li>
        );
      })}
    </ul>
  );
}

/** Numbered, each on a lilac square. */
export const Steps = ({ steps }: { steps: string[] }) => <ol className="hb-steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>;

/** An answer in words. The answer itself comes first and large; figures, steps and comparisons it gave get their own shape. */
export function Answer({ text }: { text: string }) {
  const compared = comparedParts(text), steps = compared ? null : stepParts(text), parts = compared || steps ? null : answerParts(text);
  const top = (words: string) => { const { title, rest } = saidParts(words); return <>{title && <Lead tone="white" title={title} />}{rest && <p className="hb-words">{rest}</p>}</>; };
  const after = (tail: string) => tail && <p className="hb-words">{tail}</p>;
  if (compared) return (
    <div className="hp-card" data-answer>
      {compared.lead && top(compared.lead)}
      <div className="hb-table"><table>
        <thead><tr>{compared.head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
        <tbody>{compared.rows.map((r, i) => <tr key={i} data-best={i === compared.best || undefined}>{r.map((c, k) => (k ? <td key={k}>{c}</td> : <th key={k} scope="row">{c}</th>))}</tr>)}</tbody>
      </table></div>
      {after(compared.tail)}
    </div>
  );
  if (steps) return <div className="hp-card" data-answer>{steps.lead && top(steps.lead)}<Steps steps={steps.steps} />{after(steps.tail)}</div>;
  if (!parts) return <div className="hp-card" data-answer>{top(text)}</div>;
  const { lead, rows, tail } = parts, first = splitFigure(rows[0][1]);
  // Figures of one kind are a list; different ones are about the first of them ("Sales: $1,284", then how many orders).
  const alike = rows.length > 2 && barsFor(rows.map(([, v]) => splitFigure(v)?.[0] ?? v));
  return (
    <div className="hp-card" data-answer>
      {first && !alike ? <Lead tone="mint" title={rows[0][0]} figure={first[0]} note={[first[1], lead].filter(Boolean).join(". ")} />
        : alike && /\b(best|top|most)\b/i.test(lead) ? <Lead tone="mint" kicker={lead} title={rows[0][0]} /> : lead ? <Lead tone="mint" title={lead} /> : null}
      <List rows={first && !alike ? rows.slice(1) : rows} tone="mint" />
      {after(tail)}
    </div>
  );
}

/** Something went wrong: what, and the way to try again when there is one. */
export const Oops = ({ children, again }: { children: ReactNode; again?: () => void }) => (
  <div className="hp-card" data-strip="alert"><div className="hb-lead" data-tone="alert"><div><p className="hp-title" role="alert">{children}</p></div></div>
    {again && <div className="hp-acts"><button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={again}>Try again</button></div>}</div>
);

/** Lines still to come. */
export const Bones = () => <div className="hb-bones" aria-hidden><i /><i /><i /></div>;
/** While it is working: a card with its lines still to come. It never says what it can't know. */
export const Waiting = () => (
  <div className="hp-card hb-wait"><div className="hb-lead" data-tone="lilac"><p role="status"><i aria-hidden />Working on it</p></div><Bones /></div>
);
