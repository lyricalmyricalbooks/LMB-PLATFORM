// Admin › Events: the windows that make an event (24 December 2026). New event starts from one the shop already ran or
// from an empty page, for one date or several; the form then shows the event as people will see it while it is typed.
// Everything is saved through the server (eventsApi.ts), which checks it all again.
import { useState } from "react";
import { CalendarPlus, ExternalLink, Link2, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { PhotoField } from "./PhotoField";
import { eventsAdmin, type AdminEvent } from "./eventsApi";
import {
  blankExtra, blankTicket, copyEvent, eventFromForm, eventTotals, moneyText, nextDateFor, soldLine, venuesUsed, whenParts,
  type CopyDate, type EventForm, type ExtraForm, type TicketForm,
} from "./eventsView";
import { DestructiveButton, Dialog, GhostButton, IconButton, PrimaryButton, SecondaryButton, TextArea, TextField, Toggle, useConfirm } from "./riso/components";
import { dialogMark } from "./riso/dialogMark";
import { MakeCols, MakeFoot, SeenCard, StartWindow, StillToAdd } from "./riso/makeWindow";
import { Chips, NextSteps, Pan, SavedTicket } from "./riso/popup";
import { TileArt } from "./riso/tileArt";
import { addDays, zonedTime } from "../../shared/bookingTimes";
import { MAX_EXTRAS, MAX_TICKET_KINDS, type EventStatus } from "../../shared/eventTickets";
import { shopProfile } from "../../lib/shopProfile";
import { useWaysOn } from "./waysApi";

const problemOf = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);
const MAX_DATES = 12;

/** Start from one you've run, or from an empty page. One date opens the form to check; several are made as drafts. */
export function NewEvent({ events, copy, zone, nowMs, onFresh, onCopy, onMade, onClose }: {
  events: AdminEvent[]; /** Opened from this event's own menu. */ copy?: string; zone: string; nowMs: number;
  onFresh: () => void; onCopy: (form: EventForm) => void; onMade: () => void; onClose: () => void;
}) {
  const firstDate = (e: AdminEvent): CopyDate[] => [{ day: nextDateFor(e, zone, nowMs), time: whenClock(e, zone) }];
  const given = events.find((e) => e.id === copy);
  const [picked, setPicked] = useState<AdminEvent | null>(given || null);
  const [dates, setDates] = useState<CopyDate[]>(() => (given ? firstDate(given) : []));
  const [places, setPlaces] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const pick = (id: string) => {
    const e = events.find((x) => x.id === id);
    if (!e) return;
    setPicked(e); setDates(firstDate(e)); setPlaces({}); setProblem("");
  };
  const setDate = (i: number, patch: Partial<CopyDate>) => { setProblem(""); setDates((list) => list.map((d, j) => (j === i ? { ...d, ...patch } : d))); };

  const go = async () => {
    if (!picked) return;
    if (dates.some((d) => !d.day || !d.time)) { setProblem("Give every date a day and a time."); return; }
    if (dates.length === 1) { onCopy(copyEvent(picked, zone, dates[0], places)); return; }
    const made = dates.map((d) => eventFromForm(copyEvent(picked, zone, d, places), zone));
    const wrong = made.find((m): m is { problem: string } => "problem" in m);
    if (wrong) { setProblem(wrong.problem); return; }
    setBusy(true); setProblem("");
    let done = 0;
    try {
      for (const m of made) { if ("event" in m) await eventsAdmin("saveEvent", { event: m.event }); done += 1; }
      toast.success(`${done} drafts made. Check each one, then put it on sale.`);
      onMade();
    } catch (err) {
      // The dates already made are taken off the list, so pressing again never makes one twice.
      setDates((list) => list.slice(done));
      setProblem(`${done ? `${done} of ${made.length} were made. ` : ""}${problemOf(err, "The rest didn't save. Try again.")}`);
    } finally { setBusy(false); }
  };

  return (
    <StartWindow title="New event" description="Start from one you've run, or from an empty page." fresh="An empty event" picked={picked?.id || ""}
      onClose={onClose} onFresh={onFresh} onPick={pick}
      cards={(given ? [given, ...events.filter((e) => e !== given)] : events).map((e) => ({
        id: e.id, title: e.title, photo: e.photo || undefined, art: <TileArt name="tickets" />,
        note: `${whenParts(e.start, zone).date} · ${e.soldTotal ? soldLine(e).text : `${e.placesTotal} places`}${e.venue ? ` · ${e.venue}` : ""}`,
      }))}
      footer={<><SecondaryButton onClick={onClose} disabled={busy}>Cancel</SecondaryButton>
        <PrimaryButton onClick={() => { void go(); }} disabled={!picked || !dates.length} busy={busy}>{dates.length > 1 ? `Make ${dates.length} drafts` : "Copy and check it"}</PrimaryButton></>}>
      {picked && (
        <Pan title={`New date for ${picked.title}`}>
          {dates.map((d, i) => (
            <div key={i} className="evt-date-row">
              <TextField label={dates.length > 1 ? `Day ${i + 1}` : "Day"} type="date" value={d.day} onChange={(e) => setDate(i, { day: e.target.value })} />
              <TextField label="Starts" type="time" value={d.time} onChange={(e) => setDate(i, { time: e.target.value })} />
              {dates.length > 1 && <IconButton label={`Take day ${i + 1} off`} onClick={() => setDates((list) => list.filter((_, j) => j !== i))}><Trash2 size={16} aria-hidden /></IconButton>}
            </div>
          ))}
          {dates.length < MAX_DATES && <GhostButton size="sm" className="rp-pop-more" icon={<Plus size={16} aria-hidden />}
            onClick={() => setDates((list) => { const last = list[list.length - 1]; return [...list, { day: last?.day ? addDays(last.day, 7) : nextDateFor(picked, zone, nowMs), time: last?.time || whenClock(picked, zone) }]; })}>Add another date</GhostButton>}
          <div className="rp-pop-pair">
            {picked.tickets.map((t) => (
              <TextField key={t.id} label={picked.tickets.length > 1 ? `${t.name} tickets` : "Tickets"} inputMode="numeric" value={places[t.id] ?? String(t.places)} onChange={(e) => { setProblem(""); setPlaces((p) => ({ ...p, [t.id]: e.target.value })); }} />
            ))}
          </div>
          <p className="rp-hint">The picture, words, prices and place come with it. {dates.length > 1 ? "Each date is saved as a draft for you to check." : "You check everything before it goes on sale."}</p>
          {problem && <p className="rp-error-text" role="alert">{problem}</p>}
        </Pan>
      )}
    </StartWindow>
  );
}
const whenClock = (e: AdminEvent, zone: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone }).format(new Date(e.start));

const STANDS: Record<EventStatus, string> = {
  draft: "Only you can see it.", live: "People can buy tickets until it starts.",
  cancelled: "No more tickets are sold. To refund everyone as well, open Who's coming and press Cancel event.",
};
const TICKET_IDEAS = ["Early", "Student", "Supporter"];

export function EventEditor({ start, zone, currency, events, sold, onClose, onSaved, onAgain }: {
  start: EventForm; zone: string; currency: string; events: AdminEvent[]; sold: Record<string, number>;
  onClose: () => void; onSaved: () => void; /** Another date of the event just put on sale. */ onAgain: (id: string) => void;
}) {
  const [form, setForm] = useState(start);
  // Members book first shows once Memberships are on (or the event already has a head start, so it can be cleared).
  const membersOn = useWaysOn().includes("memberships");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [onSale, setOnSale] = useState<string>("");
  const [ask, confirmNode] = useConfirm();
  const set = (patch: Partial<EventForm>) => { setForm((f) => ({ ...f, ...patch })); setProblem(""); };
  const setTicket = (id: string, patch: Partial<TicketForm>) => set({ tickets: form.tickets.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  const setExtra = (id: string, patch: Partial<ExtraForm>) => set({ extras: form.extras.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const soldAny = Object.values(sold).some((n) => n > 0);
  const venues = venuesUsed(events).filter((v) => v.venue !== form.venue.trim());
  const totals = eventTotals(form);
  const when = form.day && form.time ? whenParts(new Date(zonedTime(form.day, form.time, zone)).toISOString(), zone) : null;
  const cash = (minor: number) => moneyText(minor, currency);
  const priceSeen = totals.fromMinor ? `${form.tickets.length > 1 ? "From " : ""}${cash(totals.fromMinor)}` : form.tickets.length > 1 && totals.minor ? "From free" : "Free";

  const save = async () => {
    const made = eventFromForm(form, zone);
    if ("problem" in made) { setProblem(made.problem); return; }
    setBusy(true);
    try {
      const answer = await eventsAdmin<{ event?: { id: string } }>("saveEvent", { event: made.event });
      const id = answer?.event?.id || form.id;
      if (form.status === "live" && start.status !== "live" && id) setOnSale(id);
      else { toast.success("Saved."); onSaved(); }
    } catch (err) { setProblem(problemOf(err, "That didn't save. Check your connection and try again.")); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await ask({ title: "Delete this event?", message: `"${form.title || "This event"}" will be gone for good.`, confirmLabel: "Delete event" }))) return;
    setBusy(true);
    try { await eventsAdmin("deleteEvent", { id: form.id }); toast.success("Event deleted."); onSaved(); }
    catch (err) { setProblem(problemOf(err, "That didn't delete. Try again.")); }
    finally { setBusy(false); }
  };

  if (onSale) {
    const link = `${shopProfile.siteUrl}/events?event=${encodeURIComponent(onSale)}`;
    return (
      <Dialog open onClose={onSaved} title="Tickets are on sale" mark={dialogMark("event")} footer={<PrimaryButton onClick={onSaved}>Done</PrimaryButton>}>
        <div className="rp-pop">
          <SavedTicket day={form.day} title={form.title} lines={[`${when?.time || ""}${form.venue ? `, ${form.venue}` : ""}`, `${totals.places} ${totals.places === 1 ? "place" : "places"}${totals.minor ? `, ${cash(totals.minor)} if it sells out` : ""}`]} />
          <NextSteps steps={[
            { key: "copy", icon: <Link2 size={18} aria-hidden />, title: "Copy its link", note: "For an email, a post or a poster", onClick: () => { void navigator.clipboard.writeText(link).then(() => toast.success("Link copied."), () => toast.error("That didn't copy. Open it on your website and copy it there.")); } },
            { key: "see", icon: <ExternalLink size={18} aria-hidden />, title: "See it on your website", onClick: () => { window.open(link, "_blank", "noopener"); } },
            { key: "again", icon: <CalendarPlus size={18} aria-hidden />, title: "Add another date", note: "A copy with a new day", onClick: () => onAgain(onSale) },
          ]} />
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog open onClose={onClose} title={form.id ? "Edit event" : "New event"} size="wide"
      footerStart={<MakeFoot problem={problem} title={when ? `${when.date}, ${when.time}` : "No date yet"}>{totals.places ? `${totals.places} ${totals.places === 1 ? "place" : "places"}${totals.minor ? `, ${cash(totals.minor)} if it sells out` : ""}` : "No places yet"}</MakeFoot>}
      footer={<><GhostButton onClick={onClose} disabled={busy}>Cancel</GhostButton>
        <PrimaryButton onClick={() => { void save(); }} busy={busy}>{form.status === "live" && start.status !== "live" ? "Save and put on sale" : form.id || form.status !== "draft" ? "Save event" : "Save draft"}</PrimaryButton></>}>
      <MakeCols side={<>
        <SeenCard photo={form.photo || undefined} art={<TileArt name="tickets" />} tag={form.status === "live" ? undefined : form.status === "draft" ? "Draft" : "Cancelled"} title={form.title} blank="Your event's name"
          lines={[when ? `${when.date}, ${when.time}` : "", form.venue.trim() || (form.onlineUrl.trim() ? "Online" : "")]} about={form.description} price={priceSeen} button="Get tickets" />
        <StillToAdd items={[
          { done: !!form.title.trim(), text: "Its name", field: "Name" },
          { done: !!form.venue.trim() || !!form.onlineUrl.trim(), text: "Where it is", field: "Place" },
          { done: form.tickets.every((t) => Number(t.places) > 0), text: "How many places", field: "Places" },
          { done: !!form.description.trim(), text: "A few words about it", field: "About it" },
        ]} />
        <Pan title="Where it stands">
          <Chips label="Where it stands" hideLabel value={form.status} onChange={(status) => set({ status })}
            options={[{ value: "draft", label: "Draft" }, { value: "live", label: "On sale" }, ...(form.id ? [{ value: "cancelled" as const, label: "Cancelled" }] : [])]} />
          <p className="rp-hint">{STANDS[form.status]}</p>
          {form.id && !soldAny && <DestructiveButton size="sm" className="rp-pop-more" icon={<Trash2 size={16} aria-hidden />} onClick={() => { void remove(); }} disabled={busy}>Delete event</DestructiveButton>}
        </Pan>
      </>}>
        <Pan title="The event">
          <TextField label="Name" value={form.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="Autumn open evening" />
          <TextArea label="About it" rows={4} value={form.description} maxLength={4000} onChange={(e) => set({ description: e.target.value })} />
          <PhotoField photo={form.photo} onChange={(photo) => set({ photo })} folder="events" hint="A wide picture works best." />
        </Pan>
        <Pan title="When and where">
          <div className="evt-grid-3">
            <TextField label="Date" type="date" value={form.day} onChange={(e) => set({ day: e.target.value })} />
            <TextField label="Starts" type="time" value={form.time} onChange={(e) => set({ time: e.target.value })} />
            <TextField label="Ends (optional)" type="time" value={form.endTime} onChange={(e) => set({ endTime: e.target.value })} />
          </div>
          {!form.venue.trim() && venues.length > 0 && (
            <Chips label="Somewhere you've used before" value={null} onChange={(venue) => { const v = venues.find((x) => x.venue === venue); if (v) set(v); }} options={venues.map((v) => ({ value: v.venue, label: v.venue }))} />
          )}
          <div className="evt-grid-2">
            <TextField label="Place" value={form.venue} maxLength={120} onChange={(e) => set({ venue: e.target.value })} placeholder="The shop" />
            <TextField label="Address" value={form.address} maxLength={200} onChange={(e) => set({ address: e.target.value })} />
          </div>
          <TextField label="Online link (optional)" type="url" value={form.onlineUrl} onChange={(e) => set({ onlineUrl: e.target.value })}
            placeholder="https://" hint="Only people with a ticket get this link, in their ticket email." />
        </Pan>
        <Pan title="Tickets">
          {form.tickets.map((t) => (
            <div key={t.id} className="rp-mk-card">
              <div className="rp-mk-card-top">
                <TextField label="Ticket" value={t.name} maxLength={60} onChange={(e) => setTicket(t.id, { name: e.target.value })} placeholder="General" />
                {form.tickets.length > 1 && !sold[t.id] && <IconButton label={`Remove ${t.name || "this ticket"}`} tone="danger" onClick={() => set({ tickets: form.tickets.filter((x) => x.id !== t.id) })}><Trash2 size={16} aria-hidden /></IconButton>}
              </div>
              <div className="rp-mk-card-nums">
                <TextField label="Price" inputMode="decimal" value={t.price} onChange={(e) => setTicket(t.id, { price: e.target.value })} placeholder="Free" />
                <TextField label="Places" inputMode="numeric" value={t.places} onChange={(e) => setTicket(t.id, { places: e.target.value })} hint={sold[t.id] ? `${sold[t.id]} sold` : undefined} />
                <TextField label="Most per order" inputMode="numeric" value={t.maxPerOrder} onChange={(e) => setTicket(t.id, { maxPerOrder: e.target.value })} />
              </div>
            </div>
          ))}
          {form.tickets.length < MAX_TICKET_KINDS && (
            <Chips label="Add another ticket" value={null} onChange={(name) => set({ tickets: [...form.tickets, blankTicket(name === "_own" ? "" : name)] })}
              options={[...TICKET_IDEAS.filter((n) => !form.tickets.some((t) => t.name.trim() === n)).map((n) => ({ value: n, label: n })), { value: "_own", label: "Something else" }]} />
          )}
          <TextField label="Booking fee per paid ticket (optional)" inputMode="decimal" value={form.fee} onChange={(e) => set({ fee: e.target.value })} placeholder="None"
            hint="Yours to keep, to help with card costs. Buyers see it before they pay. Free tickets never carry it." />
          <Toggle label={form.extras.length ? "Add sales tax to ticket and extra prices" : "Add sales tax to ticket prices"} checked={form.chargeTax} onChange={(chargeTax) => set({ chargeTax })} />
        </Pan>
        <Pan title="Extras">
          <p className="rp-hint">Small things people can add when they get tickets, like a programme or a drink. They don't take a place.</p>
          {form.extras.map((x) => (
            <div key={x.id} className="rp-mk-card">
              <div className="rp-mk-card-top">
                <TextField label="Extra" value={x.name} maxLength={60} onChange={(e) => setExtra(x.id, { name: e.target.value })} placeholder="Programme" />
                <IconButton label={`Remove ${x.name || "this extra"}`} tone="danger" onClick={() => set({ extras: form.extras.filter((e) => e.id !== x.id) })}><Trash2 size={16} aria-hidden /></IconButton>
              </div>
              <div className="evt-grid-2">
                <TextField label="Price" inputMode="decimal" value={x.price} onChange={(e) => setExtra(x.id, { price: e.target.value })} placeholder="5.00" />
                <TextField label="Most per order" inputMode="numeric" value={x.maxPerOrder} onChange={(e) => setExtra(x.id, { maxPerOrder: e.target.value })} />
              </div>
            </div>
          ))}
          {form.extras.length < MAX_EXTRAS && (
            <SecondaryButton size="sm" className="rp-pop-more" icon={<Plus size={16} aria-hidden />} onClick={() => set({ extras: [...form.extras, blankExtra()] })}>{form.extras.length ? "Add another extra" : "Add an extra"}</SecondaryButton>
          )}
        </Pan>
        {(membersOn || !!form.publicDay) && (
          <Pan title="Members get tickets first (optional)">
            <p className="rp-hint">Until this day and time only your members can get tickets. Then everyone can. Leave it empty for no head start.</p>
            <div className="evt-grid-2">
              <TextField label="Everyone can get tickets from" type="date" value={form.publicDay} onChange={(e) => set({ publicDay: e.target.value })} />
              <TextField label="At" type="time" value={form.publicTime} onChange={(e) => set({ publicTime: e.target.value })} placeholder="09:00" hint="9 in the morning if left empty." />
            </div>
            {!!form.publicDay && <GhostButton size="sm" className="rp-pop-more" onClick={() => set({ publicDay: "", publicTime: "" })}>No head start</GhostButton>}
          </Pan>
        )}
      </MakeCols>
      {confirmNode}
    </Dialog>
  );
}
