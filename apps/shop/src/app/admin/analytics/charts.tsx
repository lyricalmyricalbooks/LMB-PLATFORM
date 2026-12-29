// Analytics' own drawings (26 December 2026): sales over time, when people buy, where orders go, what an order is made of,
// the way to a purchase. Every one is drawn from tokens in the deep colour of the tile it sits on (`--rp-chart`), names its
// values in words for a screen reader and shows them under the pointer. No chart here has two scales.
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { BoardTone } from "../riso/board";
import { BLOCK, DAY_NAMES, blockWords, hourWords, type BusyTimes, type Mix, type Place } from "./salesModel";
import "./charts.css";

const pctOf = (n: number) => `${Math.round(n * 1000) / 10}%`;

/** A round number at or just over the biggest value, and the lines on the way up to it. */
export function scaleFor(max: number, whole: boolean): { top: number; ticks: number[] } {
  if (max <= 0) return { top: 1, ticks: [0] };
  const rough = max / 3, size = 10 ** Math.floor(Math.log10(rough));
  let step = [1, 2, 2.5, 5, 10].map((n) => n * size).find((n) => n >= rough) || 10 * size;
  if (whole) step = Math.max(1, Math.ceil(step));
  const top = Math.ceil(max / step - 1e-9) * step;
  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => Math.round(i * step * 1000) / 1000) };
}

/** A smooth line through the points that never dips below or bulges over them (Fritsch and Carlson's method). */
export function smoothPath(xy: Array<[number, number]>): string {
  const n = xy.length;
  if (!n) return "";
  if (n < 3) return xy.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");
  const slope = xy.slice(1).map(([x, y], i) => (y - xy[i][1]) / (x - xy[i][0] || 1));
  const m = xy.map((_, i) => (i === 0 ? slope[0] : i === n - 1 ? slope[n - 2] : slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2));
  slope.forEach((s, i) => {
    if (s === 0) { m[i] = 0; m[i + 1] = 0; return; }
    const a = m[i] / s, b = m[i + 1] / s, h = Math.hypot(a, b);
    if (h > 3) { m[i] = (3 * a * s) / h; m[i + 1] = (3 * b * s) / h; }
  });
  const r = (v: number) => Math.round(v * 100) / 100;
  return xy.map(([x, y], i) => {
    if (!i) return `M${r(x)} ${r(y)}`;
    const [px, py] = xy[i - 1], d = (x - px) / 3;
    return `C${r(px + d)} ${r(py + m[i - 1] * d)} ${r(x - d)} ${r(y - m[i] * d)} ${r(x)} ${r(y)}`;
  }).join("");
}

export interface TrendPoint { key: string; label: string; /** The label under the chart, where it is shorter. */ short?: string; cur: number; prev: number; ahead?: boolean; open?: boolean }
export interface TrendPin { key: string; at: number; title: string; when: string; onOpen?: () => void }

/** One figure over time as a line with the days compared with behind it, dashed. */
export function TrendChart({ points, label, format, axis, whole, now, before, pins = [] }: {
  points: TrendPoint[]; label: string; format: (n: number) => string; axis: (n: number) => string;
  /** Counts of things: no half orders on the scale. */ whole: boolean;
  now: string; before: string | null; pins?: TrendPin[];
}) {
  const [on, setOn] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const fill = useId();
  const n = points.length;
  const { top, ticks } = scaleFor(Math.max(0, ...points.map((p) => Math.max(p.ahead ? 0 : p.cur, before ? p.prev : 0))), whole);
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 50), y = (v: number) => 100 - (v / top) * 100;
  const seen = points.filter((p) => !p.ahead);
  const line = smoothPath(seen.map((p, i) => [x(i), y(p.cur)]));
  const was = before ? smoothPath(points.map((p, i) => [x(i), y(p.prev)])) : "";
  // The week or month still filling up is drawn dotted, so a half week never reads as a fall.
  const last = seen[seen.length - 1], unfinished = !!last?.open && seen.length > 2;
  const solid = unfinished ? smoothPath(seen.slice(0, -1).map((p, i) => [x(i), y(p.cur)])) : line;
  const tail = unfinished ? `M${x(seen.length - 2)} ${y(seen[seen.length - 2].cur)}L${x(seen.length - 1)} ${y(last.cur)}` : "";
  const every = Math.max(1, Math.ceil(n / 6));
  const pick = (e: PointerEvent) => {
    const box = plot.current?.getBoundingClientRect(); if (!box || !box.width) return;
    setOn(Math.min(n - 1, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * (n - 1)))));
  };
  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) { e.preventDefault(); setOn((i) => Math.min(n - 1, Math.max(0, (i ?? (step > 0 ? -1 : n)) + step))); }
    if (e.key === "Escape") setOn(null);
  };
  const p = on === null ? null : points[on];
  const said = p ? `${p.label}: ${p.ahead ? "not yet" : format(p.cur)}${before ? `, ${format(p.prev)} ${before}` : ""}` : "";
  return (
    <figure className="an-trend">
      <div className="an-trend-area">
        <div className="an-trend-scale" aria-hidden="true">{ticks.map((t) => <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>{axis(t)}</span>)}</div>
        <div className="an-trend-plot" ref={plot} tabIndex={0} role="application" aria-roledescription="chart" aria-label={`${label}. Use the arrow keys to read each point.`}
          onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setOn(null)} onKeyDown={key} onBlur={() => setOn(null)}>
          {ticks.map((t) => <i key={t} className="an-trend-grid" data-base={t === 0 || undefined} style={{ bottom: `${(t / top) * 100}%` }} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id={fill} x1="0" x2="0" y1="0" y2="1"><stop offset="0" className="an-trend-fade" /><stop offset="1" className="an-trend-fade" data-end="" /></linearGradient></defs>
            {seen.length > 1 && <path className="an-trend-fill" fill={`url(#${fill})`} d={`${solid}${unfinished ? `L${x(seen.length - 1)} ${y(last.cur)}` : ""}L${x(seen.length - 1)} 100L0 100Z`} />}
            {was && <path className="an-trend-was" d={was} />}
            {n > 1 && <path className="an-trend-line" d={solid} />}
            {tail && <path className="an-trend-line" data-open="" d={tail} />}
          </svg>
          {seen.length > 0 && on === null && <b className="an-trend-dot" style={{ left: `${x(seen.length - 1)}%`, top: `${y(last.cur)}%` }} />}
          {pins.map((pin, i) => pin.at >= 0 && (
            <button key={pin.key} type="button" className="an-trend-pin" style={{ left: `${x(pin.at)}%` }} aria-label={`${pin.title}, ${pin.when}`} data-quiet={pins.some((o, j) => j !== i && Math.abs(x(o.at) - x(pin.at)) < 18) || undefined} data-edge={x(pin.at) < 15 ? "start" : x(pin.at) > 85 ? "end" : undefined} onClick={pin.onOpen}><span>{pin.title}</span></button>
          ))}
          {p && <>
            <i className="an-trend-cross" style={{ left: `${x(on!)}%` }} />
            {before && <b className="an-trend-dot" data-was="" style={{ left: `${x(on!)}%`, top: `${y(p.prev)}%` }} />}
            {!p.ahead && <b className="an-trend-dot" style={{ left: `${x(on!)}%`, top: `${y(p.cur)}%` }} />}
            <div className="an-tip" data-side={x(on!) > 60 ? "left" : "right"} style={{ left: `${x(on!)}%` }}>
              <span>{p.label}{p.open ? ", so far" : ""}</span>
              <strong>{p.ahead ? "Not yet" : format(p.cur)}</strong>
              {before && <small><i data-was="" />{format(p.prev)} {before}</small>}
            </div>
          </>}
        </div>
      </div>
      <div className="an-trend-axis" aria-hidden="true">{points.map((q, i) => (i % every === 0 && (n - 1 - i >= every * 0.6 || i === n - 1) ? <span key={q.key} data-first={i === 0 || undefined} data-last={i === n - 1 || undefined} style={{ left: `${x(i)}%` }}>{q.short ?? q.label}</span> : null))}</div>
      {before && <figcaption className="an-legend"><span><i />{now}</span><span><i data-was="" />{before[0].toUpperCase() + before.slice(1)}</span></figcaption>}
      <p className="rp-sr-only" aria-live="polite">{said}</p>
      <table className="rp-sr-only"><caption>{label}</caption><tbody>{points.filter((q) => !q.ahead).map((q) => <tr key={q.key}><th scope="row">{q.label}</th><td>{format(q.cur)}</td>{before && <td>{format(q.prev)} {before}</td>}</tr>)}</tbody></table>
    </figure>
  );
}

/** Up and down from a middle line: what each cause added or took away. */
export function CauseBars({ rows }: { rows: Array<{ key: string; name: string; detail: string; amount: number; text: string }> }) {
  const max = Math.max(...rows.map((r) => Math.abs(r.amount)), 0) || 1;
  return (
    <ul className="an-causes">
      {rows.map((r) => (
        <li key={r.key} data-way={r.amount > 0 ? "up" : r.amount < 0 ? "down" : undefined}>
          <span className="an-causes-name"><strong>{r.name}</strong><small>{r.detail}</small></span>
          <span className="an-causes-bar" aria-hidden="true"><i style={{ width: `${Math.max(1, (Math.abs(r.amount) / max) * 50)}%` }} /></span>
          <b>{r.text}</b>
        </li>
      ))}
    </ul>
  );
}

/** From what the goods came to, down or up through each step, to what was kept: every bar starts where the last ended. */
export function StepBars({ steps, total }: { steps: Array<{ key: string; name: string; amount: number; text: string }>; total: { name: string; amount: number; text: string } }) {
  let run = 0;
  const rows = steps.map((s) => { const from = run; run += s.amount; return { ...s, lo: Math.min(from, run), hi: Math.max(from, run) }; });
  const max = Math.max(...rows.map((r) => r.hi), total.amount, 1);
  return (
    <ul className="an-steps">
      {rows.map((r, i) => (
        <li key={r.key} data-way={i === 0 ? undefined : r.amount < 0 ? "down" : "up"}><span>{r.name}</span><i aria-hidden="true"><b style={{ left: pctOf(Math.max(0, r.lo) / max), width: `max(3px, ${pctOf((r.hi - Math.max(0, r.lo)) / max)})` }} /></i><strong>{r.text}</strong></li>
      ))}
      <li data-total=""><span>{total.name}</span><i aria-hidden="true"><b style={{ left: 0, width: pctOf(Math.max(0, total.amount) / max) }} /></i><strong>{total.text}</strong></li>
    </ul>
  );
}

const SHORT = DAY_NAMES.map((d) => d.slice(0, 3));
const mixed = (share: number) => ({ "--heat": `${Math.round(share * 100)}%` }) as CSSProperties;
/** A week as squares, three hours each: the darker, the more orders. */
export function WeekGrid({ busy, label }: { busy: BusyTimes; label: string }) {
  return (
    <table className="an-week" aria-label={label}>
      <thead><tr><td />{busy.grid[0].map((_, b) => <th key={b} scope="col"><span className="rp-sr-only">{blockWords(b)}</span><span aria-hidden="true">{b % 2 ? "" : hourWords(b * BLOCK).replace("midnight", "12 am").replace("noon", "12 pm")}</span></th>)}</tr></thead>
      <tbody>{busy.grid.map((row, d) => (
        <tr key={SHORT[d]}><th scope="row">{SHORT[d]}</th>{row.map((n, b) => {
          const best = busy.best?.day === d && busy.best.block === b && busy.total >= 12;
          return <td key={b}><span className="an-week-cell" tabIndex={-1} data-best={best || undefined} data-none={!n || undefined} data-side={b > 5 ? "left" : b < 2 ? "right" : undefined} style={mixed(busy.max ? 0.12 + 0.88 * (n / busy.max) : 0)} data-tip={`${DAY_NAMES[d]}, ${blockWords(b)}: ${n || "no"} ${n === 1 ? "order" : "orders"}`}><span className="rp-sr-only">{n}</span></span></td>;
        })}</tr>
      ))}</tbody>
    </table>
  );
}

// Every province or state as one square, near where it is on a real map: [column, row].
const CA_MAP: Record<string, [number, number]> = { YT: [0, 0], NT: [1, 0], NU: [2, 0], NL: [7, 0], BC: [0, 1], AB: [1, 1], SK: [2, 1], MB: [3, 1], ON: [4, 1], QC: [5, 1], NB: [6, 1], PE: [7, 1], NS: [7, 2] };
const US_ROWS = ["AK . . . . . . . . . ME", ". . . . . . . . . VT NH", "WA ID MT ND MN IL WI MI NY RI MA", "OR NV WY SD IA IN OH PA NJ CT .", "CA UT CO NE MO KY WV VA MD DE .", ". AZ NM KS AR TN NC SC DC . .", ". . . OK LA MS AL GA . . .", "HI . . TX . . . . FL . PR"];
const US_MAP: Record<string, [number, number]> = Object.fromEntries(US_ROWS.flatMap((row, r) => row.split(" ").map((c, i) => [c, [i, r] as [number, number]] as const).filter(([c]) => c !== ".")));
export const SQUARES: Record<string, Record<string, [number, number]>> = { CA: CA_MAP, US: US_MAP };
/** The shop's own country as squares, the darker the more orders. */
export function PlaceMap({ country, places, names, text }: { country: string; places: Place[]; names: Array<[string, string]>; text: (p: Place) => string }) {
  const map = SQUARES[country];
  if (!map) return null;
  const by = new Map(places.map((p) => [p.code, p])), max = Math.max(1, ...places.map((p) => p.orders));
  const wide = Math.max(...Object.values(map).map(([c]) => c)) + 1;
  return (
    <ul className="an-map" data-country={country} style={{ "--cols": wide } as CSSProperties} aria-label="Orders by place">
      {names.filter(([code]) => map[code]).map(([code, name]) => {
        const p = by.get(code), [c, r] = map[code];
        return <li key={code} style={{ gridColumn: c + 1, gridRow: r + 1, ...mixed(p ? 0.2 + 0.8 * (p.orders / max) : 0) }} data-none={!p || undefined} data-deep={(p && p.orders / max > 0.85) || undefined} data-side={c >= wide * 0.7 ? "left" : c < wide * 0.3 ? "right" : undefined}
          data-tip={p ? `${name}: ${text(p)}` : `${name}: no orders`}><span aria-hidden="true">{code}</span><span className="rp-sr-only">{p ? `${name}: ${text(p)}` : `${name}: no orders`}</span></li>;
      })}
    </ul>
  );
}

/** Two parts of a whole in every bar, with their names above. */
export function MixBars({ rows, names, label }: { rows: Mix[]; names: [string, string]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.fresh + r.back));
  return (
    <figure className="an-mix">
      <figcaption className="an-legend"><span><i data-square="" />{names[0]}</span><span><i data-square="" data-light="" />{names[1]}</span></figcaption>
      <ul aria-label={label} data-many={rows.length > 20 || undefined}>
        {rows.map((r, i) => {
          const tip = `${r.label}: ${r.fresh} ${names[0].toLowerCase()}, ${r.back} ${names[1].toLowerCase()}`;
          return <li key={r.key} data-tip={tip} data-side={i > rows.length * 0.7 ? "left" : i < rows.length * 0.3 ? "right" : undefined}><span className="rp-sr-only">{tip}</span><span className="an-mix-bar" aria-hidden="true">{r.back > 0 && <i data-light="" style={{ height: pctOf(r.back / max) }} />}{r.fresh > 0 && <i style={{ height: pctOf(r.fresh / max) }} />}</span></li>;
        })}
      </ul>
      <p className="an-ends" aria-hidden="true"><span>{rows[0]?.label}</span><span>{rows[rows.length - 1]?.label}</span></p>
    </figure>
  );
}

/** The way to a purchase as one shape that gets thinner: its height at each step is how many people got that far. */
export function PathShape({ steps }: { steps: Array<{ key: string; label: string; count: number; text: string; of: string | null; lost: string | null }> }) {
  const top = Math.max(1, ...steps.map((s) => s.count)), n = steps.length, w = 100 / n;
  const half = (c: number) => Math.max(1.2, (c / top) * 48);
  const upper = steps.map((s, i) => { const h = 50 - half(s.count), x0 = i * w, flat = x0 + w * 0.62, next = steps[i + 1]; const h2 = next ? 50 - half(next.count) : h; const x1 = x0 + w; return `L${x0} ${h}L${flat} ${h}C${(flat + x1) / 2} ${h} ${(flat + x1) / 2} ${h2} ${x1} ${h2}`; }).join("");
  const lower = [...steps].map((s, i) => { const h = 50 + half(s.count), x0 = i * w, flat = x0 + w * 0.62, next = steps[i + 1]; const h2 = next ? 50 + half(next.count) : h; const x1 = x0 + w; return `L${x1} ${h2}C${(flat + x1) / 2} ${h2} ${(flat + x1) / 2} ${h} ${flat} ${h}L${x0} ${h}`; }).reverse().join("");
  return (
    <div className="an-path" style={{ "--steps": n } as CSSProperties}>
      <svg className="an-path-shape" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 50${upper}${lower}Z`} /></svg>
      <ol>{steps.map((s) => (
        <li key={s.key}><span>{s.label}</span><strong>{s.text}</strong>
          <i aria-hidden="true"><b style={{ width: pctOf(Math.max(0.01, s.count / top)) }} /></i>
          <small>{s.of ?? "Everyone who looked"}</small>{s.lost && <em>{s.lost}</em>}</li>
      ))}</ol>
    </div>
  );
}

/** A tiny line for a row: only its shape. */
export function Spark({ values, tone }: { values: number[]; tone?: BoardTone }) {
  const max = Math.max(...values, 0) || 1;
  if (values.length < 2) return <span className="an-spark" />;
  const xy = values.map((v, i): [number, number] => [(i / (values.length - 1)) * 100, 30 - (v / max) * 26]);
  const d = smoothPath(xy);
  return <svg className="an-spark" data-chart={tone} viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><path data-fill="" d={`${d}L100 32L0 32Z`} /><path d={d} /></svg>;
}

/** Months down the side, how many of them were back after one, two, three and six months. */
export function BackGrid({ rows }: { rows: Array<{ key: string; name: string; size: number; cells: Array<number | null> }> }) {
  const heads: Array<[ReactNode, string]> = [["1 month", "1"], ["2 months", "2"], ["3 months", "3"], ["6 months", "6"]];
  const max = Math.max(1, ...rows.flatMap((r) => r.cells.map((c) => c || 0)));
  return (
    <table className="an-back">
      <thead><tr><th scope="col">First bought in</th><th scope="col">People</th>{heads.map(([h, k]) => <th key={k} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.key}><th scope="row">{r.name}</th><td>{r.size}</td>{r.cells.map((c, i) => (
        <td key={i}>{c === null ? <span className="an-back-cell" data-none=""><span className="rp-sr-only">Not yet</span></span>
          : <span className="an-back-cell" data-zero={!c || undefined} data-deep={c / max > 0.85 || undefined} style={mixed(c ? 0.2 + 0.8 * (c / max) : 0)}>{Math.round(c)}%</span>}</td>
      ))}</tr>)}</tbody>
    </table>
  );
}
