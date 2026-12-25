// One event, opened from its name: what it took, how tickets are selling, what each kind sold, and the one thing worth
// doing about it. Changing it is still the event's own window; the names and the door are the guest list.
import { useEffect, useState } from "react";
import { Copy, Link2, Mail, Pencil, Send, Users } from "lucide-react";
import { eventsAdmin, type AdminEvent, type TicketOrder } from "./eventsApi";
import { averageMinor, daysToGo, eventNudge, guestIdeas, salesBars } from "./eventStory";
import { arrivedCount, eventState, moneyText, whenParts } from "./eventsView";
import { useWriteOn } from "./featuresApi";
import { copyText } from "./clipboard";
import { peopleWithEmail, sentNotes, type Idea } from "./writePeople";
import { WritePeople } from "./WritePeople.tsx";
import { ActionMenu, Drawer, EmptyState, ErrorState, LoadingState, PrimaryButton, SecondaryButton } from "./riso/components";
import { Bars, RankBars, RowPic } from "./riso/board";
import { Heads } from "./riso/popup";
import { Facts, StoryPart, type Fact } from "./riso/story";

export const eventsLink = () => `${window.location.origin}${import.meta.env.BASE_URL}events`;

/** Writes to everyone with a ticket, or to one order. */
export function WriteGuests({ event, orders, zone, start, onClose, onSent }: { event: AdminEvent; orders: TicketOrder[]; zone: string; start?: Idea; onClose: () => void; onSent: () => void }) {
  const [now] = useState(() => Date.now());
  const going = orders.filter((o) => o.status === "paid");
  const when = whenParts(event.start, zone);
  const one = orders.length === 1;
  return <WritePeople title={one ? `Write to ${going[0]?.name || going[0]?.email || "them"}` : now < Date.parse(event.start) ? "Write to everyone coming" : "Write to everyone who had a ticket"}
    names={going.map((o) => o.name || o.email)} people={peopleWithEmail(going.map((o) => o.email))} about={`${event.title}, ${when.date}`} ideas={guestIdeas(event, zone, now)} start={start}
    send={(body) => eventsAdmin("writeGuests", { eventId: event.id, ...(one ? { orderIds: [orders[0].id] } : {}), ...body })} onClose={onClose} onSent={onSent} />;
}

export function EventStory({ event, zone, currency, nowMs, onEdit, onCopy, onGuests, onClose }: {
  event: AdminEvent; zone: string; currency: string; nowMs: number; onEdit: () => void; onCopy: () => void; onGuests: () => void; onClose: () => void;
}) {
  const canWrite = useWriteOn();
  const [orders, setOrders] = useState<TicketOrder[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [writing, setWriting] = useState<{ start?: Idea } | null>(null);
  const load = () => { setFailed(false); return eventsAdmin<{ orders: TicketOrder[] }>("orders", { eventId: event.id }).then((a) => setOrders(a.orders || [])).catch(() => setFailed(true)); };
  useEffect(() => { void load(); }, [event.id]);

  const when = whenParts(event.start, zone);
  const state = eventState(event, nowMs);
  const found = eventNudge(event, zone, nowMs);
  const nudge = found?.act === "thank" && !canWrite ? null : found;
  const days = daysToGo(event, zone, nowMs);
  const money = (minor: number) => moneyText(minor, currency);
  const going = (orders || []).filter((o) => o.status === "paid");
  const average = averageMinor(orders || []);
  const sales = salesBars(event, orders || [], zone, nowMs);
  const notes = sentNotes(going);
  const act = {
    edit: { label: "Finish it", go: onEdit }, copy: { label: "Copy to a new date", go: onCopy },
    link: { label: "Copy link", go: () => { void copyText(eventsLink(), "Events link"); } },
    thank: { label: "Write it", go: () => setWriting({ start: guestIdeas(event, zone, nowMs)[0] }) },
  };
  const facts: Fact[] = [
    { label: "Money taken", value: money(event.paidMinor), note: event.orders ? `${event.orders} ${event.orders === 1 ? "order" : "orders"}` : undefined },
    { label: "Tickets sold", value: event.soldTotal, note: `of ${event.placesTotal}` },
    { label: "Average order", value: average === null ? (event.paidMinor ? "…" : "Free") : money(average) },
    state === "past" || state === "cancelled" ? { label: "Came", value: orders ? arrivedCount(going) : "…", note: "checked in at the door" }
      : { label: "Starts", value: days <= 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days`, note: `${when.date}, ${when.time}` },
  ];

  if (writing && orders) return <WriteGuests event={event} orders={going} zone={zone} start={writing.start} onClose={() => setWriting(null)} onSent={() => { void load(); }} />;
  return (
    <Drawer open onClose={onClose} title={event.title} mark={null} description={`${when.date}, ${when.time}${event.venue ? `, ${event.venue}` : event.onlineUrl ? ", online" : ""}`}
      footerStart={<ActionMenu label={`More for ${event.title}`} text="More" actions={[
        { label: "Edit", icon: <Pencil size={16} aria-hidden />, onSelect: onEdit },
        ...(nudge?.act === "copy" ? [] : [{ label: "Copy to a new date", icon: <Copy size={16} aria-hidden />, onSelect: onCopy }]),
        ...(state === "onSale" && nudge?.act !== "link" ? [{ label: "Copy link", icon: <Link2 size={16} aria-hidden />, onSelect: act.link.go }] : []),
      ]} />}
      footer={event.soldTotal > 0 ? <>
        <SecondaryButton icon={<Users size={16} aria-hidden />} onClick={onGuests}>{state === "past" ? "Who came" : "Who's coming"}</SecondaryButton>
        {canWrite && <PrimaryButton icon={<Send size={16} aria-hidden />} disabled={!going.length} onClick={() => setWriting({})}>Write to everyone</PrimaryButton>}
      </> : <PrimaryButton onClick={onEdit}>Edit</PrimaryButton>}>
      <div className="rp-story">
        {nudge && <Heads tone={nudge.act === "thank" || nudge.act === "copy" ? "mint" : "apricot"} title={nudge.title} action={<SecondaryButton size="sm" disabled={nudge.act === "thank" && !going.length} onClick={act[nudge.act].go}>{act[nudge.act].label}</SecondaryButton>}>{nudge.note}</Heads>}
        {event.soldTotal === 0 ? <EmptyState inline sketch="cards" title="No tickets sold yet" description="What it takes and how tickets sell show here from the first one." /> : (
          <>
            <Facts facts={facts} />
            {failed ? <ErrorState title="The orders didn't load" description="The figures above are right. Try again for the rest." onRetry={() => { void load(); }} />
              : !orders ? <LoadingState label="Reading the orders…" />
              : sales.bars.length > 0 && <StoryPart title="How tickets are selling" aside={sales.by === "week" ? "Week by week" : "Day by day"}><Bars bars={sales.bars} label={`Tickets sold, ${sales.by} by ${sales.by}`} ends /></StoryPart>}
            {event.tickets.length > 1 && <StoryPart title="What sold"><RankBars label="Tickets sold, by kind" rows={event.tickets.map((t) => ({ key: t.id, name: t.name, value: event.sold[t.id] || 0, text: `${event.sold[t.id] || 0} of ${t.places}` }))} /></StoryPart>}
            {notes.length > 0 && <StoryPart title="What you wrote to them"><ul className="rp-storylines">{notes.map((n) => (
              <li key={n.id}><RowPic icon={Mail} tone="sky" /><span className="rp-storyline-main"><strong>{n.subject}</strong><small>{whenParts(n.at, zone).date}, to {n.people} {n.people === 1 ? "person" : "people"}</small></span></li>
            ))}</ul></StoryPart>}
          </>
        )}
      </div>
    </Drawer>
  );
}
