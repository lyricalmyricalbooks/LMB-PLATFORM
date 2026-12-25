// What the link page did in the last four weeks (LinkPageEditor.tsx): four figures on the page, and the whole of it,
// by what was tapped and by where people came from, one press away. Numbers: linkPageResults.ts.
import { useState } from "react";
import { LINK_PLACES, type LinkPage } from "../../shared/linkPage";
import { KINDS } from "./linkPageKinds";
import type { LinkLine, LinkResults } from "./linkPageResults";
import { MONEY_SIGN } from "./moneySign";
import { Bars, Meter } from "./riso/board";
import { Drawer, SecondaryButton } from "./riso/components";
import { Facts, StoryPart } from "./riso/story";

const n = (value: number) => value.toLocaleString();
const money = (value: number) => `${MONEY_SIGN}${Math.round(value).toLocaleString()}`;
const words = (value: number, one: string, many: string) => `${n(value)} ${value === 1 ? one : many}`;

/** "12 orders, 3 bookings or tickets" */
const salesWords = (r: LinkResults) => [r.orders ? words(r.orders, "order", "orders") : "", r.booked ? words(r.booked, "booking or ticket", "bookings or tickets") : ""].filter(Boolean).join(", ") || "nothing yet";

export function LinkPageNumbers({ results, page, nameOf, ordersRead }: { results: LinkResults; page: LinkPage; nameOf: (id: string) => string; ordersRead: boolean }) {
  const [open, setOpen] = useState(false);
  if (!results.visits && !results.taps && !results.sales) return <p className="lp-hint lp-quiet">Once people open your page, you'll see visits, taps and sales here.</p>;
  const lines = (list: LinkLine[], name: (id: string) => string, one: string, many: string) => {
    const most = Math.max(...list.map((l) => l.count), 1);
    return (
      <ul className="lp-lines">
        {list.map((l) => (
          <li key={l.id}>
            <span><strong>{name(l.id)}</strong><em>{words(l.count, one, many)}{l.sales ? `, ${words(l.sales, "sale", "sales")}` : ""}</em></span>
            <Meter value={l.count} of={most} label={`${l.count} of ${most}`} />
            <b>{l.sold ? money(l.sold) : ""}</b>
          </li>
        ))}
      </ul>
    );
  };
  // A card taken off the page keeps its numbers for the four weeks, under one line.
  const known = results.cards.filter((l) => page.cards.some((c) => c.id === l.id)), gone = results.cards.filter((l) => !known.includes(l));
  const cards = gone.length ? [...known, gone.reduce((sum, l) => ({ ...sum, count: sum.count + l.count, sales: sum.sales + l.sales, sold: sum.sold + l.sold }), { id: "", count: 0, sales: 0, sold: 0 })] : known;
  return (
    <section className="lp-results" aria-labelledby="lp-results">
      <header><h2 id="lp-results">Last 4 weeks</h2><SecondaryButton size="sm" onClick={() => setOpen(true)}>See more</SecondaryButton></header>
      <dl>
        <div><dt>Visits</dt><dd>{n(results.visits)}</dd></div>
        <div><dt>Taps</dt><dd>{n(results.taps)}</dd></div>
        <div><dt>Sales</dt><dd>{n(results.sales)}</dd></div>
        <div><dt>Money</dt><dd>{money(results.sold)}</dd></div>
      </dl>
      <Drawer open={open} onClose={() => setOpen(false)} title="Your link page" description="The last 4 weeks">
        <div className="lp-story">
          <Facts facts={[
            { label: "Money", value: money(results.sold), note: salesWords(results) },
            { label: "Visits", value: n(results.visits), note: words(results.taps, "tap", "taps") },
          ]} />
          {results.visits > 0 && <StoryPart title="Visits each week"><div className="lp-bars"><Bars ends label="Visits each week" bars={results.bars} /></div></StoryPart>}
          {cards.length > 0 && <StoryPart title="What people tapped">{lines(cards, (id) => (id ? nameOf(id) || KINDS.link.name : "No longer on your page"), "tap", "taps")}</StoryPart>}
          {results.places.length > 0 && <StoryPart title="Where they came from">{lines(results.places, (id) => LINK_PLACES[id as keyof typeof LINK_PLACES] || LINK_PLACES.other, "visit", "visits")}</StoryPart>}
          <p className="lp-hint">{ordersRead ? "Product orders count here when the shopper said yes to cookies, so the real number can be higher." : "Your orders couldn't be read just now, so only bookings and tickets count as sales here."}</p>
        </div>
      </Drawer>
    </section>
  );
}
